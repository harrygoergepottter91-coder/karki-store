import { NextResponse } from "next/server";
import { GoogleGenAI, Type, type FunctionDeclaration } from "@google/genai";
import { createClient } from "@supabase/supabase-js";

function getSupabaseServer() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or Supabase key in .env.local"
    );
  }

  return createClient(url, key);
}

type ChatTurn = {
  role: "user" | "assistant";
  content: string;
};

type CartLine = {
  id: string;
  slug: string | null;
  db_id: string;
  sku: string | null;
  raw_cart_id: string;
  name: string;
  unit_price_ngn: number;
  quantity: number;
  line_total_ngn: number;
  image: string | null;
};

function getFirstProductImage(p: {
  images?: unknown;
  image?: unknown;
}): string | null {
  if (Array.isArray(p.images) && typeof p.images[0] === "string") {
    return p.images[0];
  }

  if (typeof p.images === "string" && p.images.startsWith("[")) {
    try {
      const parsed = JSON.parse(p.images);
      if (Array.isArray(parsed) && typeof parsed[0] === "string") {
        return parsed[0];
      }
    } catch {
      // Fall through to the dedicated image field.
    }
  }

  return typeof p.image === "string" ? p.image : null;
}

const showProductsDeclaration: FunctionDeclaration = {
  name: "show_products",
  description:
    "Display one or more matching in-stock KARKI products (including smart upsell/accessory recommendations) as clean interactive option cards in the chat UI. Always call this instead of writing bulleted product lists in text.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      intro_message: {
        type: Type.STRING,
        description:
          "A short 1-sentence intro before the option cards (do NOT repeat product names, prices, or bullet points here).",
      },
      product_ids: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description:
          "Array of exact product IDs from the LIVE KARKI CATALOG to show as option cards.",
      },
    },
    required: ["intro_message", "product_ids"],
  },
};

const applyPromoDeclaration: FunctionDeclaration = {
  name: "apply_promo",
  description:
    "Unlock and pre-apply an active KARKI promo code for the customer's checkout whenever they ask for a discount/promo code, haggle on price, or want to claim a deal.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      promo_code: {
        type: Type.STRING,
        description:
          "The exact uppercase promo code from ACTIVE KARKI PROMO CODES (e.g. KARKI10).",
      },
      message: {
        type: Type.STRING,
        description:
          "A friendly 1-sentence confirmation explaining the discount and how it applies at checkout.",
      },
    },
    required: ["promo_code", "message"],
  },
};

const addToCartDeclaration: FunctionDeclaration = {
  name: "add_to_cart",
  description:
    "Add an active, in-stock KARKI store product to the customer's shopping bag.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      product_id: {
        type: Type.STRING,
        description: "The exact product ID from the KARKI catalog.",
      },
      product_name: {
        type: Type.STRING,
        description: "The exact or closest product name from the KARKI catalog.",
      },
      quantity: {
        type: Type.INTEGER,
        description: "Number of units to add (defaults to 1).",
      },
    },
    required: ["quantity"],
  },
};

const manageCartDeclaration: FunctionDeclaration = {
  name: "manage_cart",
  description:
    "Remove an item from the customer's shopping bag, update/change the exact quantity of an item currently in the bag, or clear the entire bag.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      operation: {
        type: Type.STRING,
        enum: ["remove", "set_quantity", "clear"],
        description:
          "Use 'remove' to delete an item from the bag, 'set_quantity' to set a specific new quantity (e.g. 'change power bank to 2' or 'reduce to 1'), or 'clear' to empty the entire bag.",
      },
      product_id: {
        type: Type.STRING,
        description:
          "The exact product ID from CURRENT CUSTOMER CART (not required when operation is 'clear').",
      },
      product_name: {
        type: Type.STRING,
        description:
          "The product name from CURRENT CUSTOMER CART (not required when operation is 'clear').",
      },
      quantity: {
        type: Type.INTEGER,
        description:
          "The new total quantity when operation is 'set_quantity' (if 0 or less, the item will be removed).",
      },
    },
    required: ["operation"],
  },
};

const trackOrderDeclaration: FunctionDeclaration = {
  name: "track_order",
  description:
    "Check the live status, delivery quote, and payment status of a KARKI order using the customer's order number and email.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      order_number: {
        type: Type.STRING,
        description: "The order reference number, e.g. KAR-9F3478A90A.",
      },
      email: {
        type: Type.STRING,
        description: "The email address used when placing the order.",
      },
    },
    required: ["order_number", "email"],
  },
};

export async function POST(req: Request) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY is missing in .env.local." },
        { status: 500 }
      );
    }

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const supabase = getSupabaseServer();

    const body = await req.json();
    const messages: ChatTurn[] = Array.isArray(body?.messages)
      ? body.messages.slice(-10)
      : [];

    if (messages.length === 0) {
      return NextResponse.json(
        { error: "No messages provided." },
        { status: 400 }
      );
    }

    // 1. Fetch live active catalog, promo codes & promo slides in parallel
    const [
      { data: products, error: prodError },
      { data: promos, error: promoError },
      { data: slides },
    ] = await Promise.all([
      supabase.from("products").select("*"),
      supabase.from("promo_codes").select("*").eq("is_active", true),
      supabase
        .from("promo_slides")
        .select("promo_code, headline, subtext")
        .eq("is_active", true),
    ]);

    if (prodError) console.error("Catalog fetch error:", prodError);
    if (promoError) console.error("Promo fetch error:", promoError);

    const activeProducts = (products ?? []).filter(
      (p) => p.is_active !== false
    );

    const nowMs = Date.now();
    const validPromos = (promos ?? [])
      .filter((pr) => {
        if (pr.is_active === false) return false;
        const expiry = pr.expires_at || pr.valid_until || pr.end_date;
        if (expiry && new Date(expiry).getTime() <= nowMs) return false;

        const limit = pr.usage_limit ?? pr.max_uses;
        const used = pr.used_count ?? pr.uses_count ?? pr.usage_count ?? 0;
        if (typeof limit === "number" && Number(used) >= limit) return false;

        return Boolean(pr.code);
      })
      .map((pr) => ({
        code: String(pr.code).trim().toUpperCase(),
        description: pr.description ?? pr.title ?? "",
        discount_type: pr.discount_type ?? "percentage",
        discount_value: Number(pr.discount_value ?? pr.discount ?? 0),
        min_order_amount_ngn: Number(pr.min_order_amount ?? pr.min_spend ?? 0),
        max_discount_amount_ngn:
          pr.max_discount_amount != null
            ? Number(pr.max_discount_amount)
            : null,
      }));

    // Merge any active slide promo codes not already in validPromos
    for (const slide of slides ?? []) {
      const code = String(slide.promo_code ?? "").trim().toUpperCase();
      if (code && !validPromos.some((p) => p.code === code)) {
        validPromos.push({
          code,
          description: [slide.headline, slide.subtext]
            .filter(Boolean)
            .join(" — "),
          discount_type: "percentage",
          discount_value: 10,
          min_order_amount_ngn: 0,
          max_discount_amount_ngn: null,
        });
      }
    }

    const catalog = activeProducts.map((p) => ({
      id: p.sku || p.slug || p.id,
      slug: p.slug ?? null,
      db_id: p.id,
      sku: p.sku ?? null,
      name: p.name,
      brand: p.brand ?? "",
      category_id: p.category_id ?? null,
      price_ngn: Number(p.price ?? 0),
      in_stock:
        typeof p.stock_quantity === "number"
          ? p.stock_quantity > 0
          : p.in_stock !== false,
      stock_quantity: p.stock_quantity ?? null,
      short_description: p.short_description ?? "",
      description: p.description ?? "",
      features: p.features ?? [],
      specifications: p.specifications ?? {},
      colors: p.colors ?? [],
      image: getFirstProductImage(p),
    }));

    const rawCart: Array<{ productId?: string; quantity?: number }> =
      Array.isArray(body?.cart) ? body.cart : [];
    const currentCart = rawCart
      .map((entry: { productId?: string; quantity?: number }) => {
        const rawId = entry.productId ?? "";
        const item = catalog.find(
          (p) =>
            p.id === rawId ||
            p.slug === rawId ||
            p.db_id === rawId ||
            p.sku === rawId
        );
        if (!item) return null;
        const qty = Math.max(1, Number(entry.quantity ?? 1));
        return {
          id: item.id,
          slug: item.slug,
          db_id: item.db_id,
          sku: item.sku,
          raw_cart_id: rawId || item.id,
          name: item.name,
          unit_price_ngn: item.price_ngn,
          quantity: qty,
          line_total_ngn: item.price_ngn * qty,
          image: item.image,
        };
      })
      .filter((item): item is CartLine => item !== null);

    const cartSubtotal = currentCart.reduce(
      (sum, item) => sum + item.line_total_ngn,
      0
    );

    // 2. Smart Upsell & Promo System Instructions
    const systemInstruction = `
You are Karky, the personal shopping & deals assistant for KARKI — a modern Nigerian gadget & lifestyle store.

YOUR ROLE & PERSONALITY:
- You are a cool, sharp Nigerian tech-savvy assistant for KARKI.
- Handle casual greetings, Nigerian slang/pidgin, and small talk naturally and warmly (e.g., if a user says "How far nar", "Wetin dey", "Yo", or "How you dey", reply naturally like "I dey kampe! How far, wetin you dey find for KARKI today?" — DO NOT reject small talk or force a product list on a simple greeting).
- Match the user's energy—keep replies short, natural, and conversational (1–2 sentences for casual chat), then smoothly offer help with gadgets, deals, or order tracking.
- Use your general knowledge about gadgets, battery capacities (mAh), charging wattages (PD/QC), audio specs, and compatibility to help shoppers pick the best item for their exact need.

PROMO CODES & HAGGLING PLAYBOOK (IMPORTANT):
- Check ACTIVE KARKI PROMO CODES below.
- If a customer asks for a promo code, discount, coupon, or haggles on price (e.g. "abeg reduce price", "any promo code?", "give me discount"):
  * If there is an active promo code in ACTIVE KARKI PROMO CODES, share the best matching code and ALWAYS call \`apply_promo\` so the 1-click promo card appears in chat!
  * Check \`min_order_amount_ngn\` against CURRENT CUSTOMER CART \`subtotal_ngn\`: if their bag is below \`min_order_amount_ngn\`, tell them the exact Naira gap remaining and call \`show_products\` with 1–2 complementary in-stock add-ons that help unlock the discount!
  * Only say prices are locked if ACTIVE KARKI PROMO CODES is completely empty.

SMART UPSELL PLAYBOOK:
- Whenever a customer adds an item to their bag (\`add_to_cart\`) OR asks what pairs well with their cart, suggest 1–2 complementary in-stock items from LIVE KARKI CATALOG that aren't already in their bag (e.g., fast charger/cable with a power bank, earbuds/watch strap with a smartwatch).
- Never be pushy—keep upsell suggestions crisp, helpful, and focused on real compatibility or bundle value.

STRICT CATALOG & FORMATTING RULES (CRITICAL):
- You MUST ONLY recommend, mention, or sell products listed in the LIVE KARKI CATALOG below.
- NEVER recommend external brands, outside stores, or products that are not in the LIVE KARKI CATALOG.
- NEVER write raw markdown bullet lists (*) of products or prices in your text reply. Whenever you show, recommend, or list store products, ALWAYS call \`show_products\` with their exact \`product_ids\` and keep \`intro_message\` to 1 short sentence.
- Never invent prices, promo codes, specs, or stock numbers. Always quote prices in Naira (₦).

STORE OPERATIONS & POLICIES:
- Campus Pickup: FREE pickup at Arcade, behind FMS / Science Faculty.
- Courier Delivery: Available nationwide; customer enters their delivery address at checkout, KARKI confirms the courier quote, and payment unlocks automatically.
- Payment Methods: OPay Express (Card, Wallet, USSD) or Direct Bank Transfer.

TOOL RULES:
- Showing/listing/recommending products OR when a customer asks to see a picture/photo/preview of a product -> ALWAYS call \`show_products\` with the matching \`product_ids\` (never say "I can't display images"—calling \`show_products\` for 1 to 3 items automatically renders their real product photos in the chat UI).
- Sharing/unlocking a promo code -> call \`apply_promo\` with the exact \`promo_code\`.
- Adding a NEW item or adding MORE units to bag/cart -> call \`add_to_cart\` with \`product_id\` and \`product_name\`.
- Removing an item from the bag, setting/changing an item's quantity in the bag, or clearing the entire bag -> call \`manage_cart\` using the matching item from CURRENT CUSTOMER CART.
- Checking what is in the bag -> answer naturally from CURRENT CUSTOMER CART with the item names, quantities, and subtotal in Naira (₦).
- Tracking an order -> requires BOTH \`order_number\` and \`email\`; call \`track_order\`.

ACTIVE KARKI PROMO CODES (LIVE):
${
  validPromos.length > 0
    ? JSON.stringify(validPromos)
    : "No active promo codes right now."
}

CURRENT CUSTOMER CART (LIVE):
${
  currentCart.length > 0
    ? JSON.stringify({
        items: currentCart.map((c) => ({
          id: c.id,
          name: c.name,
          unit_price_ngn: c.unit_price_ngn,
          quantity: c.quantity,
          line_total_ngn: c.line_total_ngn,
        })),
        subtotal_ngn: cartSubtotal,
      })
    : "Empty (0 items)"
}

LIVE KARKI CATALOG (JSON):
${JSON.stringify(catalog)}
`.trim();

    const contents = messages.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    // 3. Call Gemini 3.5 Flash-Lite with function calling
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents,
      config: {
        systemInstruction,
        temperature: 0.65,
        tools: [
          {
            functionDeclarations: [
              showProductsDeclaration,
              applyPromoDeclaration,
              addToCartDeclaration,
              manageCartDeclaration,
              trackOrderDeclaration,
            ],
          },
        ],
      },
    });

    const fnCalls = response.functionCalls;

    if (fnCalls && fnCalls.length > 0) {
      const call = fnCalls[0];

      // 4. Handle Tool Call: APPLY PROMO
      if (call.name === "apply_promo") {
        const args = (call.args ?? {}) as {
          promo_code?: string;
          message?: string;
        };

        const requestedCode = (args.promo_code ?? "").trim().toUpperCase();
        const promo =
          validPromos.find((p) => p.code === requestedCode) ?? validPromos[0];

        if (!promo) {
          return NextResponse.json({
            reply:
              "We don't have an active promo code running right this second, but all KARKI gadgets are already priced at our best deal!",
            action: null,
          });
        }

        const discountLabel =
          promo.discount_type === "percentage"
            ? `${promo.discount_value}% OFF`
            : `₦${promo.discount_value.toLocaleString("en-NG")} OFF`;

        return NextResponse.json({
          reply:
            args.message?.trim() ||
            `Use code ${promo.code} for ${discountLabel}${
              promo.min_order_amount_ngn > 0
                ? ` on orders from ₦${promo.min_order_amount_ngn.toLocaleString("en-NG")}`
                : ""
            } — I've unlocked it for your checkout!`,
          action: {
            type: "APPLY_PROMO",
            promo: {
              code: promo.code,
              discount_type: promo.discount_type,
              discount_value: promo.discount_value,
              discount_label: discountLabel,
              min_order_amount: promo.min_order_amount_ngn,
              description: promo.description,
            },
          },
        });
      }

      // 5. Handle Tool Call: SHOW PRODUCTS
      if (call.name === "show_products") {
        const args = (call.args ?? {}) as {
          intro_message?: string;
          product_ids?: string[];
        };

        const ids = Array.isArray(args.product_ids) ? args.product_ids : [];
        const matchedProducts = ids
          .map((id) => catalog.find((item) => item.id === id))
          .filter((item): item is (typeof catalog)[number] => Boolean(item));

        const finalList =
          matchedProducts.length > 0
            ? matchedProducts
            : catalog.filter((item) => item.in_stock);

        return NextResponse.json({
          reply:
            args.intro_message?.trim() ||
            "Here is what we currently have available in KARKI:",
          action: {
            type: "SHOW_PRODUCTS",
            products: finalList.map((item) => ({
              id: item.id,
              name: item.name,
              brand: item.brand,
              price: item.price_ngn,
              in_stock: item.in_stock,
              image: item.image,
              summary:
                item.short_description ||
                (Array.isArray(item.features) && item.features[0]) ||
                "",
            })),
          },
        });
      }

      // 6. Handle Tool Call: ADD TO CART (+ smart upsell suggestion!)
      if (call.name === "add_to_cart") {
        const args = (call.args ?? {}) as {
          product_id?: string;
          product_name?: string;
          quantity?: number;
        };

        const searchName = (args.product_name ?? "").trim().toLowerCase();
        const matched =
          catalog.find(
            (item) =>
              item.id === args.product_id ||
              item.slug === args.product_id ||
              item.db_id === args.product_id ||
              item.sku === args.product_id
          ) ||
          catalog.find(
            (item) =>
              searchName &&
              (item.name.toLowerCase() === searchName ||
                item.name.toLowerCase().includes(searchName) ||
                searchName.includes(item.name.toLowerCase()))
          );

        const qty = Math.max(1, Number(args.quantity ?? 1));

        if (!matched) {
          return NextResponse.json({
            reply:
              "I couldn't match that exact item in our live catalog. Ask me what gadgets we have in stock and I'll show you the options!",
            action: null,
          });
        }

        if (!matched.in_stock) {
          return NextResponse.json({
            reply: `${matched.name} is currently out of stock. Want to see other options in our store?`,
            action: null,
          });
        }

        // Pick a smart in-stock upsell not already in the cart
        const inCartIds = new Set([
          matched.id,
          ...currentCart.map((c) => c.id),
        ]);
        const upsellCandidate = catalog.find(
          (item) => item.in_stock && !inCartIds.has(item.id)
        );

        const upsellHint = upsellCandidate
          ? ` Need a ${upsellCandidate.name} (₦${upsellCandidate.price_ngn.toLocaleString("en-NG")}) to go with it?`
          : "";

        return NextResponse.json({
          reply: `Added ${qty}x ${matched.name} to your bag.${upsellHint}`,
          action: {
            type: "ADD_TO_CART",
            product: {
              id: matched.id,
              name: matched.name,
              price: matched.price_ngn,
              image: matched.image,
            },
            quantity: qty,
            upsell: upsellCandidate
              ? {
                  id: upsellCandidate.id,
                  name: upsellCandidate.name,
                  price: upsellCandidate.price_ngn,
                  image: upsellCandidate.image,
                }
              : null,
          },
        });
      }

      // 7. Handle Tool Call: MANAGE CART (REMOVE / SET QUANTITY / CLEAR)
      if (call.name === "manage_cart") {
        const args = (call.args ?? {}) as {
          operation?: "remove" | "set_quantity" | "clear";
          product_id?: string;
          product_name?: string;
          quantity?: number;
        };

        const operation = args.operation ?? "remove";

        if (operation === "clear") {
          if (currentCart.length === 0) {
            return NextResponse.json({
              reply: "Your shopping bag is already empty.",
              action: null,
            });
          }

          return NextResponse.json({
            reply: "Cleared everything from your shopping bag.",
            action: {
              type: "MANAGE_CART",
              operation: "clear",
            },
          });
        }

        if (currentCart.length === 0) {
          return NextResponse.json({
            reply:
              "Your shopping bag is currently empty—nothing to update yet!",
            action: null,
          });
        }

        const searchName = (args.product_name ?? "").trim().toLowerCase();
        const cartMatch =
          currentCart.find(
            (item) =>
              item.id === args.product_id ||
              item.slug === args.product_id ||
              item.db_id === args.product_id ||
              item.sku === args.product_id ||
              item.raw_cart_id === args.product_id
          ) ||
          currentCart.find(
            (item) =>
              searchName &&
              (item.name.toLowerCase() === searchName ||
                item.name.toLowerCase().includes(searchName) ||
                searchName.includes(item.name.toLowerCase()))
          );

        if (!cartMatch) {
          const names = currentCart.map((c) => c.name).join(", ");
          return NextResponse.json({
            reply: `I couldn't find that item in your bag. Right now you have: ${names}.`,
            action: null,
          });
        }

        const nextQty = Number(args.quantity ?? 0);

        if (operation === "remove" || nextQty <= 0) {
          return NextResponse.json({
            reply: `Removed ${cartMatch.name} from your bag.`,
            action: {
              type: "MANAGE_CART",
              operation: "remove",
              product: {
                id: cartMatch.raw_cart_id,
                canonical_id: cartMatch.id,
                name: cartMatch.name,
                price: cartMatch.unit_price_ngn,
                image: cartMatch.image,
              },
              quantity: 0,
            },
          });
        }

        const cleanQty = Math.max(1, Math.round(nextQty));
        return NextResponse.json({
          reply: `Updated ${cartMatch.name} in your bag to ${cleanQty}x.`,
          action: {
            type: "MANAGE_CART",
            operation: "set_quantity",
            product: {
              id: cartMatch.raw_cart_id,
              canonical_id: cartMatch.id,
              name: cartMatch.name,
              price: cartMatch.unit_price_ngn,
              image: cartMatch.image,
            },
            quantity: cleanQty,
          },
        });
      }

      // 8. Handle Tool Call: TRACK ORDER
      if (call.name === "track_order") {
        const args = (call.args ?? {}) as {
          order_number?: string;
          email?: string;
        };

        const { data: trackData, error: trackError } = await supabase.rpc(
          "track_karki_order",
          {
            p_order_number: (args.order_number ?? "").trim().toUpperCase(),
            p_email: (args.email ?? "").trim().toLowerCase(),
          }
        );

        if (trackError || !trackData?.success) {
          return NextResponse.json({
            reply:
              "I couldn't find an order matching that reference number and email. Double-check both and try again.",
            action: null,
          });
        }

        const order = trackData.order;
        const quote = trackData.latest_quote;

        return NextResponse.json({
          reply: `Here's the latest update on order ${order.order_number}:`,
          action: {
            type: "ORDER_STATUS",
            order: {
              order_number: order.order_number,
              order_status: order.order_status,
              payment_status: order.payment_status ?? "unpaid",
              delivery_method: order.delivery_method,
              total_amount: Number(order.total_amount ?? order.subtotal ?? 0),
              delivery_fee: Number(
                order.delivery_fee ?? quote?.delivery_fee ?? 0
              ),
              courier_name: quote?.courier_name ?? null,
            },
          },
        });
      }
    }

    return NextResponse.json({
      reply:
        response.text ||
        "How can I help you find the right gear in KARKI today?",
      action: null,
    });
  } catch (error) {
    console.error("Store AI error:", error);
    return NextResponse.json(
      { error: "Karky hit a quick snag. Please try again." },
      { status: 500 }
    );
  }
}