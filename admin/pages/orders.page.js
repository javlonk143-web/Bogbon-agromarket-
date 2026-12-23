(function (global) {
  "use strict";

  global.BogbonAdmin = global.BogbonAdmin || {};
  global.BogbonAdmin.pages = global.BogbonAdmin.pages || {};

  const STATUS_META = {
    new: { label: "Yangi", bg: "#E3F4F6", color: "#004762", border: "#B6E4E5" },
    confirmed: { label: "Tasdiqlangan", bg: "#E6F4EA", color: "#00774A", border: "#B9E4C5" },
    processing: { label: "Tayyorlanmoqda", bg: "#fefce8", color: "#a16207", border: "#fde047" },
    shipped: { label: "Yetkazib berilmoqda", bg: "#F2E9DB", color: "#402022", border: "#D9C9B0" },
    delivered: { label: "Yetkazib berildi", bg: "#E6F4EA", color: "#144835", border: "#88D49E" },
    cancelled: { label: "Bekor qilindi", bg: "#fef2f2", color: "#b91c1c", border: "#fecaca" },
  };

  const PAYMENT_META = {
    pending: { label: "Kutilmoqda", bg: "#fffbeb", color: "#b45309", border: "#fde68a" },
    paid: { label: "To‘langan", bg: "#E6F4EA", color: "#00774A", border: "#B9E4C5" },
    failed: { label: "Muvaffaqiyatsiz", bg: "#fef2f2", color: "#b91c1c", border: "#fecaca" },
    refunded: { label: "Qaytarilgan", bg: "#F6EFE3", color: "#746767", border: "#DCCFBA" },
  };

  const PAYMENT_METHODS = {
    cash: "Naqd pul",
    card: "Karta (Terminal)",
    click: "Click",
    payme: "Payme",
    transfer: "Bank o‘tkazmasi",
  };

  // Mantiqiy ruxsat etilgan keyingi holatlar
  const NEXT_TRANSITIONS = {
    new: [
      { status: "confirmed", label: "Tasdiqlash (Ombordan yechish)", style: "primary" },
      { status: "cancelled", label: "Bekor qilish", style: "danger" },
    ],
    confirmed: [
      { status: "processing", label: "Tayyorlashga o‘tkazish", style: "primary" },
      { status: "cancelled", label: "Bekor qilish (Omborga qaytarish)", style: "danger" },
    ],
    processing: [
      { status: "shipped", label: "Yetkazib berishga chiqarish", style: "primary" },
      { status: "cancelled", label: "Bekor qilish (Omborga qaytarish)", style: "danger" },
    ],
    shipped: [
      { status: "delivered", label: "Yetkazib berildi deb yakunlash", style: "primary" },
      { status: "cancelled", label: "Bekor qilish (Omborga qaytarish)", style: "danger" },
    ],
    delivered: [],
    cancelled: [],
  };

  function escapeHtml(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatMoney(val) {
    const num = Number(val || 0);
    return `${num.toLocaleString("ru-RU")} so‘m`;
  }

  function formatDateTime(iso) {
    if (!iso) return "—";
    try {
      return new Date(iso).toLocaleString("uz-UZ", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch (_) {
      return "—";
    }
  }

  function renderBadge(metaMap, key) {
    const m = metaMap[key] || { label: key || "—", bg: "#F6EFE3", color: "#5A3E3F", border: "#EADFCD" };
    return `<span style="display:inline-flex;align-items:center;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700;background:${m.bg};color:${m.color};border:1px solid ${m.border};white-space:nowrap;">${escapeHtml(
      m.label
    )}</span>`;
  }

  class OrdersPage {
    constructor(options = {}) {
      this.container = options.container;
      this.navigate = options.navigate;
      this.state = {
        loading: true,
        detailLoading: false,
        actionBusy: false,
        error: null,
        notice: null,
        detailError: null,
        items: [],
        stats: { total: 0, new: 0, confirmed: 0, processing: 0, shipped: 0, delivered: 0, cancelled: 0 },
        pagination: { page: 1, pageSize: 12, totalItems: 0, totalPages: 1 },
        filters: {
          q: "",
          status: "all",
          paymentStatus: "all",
          dateFrom: "",
          dateTo: "",
          page: 1,
          pageSize: 12,
        },
        selectedOrderDetail: null, // { order, customer, items, history, payments }
        cancelModal: null, // { orderId, orderNumber }
        createModalOpen: false,
        catalogProducts: [],
        createForm: {
          customer_name: "",
          customer_phone: "",
          shipping_address: "",
          customer_note: "",
          payment_method: "cash",
          discount_amount: 0,
          delivery_amount: 0,
          items: [], // [{ product_id, name, price, stock_quantity, quantity }]
        },
      };
      this._searchTimer = null;
    }

    async mount() {
      await this.loadOrders();
    }

    async loadOrders() {
      this.state.loading = true;
      this.state.error = null;
      this.render();

      const res = await global.BogbonAdmin.ordersService.listOrders(this.state.filters);
      this.state.loading = false;

      if (!res.ok) {
        this.state.error = res.error;
      } else {
        this.state.items = res.data.items || [];
        this.state.stats = res.data.stats || this.state.stats;
        this.state.pagination = res.data.pagination || this.state.pagination;
      }
      this.render();
    }

    async openOrderDrawer(orderId) {
      this.state.detailLoading = true;
      this.state.detailError = null;
      this.state.selectedOrderDetail = { order: { id: orderId }, items: [], history: [], payments: [] };
      this.render();

      const res = await global.BogbonAdmin.ordersService.getOrderDetails(orderId);
      this.state.detailLoading = false;

      if (!res.ok) {
        this.state.detailError = res.error;
      } else {
        this.state.selectedOrderDetail = res.data;
      }
      this.render();
    }

    closeOrderDrawer() {
      this.state.selectedOrderDetail = null;
      this.state.detailError = null;
      this.render();
    }

    async handleStatusTransition(orderId, targetStatus, cancellationReason = "") {
      const noteInput = this.container?.querySelector("#ordStatusNoteInput");
      const note = noteInput ? noteInput.value.trim() : "";

      this.state.actionBusy = true;
      this.state.detailError = null;
      this.render();

      const res = await global.BogbonAdmin.ordersService.transitionStatus(orderId, targetStatus, {
        note,
        cancellationReason,
      });

      this.state.actionBusy = false;
      this.state.cancelModal = null;

      if (!res.ok) {
        this.state.detailError = res.error;
        this.render();
        return;
      }

      this.state.notice = `Buyurtma holati "${STATUS_META[targetStatus]?.label || targetStatus}" ga o‘zgartirildi.`;
      await Promise.all([this.loadOrders(), this.openOrderDrawer(orderId)]);
    }

    async handlePaymentSave(orderId) {
      const root = this.container;
      const paymentStatus = root?.querySelector("#ordPayStatusSelect")?.value || "pending";
      const paymentMethod = root?.querySelector("#ordPayMethodSelect")?.value || "cash";
      const transactionRef = root?.querySelector("#ordPayTxRefInput")?.value || "";

      this.state.actionBusy = true;
      this.state.detailError = null;
      this.render();

      const res = await global.BogbonAdmin.ordersService.updatePayment(orderId, {
        paymentStatus,
        paymentMethod,
        transactionRef,
      });

      this.state.actionBusy = false;

      if (!res.ok) {
        this.state.detailError = res.error;
        this.render();
        return;
      }

      this.state.notice = "To‘lov ma'lumotlari saqlandi.";
      await Promise.all([this.loadOrders(), this.openOrderDrawer(orderId)]);
    }

    async handleNoteSave(orderId) {
      const root = this.container;
      const adminNote = root?.querySelector("#ordAdminNoteInput")?.value ?? "";
      const shippingAddress = root?.querySelector("#ordShippingAddrInput")?.value ?? "";

      this.state.actionBusy = true;
      this.state.detailError = null;
      this.render();

      const res = await global.BogbonAdmin.ordersService.updateNote(orderId, {
        adminNote,
        shippingAddress,
      });

      this.state.actionBusy = false;

      if (!res.ok) {
        this.state.detailError = res.error;
        this.render();
        return;
      }

      this.state.notice = "Manzil va ichki izoh yangilandi.";
      await Promise.all([this.loadOrders(), this.openOrderDrawer(orderId)]);
    }

    async openCreateOrderModal() {
      this.state.createModalOpen = true;
      this.state.detailError = null;
      this.state.createForm = {
        customer_name: "",
        customer_phone: "",
        shipping_address: "",
        customer_note: "",
        payment_method: "cash",
        discount_amount: 0,
        delivery_amount: 0,
        items: [],
      };
      this.render();

      const res = await global.BogbonAdmin.ordersService.searchProductsForOrder("");
      if (res.ok) {
        this.state.catalogProducts = res.data.items || [];
        this.render();
      }
    }

    async handleCreateManualOrder(e) {
      e.preventDefault();
      const root = this.container;
      const cf = this.state.createForm;
      cf.customer_name = root?.querySelector("#newOrdCustName")?.value || "";
      cf.customer_phone = root?.querySelector("#newOrdCustPhone")?.value || "";
      cf.shipping_address = root?.querySelector("#newOrdAddress")?.value || "";
      cf.customer_note = root?.querySelector("#newOrdNote")?.value || "";
      cf.payment_method = root?.querySelector("#newOrdPayMethod")?.value || "cash";
      cf.discount_amount = Number(root?.querySelector("#newOrdDiscount")?.value || 0);
      cf.delivery_amount = Number(root?.querySelector("#newOrdDelivery")?.value || 0);

      if (!cf.customer_phone.trim()) {
        this.state.detailError = "Mijoz telefon raqamini kiriting.";
        this.render();
        return;
      }
      if (cf.items.length === 0) {
        this.state.detailError = "Buyurtmaga kamida 1 ta mahsulot qo‘shing.";
        this.render();
        return;
      }

      this.state.actionBusy = true;
      this.state.detailError = null;
      this.render();

      const res = await global.BogbonAdmin.ordersService.createManualOrder({
        customer_name: cf.customer_name,
        customer_phone: cf.customer_phone,
        shipping_address: cf.shipping_address,
        customer_note: cf.customer_note,
        payment_method: cf.payment_method,
        discount_amount: cf.discount_amount,
        delivery_amount: cf.delivery_amount,
        items: cf.items.map((it) => ({ product_id: it.product_id, quantity: it.quantity })),
      });

      this.state.actionBusy = false;

      if (!res.ok) {
        this.state.detailError = res.error;
        this.render();
        return;
      }

      this.state.createModalOpen = false;
      this.state.notice = "Yangi buyurtma yaratildi.";
      await this.loadOrders();
    }

    _renderStatCards() {
      const { stats, filters } = this.state;
      const cards = [
        { key: "all", label: "Jami buyurtmalar", count: stats.total, accent: "#402022" },
        { key: "new", label: "Yangi buyurtmalar", count: stats.new, accent: "#004762" },
        { key: "confirmed", label: "Tasdiqlangan", count: stats.confirmed, accent: "#00774A" },
        { key: "processing", label: "Jarayondagi", count: stats.processing, accent: "#a16207" },
        { key: "shipped", label: "Yo‘ldagi", count: stats.shipped, accent: "#746767" },
        { key: "delivered", label: "Yetkazilgan", count: stats.delivered, accent: "#144835" },
        { key: "cancelled", label: "Bekor qilingan", count: stats.cancelled, accent: "#b91c1c" },
      ];

      return `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px;margin-bottom:14px;">
          ${cards
            .map((c) => {
              const isSelected = filters.status === c.key;
              return `
                <button
                  type="button"
                  data-stat-status="${c.key}"
                  style="text-align:left;padding:14px 15px;border-radius:16px;background:#ffffff;border:1.5px solid ${
                    isSelected ? "#FF6800" : "#EADFCD"
                  };box-shadow:${
                isSelected ? "0 4px 12px rgba(22,163,74,0.12)" : "none"
              };cursor:pointer;transition:all 0.15s ease;"
                >
                  <div style="font-size:12px;font-weight:600;color:#746767;margin-bottom:6px;">${escapeHtml(c.label)}</div>
                  <div style="font-size:22px;font-weight:800;color:${c.accent};line-height:1.1;">${c.count}</div>
                </button>
              `;
            })
            .join("")}
        </div>
      `;
    }

    _renderDetailDrawer() {
      const detail = this.state.selectedOrderDetail;
      if (!detail) return "";

      const { order, items = [], history = [], payments = [] } = detail;
      const currentStatus = order?.status || "new";
      const transitions = NEXT_TRANSITIONS[currentStatus] || [];

      return `
        <div class="prd-modal-backdrop" id="ordDrawerBackdrop" style="justify-content:flex-end;padding:0;">
          <div style="width:100%;max-width:680px;height:100vh;overflow-y:auto;background:#ffffff;padding:24px;box-shadow:-12px 0 36px rgba(64, 32, 34,0.16);display:flex;flex-direction:column;gap:16px;">
            <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #EADFCD;padding-bottom:14px;">
              <div>
                <div style="display:flex;align-items:center;gap:10px;">
                  <h3 style="margin:0;font-size:19px;font-weight:800;color:#402022;">
                    Buyurtma ${escapeHtml(order.order_number || `#${order.id}`)}
                  </h3>
                  ${renderBadge(STATUS_META, currentStatus)}
                </div>
                <div style="font-size:12.5px;color:#746767;margin-top:4px;">
                  Yaratilgan vaqt: ${formatDateTime(order.created_at)}
                </div>
              </div>
              <button id="ordCloseDrawerBtn" type="button" class="prd-btn">
                <i data-lucide="x" style="width:16px;height:16px;"></i>
                <span>Yopish</span>
              </button>
            </div>

            ${this.state.detailError ? `<div class="prd-alert prd-alert-error">${escapeHtml(this.state.detailError)}</div>` : ""}

            ${
              this.state.detailLoading
                ? `<div style="padding:48px;text-align:center;color:#746767;font-weight:700;">Buyurtma tafsilotlari yuklanmoqda...</div>`
                : `
              <!-- HOLATNI O'ZGARTIRISH PANELI -->
              ${
                transitions.length > 0
                  ? `
                <section style="background:#FBF7F0;border:1px solid #EADFCD;border-radius:14px;padding:14px;">
                  <div style="font-size:13px;font-weight:800;color:#402022;margin-bottom:8px;">Buyurtma holatini boshqarish</div>
                  <input id="ordStatusNoteInput" type="text" placeholder="Holat o‘zgarishi uchun izoh (ixtiyoriy)..." class="prd-input" style="margin-bottom:10px;" />
                  <div style="display:flex;flex-wrap:wrap;gap:8px;">
                    ${transitions
                      .map(
                        (tr) => `
                        <button
                          type="button"
                          data-transition-status="${tr.status}"
                          class="prd-btn ${tr.style === "danger" ? "prd-btn-danger" : "prd-btn-primary"}"
                          ${this.state.actionBusy ? "disabled" : ""}
                        >
                          <span>${escapeHtml(tr.label)}</span>
                        </button>
                      `
                      )
                      .join("")}
                  </div>
                </section>
              `
                  : order.cancellation_reason
                  ? `<div class="prd-alert prd-alert-error"><strong>Bekor qilish sababi:</strong> ${escapeHtml(order.cancellation_reason)}</div>`
                  : ""
              }

              <!-- A. MIJOZ MA'LUMOTLARI -->
              <section style="border:1px solid #EADFCD;border-radius:14px;padding:14px;">
                <h4 style="margin:0 0 10px;font-size:14px;font-weight:800;color:#402022;">A. Mijoz ma'lumotlari</h4>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;font-size:13px;">
                  <div><span style="color:#746767;">Mijoz ismi:</span> <strong>${escapeHtml(order.customer_name || "Ko‘rsatilmagan")}</strong></div>
                  <div><span style="color:#746767;">Telefon:</span> <strong>${escapeHtml(order.customer_phone || "—")}</strong></div>
                </div>
                <div style="margin-top:10px;">
                  <label class="prd-label">Yetkazib berish manzili</label>
                  <input id="ordShippingAddrInput" type="text" value="${escapeHtml(order.shipping_address || "")}" class="prd-input" />
                </div>
                ${
                  order.customer_note
                    ? `<div style="margin-top:8px;font-size:12.5px;color:#746767;background:#FBF7F0;padding:8px 10px;border-radius:10px;">
                         <strong>Mijoz izohi:</strong> ${escapeHtml(order.customer_note)}
                       </div>`
                    : ""
                }
                <div style="margin-top:10px;">
                  <label class="prd-label">Administrator ichki izohi</label>
                  <div style="display:flex;gap:8px;">
                    <input id="ordAdminNoteInput" type="text" value="${escapeHtml(order.admin_note || "")}" placeholder="Ichki eslatma..." class="prd-input" />
                    <button id="ordSaveNoteBtn" type="button" class="prd-btn" ${this.state.actionBusy ? "disabled" : ""}>Saqlash</button>
                  </div>
                </div>
              </section>

              <!-- B. MAHSULOTLAR -->
              <section style="border:1px solid #EADFCD;border-radius:14px;padding:14px;">
                <h4 style="margin:0 0 10px;font-size:14px;font-weight:800;color:#402022;">B. Buyurtma mahsulotlari (${items.length} xil)</h4>
                <div class="prd-table-wrap">
                  <table class="prd-table">
                    <thead>
                      <tr>
                        <th>Rasm</th>
                        <th>Mahsulot / SKU</th>
                        <th>Narxi</th>
                        <th>Miqdor</th>
                        <th>Jami</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${items
                        .map(
                          (it) => `
                          <tr>
                            <td>
                              ${
                                it.image_url
                                  ? `<img src="${escapeHtml(it.image_url)}" alt="" class="prd-thumb" />`
                                  : `<span class="prd-thumb-placeholder"><i data-lucide="package" style="width:16px;height:16px;"></i></span>`
                              }
                            </td>
                            <td>
                              <div class="prd-name-title">${escapeHtml(it.product_name)}</div>
                              <div class="prd-name-sub">SKU: ${escapeHtml(it.sku || "—")} ${
                            it.current_stock !== null ? `• Ombor: ${it.current_stock}` : ""
                          }</div>
                            </td>
                            <td>${formatMoney(it.unit_price)}</td>
                            <td><strong>${escapeHtml(it.quantity)} ${escapeHtml(it.unit || "dona")}</strong></td>
                            <td><strong>${formatMoney(it.total_price)}</strong></td>
                          </tr>
                        `
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>
              </section>

              <!-- C. HISOB-KITOB VA D. TO'LOV -->
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
                <section style="border:1px solid #EADFCD;border-radius:14px;padding:14px;font-size:13px;">
                  <h4 style="margin:0 0 10px;font-size:14px;font-weight:800;color:#402022;">C. Hisob-kitob</h4>
                  <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
                    <span style="color:#746767;">Mahsulotlar jami:</span>
                    <strong>${formatMoney(order.subtotal)}</strong>
                  </div>
                  <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
                    <span style="color:#746767;">Chegirma:</span>
                    <strong style="color:#00774A;">-${formatMoney(order.discount_amount)}</strong>
                  </div>
                  <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
                    <span style="color:#746767;">Yetkazib berish:</span>
                    <strong>${formatMoney(order.delivery_amount)}</strong>
                  </div>
                  <div style="display:flex;justify-content:space-between;padding-top:8px;border-top:1px solid #EADFCD;font-size:15px;">
                    <span style="font-weight:800;color:#402022;">Yakuniy summa:</span>
                    <strong style="color:#00774A;">${formatMoney(order.total_amount)}</strong>
                  </div>
                </section>

                <section style="border:1px solid #EADFCD;border-radius:14px;padding:14px;font-size:13px;">
                  <h4 style="margin:0 0 10px;font-size:14px;font-weight:800;color:#402022;">D. To‘lov holati</h4>
                  <div style="display:flex;flex-direction:column;gap:8px;">
                    <select id="ordPayMethodSelect" class="prd-select">
                      ${Object.entries(PAYMENT_METHODS)
                        .map(
                          ([k, lbl]) =>
                            `<option value="${k}" ${order.payment_method === k ? "selected" : ""}>${escapeHtml(lbl)}</option>`
                        )
                        .join("")}
                    </select>
                    <select id="ordPayStatusSelect" class="prd-select">
                      ${Object.entries(PAYMENT_META)
                        .map(
                          ([k, m]) =>
                            `<option value="${k}" ${order.payment_status === k ? "selected" : ""}>${escapeHtml(m.label)}</option>`
                        )
                        .join("")}
                    </select>
                    <input id="ordPayTxRefInput" type="text" value="${escapeHtml(
                      payments[0]?.transaction_ref || ""
                    )}" placeholder="Tranzaksiya ID (ixtiyoriy)" class="prd-input" />
                    <button id="ordSavePaymentBtn" type="button" class="prd-btn prd-btn-primary" ${
                      this.state.actionBusy ? "disabled" : ""
                    }>
                      To‘lovni tasdiqlash / saqlash
                    </button>
                  </div>
                </section>
              </div>

              <!-- E. BUYURTMA TARIXI -->
              <section style="border:1px solid #EADFCD;border-radius:14px;padding:14px;">
                <h4 style="margin:0 0 10px;font-size:14px;font-weight:800;color:#402022;">E. Buyurtma tarixi</h4>
                <div style="display:flex;flex-direction:column;gap:8px;">
                  ${history
                    .map(
                      (h) => `
                      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;padding:8px 10px;border-radius:10px;background:#FBF7F0;font-size:12.5px;">
                        <div>
                          <div>
                            ${h.old_status ? `${renderBadge(STATUS_META, h.old_status)} → ` : ""}
                            ${renderBadge(STATUS_META, h.new_status)}
                          </div>
                          ${h.note ? `<div style="color:#5A3E3F;margin-top:4px;">${escapeHtml(h.note)}</div>` : ""}
                          ${
                            h.changed_by_email
                              ? `<div style="color:#746767;font-size:11.5px;margin-top:2px;">Admin: ${escapeHtml(h.changed_by_email)}</div>`
                              : ""
                          }
                        </div>
                        <span style="color:#746767;white-space:nowrap;">${formatDateTime(h.created_at)}</span>
                      </div>
                    `
                    )
                    .join("")}
                </div>
              </section>
              `
            }
          </div>
        </div>
      `;
    }

    _renderCancelModal() {
      const cm = this.state.cancelModal;
      if (!cm) return "";

      return `
        <div class="prd-modal-backdrop" style="z-index:10050;">
          <div class="prd-modal">
            <h3 style="margin:0 0 8px;font-size:17px;font-weight:800;color:#b91c1c;">
              Buyurtmani bekor qilish (${escapeHtml(cm.orderNumber)})
            </h3>
            <p style="margin:0 0 12px;font-size:13px;color:#746767;">
              Bekor qilish sababini kiriting. Agar buyurtma avval tasdiqlangan bo‘lsa, mahsulotlar ombor qoldig‘iga avtomatik qaytariladi.
            </p>
            <textarea id="ordCancelReasonTextarea" class="prd-textarea" placeholder="Masalan: Mijoz fikridan qaytdi yoki manzil noto‘g‘ri..." required></textarea>
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
              <button id="ordCancelDismissBtn" type="button" class="prd-btn">Ortga</button>
              <button id="ordCancelConfirmBtn" type="button" class="prd-btn prd-btn-danger">Buyurtmani bekor qilish</button>
            </div>
          </div>
        </div>
      `;
    }

    _renderCreateOrderModal() {
      if (!this.state.createModalOpen) return "";
      const { createForm, catalogProducts, actionBusy } = this.state;

      const subtotal = createForm.items.reduce((s, it) => s + Number(it.price || 0) * Number(it.quantity || 1), 0);

      return `
        <div class="prd-modal-backdrop" style="z-index:10040;">
          <div class="prd-modal" style="max-width:640px;max-height:90vh;overflow-y:auto;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
              <h3 style="margin:0;font-size:18px;font-weight:800;color:#402022;">Yangi buyurtma yaratish</h3>
              <button id="newOrdCloseBtn" type="button" class="prd-btn">Yopish</button>
            </div>

            ${this.state.detailError ? `<div class="prd-alert prd-alert-error">${escapeHtml(this.state.detailError)}</div>` : ""}

            <form id="newOrdForm" style="display:flex;flex-direction:column;gap:12px;">
              <div class="prd-form-grid-2">
                <div class="prd-field">
                  <label class="prd-label">Mijoz ismi</label>
                  <input id="newOrdCustName" type="text" value="${escapeHtml(createForm.customer_name)}" placeholder="Ism familiya" class="prd-input" />
                </div>
                <div class="prd-field">
                  <label class="prd-label">Telefon raqami <span class="prd-req">*</span></label>
                  <input id="newOrdCustPhone" type="text" required value="${escapeHtml(createForm.customer_phone)}" placeholder="+998 90 123 45 67" class="prd-input" />
                </div>
                <div class="prd-field">
                  <label class="prd-label">Yetkazib berish manzili</label>
                  <input id="newOrdAddress" type="text" value="${escapeHtml(createForm.shipping_address)}" placeholder="Tuman, mahalla..." class="prd-input" />
                </div>
                <div class="prd-field">
                  <label class="prd-label">To‘lov turi</label>
                  <select id="newOrdPayMethod" class="prd-select">
                    ${Object.entries(PAYMENT_METHODS)
                      .map(([k, lbl]) => `<option value="${k}">${escapeHtml(lbl)}</option>`)
                      .join("")}
                  </select>
                </div>
              </div>

              <div class="prd-field">
                <label class="prd-label">Mahsulot qo‘shish</label>
                <div style="display:flex;gap:8px;">
                  <select id="newOrdProductSelect" class="prd-select" style="flex:1;">
                    <option value="">— Mahsulotni tanlang —</option>
                    ${catalogProducts
                      .map(
                        (p) =>
                          `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} — ${formatMoney(
                            p.discount_price && p.discount_price < p.price ? p.discount_price : p.price
                          )} (Ombor: ${p.stock_quantity})</option>`
                      )
                      .join("")}
                  </select>
                  <button id="newOrdAddItemBtn" type="button" class="prd-btn prd-btn-primary">Qo‘shish</button>
                </div>
              </div>

              ${
                createForm.items.length > 0
                  ? `
                <div class="prd-table-wrap">
                  <table class="prd-table">
                    <thead>
                      <tr>
                        <th>Mahsulot</th>
                        <th>Narxi</th>
                        <th>Miqdor</th>
                        <th>Jami</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      ${createForm.items
                        .map(
                          (it, idx) => `
                          <tr>
                            <td><strong>${escapeHtml(it.name)}</strong></td>
                            <td>${formatMoney(it.price)}</td>
                            <td>
                              <input type="number" min="1" step="1" data-new-item-qty="${idx}" value="${it.quantity}" class="prd-input" style="width:76px;padding:6px 8px;" />
                            </td>
                            <td><strong>${formatMoney(it.price * it.quantity)}</strong></td>
                            <td>
                              <button type="button" data-new-item-del="${idx}" class="prd-icon-action is-danger">
                                <i data-lucide="trash-2" style="width:14px;height:14px;"></i>
                              </button>
                            </td>
                          </tr>
                        `
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>
              `
                  : ""
              }

              <div class="prd-form-grid-2">
                <div class="prd-field">
                  <label class="prd-label">Chegirma (so‘m)</label>
                  <input id="newOrdDiscount" type="number" min="0" value="${createForm.discount_amount}" class="prd-input" />
                </div>
                <div class="prd-field">
                  <label class="prd-label">Yetkazib berish (so‘m)</label>
                  <input id="newOrdDelivery" type="number" min="0" value="${createForm.delivery_amount}" class="prd-input" />
                </div>
              </div>

              <div class="prd-field">
                <label class="prd-label">Izoh</label>
                <input id="newOrdNote" type="text" value="${escapeHtml(createForm.customer_note)}" placeholder="Qo‘shimcha ma'lumot..." class="prd-input" />
              </div>

              <div style="display:flex;justify-content:space-between;align-items:center;padding-top:10px;border-top:1px solid #EADFCD;">
                <div style="font-size:14px;font-weight:800;color:#402022;">
                  Mahsulotlar jami: <span style="color:#00774A;">${formatMoney(subtotal)}</span>
                </div>
                <button type="submit" class="prd-btn prd-btn-primary" ${actionBusy ? "disabled" : ""}>
                  ${actionBusy ? "Saqlanmoqda..." : "Buyurtmani saqlash"}
                </button>
              </div>
            </form>
          </div>
        </div>
      `;
    }

    render() {
      if (!this.container) return;
      const { items, filters, pagination, loading } = this.state;

      this.container.innerHTML = `
        <div class="prd-wrap">
          ${this._renderStatCards()}

          <section class="prd-card">
            <div class="prd-header">
              <div>
                <div class="prd-title-row">
                  <h2 class="prd-title">Buyurtmalar boshqaruvi</h2>
                  <span class="prd-count-pill">Topildi: ${pagination.totalItems} ta</span>
                </div>
                <p class="prd-subtitle">Buyurtmalarni kuzatish, holatini boshqarish, ombor va to‘lov nazorati</p>
              </div>

              <button id="ordOpenCreateBtn" type="button" class="prd-btn prd-btn-primary">
                <i data-lucide="plus" style="width:16px;height:16px;"></i>
                <span>Yangi buyurtma</span>
              </button>
            </div>

            <div class="bg-filter-row" style="display:grid;grid-template-columns:2fr 1fr 1fr 1fr 1fr auto;gap:8px;margin-top:14px;">
              <input
                id="ordSearchInput"
                type="search"
                value="${escapeHtml(filters.q)}"
                placeholder="Buyurtma raqami, mijoz ismi yoki telefon..."
                class="prd-input"
              />

              <select id="ordStatusFilter" class="prd-select">
                <option value="all" ${filters.status === "all" ? "selected" : ""}>Holat: Barchasi</option>
                ${Object.entries(STATUS_META)
                  .map(
                    ([k, m]) =>
                      `<option value="${k}" ${filters.status === k ? "selected" : ""}>${escapeHtml(m.label)}</option>`
                  )
                  .join("")}
              </select>

              <select id="ordPayFilter" class="prd-select">
                <option value="all" ${filters.paymentStatus === "all" ? "selected" : ""}>To‘lov: Barchasi</option>
                ${Object.entries(PAYMENT_META)
                  .map(
                    ([k, m]) =>
                      `<option value="${k}" ${filters.paymentStatus === k ? "selected" : ""}>${escapeHtml(m.label)}</option>`
                  )
                  .join("")}
              </select>

              <input id="ordDateFromInput" type="date" value="${escapeHtml(filters.dateFrom)}" title="Boshlanish sanasi" class="prd-input" />
              <input id="ordDateToInput" type="date" value="${escapeHtml(filters.dateTo)}" title="Tugash sanasi" class="prd-input" />

              <button id="ordResetFilterBtn" type="button" class="prd-btn" title="Filtrlarni tozalash">
                <i data-lucide="rotate-ccw" style="width:15px;height:15px;"></i>
              </button>
            </div>
          </section>

          ${
            this.state.error
              ? `<div class="prd-alert prd-alert-error" style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
                   <span>${escapeHtml(this.state.error)}</span>
                   <button id="ordAuthBtn" type="button" class="prd-btn prd-btn-primary">Administrator kirishi</button>
                 </div>`
              : ""
          }
          ${this.state.notice ? `<div class="prd-alert prd-alert-success">${escapeHtml(this.state.notice)}</div>` : ""}

          <section class="prd-card">
            ${
              loading
                ? `<div style="padding:36px;text-align:center;color:#746767;font-weight:700;">Buyurtmalar yuklanmoqda...</div>`
                : items.length === 0
                ? `<div style="padding:36px;text-align:center;color:#746767;">
                     <strong style="display:block;color:#402022;margin-bottom:4px;">Buyurtmalar topilmadi</strong>
                     Tanlangan filtr bo‘yicha buyurtma mavjud emas.
                   </div>`
                : `
              <div class="prd-table-wrap">
                <table class="prd-table">
                  <thead>
                    <tr>
                      <th>Buyurtma raqami</th>
                      <th>Mijoz</th>
                      <th>Telefon</th>
                      <th>Buyurtma sanasi</th>
                      <th>Mahsulotlar soni</th>
                      <th>Umumiy summa</th>
                      <th>To‘lov holati</th>
                      <th>Buyurtma holati</th>
                      <th>Amallar</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${items
                      .map(
                        (o) => `
                        <tr>
                          <td><strong>${escapeHtml(o.order_number)}</strong></td>
                          <td>
                            <div class="prd-name-title">${escapeHtml(o.customer_name || "Mijoz")}</div>
                            ${o.shipping_address ? `<div class="prd-name-sub">${escapeHtml(o.shipping_address)}</div>` : ""}
                          </td>
                          <td>${escapeHtml(o.customer_phone || "—")}</td>
                          <td>${formatDateTime(o.created_at)}</td>
                          <td><strong>${o.items_count} ta</strong></td>
                          <td><strong style="color:#00774A;">${formatMoney(o.total_amount)}</strong></td>
                          <td>${renderBadge(PAYMENT_META, o.payment_status)}</td>
                          <td>${renderBadge(STATUS_META, o.status)}</td>
                          <td>
                            <button type="button" data-open-order="${o.id}" class="prd-btn">
                              <i data-lucide="eye" style="width:14px;height:14px;"></i>
                              <span>Ko‘rish</span>
                            </button>
                          </td>
                        </tr>
                      `
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>

              <div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px;padding-top:12px;border-top:1px solid #F6EFE3;font-size:13px;color:#746767;">
                <span>Sahifa ${pagination.page} / ${pagination.totalPages} (Jami: ${pagination.totalItems} ta)</span>
                <div style="display:flex;gap:8px;">
                  <button id="ordPrevPageBtn" type="button" class="prd-btn" ${pagination.page <= 1 ? "disabled" : ""}>Oldingi</button>
                  <button id="ordNextPageBtn" type="button" class="prd-btn" ${pagination.page >= pagination.totalPages ? "disabled" : ""}>Keyingi</button>
                </div>
              </div>
              `
            }
          </section>
        </div>
        ${this._renderDetailDrawer()}
        ${this._renderCancelModal()}
        ${this._renderCreateOrderModal()}
      `;

      this._bindEvents();

      if (global.lucide && typeof global.lucide.createIcons === "function") {
        global.lucide.createIcons({ root: this.container });
      }
    }

    _bindEvents() {
      const root = this.container;

      root.querySelector("#ordAuthBtn")?.addEventListener("click", () => {
        global.BogbonAdmin.auth?.openLoginModal(() => this.loadOrders());
      });

      root.querySelectorAll("[data-stat-status]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.state.filters.status = btn.getAttribute("data-stat-status");
          this.state.filters.page = 1;
          this.loadOrders();
        });
      });

      const searchInput = root.querySelector("#ordSearchInput");
      if (searchInput) {
        searchInput.addEventListener("input", (e) => {
          this.state.filters.q = e.target.value;
          this.state.filters.page = 1;
          clearTimeout(this._searchTimer);
          this._searchTimer = setTimeout(() => this.loadOrders(), 300);
        });
      }

      root.querySelector("#ordStatusFilter")?.addEventListener("change", (e) => {
        this.state.filters.status = e.target.value;
        this.state.filters.page = 1;
        this.loadOrders();
      });

      root.querySelector("#ordPayFilter")?.addEventListener("change", (e) => {
        this.state.filters.paymentStatus = e.target.value;
        this.state.filters.page = 1;
        this.loadOrders();
      });

      root.querySelector("#ordDateFromInput")?.addEventListener("change", (e) => {
        this.state.filters.dateFrom = e.target.value;
        this.state.filters.page = 1;
        this.loadOrders();
      });

      root.querySelector("#ordDateToInput")?.addEventListener("change", (e) => {
        this.state.filters.dateTo = e.target.value;
        this.state.filters.page = 1;
        this.loadOrders();
      });

      root.querySelector("#ordResetFilterBtn")?.addEventListener("click", () => {
        this.state.filters = {
          q: "",
          status: "all",
          paymentStatus: "all",
          dateFrom: "",
          dateTo: "",
          page: 1,
          pageSize: 12,
        };
        this.loadOrders();
      });

      root.querySelector("#ordPrevPageBtn")?.addEventListener("click", () => {
        if (this.state.filters.page > 1) {
          this.state.filters.page -= 1;
          this.loadOrders();
        }
      });

      root.querySelector("#ordNextPageBtn")?.addEventListener("click", () => {
        if (this.state.filters.page < this.state.pagination.totalPages) {
          this.state.filters.page += 1;
          this.loadOrders();
        }
      });

      root.querySelectorAll("[data-open-order]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.openOrderDrawer(btn.getAttribute("data-open-order"));
        });
      });

      root.querySelector("#ordCloseDrawerBtn")?.addEventListener("click", () => this.closeOrderDrawer());
      root.querySelector("#ordDrawerBackdrop")?.addEventListener("click", (e) => {
        if (e.target.id === "ordDrawerBackdrop") this.closeOrderDrawer();
      });

      const currentOrder = this.state.selectedOrderDetail?.order;
      if (currentOrder) {
        root.querySelectorAll("[data-transition-status]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const target = btn.getAttribute("data-transition-status");
            if (target === "cancelled") {
              this.state.cancelModal = {
                orderId: currentOrder.id,
                orderNumber: currentOrder.order_number || `#${currentOrder.id}`,
              };
              this.render();
            } else {
              this.handleStatusTransition(currentOrder.id, target);
            }
          });
        });

        root.querySelector("#ordSavePaymentBtn")?.addEventListener("click", () => {
          this.handlePaymentSave(currentOrder.id);
        });

        root.querySelector("#ordSaveNoteBtn")?.addEventListener("click", () => {
          this.handleNoteSave(currentOrder.id);
        });
      }

      // Bekor qilish oynasi hodisalari
      root.querySelector("#ordCancelDismissBtn")?.addEventListener("click", () => {
        this.state.cancelModal = null;
        this.render();
      });

      root.querySelector("#ordCancelConfirmBtn")?.addEventListener("click", () => {
        const reason = root.querySelector("#ordCancelReasonTextarea")?.value.trim() || "";
        if (!reason) {
          alert("Iltimos, buyurtmani bekor qilish sababini kiriting.");
          return;
        }
        if (this.state.cancelModal) {
          this.handleStatusTransition(this.state.cancelModal.orderId, "cancelled", reason);
        }
      });

      // Yangi buyurtma modal hodisalari
      root.querySelector("#ordOpenCreateBtn")?.addEventListener("click", () => this.openCreateOrderModal());
      root.querySelector("#newOrdCloseBtn")?.addEventListener("click", () => {
        this.state.createModalOpen = false;
        this.render();
      });

      root.querySelector("#newOrdAddItemBtn")?.addEventListener("click", () => {
        const sel = root.querySelector("#newOrdProductSelect");
        const pid = sel?.value;
        if (!pid) return;
        const prod = this.state.catalogProducts.find((p) => String(p.id) === String(pid));
        if (!prod) return;

        const existing = this.state.createForm.items.find((x) => String(x.product_id) === String(pid));
        if (existing) {
          existing.quantity += 1;
        } else {
          const price =
            prod.discount_price && prod.discount_price < prod.price ? prod.discount_price : prod.price;
          this.state.createForm.items.push({
            product_id: prod.id,
            name: prod.name,
            price: Number(price || 0),
            stock_quantity: prod.stock_quantity,
            quantity: 1,
          });
        }
        this.render();
      });

      root.querySelectorAll("[data-new-item-qty]").forEach((inp) => {
        inp.addEventListener("change", (e) => {
          const idx = Number(inp.getAttribute("data-new-item-qty"));
          const val = Math.max(Number(e.target.value || 1), 1);
          if (this.state.createForm.items[idx]) {
            this.state.createForm.items[idx].quantity = val;
            this.render();
          }
        });
      });

      root.querySelectorAll("[data-new-item-del]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.getAttribute("data-new-item-del"));
          this.state.createForm.items.splice(idx, 1);
          this.render();
        });
      });

      root.querySelector("#newOrdForm")?.addEventListener("submit", (e) => this.handleCreateManualOrder(e));
    }
  }

  global.BogbonAdmin.pages.OrdersPage = OrdersPage;
})(window);
