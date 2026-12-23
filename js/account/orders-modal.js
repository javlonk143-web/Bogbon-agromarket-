// js/account/orders-modal.js
// Bogbon Smart Farmer — Buyurtma tafsilotlari Drawer/Modal va Timeline moduli

import {
  STATUS_META,
  PAYMENT_STATUS_META,
  PAYMENT_METHOD_LABELS,
  TIMELINE_STEPS,
  formatMoney,
  formatDateTime,
  escapeHtml,
} from "./orders-state.js";

let overlayEl = null;

function ensureOverlay() {
  if (overlayEl) return overlayEl;
  overlayEl = document.createElement("div");
  overlayEl.className = "bo-overlay";
  overlayEl.setAttribute("aria-hidden", "true");
  overlayEl.innerHTML = `<div class="bo-drawer" role="dialog" aria-modal="true" data-bo-drawer></div>`;
  document.body.appendChild(overlayEl);

  overlayEl.addEventListener("click", (e) => {
    if (e.target === overlayEl || e.target.closest("[data-bo-close]")) {
      closeOrderModal();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && overlayEl.classList.contains("is-open")) {
      closeOrderModal();
    }
  });

  return overlayEl;
}

export function closeOrderModal() {
  if (!overlayEl) return;
  overlayEl.classList.remove("is-open");
  overlayEl.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

export function openOrderModalLoading() {
  const el = ensureOverlay();
  const drawer = el.querySelector("[data-bo-drawer]");
  drawer.innerHTML = `
    <div class="bo-drawer-header">
      <div class="bo-skeleton" style="width:180px; height:24px;"></div>
      <button type="button" class="bo-btn bo-btn-soft" data-bo-close>
        <i class="fa-solid fa-xmark"></i>
      </button>
    </div>
    <div class="bo-drawer-body">
      <div class="bo-skeleton" style="height:120px;"></div>
      <div class="bo-skeleton" style="height:180px;"></div>
      <div class="bo-skeleton" style="height:140px;"></div>
    </div>
  `;
  el.classList.add("is-open");
  el.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}

export function openOrderModalError(message) {
  const el = ensureOverlay();
  const drawer = el.querySelector("[data-bo-drawer]");
  drawer.innerHTML = `
    <div class="bo-drawer-header">
      <h3 style="margin:0; font-size:16px; font-weight:800; color:var(--bo-primary);">Buyurtma tafsilotlari</h3>
      <button type="button" class="bo-btn bo-btn-soft" data-bo-close>
        <i class="fa-solid fa-xmark"></i>
      </button>
    </div>
    <div class="bo-drawer-body">
      <div class="bo-state-box">
        <div class="bo-state-icon error"><i class="fa-solid fa-triangle-exclamation"></i></div>
        <h3 class="bo-state-title">Xatolik yuz berdi</h3>
        <p class="bo-state-text">${escapeHtml(message)}</p>
        <button type="button" class="bo-btn bo-btn-primary" data-bo-close>Yopish</button>
      </div>
    </div>
  `;
}

function renderTimeline(order, history) {
  const histList = Array.isArray(history) ? history : [];
  const histByStatus = new Map();

  for (const h of histList) {
    const key = String(h.new_status || h.status || "").trim().toLowerCase();
    if (key) histByStatus.set(key, h);
  }

  const isCancelled = order.status === "cancelled";
  const currentIdx = TIMELINE_STEPS.findIndex((s) => s.key === order.status);

  const stepsHtml = TIMELINE_STEPS.map((step, idx) => {
    const rec = histByStatus.get(step.key);
    let cls = "";
    let icon = step.icon;

    if (isCancelled) {
      cls = rec ? "done" : "";
    } else if (idx < currentIdx) {
      cls = "done";
      icon = "fa-check";
    } else if (idx === currentIdx) {
      cls = "current";
    }

    const timeText = rec?.created_at
      ? formatDateTime(rec.created_at)
      : step.key === "new" && order.created_at
      ? formatDateTime(order.created_at)
      : "Kutilmoqda";

    const noteText = rec?.note ? ` — ${escapeHtml(rec.note)}` : "";

    return `
      <div class="bo-tl-step ${cls}">
        <div class="bo-tl-dot"><i class="fa-solid ${icon}"></i></div>
        <div>
          <p class="bo-tl-title">${escapeHtml(step.label)}</p>
          <p class="bo-tl-meta">${escapeHtml(timeText)}${noteText}</p>
        </div>
      </div>
    `;
  }).join("");

  let cancelHtml = "";
  if (isCancelled) {
    const cRec = histByStatus.get("cancelled");
    const cTime = cRec?.created_at ? formatDateTime(cRec.created_at) : "";
    const cReason = cRec?.cancellation_reason || cRec?.note || "";
    cancelHtml = `
      <div class="bo-tl-step cancelled">
        <div class="bo-tl-dot"><i class="fa-solid fa-ban"></i></div>
        <div>
          <p class="bo-tl-title" style="color:var(--bo-red);">Buyurtma bekor qilingan</p>
          <p class="bo-tl-meta">${escapeHtml(cTime || "Sana ko‘rsatilmagan")}${cReason ? ` — ${escapeHtml(cReason)}` : ""}</p>
        </div>
      </div>
    `;
  }

  return `<div class="bo-timeline">${stepsHtml}${cancelHtml}</div>`;
}

export function openOrderModal(detail) {
  const { order, items = [], history = [], payments = [] } = detail || {};
  if (!order) return;

  const st = STATUS_META[order.status] || STATUS_META.new;
  const paySt = PAYMENT_STATUS_META[order.payment_status] || PAYMENT_STATUS_META.pending;
  const payMethod = PAYMENT_METHOD_LABELS[order.payment_method] || "Naqd";
  const latestPayment = payments[0] || null;

  const itemsHtml = items
    .map((it) => {
      const img = it.image_url
        ? `<img src="${escapeHtml(it.image_url)}" alt="${escapeHtml(it.product_name)}" style="width:50px; height:50px; border-radius:12px; object-fit:cover; background:#F6EFE3;" />`
        : `<div style="width:50px; height:50px; border-radius:12px; background:var(--bo-primary-soft); color:var(--bo-primary); display:flex; align-items:center; justify-content:center;"><i class="fa-solid fa-seedling"></i></div>`;

      return `
        <div class="bo-detail-item">
          <div style="display:flex; align-items:center; gap:12px; min-width:0;">
            ${img}
            <div style="min-width:0;">
              <p style="margin:0 0 3px; font-size:13px; font-weight:700; color:var(--bo-text);">${escapeHtml(it.product_name || "Mahsulot")}</p>
              <p style="margin:0; font-size:12px; color:var(--bo-muted);">
                ${formatMoney(it.unit_price)} × ${Number(it.quantity || 1)} ${escapeHtml(it.unit || "dona")}
              </p>
            </div>
          </div>
          <div style="font-size:13.5px; font-weight:800; color:var(--bo-text); white-space:nowrap;">
            ${formatMoney(it.total_price)}
          </div>
        </div>
      `;
    })
    .join("");

  const el = ensureOverlay();
  const drawer = el.querySelector("[data-bo-drawer]");

  drawer.innerHTML = `
    <div class="bo-drawer-header">
      <div>
        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
          <h3 style="margin:0; font-size:17px; font-weight:800; color:var(--bo-primary);">#${escapeHtml(order.order_number)}</h3>
          <span class="bo-badge st-${escapeHtml(st.key)}">
            <i class="fa-solid ${st.icon}"></i>
            ${escapeHtml(st.label)}
          </span>
        </div>
        <p style="margin:4px 0 0; font-size:12px; color:var(--bo-muted);">${escapeHtml(formatDateTime(order.created_at))}</p>
      </div>
      <button type="button" class="bo-btn bo-btn-soft" data-bo-close aria-label="Yopish">
        <i class="fa-solid fa-xmark"></i>
      </button>
    </div>

    <div class="bo-drawer-body">
      <div class="bo-panel">
        <h4 class="bo-panel-title"><i class="fa-solid fa-route"></i> Buyurtma holati</h4>
        ${renderTimeline(order, history)}
      </div>

      <div class="bo-panel">
        <h4 class="bo-panel-title"><i class="fa-solid fa-boxes-stacked"></i> Mahsulotlar (${items.length})</h4>
        <div>${itemsHtml || `<p style="font-size:13px; color:var(--bo-muted); margin:0;">Mahsulotlar topilmadi.</p>`}</div>
      </div>

      <div class="bo-panel" style="background:rgba(20, 72, 53,0.03);">
        <h4 class="bo-panel-title"><i class="fa-solid fa-receipt"></i> Narxlar hisoboti</h4>
        <div class="bo-summary-row">
          <span>Mahsulotlar summasi</span>
          <strong style="color:var(--bo-text);">${formatMoney(order.subtotal)}</strong>
        </div>
        ${
          Number(order.discount_amount || 0) > 0
            ? `<div class="bo-summary-row">
                <span>Chegirma</span>
                <strong style="color:var(--bo-green-dark);">− ${formatMoney(order.discount_amount)}</strong>
              </div>`
            : ""
        }
        <div class="bo-summary-row">
          <span>Yetkazib berish</span>
          <strong style="color:var(--bo-text);">${Number(order.delivery_amount || 0) > 0 ? formatMoney(order.delivery_amount) : "Bepul / Kelishilgan"}</strong>
        </div>
        <div class="bo-summary-row total">
          <span>Yakuniy summa</span>
          <span>${formatMoney(order.total_amount)}</span>
        </div>
      </div>

      <div class="bo-info-grid">
        <div class="bo-panel">
          <h4 class="bo-panel-title"><i class="fa-solid fa-location-dot"></i> Yetkazib berish</h4>
          <p style="margin:0 0 6px; font-size:13px; font-weight:700;">${escapeHtml(order.customer_name || "Ko‘rsatilmagan")}</p>
          <p style="margin:0 0 6px; font-size:12.5px; color:var(--bo-muted);">${escapeHtml(order.customer_phone || "—")}</p>
          <p style="margin:0; font-size:12.5px; color:var(--bo-muted);">
            ${escapeHtml([order.region, order.district, order.shipping_address].filter(Boolean).join(", "))}
          </p>
        </div>

        <div class="bo-panel">
          <h4 class="bo-panel-title"><i class="fa-solid fa-credit-card"></i> To‘lov</h4>
          <p style="margin:0 0 6px; font-size:13px; font-weight:700;">${escapeHtml(payMethod)}</p>
          <p style="margin:0 0 6px;">
            <span class="bo-pay-dot ${escapeHtml(paySt.key)}">${escapeHtml(paySt.label)}</span>
          </p>
          ${
            latestPayment?.created_at
              ? `<p style="margin:0; font-size:12px; color:var(--bo-muted);">Sana: ${escapeHtml(formatDateTime(latestPayment.created_at))}</p>`
              : `<p style="margin:0; font-size:12px; color:var(--bo-muted);">Summa: ${formatMoney(order.total_amount)}</p>`
          }
        </div>
      </div>
    </div>
  `;

  el.classList.add("is-open");
  el.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}
