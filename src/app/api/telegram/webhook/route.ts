import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is required in .env.local for Telegram webhook updates."
    );
  }

  return createClient(url, key);
}

function formatNaira(amount: number): string {
  return `₦${Number(amount || 0).toLocaleString("en-NG", {
    maximumFractionDigits: 2,
  })}`;
}

async function sendTelegram(
  botToken: string,
  method: string,
  payload: Record<string, unknown>
) {
  await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

function parseQuoteInput(raw: string): {
  courierName: string;
  fee: number;
  eta: string;
} | null {
  const cleaned = raw.replace(/^\/quote\s+KAR-[A-Z0-9]+\s*\|?\s*/i, "").trim();
  const parts = cleaned.includes("|")
    ? cleaned.split("|").map((s) => s.trim())
    : cleaned.split("\n").map((s) => s.trim());

  if (parts.length < 2) return null;

  const courierName = parts[0];
  const feeDigits = parts[1].replace(/[₦,\s]/g, "");
  const fee = Number(feeDigits);
  const eta = parts[2] || "1–2 working days";

  if (!courierName || !Number.isFinite(fee) || fee < 0) {
    return null;
  }

  return { courierName, fee, eta };
}

async function saveOrderQuoteFromTelegram(
  orderNumber: string,
  quote: { courierName: string; fee: number; eta: string }
): Promise<{ ok: boolean; reply: string }> {
  const supabase = getSupabaseAdmin();

  const [{ data: order, error: orderErr }, { data: adminProfile }] =
    await Promise.all([
      supabase
        .from("orders")
        .select(
          "id, order_number, customer_name, delivery_method, subtotal, discount_amount, order_status, payment_status"
        )
        .eq("order_number", orderNumber)
        .maybeSingle(),
      supabase
        .from("profiles")
        .select("id")
        .eq("role", "admin")
        .limit(1)
        .maybeSingle(),
    ]);

  if (orderErr || !order) {
    return { ok: false, reply: `❌ Order <code>${orderNumber}</code> not found.` };
  }

  if (order.delivery_method !== "courier") {
    return {
      ok: false,
      reply: `❌ <code>${orderNumber}</code> is a pickup order (no delivery quote needed).`,
    };
  }

  if (
    order.payment_status === "paid" ||
    !["awaiting_delivery_quote", "quote_ready"].includes(order.order_status)
  ) {
    return {
      ok: false,
      reply: `⚠️ <code>${orderNumber}</code> is already <b>${order.order_status}</b> and cannot be re-quoted.`,
    };
  }

  const isEdit = order.order_status === "quote_ready";

  const { data: existingQuote } = await supabase
    .from("delivery_quotes")
    .select("id")
    .eq("order_id", order.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existingQuote?.id) {
    const { error: updQuoteErr } = await supabase
      .from("delivery_quotes")
      .update({
        courier_name: quote.courierName,
        delivery_fee: quote.fee,
        estimated_delivery: quote.eta,
        quote_status: "quoted",
        ...(adminProfile?.id ? { quoted_by: adminProfile.id } : {}),
      })
      .eq("id", existingQuote.id);

    if (updQuoteErr) {
      console.error("Telegram quote update error:", updQuoteErr);
      return { ok: false, reply: "❌ Failed to update delivery quote." };
    }
  } else {
    const { error: insQuoteErr } = await supabase
      .from("delivery_quotes")
      .insert({
        order_id: order.id,
        courier_name: quote.courierName,
        delivery_fee: quote.fee,
        estimated_delivery: quote.eta,
        quote_status: "quoted",
        ...(adminProfile?.id ? { quoted_by: adminProfile.id } : {}),
      });

    if (insQuoteErr) {
      console.error("Telegram quote insert error:", insQuoteErr);
      return { ok: false, reply: "❌ Failed to save delivery quote." };
    }
  }

  const discountedSubtotal = Math.max(
    0,
    Number(order.subtotal) - Number(order.discount_amount ?? 0)
  );
  const newTotal = discountedSubtotal + quote.fee;

  const { error: updOrderErr } = await supabase
    .from("orders")
    .update({
      delivery_fee: quote.fee,
      total_amount: newTotal,
      order_status: "quote_ready",
      updated_at: new Date().toISOString(),
    })
    .eq("id", order.id);

  if (updOrderErr) {
    console.error("Telegram order total update error:", updOrderErr);
    return {
      ok: false,
      reply: "❌ Quote saved, but order total update failed.",
    };
  }

  return {
    ok: true,
    reply: [
      isEdit
        ? `✏️ <b>QUOTE UPDATED — ${order.order_number}</b>`
        : `✅ <b>QUOTE SENT — ${order.order_number}</b>`,
      "",
      `🚚 <b>Courier:</b> ${quote.courierName}`,
      `💵 <b>Delivery Fee:</b> ${formatNaira(quote.fee)}`,
      `⏱ <b>ETA:</b> ${quote.eta}`,
      `💰 <b>New Customer Total:</b> <b>${formatNaira(newTotal)}</b>`,
      "",
      "<i>Customer payment options unlocked automatically. Tap below anytime to edit.</i>",
    ].join("\n"),
  };
}

export async function POST(req: Request) {
  try {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const allowedChatId = String(process.env.TELEGRAM_ADMIN_CHAT_ID ?? "").trim();
    const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;

    if (!botToken || !allowedChatId) {
      return NextResponse.json({ ok: true });
    }

    if (webhookSecret) {
      const incomingSecret = req.headers.get("x-telegram-bot-api-secret-token");
      if (incomingSecret !== webhookSecret) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    const update = await req.json();

    // 1. Handle Inline Button Taps
    if (update.callback_query) {
      const cb = update.callback_query;
      const fromChatId = String(cb.message?.chat?.id ?? "");

      if (fromChatId !== allowedChatId) {
        return NextResponse.json({ ok: true });
      }

      const data = String(cb.data ?? "");

      if (data.startsWith("prompt_quote:")) {
        const orderNumber = data.split(":")[1]?.trim().toUpperCase();

        await sendTelegram(botToken, "answerCallbackQuery", {
          callback_query_id: cb.id,
        });

        await sendTelegram(botToken, "sendMessage", {
          chat_id: allowedChatId,
          parse_mode: "HTML",
          text: [
            `✏️ <b>Quote for ${orderNumber}</b>`,
            "Reply with: <code>Courier | Fee | ETA</code>",
            "Example: <code>GIG Logistics | 2500 | 1–2 working days</code>",
          ].join("\n"),
          reply_markup: {
            force_reply: true,
            input_field_placeholder: "GIG Logistics | 2500 | 1-2 working days",
            selective: true,
          },
        });

        return NextResponse.json({ ok: true });
      }

      if (data.startsWith("confirm_paid:")) {
        const orderNumber = data.split(":")[1]?.trim().toUpperCase();
        const supabase = getSupabaseAdmin();

        const { data: order } = await supabase
          .from("orders")
          .select("id, order_number, total_amount, payment_status, order_status")
          .eq("order_number", orderNumber)
          .maybeSingle();

        if (!order) {
          await sendTelegram(botToken, "answerCallbackQuery", {
            callback_query_id: cb.id,
            text: "Order not found.",
            show_alert: true,
          });
          return NextResponse.json({ ok: true });
        }

        if (order.payment_status === "paid") {
          await sendTelegram(botToken, "answerCallbackQuery", {
            callback_query_id: cb.id,
            text: "Already marked as paid!",
          });
          return NextResponse.json({ ok: true });
        }

        const nowIso = new Date().toISOString();

        await supabase
          .from("orders")
          .update({
            payment_status: "paid",
            payment_method: "bank_transfer",
            order_status: ["awaiting_payment", "quote_ready"].includes(
              order.order_status
            )
              ? "processing"
              : order.order_status,
            updated_at: nowIso,
          })
          .eq("id", order.id);

        // Log confirmed bank transfer in `payments` so /admin/orders/[id] shows it
        await supabase.from("payments").insert({
          order_id: order.id,
          amount: Number(order.total_amount ?? 0),
          payment_status: "paid",
          payment_method: "bank_transfer",
          provider_reference: order.order_number,
          paid_at: nowIso,
        });

        await sendTelegram(botToken, "answerCallbackQuery", {
          callback_query_id: cb.id,
          text: `✅ ${orderNumber} confirmed as PAID!`,
        });

        await sendTelegram(botToken, "sendMessage", {
          chat_id: allowedChatId,
          parse_mode: "HTML",
          text: `✅ <b>Payment Confirmed</b> for <code>${orderNumber}</code> — status moved to <b>Processing</b>.`,
        });

        return NextResponse.json({ ok: true });
      }
    }

    // 2. Handle Replies or /quote Commands
    if (update.message?.text) {
      const msg = update.message;
      const fromChatId = String(msg.chat?.id ?? "");

      if (fromChatId !== allowedChatId) {
        return NextResponse.json({ ok: true });
      }

      const text = String(msg.text).trim();
      const repliedText = String(msg.reply_to_message?.text ?? "");

      const explicitMatch = text.match(/\b(KAR-[A-Z0-9]+)\b/i);
      const repliedMatch = repliedText.match(/\b(KAR-[A-Z0-9]+)\b/i);
      const orderNumber = (
        explicitMatch?.[1] ||
        repliedMatch?.[1] ||
        ""
      ).toUpperCase();

      if (!orderNumber) {
        return NextResponse.json({ ok: true });
      }

      const parsed = parseQuoteInput(text);

      if (!parsed) {
        await sendTelegram(botToken, "sendMessage", {
          chat_id: allowedChatId,
          parse_mode: "HTML",
          text: [
            `⚠️ Couldn't read that quote format for <code>${orderNumber}</code>.`,
            "Send it like: <code>GIG Logistics | 2500 | 1–2 working days</code>",
          ].join("\n"),
        });
        return NextResponse.json({ ok: true });
      }

      const result = await saveOrderQuoteFromTelegram(orderNumber, parsed);

      await sendTelegram(botToken, "sendMessage", {
        chat_id: allowedChatId,
        parse_mode: "HTML",
        text: result.reply,
        reply_markup: result.ok
          ? {
              inline_keyboard: [
                [
                  {
                    text: "✏️ Edit Quote Again",
                    callback_data: `prompt_quote:${orderNumber}`,
                  },
                ],
              ],
            }
          : undefined,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Telegram webhook error:", error);
    return NextResponse.json({ ok: true });
  }
}