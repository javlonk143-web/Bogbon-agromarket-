// api/admin/_orders.js
// Bogbon Admin — Buyurtmalar boshqaruvi, tafsilotlar, holatlar tarixi, ombor va to'lovlar API (ESM)

import { getSupabaseServerConfig, verifyAdminRequest, writeAuditLog } from "./_auth.js";
import { handleMyOrders } from "../../lib/orders/my-orders.js";

const VALID_STATUSES = ["new", "confirmed", "processing", "shipped", "delivered", "cancelled"];
const VALID_PAYMENT_STATUSES = ["pending", "paid", "failed", "refunded"];
const VALID_PAYMENT_METHODS = ["cash", "card", "click", "payme", "transfer"];

function normalizeStatus(raw) {
  const s = String(raw || "new").trim().toLowerCase();
  if (s === "yangi" || s === "") return "new";
  if (s === "tasdiqlangan") return "confirmed";
  if (s === "tayyorlanmoqda" || s === "jarayonda") return "processing";
  if (s === "yetkazib berilmoqda" || s === "yolda") return "shipped";
  if (s === "yetkazib berildi" || s === "yakunlangan") return "delivered";
  if (s === "bekor qilingan" || s === "bekor qilindi") return "cancelled";
  return VALID_STATUSES.includes(s) ? s : "new";
}

function normalizePaymentStatus(raw) {
  const s = String(raw || "pending").trim().toLowerCase();
  if (s === "unpaid" || s === "kutilmoqda" || s === "") return "pending";
  if (s === "tolangan") return "paid";
  if (s === "muvaffaqiyatsiz") return "failed";
  if (s === "qaytarilgan") return "refunded";
  return VALID_PAYMENT_STATUSES.includes(s) ? s : "pending";
}

function normalizeText(val) {
  return String(val ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function escapeHtml(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function safeParseBody(rawBody) {
  if (typeof rawBody === "string") {
    try {
      const parsed = JSON.parse(rawBody);
      return typeof parsed === "object" && parsed !== null ? parsed : {};
    } catch (_) {
      return {};
    }
  }
  return typeof rawBody === "object" && rawBody !== null ? rawBody : {};
}

async function fetchAllRows(supabaseUrl, headers, pathWithQuery) {
  const pageSize = 1000;
  let offset = 0;
  let all = [];
  const sep = pathWithQuery.includes("?") ? "&" : "?";

  while (true) {
    const res = await fetch(
      `${supabaseUrl}/rest/v1/${pathWithQuery}${sep}limit=${pageSize}&offset=${offset}`,
      { headers }
    );
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(errText || `Ma'lumotni o‘qishda xatolik (${res.status})`);
    }
    const chunk = await res.json();
    if (!Array.isArray(chunk) || chunk.length === 0) break;
    all = all.concat(chunk);
    if (chunk.length < pageSize) break;
    offset += pageSize;
  }
  return all;
}

async function parseError(res, fallback) {
  try {
    const data = await res.json();
    return data?.message || data?.error || data?.details || fallback;
  } catch (_) {
    return fallback;
  }
}

export default async function handler(req, res) {
  const body = safeParseBody(req.body);

  if (req.method === "GET" && req.query?.scope === "my") {
    return handleMyOrders(req, res);
  }

  // Mijoz saytdan buyurtma berganda Telegramga yuborish (admin login talab qilmaydi, bazadagi buyurtmani tekshiradi)
  if (req.method === "POST" && body.action === "notify_telegram") {
    let claimFilter = "";
    let telegramSent = false;
    try {
      const botToken = String(process.env.TELEGRAM_BOT_TOKEN || "").trim();
      let chatId = String(process.env.TELEGRAM_CHAT_ID || process.env.TELEGRAM_ADMIN_ID || "").trim();
      const { supabaseUrl, serviceRoleKey } = getSupabaseServerConfig();
      if (!supabaseUrl || !serviceRoleKey) {
        return res.status(503).json({ ok: false, error: "Serverda Supabase muhit o'zgaruvchilari sozlanmagan." });
      }
      if (!botToken) {
        return res.status(503).json({ ok: false, error: "TELEGRAM_BOT_TOKEN sozlanmagan." });
      }
      if (!chatId) {
        const settingsRes = await fetch(`${supabaseUrl}/rest/v1/system_settings?id=eq.1&select=telegram_chat_id&limit=1`, {
          headers: { apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}` },
        });
        if (settingsRes.ok) {
          const settingsRows = await settingsRes.json().catch(() => []);
          chatId = String(settingsRows?.[0]?.telegram_chat_id || "").split(",")[0].trim();
        }
      }
      if (!chatId) {
        return res.status(503).json({ ok: false, error: "Telegram Chat ID admin sozlamalarida yoki TELEGRAM_CHAT_ID muhitida kiritilmagan." });
      }

      const authHeader = req.headers.authorization || "";
      const accessToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
      if (!accessToken) {
        return res.status(401).json({ ok: false, error: "Buyurtmani tasdiqlash uchun akkauntga kiring." });
      }

      const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
        headers: { apikey: serviceRoleKey, Authorization: `Bearer ${accessToken}` },
      });
      if (!userRes.ok) {
        return res.status(401).json({ ok: false, error: "Akkaunt sessiyasi tugagan. Qayta kiring." });
      }
      const authUser = await userRes.json();

      const rawOrderId = body.order_id;
      const orderId =
        rawOrderId !== undefined && rawOrderId !== null ? String(rawOrderId).trim() : "";

      if (!orderId || orderId.length > 128) {
        return res.status(400).json({ ok: false, error: "order_id yuborilmadi." });
      }

      const srvHeaders = {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        "Content-Type": "application/json",
      };

      const ordRes = await fetch(
        `${supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}&user_id=eq.${encodeURIComponent(authUser.id)}&select=*&limit=1`,
        { headers: srvHeaders }
      );

      if (!ordRes.ok) {
        const errText = await ordRes.text().catch(() => "");
        return res.status(500).json({
          ok: false,
          error: `Buyurtmani bazadan o‘qib bo‘lmadi (${ordRes.status}): ${errText.slice(0, 160)}`,
        });
      }

      const ordRows = await ordRes.json();
      const ord = Array.isArray(ordRows) ? ordRows[0] : null;
      if (!ord) {
        return res.status(404).json({ ok: false, error: "Buyurtma topilmadi." });
      }

      if (ord.telegram_notified_at) {
        return res.status(409).json({ ok: false, error: "Bu buyurtma Telegramga avval yuborilgan." });
      }

      const existingClaim = ord.telegram_notification_claimed_at;
      const existingClaimTime = existingClaim ? Date.parse(existingClaim) : NaN;
      if (Number.isFinite(existingClaimTime) && Date.now() - existingClaimTime < 10 * 60 * 1000) {
        return res.status(409).json({ ok: false, error: "Telegram xabari yuborilmoqda. Birozdan keyin qayta tekshiring." });
      }

      const claimedAt = new Date().toISOString();
      const claimPredicate = existingClaim
        ? `telegram_notification_claimed_at=eq.${encodeURIComponent(existingClaim)}`
        : "telegram_notification_claimed_at=is.null";
      const claimRes = await fetch(
        `${supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}&user_id=eq.${encodeURIComponent(authUser.id)}&telegram_notified_at=is.null&${claimPredicate}`,
        {
          method: "PATCH",
          headers: { ...srvHeaders, Prefer: "return=representation" },
          body: JSON.stringify({ telegram_notification_claimed_at: claimedAt }),
        }
      );
      if (!claimRes.ok) {
        return res.status(503).json({
          ok: false,
          error: "Telegram xabari uchun Supabase migrationni qo‘llang va qayta urinib ko‘ring.",
        });
      }
      const claimedRows = await claimRes.json().catch(() => []);
      if (!Array.isArray(claimedRows) || claimedRows.length === 0) {
        return res.status(409).json({ ok: false, error: "Bu buyurtma Telegramga avval yuborilgan." });
      }
      claimFilter = `id=eq.${encodeURIComponent(orderId)}&user_id=eq.${encodeURIComponent(authUser.id)}&telegram_notification_claimed_at=eq.${encodeURIComponent(claimedAt)}`;

      let itemsList = [];
      if (Array.isArray(ord.items)) {
        itemsList = ord.items;
      } else if (typeof ord.items === "string") {
        try {
          const parsedItems = JSON.parse(ord.items);
          if (Array.isArray(parsedItems)) itemsList = parsedItems;
        } catch (_) {}
      }

      // Agar orders.items bo'sh bo'lsa, order_items jadvalidan o'qib ko'rish
      if (itemsList.length === 0) {
        const itemsRes = await fetch(
          `${supabaseUrl}/rest/v1/order_items?order_id=eq.${encodeURIComponent(orderId)}&select=product_name,quantity,unit,unit_price&order=id.asc`,
          { headers: srvHeaders }
        );
        if (itemsRes.ok) {
          const dbItems = await itemsRes.json();
          if (Array.isArray(dbItems) && dbItems.length > 0) {
            itemsList = dbItems.map((row) => ({
              name: row.product_name || "Mahsulot",
              quantity: row.quantity,
              unit: row.unit,
              price: row.unit_price,
            }));
          }
        }
      }

      const lines = itemsList
        .map((it, idx) => {
          const itemName = escapeHtml(it.name || it.product_name || "Mahsulot");
          const qtyVal = Number(it.quantity ?? it.qty ?? 1);
          const qty = Number.isFinite(qtyVal) && qtyVal > 0 ? qtyVal : 1;
          const unitPriceVal = Number(it.price ?? it.priceNum ?? it.unit_price ?? 0);
          const unitPrice = Number.isFinite(unitPriceVal) && unitPriceVal > 0 ? unitPriceVal : 0;
          const unitLabel = escapeHtml(it.unit || "dona");

          if (unitPrice > 0) {
            return `${idx + 1}. ${itemName} — ${qty} x ${unitPrice.toLocaleString("ru-RU")} so‘m`;
          }
          return `${idx + 1}. ${itemName} — ${qty} ${unitLabel} (Narxi kelishiladi)`;
        })
        .join("\n");

      const totalVal = Number(ord.total_amount || 0);
      const totalLabel =
        Number.isFinite(totalVal) && totalVal > 0
          ? `${totalVal.toLocaleString("ru-RU")} so‘m`
          : "Kelishiladi";

      const orderLabel = escapeHtml(ord.order_number || `#${ord.id}`);
      const customerName = escapeHtml(ord.customer_name || "Ko‘rsatilmagan");
      const customerPhone = escapeHtml(ord.customer_phone || "—");
      const address = escapeHtml(ord.shipping_address || ord.delivery_address || ord.region || "Ko‘rsatilmagan");

      const text = [
        `🛒 <b>Yangi buyurtma: ${orderLabel}</b>`,
        `👤 Mijoz: ${customerName}`,
        `📞 Telefon: ${customerPhone}`,
        `📍 Manzil: ${address}`,
        ``,
        `📦 <b>Mahsulotlar:</b>`,
        lines || "—",
        ``,
        `💰 <b>Jami summa:</b> ${totalLabel}`,
      ].join("\n");

      const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: "HTML",
        }),
      });

      const tgData = await tgRes.json().catch(() => ({}));
      if (!tgRes.ok || !tgData?.ok) {
        if (claimFilter) {
          await fetch(`${supabaseUrl}/rest/v1/orders?${claimFilter}`, {
            method: "PATCH",
            headers: srvHeaders,
            body: JSON.stringify({ telegram_notification_claimed_at: null }),
          }).catch(() => {});
          claimFilter = "";
        }
        return res.status(502).json({
          ok: false,
          error: tgData?.description || `Telegram API xatosi (${tgRes.status})`,
          telegram: tgData,
        });
      }

      telegramSent = true;
      await fetch(`${supabaseUrl}/rest/v1/orders?${claimFilter}`, {
        method: "PATCH",
        headers: srvHeaders,
        body: JSON.stringify({ telegram_notified_at: new Date().toISOString(), telegram_notification_claimed_at: null }),
      }).catch((err) => console.error("Telegram xabari yuborildi, lekin Supabase holatini saqlab bo‘lmadi:", err));
      return res.status(200).json({ ok: true, telegram: tgData });
    } catch (err) {
      if (claimFilter && !telegramSent) {
        const { supabaseUrl, serviceRoleKey } = getSupabaseServerConfig();
        if (supabaseUrl && serviceRoleKey) {
          await fetch(`${supabaseUrl}/rest/v1/orders?${claimFilter}`, {
            method: "PATCH",
            headers: getAdminHeaders(serviceRoleKey),
            body: JSON.stringify({ telegram_notification_claimed_at: null }),
          }).catch(() => {});
        }
      }
      return res.status(500).json({
        ok: false,
        error: String(err?.message || "Telegram xabar yuborishda server xatosi."),
      });
    }
  }

  const isWrite = req.method !== "GET";
  const auth = await verifyAdminRequest(req, {
    requireWrite: isWrite,
    permission: isWrite ? "orders.write" : "orders.read",
  });

  if (!auth.ok) {
    return res.status(auth.status).json({ ok: false, code: auth.code, error: auth.error });
  }

  const { supabaseUrl, headers, user } = auth;

  try {
    // 1. GET — BITTA BUYURTMA TAFSILOTLARI YOKI RO'YXAT
    if (req.method === "GET") {
      const {
        id = "",
        q = "",
        status = "all",
        paymentStatus = "all",
        dateFrom = "",
        dateTo = "",
        page = "1",
        pageSize = "12",
      } = req.query || {};

      // A. Bitta buyurtmaning to'liq tafsilotlari
      if (id) {
        const [orderRes, itemsRes, historyRes, paymentsRes] = await Promise.all([
          fetch(`${supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(id)}&select=*&limit=1`, { headers }),
          fetch(`${supabaseUrl}/rest/v1/order_items?order_id=eq.${encodeURIComponent(id)}&select=*&order=id.asc`, { headers }),
          fetch(`${supabaseUrl}/rest/v1/order_status_history?order_id=eq.${encodeURIComponent(id)}&select=*&order=created_at.asc`, { headers }),
          fetch(`${supabaseUrl}/rest/v1/payments?order_id=eq.${encodeURIComponent(id)}&select=*&order=created_at.desc`, { headers }),
        ]);

        const orderRows = orderRes.ok ? await orderRes.json() : [];
        const order = Array.isArray(orderRows) ? orderRows[0] : null;
        if (!order) {
          return res.status(404).json({ ok: false, error: "Buyurtma topilmadi." });
        }

        const rawItems = itemsRes.ok ? await itemsRes.json() : [];
        const history = historyRes.ok ? await historyRes.json() : [];
        const payments = paymentsRes.ok ? await paymentsRes.json() : [];

        // Mahsulot rasmlari va joriy ombor qoldig'ini bog'lash
        const productIds = [...new Set(rawItems.map((i) => i.product_id).filter(Boolean))];
        let productMap = new Map();
        if (productIds.length > 0) {
          const inList = productIds.map((pid) => `"${String(pid).replace(/"/g, "")}"`).join(",");
          const prodRes = await fetch(
            `${supabaseUrl}/rest/v1/products?id=in.(${encodeURIComponent(inList)})&select=id,image_url,stock_quantity,unit,sku`,
            { headers }
          );
          if (prodRes.ok) {
            const prods = await prodRes.json();
            productMap = new Map(prods.map((p) => [String(p.id), p]));
          }
        }

        // Agar legacy buyurtmada order_items bo'sh bo'lsa, JSONB items'dan o'qish
        let items = rawItems;
        if ((!items || items.length === 0) && Array.isArray(order.items)) {
          items = order.items.map((el, idx) => ({
            id: `legacy-${idx}`,
            order_id: order.id,
            product_id: el.product_id || el.id || null,
            product_name: el.name || "Mahsulot",
            sku: el.sku || null,
            quantity: Number(el.quantity || el.qty || 1),
            unit: el.unit || "dona",
            unit_price: Number(el.price || 0),
            total_price: Number(el.quantity || el.qty || 1) * Number(el.price || 0),
          }));
        }

        const enrichedItems = items.map((it) => {
          const prod = it.product_id ? productMap.get(String(it.product_id)) : null;
          return {
            ...it,
            image_url: prod?.image_url || null,
            current_stock: prod ? prod.stock_quantity : null,
            sku: it.sku || prod?.sku || "—",
          };
        });

        let customer = null;
        if (order.customer_id) {
          const custRes = await fetch(
            `${supabaseUrl}/rest/v1/customers?id=eq.${encodeURIComponent(order.customer_id)}&select=*&limit=1`,
            { headers }
          );
          if (custRes.ok) {
            const cRows = await custRes.json();
            customer = Array.isArray(cRows) ? cRows[0] : null;
          }
        }

        const subtotal = Number(order.subtotal || 0) || enrichedItems.reduce((s, x) => s + Number(x.total_price || 0), 0);
        const discountAmount = Number(order.discount_amount || 0);
        const deliveryAmount = Number(order.delivery_amount || 0);
        const totalAmount = Number(order.total_amount || Math.max(subtotal - discountAmount + deliveryAmount, 0));

        return res.status(200).json({
          ok: true,
          data: {
            order: {
              ...order,
              order_number: order.order_number || `BGB-${String(order.id).padStart(5, "0")}`,
              status: normalizeStatus(order.status),
              payment_status: normalizePaymentStatus(order.payment_status),
              subtotal,
              discount_amount: discountAmount,
              delivery_amount: deliveryAmount,
              total_amount: totalAmount,
              shipping_address: order.shipping_address || order.delivery_address || order.region || "Ko‘rsatilmagan",
              customer_note: order.customer_note || order.notes || "",
            },
            customer,
            items: enrichedItems,
            history,
            payments,
          },
        });
      }

      // B. Buyurtmalar ro'yxati va statistikasi
      const [allOrdersRaw, allOrderItems] = await Promise.all([
        fetchAllRows(supabaseUrl, headers, "orders?select=*&order=created_at.desc"),
        fetchAllRows(supabaseUrl, headers, "order_items?select=order_id,quantity"),
      ]);

      const itemsCountMap = new Map();
      for (const it of allOrderItems) {
        const oid = String(it.order_id);
        itemsCountMap.set(oid, (itemsCountMap.get(oid) || 0) + 1);
      }

      const normalized = allOrdersRaw.map((o) => {
        const normStatus = normalizeStatus(o.status);
        const normPayStatus = normalizePaymentStatus(o.payment_status);
        const fallbackJsonCount = Array.isArray(o.items) ? o.items.length : 0;
        const itemsCount = itemsCountMap.get(String(o.id)) || fallbackJsonCount;

        return {
          ...o,
          order_number: o.order_number || `BGB-${String(o.id).padStart(5, "0")}`,
          status: normStatus,
          payment_status: normPayStatus,
          items_count: itemsCount,
          shipping_address: o.shipping_address || o.delivery_address || o.region || "",
        };
      });

      // Yuqori statistik kartalar (barcha buyurtmalar kesimida)
      const stats = {
        total: normalized.length,
        new: normalized.filter((o) => o.status === "new").length,
        confirmed: normalized.filter((o) => o.status === "confirmed").length,
        processing: normalized.filter((o) => o.status === "processing").length,
        shipped: normalized.filter((o) => o.status === "shipped").length,
        delivered: normalized.filter((o) => o.status === "delivered").length,
        cancelled: normalized.filter((o) => o.status === "cancelled").length,
      };

      const normQ = normalizeText(q);
      const fromTs = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
      const toTs = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : null;

      const filtered = normalized.filter((o) => {
        if (normQ) {
          const digitsQ = normQ.replace(/\D/g, "");
          const phoneDigits = String(o.customer_phone || "").replace(/\D/g, "");
          const hay = normalizeText(`${o.order_number} ${o.id} ${o.customer_name || ""} ${o.customer_phone || ""}`);
          const matchesText = hay.includes(normQ);
          const matchesPhone = digitsQ.length >= 3 && phoneDigits.includes(digitsQ);
          if (!matchesText && !matchesPhone) return false;
        }

        if (status && status !== "all" && o.status !== status) {
          return false;
        }

        if (paymentStatus && paymentStatus !== "all" && o.payment_status !== paymentStatus) {
          return false;
        }

        if (fromTs && !Number.isNaN(fromTs)) {
          const createdTs = new Date(o.created_at || 0).getTime();
          if (createdTs < fromTs) return false;
        }

        if (toTs && !Number.isNaN(toTs)) {
          const createdTs = new Date(o.created_at || 0).getTime();
          if (createdTs > toTs) return false;
        }

        return true;
      });

      const safePageSize = Math.min(Math.max(parseInt(pageSize, 10) || 12, 1), 100);
      const totalItems = filtered.length;
      const totalPages = Math.max(Math.ceil(totalItems / safePageSize), 1);
      const safePage = Math.min(Math.max(parseInt(page, 10) || 1, 1), totalPages);
      const startIdx = (safePage - 1) * safePageSize;
      const items = filtered.slice(startIdx, startIdx + safePageSize);

      return res.status(200).json({
        ok: true,
        data: {
          items,
          stats,
          pagination: {
            page: safePage,
            pageSize: safePageSize,
            totalItems,
            totalPages,
          },
        },
      });
    }

    // 2. POST / PATCH — BUYURTMA HOLATI, TO'LOV, IZOH VA YANGI BUYURTMA YARATISH
    if (req.method === "POST" || req.method === "PATCH") {
      const action = String(body.action || "transition_status").trim();

      // A. Buyurtma holatini atomar RPC orqali o'zgartirish (ombor integratsiyasi bilan)
      if (action === "transition_status") {
        const orderId = Number(body.order_id || body.id);
        const newStatus = normalizeStatus(body.new_status || body.status);
        const note = String(body.note || "").trim() || null;
        const cancellationReason = String(body.cancellation_reason || "").trim() || null;

        if (!orderId || Number.isNaN(orderId)) {
          return res.status(400).json({ ok: false, error: "Buyurtma ID noto‘g‘ri." });
        }

        if (newStatus === "cancelled" && !cancellationReason && !note) {
          return res.status(400).json({
            ok: false,
            error: "Buyurtmani bekor qilish uchun sabab kiritilishi shart.",
          });
        }

        const rpcRes = await fetch(`${supabaseUrl}/rest/v1/rpc/rpc_transition_order_status`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            p_order_id: orderId,
            p_new_status: newStatus,
            p_note: note,
            p_cancellation_reason: cancellationReason,
            p_admin_id: user.id,
            p_admin_email: user.email || null,
          }),
        });

        if (!rpcRes.ok) {
          const msg = await parseError(rpcRes, "Buyurtma holatini o‘zgartirishda xatolik.");
          return res.status(400).json({ ok: false, error: msg });
        }

        const rpcData = await rpcRes.json();

        await writeAuditLog(auth, {
          action: "update_order_status",
          entityType: "order",
          entityId: orderId,
          details: {
            old_status: rpcData?.old_status,
            new_status: newStatus,
            inventory_deducted: rpcData?.inventory_deducted,
            reason: cancellationReason || note,
          },
        });

        return res.status(200).json({ ok: true, data: rpcData });
      }

      // B. To'lov holatini alohida boshqarish (payments jadvali + orders.payment_status)
      if (action === "update_payment") {
        const orderId = Number(body.order_id || body.id);
        const paymentStatus = String(body.payment_status || "").trim().toLowerCase();
        const paymentMethod = String(body.payment_method || "cash").trim().toLowerCase();
        const transactionRef = String(body.transaction_ref || "").trim() || null;
        const notes = String(body.notes || "").trim() || null;

        if (!orderId || !VALID_PAYMENT_STATUSES.includes(paymentStatus)) {
          return res.status(400).json({ ok: false, error: "To‘lov holati noto‘g‘ri." });
        }

        const methodSafe = VALID_PAYMENT_METHODS.includes(paymentMethod) ? paymentMethod : "cash";

        const ordRes = await fetch(
          `${supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}&select=id,customer_id,total_amount,payment_status&limit=1`,
          { headers }
        );
        const ordRows = ordRes.ok ? await ordRes.json() : [];
        const order = Array.isArray(ordRows) ? ordRows[0] : null;
        if (!order) {
          return res.status(404).json({ ok: false, error: "Buyurtma topilmadi." });
        }

        const updRes = await fetch(
          `${supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}`,
          {
            method: "PATCH",
            headers,
            body: JSON.stringify({
              payment_status: paymentStatus,
              payment_method: methodSafe,
              updated_at: new Date().toISOString(),
            }),
          }
        );

        if (!updRes.ok) {
          const msg = await parseError(updRes, "To‘lov holatini saqlashda xatolik.");
          return res.status(400).json({ ok: false, error: msg });
        }

        await fetch(`${supabaseUrl}/rest/v1/payments`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            order_id: orderId,
            customer_id: order.customer_id || null,
            amount: Number(order.total_amount || 0),
            method: methodSafe,
            status: paymentStatus,
            transaction_ref: transactionRef,
            notes: notes || `Admin tomonidan to‘lov holati '${paymentStatus}' ga o‘zgartirildi`,
            recorded_by: user.id,
          }),
        });

        await writeAuditLog(auth, {
          action: "update_order_payment",
          entityType: "order",
          entityId: orderId,
          details: { payment_status: paymentStatus, method: methodSafe, transaction_ref: transactionRef },
        });

        return res.status(200).json({
          ok: true,
          data: { order_id: orderId, payment_status: paymentStatus, payment_method: methodSafe },
        });
      }

      // C. Admin ichki izohi yoki manzilni yangilash
      if (action === "update_note") {
        const orderId = Number(body.order_id || body.id);
        if (!orderId) {
          return res.status(400).json({ ok: false, error: "Buyurtma ID ko‘rsatilmagan." });
        }

        const patch = {
          updated_at: new Date().toISOString(),
        };
        if (body.admin_note !== undefined) {
          patch.admin_note = String(body.admin_note || "").trim() || null;
        }
        if (body.shipping_address !== undefined) {
          patch.shipping_address = String(body.shipping_address || "").trim() || null;
        }

        const updRes = await fetch(
          `${supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}`,
          {
            method: "PATCH",
            headers,
            body: JSON.stringify(patch),
          }
        );

        if (!updRes.ok) {
          const msg = await parseError(updRes, "Izohni saqlashda xatolik.");
          return res.status(400).json({ ok: false, error: msg });
        }

        await writeAuditLog(auth, {
          action: "update_order_note",
          entityType: "order",
          entityId: orderId,
          details: patch,
        });

        return res.status(200).json({ ok: true, data: { updated: true } });
      }

      // D. Qo'lda (telefon orqali) yangi buyurtma yaratish — narxlar bazadan qayta hisoblanadi
      if (action === "create_order") {
        const customerName = String(body.customer_name || "").trim();
        const customerPhone = String(body.customer_phone || "").trim();
        const shippingAddress = String(body.shipping_address || "").trim();
        const customerNote = String(body.customer_note || "").trim();
        const paymentMethod = VALID_PAYMENT_METHODS.includes(body.payment_method) ? body.payment_method : "cash";
        const discountAmount = Math.max(Number(body.discount_amount || 0), 0);
        const deliveryAmount = Math.max(Number(body.delivery_amount || 0), 0);
        const rawItems = Array.isArray(body.items) ? body.items : [];

        if (!customerPhone) {
          return res.status(400).json({ ok: false, error: "Mijoz telefon raqami majburiy." });
        }
        if (rawItems.length === 0) {
          return res.status(400).json({ ok: false, error: "Kamida bitta mahsulot tanlang." });
        }

        // Server tomonida mahsulotlarning haqiqiy narxi va qoldig'ini tekshirish
        const verifiedItems = [];
        let subtotal = 0;

        for (const row of rawItems) {
          const pid = String(row.product_id || "").trim();
          const qty = Number(row.quantity || 0);
          if (!pid || qty <= 0) continue;

          const pRes = await fetch(
            `${supabaseUrl}/rest/v1/products?id=eq.${encodeURIComponent(pid)}&select=id,name,sku,price,discount_price,stock_quantity,unit&limit=1`,
            { headers }
          );
          const pRows = pRes.ok ? await pRes.json() : [];
          const prod = Array.isArray(pRows) ? pRows[0] : null;
          if (!prod) {
            return res.status(400).json({ ok: false, error: `Mahsulot topilmadi (${pid}).` });
          }

          const unitPrice =
            prod.discount_price !== null &&
            Number(prod.discount_price) > 0 &&
            Number(prod.discount_price) < Number(prod.price)
              ? Number(prod.discount_price)
              : Number(prod.price || 0);

          const lineTotal = Math.round(unitPrice * qty * 100) / 100;
          subtotal += lineTotal;

          verifiedItems.push({
            product_id: prod.id,
            name: prod.name,
            sku: prod.sku || null,
            quantity: qty,
            unit: prod.unit || "dona",
            price: unitPrice,
            total_price: lineTotal,
          });
        }

        if (verifiedItems.length === 0) {
          return res.status(400).json({ ok: false, error: "Yaroqli mahsulotlar kiritilmadi." });
        }

        const totalAmount = Math.max(subtotal - discountAmount + deliveryAmount, 0);

        const createRes = await fetch(`${supabaseUrl}/rest/v1/orders`, {
          method: "POST",
          headers: { ...headers, Prefer: "return=representation" },
          body: JSON.stringify({
            customer_name: customerName || null,
            customer_phone: customerPhone,
            shipping_address: shippingAddress || null,
            region: shippingAddress || null,
            customer_note: customerNote || null,
            notes: customerNote || null,
            payment_method: paymentMethod,
            payment_status: "pending",
            status: "new",
            subtotal,
            discount_amount: discountAmount,
            delivery_amount: deliveryAmount,
            total_amount: totalAmount,
            items: verifiedItems,
          }),
        });

        if (!createRes.ok) {
          const msg = await parseError(createRes, "Buyurtma yaratishda xatolik.");
          return res.status(400).json({ ok: false, error: msg });
        }

        const createdRows = await createRes.json();
        const created = Array.isArray(createdRows) ? createdRows[0] : createdRows;

        await writeAuditLog(auth, {
          action: "create_order",
          entityType: "order",
          entityId: created?.id,
          details: { order_number: created?.order_number, total_amount: totalAmount },
        });

        return res.status(201).json({ ok: true, data: created });
      }

      return res.status(400).json({ ok: false, error: "Noma'lum buyurtma amali." });
    }

    return res.status(405).json({ ok: false, error: "Ruxsat etilmagan metod." });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: String(err?.message || "Serverda ichki xatolik yuz berdi."),
    });
  }
}
