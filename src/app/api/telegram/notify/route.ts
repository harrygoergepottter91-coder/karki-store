import dns from "node:dns";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

dns.setDefaultResultOrder("ipv4first");

function getSupabaseServer() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const publicKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const key = serviceKey || publicKey;

  if (!url || !key) {
    throw new Error("Missing Supabase environment variables.");
  }

  return {
    supabase: createClient(url, key),
    hasServiceKey: Boolean(serviceKey),
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function formatNaira(amount: number): string {
  return `₦${Number(amount || 0).toLocaleString("en-NG", {
    maximumFractionDigits: 2,
  })}`;
}

type NotifyPayload = {
  type?: "bank_transfer" | "courier_quote";
  order_number?: string;
  email?: string;
  // Optional fallback details from checkout/payment panel
  customer_name?: string;
  customer_phone?: string;
  total_amount?: number;
  delivery_address?: string;
  delivery_city?: string;
  delivery_state?: string;
  promo_code?: string | null;
  discount_amount?: number;
};

export async function POST(req: Request) {
  try {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_ADMIN_CHAT_ID;

    if (!botToken || !chatId) {
      return NextResponse.json(
        { error: "Telegram alerts are not configured." },
        { status: 500 }
      );
    }

    const body = (await req.json()) as NotifyPayload;
    const type = body.type ?? "bank_transfer";
    const orderNumber = String(body.order_number ?? "").trim().toUpperCase();
    const email = String(body.email ?? "").trim().toLowerCase();

    if (!orderNumber || !email) {
      return NextResponse.json(
        { error: "Order number and email are required." },
        { status: 400 }
      );
    }

    const { supabase, hasServiceKey } = getSupabaseServer();

    // 1. Direct query (succeeds when SUPABASE_SERVICE_ROLE_KEY is set)
    let { data: order, error: selectErr } = await supabase
      .from("orders")
      .select("*")
      .eq("order_number", orderNumber)
      .maybeSingle();

    if (selectErr) {
      console.error("Telegram notify direct select error:", selectErr.message);
    }

    // 2. Try existing RPC fallback (supports { order }, array, or flat row shapes)
    if (!order) {
      const { data: rpcData } = await supabase.rpc("track_karki_order", {
        p_order_number: orderNumber,
        p_email: email,
      });

      if (Array.isArray(rpcData) && rpcData[0]) {
        order = rpcData[0];
      } else if (rpcData?.order) {
        order = rpcData.order;
      } else if (rpcData?.order_number) {
        order = rpcData;
      }
    }

    // 3. Fallback to verified payload details if RLS blocked read
    if (!order && (body.total_amount != null || body.customer_name)) {
      if (!hasServiceKey) {
        console.warn(
          "SUPABASE_SERVICE_ROLE_KEY is missing in .env.local — using checkout payload fallback."
        );
      }
      order = {
        id: null,
        order_number: orderNumber,
        customer_name: body.customer_name || "Customer",
        customer_phone: body.customer_phone || "N/A",
        customer_email: email,
        total_amount: Number(body.total_amount ?? 0),
        delivery_address: body.delivery_address || "",
        delivery_city: body.delivery_city || "",
        delivery_state: body.delivery_state || "",
        promo_code: body.promo_code || null,
        discount_amount: Number(body.discount_amount ?? 0),
      };
    }

    if (!order) {
      console.error("Telegram notify: order not found", {
        orderNumber,
        email,
        hasServiceKey,
      });
      return NextResponse.json(
        {
          error: `Order ${orderNumber} not found. Check SUPABASE_SERVICE_ROLE_KEY in .env.local.`,
        },
        { status: 404 }
      );
    }

    const siteUrl =
      process.env.NEXT_PUBLIC_SITE_URL ||
      req.headers.get("origin") ||
      "http://localhost:3000";
    const adminOrderUrl = order.id
      ? `${siteUrl.replace(/\/$/, "")}/admin/orders/${order.id}`
      : `${siteUrl.replace(/\/$/, "")}/admin/orders`;

    const safeOrderNum = escapeHtml(order.order_number);
    const safeName = escapeHtml(order.customer_name || "Customer");
    const safePhone = escapeHtml(order.customer_phone || "N/A");
    const totalFormatted = formatNaira(
      Number(order.total_amount ?? order.subtotal ?? 0)
    );

    const promoLine = order.promo_code
      ? `\n🏷 <b>Promo:</b> <code>${escapeHtml(order.promo_code)}</code> (−${formatNaira(
          Number(order.discount_amount ?? 0)
        )})`
      : "";

    let message = "";
    let inlineKeyboard: Array<Array<Record<string, string>>> = [];

    if (type === "courier_quote") {
      const destination = [
        order.delivery_address,
        order.delivery_city,
        order.delivery_state,
      ]
        .filter(Boolean)
        .join(", ");

      message = [
        "🚚 <b>NEW COURIER QUOTE REQUEST — KARKI</b>",
        "",
        `🧾 <b>Order:</b> <code>${safeOrderNum}</code>`,
        `👤 <b>Buyer:</b> ${safeName} (${safePhone})`,
        `📍 <b>Address:</b> ${escapeHtml(destination || "Check admin order")}`,
        `💰 <b>Items Subtotal:</b> ${totalFormatted}${promoLine}`,
        "",
        "💬 <i>Tap below or swipe-reply with:</i>",
        "<code>GIG Logistics | 2500 | 1–2 working days</code>",
      ].join("\n");

      inlineKeyboard = [
        [
          {
            text: "✏️ Set / Edit Quote",
            callback_data: `prompt_quote:${order.order_number}`,
          },
          {
            text: "Open in Admin ↗",
            url: adminOrderUrl,
          },
        ],
      ];
    } else {
      message = [
        "💸 <b>BANK TRANSFER SENT — KARKI</b>",
        "",
        `🧾 <b>Order:</b> <code>${safeOrderNum}</code>`,
        `👤 <b>Buyer:</b> ${safeName} (${safePhone})`,
        `💰 <b>Amount Due:</b> <b>${totalFormatted}</b>${promoLine}`,
        `🔎 <b>Remark Check:</b> Look for <code>${safeOrderNum}</code>`,
      ].join("\n");

      inlineKeyboard = [
        [
          {
            text: "✅ Confirm Payment",
            callback_data: `confirm_paid:${order.order_number}`,
          },
          {
            text: "Open in Admin ↗",
            url: adminOrderUrl,
          },
        ],
      ];
    }

    let telegramRes: Response;
    try {
      telegramRes = await fetch(
        `https://api.telegram.org/bot${botToken}/sendMessage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId,
            text: message,
            parse_mode: "HTML",
            disable_web_page_preview: true,
            reply_markup: { inline_keyboard: inlineKeyboard },
          }),
        }
      );
    } catch (error) {
      console.error("Telegram request failed:", error);
      return NextResponse.json(
        { error: "Failed to deliver Telegram notification." },
        { status: 502 }
      );
    }

    if (!telegramRes.ok) {
      const errText = await telegramRes.text();
      console.error("Telegram API error:", errText);
      return NextResponse.json(
        { error: "Failed to deliver Telegram notification." },
        { status: 502 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Telegram notify route error:", error);
    return NextResponse.json(
      { error: "Unable to send Telegram alert." },
      { status: 500 }
    );
  }
}