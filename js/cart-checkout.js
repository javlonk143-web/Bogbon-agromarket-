// js/cart-checkout.js
// Bogbon Agromarket — "Telegram orqali" (majburiy ism+telefon bilan buyurtma)
// va "Sayt orqali" (buyurtmani yubormasdan akkaunt savatchasini ochish)

(function () {
  const CART_KEYS = ["bogbon_cart_v2", "bogbon_cart", "cart", "bogbonCart"];

  function getSupabaseClient() {
    return (
      window.supabaseClient ||
      window.sb ||
      window._supabase ||
      (window.supabase && typeof window.supabase.from === "function" ? window.supabase : null)
    );
  }

  function parseUnitPrice(item) {
    const candidates = [item.discount_price, item.priceNum, item.price];
    for (const val of candidates) {
      if (val === null || val === undefined || val === "") continue;
      if (typeof val === "number") {
        if (Number.isFinite(val) && val > 0) return val;
        continue;
      }
      const cleaned = String(val).replace(/\s+/g, "").replace(/[^\d.]/g, "");
      const num = parseFloat(cleaned);
      if (Number.isFinite(num) && num > 0) return num;
    }
    return 0;
  }

  function getCartItems() {
    for (const key of CART_KEYS) {
      try {
        const parsed = JSON.parse(localStorage.getItem(key) || "[]");
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (_) {}
    }
    if (Array.isArray(window.cart) && window.cart.length > 0) return window.cart;
    if (Array.isArray(window.bogbonCart) && window.bogbonCart.length > 0) return window.bogbonCart;
    return [];
  }

  function ensureV2CartSynced(items) {
    try {
      const v2 = JSON.parse(localStorage.getItem("bogbon_cart_v2") || "[]");
      if (!Array.isArray(v2) || v2.length === 0) {
        localStorage.setItem("bogbon_cart_v2", JSON.stringify(items));
      }
    } catch (_) {
      try {
        localStorage.setItem("bogbon_cart_v2", JSON.stringify(items));
      } catch (__) {}
    }
  }

  function clearBogbonCart() {
    if (typeof window.clearCart === "function") {
      try {
        window.clearCart();
      } catch (_) {}
    }

    CART_KEYS.forEach((k) => {
      try {
        localStorage.removeItem(k);
      } catch (_) {}
    });

    if (Array.isArray(window.cart)) window.cart = [];
    if (Array.isArray(window.bogbonCart)) window.bogbonCart = [];
    if (typeof window.syncCartBadges === "function") window.syncCartBadges();
    if (typeof window.renderCartDrawer === "function") window.renderCartDrawer();
  }

  function setBtnLoading(mode, loading) {
    const btn = document.getElementById(mode === "telegram" ? "btnOrderTelegram" : "btnOrderSite");
    if (!btn) return;
    btn.disabled = loading;
    btn.style.opacity = loading ? "0.7" : "1";
    btn.style.pointerEvents = loading ? "none" : "";
  }

  window.handleBogbonCheckout = async function (mode = "telegram") {
    const items = getCartItems();

    if (items.length === 0) {
      alert("Savat bo‘sh. Avval mahsulot tanlang.");
      return;
    }

    const client = getSupabaseClient();

    // 1. "SAYT ORQALI" — buyurtmani HALI yubormaymiz, savatni saqlab akkaunt savatchasini ochamiz
    if (mode === "site") {
      ensureV2CartSynced(items);
      try {
        localStorage.removeItem("bogbon_pending_checkout");
        localStorage.setItem("bogbon_open_cart", "1");
      } catch (_) {}

      setBtnLoading("site", true);
      try {
        let user = null;
        if (client?.auth?.getSession) {
          const { data: sessionData } = await client.auth.getSession();
          user = sessionData?.session?.user || null;
        }

        if (client && !user) {
          window.location.href = "/account/login.html?redirect=/account/dashboard.html%23cart";
          return;
        }

        window.location.href = "/account/dashboard.html#cart";
        return;
      } catch (err) {
        console.error("Sayt orqali o‘tish xatosi:", err);
        window.location.href = "/account/dashboard.html#cart";
        return;
      } finally {
        setBtnLoading("site", false);
      }
    }

    // 2. "TELEGRAM ORQALI" — ism va telefon raqam majburiy
    const nameEl = document.getElementById("custName");
    const phoneEl = document.getElementById("custPhone");
    const addressEl = document.getElementById("custAddress");

    let name = nameEl ? nameEl.value.trim() : "";
    let phone = phoneEl ? phoneEl.value.trim() : "";
    const address = addressEl ? addressEl.value.trim() : "";

    if (!nameEl && !name) {
      const enteredName = prompt("Buyurtma uchun ismingizni kiriting:");
      if (enteredName === null) return;
      name = enteredName.trim();
    }
    if (!phoneEl && !phone) {
      const enteredPhone = prompt("Telefon raqamingizni kiriting (masalan: +998 90 123 45 67):");
      if (enteredPhone === null) return;
      phone = enteredPhone.trim();
    }

    if (!name && !phone) {
      alert("Buyurtma berish uchun ism va telefon raqamingizni kiriting.");
      nameEl?.focus();
      return;
    }

    if (!name || name.length < 2) {
      alert("Iltimos, ismingizni kiriting.");
      nameEl?.focus();
      return;
    }

    const phoneDigits = phone.replace(/\D/g, "");
    if (!phone || phoneDigits.length < 9) {
      alert("Iltimos, telefon raqamingizni to‘liq kiriting (masalan: +998 90 123 45 67).");
      phoneEl?.focus();
      return;
    }
    if (window.BogbonAuth?.normalizePhone) phone = window.BogbonAuth.normalizePhone(phone);

    if (!client) {
      alert("Tizim bilan aloqa (Supabase) topilmadi. Sahifani yangilab ko‘ring.");
      return;
    }

    setBtnLoading("telegram", true);
    try {
      let user = null;
      let accessToken = "";
      if (client.auth?.getSession) {
        const { data: sessionData } = await client.auth.getSession();
        user = sessionData?.session?.user || null;
        accessToken = sessionData?.session?.access_token || "";
      }

      if (!user?.id || !accessToken) {
        ensureV2CartSynced(items);
        try {
          localStorage.setItem("bogbon_pending_checkout", "1");
          localStorage.setItem("bogbon_open_cart", "1");
        } catch (_) {}
        window.location.href = "/account/login.html?redirect=/account/dashboard.html%23cart";
        return;
      }

      const normalizedItems = items.map((it) => {
        const qtyRaw = Number(it.qty ?? it.quantity ?? 1);
        const qty = Number.isFinite(qtyRaw) && qtyRaw > 0 ? qtyRaw : 1;
        const price = parseUnitPrice(it);
        return {
          product_id: it.product_id || it.id || null,
          name: it.name || it.product_name || "Mahsulot",
          quantity: qty,
          price,
          unit: it.unit || it.weight || "dona",
          total_price: qty * price,
          image_url: it.image_url || it.img || null,
        };
      });

      const totalAmount = normalizedItems.reduce((s, x) => s + x.total_price, 0);

      const { data: createdOrder, error } = await client
        .from("orders")
        .insert({
          user_id: user.id,
          customer_name: name,
          customer_phone: phone,
          shipping_address: address || null,
          region: address || null,
          status: "new",
          payment_status: "pending",
          payment_method: "cash",
          subtotal: totalAmount,
          total_amount: totalAmount,
          items: normalizedItems,
        })
        .select("id,order_number")
        .single();

      if (error || !createdOrder?.id) {
        console.error("Supabase order insert xatosi:", error);
        const errDetail = error?.message || "Buyurtmani bazaga saqlab bo‘lmadi.";
        throw new Error(error?.code ? `${errDetail} (${error.code})` : errDetail);
      }

      let tgRes = null;
      let tgJson = null;
      try {
        tgRes = await fetch("/api/admin/dashboard", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + accessToken,
          },
          body: JSON.stringify({
            action: "notify_telegram",
            order_id: createdOrder.id,
          }),
        });
        tgJson = await tgRes.json().catch(() => null);
      } catch (netErr) {
        console.error("Telegram API tarmoq xatosi:", netErr);
      }

      clearBogbonCart();
      if (nameEl) nameEl.value = "";
      if (phoneEl) phoneEl.value = "";
      if (addressEl) addressEl.value = "";

      if (tgRes?.ok && tgJson?.ok) {
        alert("Buyurtma " + (createdOrder.order_number || "") + " qabul qilindi, akkauntga saqlandi va Telegram botga yuborildi!");
      } else {
        const reason =
          tgJson?.error ||
          tgJson?.telegram?.description ||
          (tgRes ? `HTTP ${tgRes.status}` : "Server bilan aloqa uzildi");
        console.error("Telegram yuborish xatosi:", tgJson || tgRes);
        alert("Buyurtma bazaga saqlandi, lekin Telegramga yuborishda xatolik: " + reason);
      }
    } catch (err) {
      console.error("Checkout xatosi:", err);
      alert(err?.message || "Xatolik yuz berdi. Qayta urinib ko‘ring.");
    } finally {
      setBtnLoading("telegram", false);
    }
  };
})();
