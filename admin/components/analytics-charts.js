// admin/js/analytics-charts.js
// Bogbon Admin — Tahlil va hisobotlar SVG grafiklar moduli (1–8-bosqichlar)

(function (global) {
  "use strict";

  global.BogbonAdmin = global.BogbonAdmin || {};

  function esc(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatCompactValue(val, metric) {
    const n = Number(val || 0);
    if (
      metric === "orders" ||
      metric === "quantity" ||
      metric === "customers" ||
      metric === "movements" ||
      metric === "exports"
    ) {
      if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
      if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
      return Number.isInteger(n) ? `${n}` : n.toFixed(1);
    }
    if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)} mlrd`;
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} mln`;
    if (n >= 1_000) return `${Math.round(n / 1_000)} ming`;
    return `${Math.round(n)}`;
  }

  function formatFullMoney(val) {
    return `${Math.round(Number(val || 0)).toLocaleString("ru-RU")} so‘m`;
  }

  function formatQty(val) {
    const n = Number(val || 0);
    return Number.isInteger(n)
      ? n.toLocaleString("ru-RU")
      : (Math.round(n * 100) / 100).toLocaleString("ru-RU");
  }

  function formatShortDate(pt) {
    if (pt && pt.label) return pt.label;
    const dateStr = pt?.date || "";
    if (!dateStr || dateStr.length < 10) return dateStr;
    const [, m, d] = dateStr.split("-");
    const months = [
      "yan",
      "fev",
      "mar",
      "apr",
      "may",
      "iyn",
      "iyl",
      "avg",
      "sen",
      "okt",
      "noy",
      "dek",
    ];
    return `${Number(d)}-${months[Number(m) - 1] || m}`;
  }

  function renderTrendChart(container, series = [], options = {}) {
    if (!container) return;

    const allowedMetrics = new Set([
      "revenue",
      "orders",
      "quantity",
      "customers",
      "outflow",
      "inflow",
      "movements",
      "exports",
    ]);
    const metric = allowedMetrics.has(options.metric) ? options.metric : "revenue";
    const unitLabel = options.unit ? ` ${options.unit}` : "";

    const palette = {
      revenue: { bar: "#FF6800", hover: "#C24E00" },
      orders: { bar: "#004762", hover: "#004762" },
      quantity: { bar: "#144835", hover: "#00774A" },
      customers: { bar: "#59C0D1", hover: "#004762" },
      outflow: { bar: "#402022", hover: "#746767" },
      inflow: { bar: "#00774A", hover: "#00774A" },
      movements: { bar: "#746767", hover: "#402022" },
      exports: { bar: "#004762", hover: "#004762" },
    };

    const barColor = palette[metric].bar;
    const barHoverColor = palette[metric].hover;

    if (!Array.isArray(series) || series.length === 0) {
      container.innerHTML = `
        <div style="padding:36px;text-align:center;color:#746767;font-size:13px;">
          Tanlangan sana oralig‘ida dinamika ma'lumotlari mavjud emas.
        </div>
      `;
      return;
    }

    const width = 880;
    const height = 280;
    const padLeft = 68;
    const padRight = 24;
    const padTop = 20;
    const padBottom = 42;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const getVal = (pt) => {
      if (metric === "orders") return Number(pt.orders || 0);
      if (metric === "quantity") return Number(pt.quantity || 0);
      if (metric === "customers") return Number(pt.activeBuyers || 0);
      if (metric === "outflow") return Number(pt.outflowValue || 0);
      if (metric === "inflow") return Number(pt.inflowValue || 0);
      if (metric === "movements") return Number(pt.movementsCount || 0);
      if (metric === "exports") return Number(pt.count || pt.exports || 0);
      return Number(pt.revenue || 0);
    };

    const maxVal = Math.max(...series.map(getVal), 1);
    const yTicks = 4;
    const gridLines = [];

    for (let i = 0; i <= yTicks; i += 1) {
      const ratio = i / yTicks;
      const y = padTop + plotH - ratio * plotH;
      const val = maxVal * ratio;
      gridLines.push(`
        <line x1="${padLeft}" y1="${y.toFixed(1)}" x2="${width - padRight}" y2="${y.toFixed(1)}" stroke="#F6EFE3" stroke-width="1" />
        <text x="${padLeft - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="#746767">${esc(
        formatCompactValue(val, metric)
      )}</text>
      `);
    }

    const count = series.length;
    const stepX = plotW / Math.max(count, 1);
    const barW = Math.min(Math.max(stepX * 0.56, 5), 34);
    const labelEvery = Math.max(Math.ceil(count / 7), 1);

    const bars = series.map((pt, idx) => {
      const v = getVal(pt);
      const barH = (v / maxVal) * plotH;
      const xCenter = padLeft + idx * stepX + stepX / 2;
      const x = xCenter - barW / 2;
      const y = padTop + plotH - barH;
      const showLabel = idx % labelEvery === 0 || idx === count - 1;

      return `
        <g class="an-bar-group" data-idx="${idx}" style="cursor:pointer;">
          <rect
            x="${(xCenter - stepX / 2).toFixed(1)}"
            y="${padTop}"
            width="${stepX.toFixed(1)}"
            height="${plotH}"
            fill="transparent"
          />
          <rect
            class="an-bar-rect"
            x="${x.toFixed(1)}"
            y="${y.toFixed(1)}"
            width="${barW.toFixed(1)}"
            height="${Math.max(barH, v > 0 ? 3 : 0).toFixed(1)}"
            rx="4"
            fill="${barColor}"
            opacity="0.9"
          />
          ${
            showLabel
              ? `<text x="${xCenter.toFixed(1)}" y="${height - 12}" text-anchor="middle" font-size="11" fill="#746767">${esc(
                  formatShortDate(pt)
                )}</text>`
              : ""
          }
        </g>
      `;
    });

    container.innerHTML = `
      <div style="position:relative;width:100%;">
        <div
          id="anChartTooltip"
          style="display:none;position:absolute;z-index:10;pointer-events:none;background:#402022;color:#ffffff;padding:9px 12px;border-radius:10px;font-size:12px;line-height:1.5;box-shadow:0 8px 20px rgba(64, 32, 34,0.24);white-space:nowrap;"
        ></div>
        <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:auto;display:block;overflow:visible;">
          ${gridLines.join("")}
          <line x1="${padLeft}" y1="${padTop + plotH}" x2="${width - padRight}" y2="${padTop + plotH}" stroke="#DCCFBA" stroke-width="1" />
          ${bars.join("")}
        </svg>
      </div>
    `;

    const tooltip = container.querySelector("#anChartTooltip");
    const wrapper = container.firstElementChild;

    container.querySelectorAll(".an-bar-group").forEach((g) => {
      const idx = Number(g.getAttribute("data-idx"));
      const pt = series[idx];
      const rect = g.querySelector(".an-bar-rect");

      g.addEventListener("mouseenter", () => {
        if (rect) rect.setAttribute("fill", barHoverColor);
        if (!tooltip || !pt) return;

        // 7-bosqich: Ombor kirim-chiqim tooltipi
        if (metric === "outflow" || metric === "inflow" || metric === "movements") {
          tooltip.innerHTML = `
            <div style="font-weight:700;color:#fdba74;margin-bottom:3px;">${esc(pt.label || pt.date)}</div>
            <div>Ombor chiqimi: <strong>${esc(formatFullMoney(pt.outflowValue))}</strong> (${esc(
            formatQty(pt.outflowQty)
          )} birlik)</div>
            <div>Ombor kirimi: <strong>${esc(formatFullMoney(pt.inflowValue))}</strong> (${esc(
            formatQty(pt.inflowQty)
          )} birlik)</div>
            <div>Harakatlar soni: <strong>${Number(pt.movementsCount || 0)} ta</strong></div>
          `;
          tooltip.style.display = "block";
          return;
        }

        // 8-bosqich: Arxiv eksportlar tooltipi
        if (metric === "exports") {
          tooltip.innerHTML = `
            <div style="font-weight:700;color:#7dd3fc;margin-bottom:3px;">${esc(
              pt.sectionLabel || pt.label || pt.date
            )}</div>
            <div>Yuklab olishlar: <strong>${Number(pt.count || pt.exports || 0)} marta</strong></div>
            ${
              pt.sharePercent !== undefined
                ? `<div>Ulushi: <strong>${Number(pt.sharePercent || 0)}%</strong></div>`
                : ""
            }
          `;
          tooltip.style.display = "block";
          return;
        }

        const aov =
          pt.averageOrderValue !== undefined
            ? pt.averageOrderValue
            : Number(pt.orders || 0) > 0
            ? Math.round(Number(pt.revenue || 0) / Number(pt.orders || 1))
            : 0;

        const qtyLine =
          pt.quantity !== undefined && metric === "quantity"
            ? `<div>Sotuv miqdori: <strong>${Number(pt.quantity || 0).toLocaleString(
                "ru-RU"
              )}${esc(unitLabel)}</strong></div>`
            : "";

        const buyersLine =
          pt.activeBuyers !== undefined
            ? `<div>Faol xaridorlar: <strong>${Number(pt.activeBuyers || 0)} nafar</strong> (Yangi: ${Number(
                pt.newCustomers || 0
              )})</div>`
            : "";

        tooltip.innerHTML = `
          <div style="font-weight:700;color:#FF8F29;margin-bottom:3px;">${esc(pt.label || pt.date)}</div>
          <div>Haqiqiy tushum: <strong>${esc(formatFullMoney(pt.revenue))}</strong></div>
          ${qtyLine}
          ${buyersLine}
          <div>Buyurtmalar: <strong>${Number(pt.orders || 0)} ta</strong></div>
          <div>O‘rtacha chek: <strong>${esc(formatFullMoney(aov))}</strong></div>
        `;
        tooltip.style.display = "block";
      });

      g.addEventListener("mousemove", (e) => {
        if (!tooltip || !wrapper) return;
        const bounds = wrapper.getBoundingClientRect();
        const tooltipW = tooltip.offsetWidth || 245;
        const left = Math.min(
          Math.max(e.clientX - bounds.left + 12, 8),
          Math.max(bounds.width - tooltipW - 8, 8)
        );
        const top = Math.max(e.clientY - bounds.top - 105, 4);
        tooltip.style.left = `${left}px`;
        tooltip.style.top = `${top}px`;
      });

      g.addEventListener("mouseleave", () => {
        if (rect) rect.setAttribute("fill", barColor);
        if (tooltip) tooltip.style.display = "none";
      });
    });
  }

  // 7-bosqich uchun qo'shimcha: Kirim va Chiqimni yonma-yon (dual bar) solishtiruvchi grafik
  function renderInventoryMovementChart(container, series = [], options = {}) {
    if (!container) return;

    const mode = options.mode === "qty" ? "qty" : "value";

    if (!Array.isArray(series) || series.length === 0) {
      container.innerHTML = `
        <div style="padding:36px;text-align:center;color:#746767;font-size:13px;">
          Tanlangan sana oralig‘ida ombor kirim-chiqim harakatlari topilmadi.
        </div>
      `;
      return;
    }

    const width = 880;
    const height = 290;
    const padLeft = 68;
    const padRight = 24;
    const padTop = 32;
    const padBottom = 42;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const getIn = (pt) => Number(mode === "qty" ? pt.inflowQty || 0 : pt.inflowValue || 0);
    const getOut = (pt) => Number(mode === "qty" ? pt.outflowQty || 0 : pt.outflowValue || 0);

    const maxVal = Math.max(...series.map((pt) => Math.max(getIn(pt), getOut(pt))), 1);
    const yTicks = 4;
    const gridLines = [];

    for (let i = 0; i <= yTicks; i += 1) {
      const ratio = i / yTicks;
      const y = padTop + plotH - ratio * plotH;
      const val = maxVal * ratio;
      gridLines.push(`
        <line x1="${padLeft}" y1="${y.toFixed(1)}" x2="${width - padRight}" y2="${y.toFixed(1)}" stroke="#F6EFE3" stroke-width="1" />
        <text x="${padLeft - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="#746767">${esc(
        formatCompactValue(val, mode === "qty" ? "quantity" : "revenue")
      )}</text>
      `);
    }

    const count = series.length;
    const stepX = plotW / Math.max(count, 1);
    const pairW = Math.min(Math.max(stepX * 0.68, 8), 44);
    const subBarW = Math.max((pairW - 3) / 2, 3);
    const labelEvery = Math.max(Math.ceil(count / 7), 1);

    const groups = series.map((pt, idx) => {
      const vIn = getIn(pt);
      const vOut = getOut(pt);
      const hIn = (vIn / maxVal) * plotH;
      const hOut = (vOut / maxVal) * plotH;

      const xCenter = padLeft + idx * stepX + stepX / 2;
      const xIn = xCenter - subBarW - 1.5;
      const xOut = xCenter + 1.5;
      const yIn = padTop + plotH - hIn;
      const yOut = padTop + plotH - hOut;
      const showLabel = idx % labelEvery === 0 || idx === count - 1;

      return `
        <g class="an-inv-group" data-idx="${idx}" style="cursor:pointer;">
          <rect
            x="${(xCenter - stepX / 2).toFixed(1)}"
            y="${padTop}"
            width="${stepX.toFixed(1)}"
            height="${plotH}"
            fill="transparent"
          />
          <rect
            x="${xIn.toFixed(1)}"
            y="${yIn.toFixed(1)}"
            width="${subBarW.toFixed(1)}"
            height="${Math.max(hIn, vIn > 0 ? 3 : 0).toFixed(1)}"
            rx="3"
            fill="#00774A"
            opacity="0.92"
          />
          <rect
            x="${xOut.toFixed(1)}"
            y="${yOut.toFixed(1)}"
            width="${subBarW.toFixed(1)}"
            height="${Math.max(hOut, vOut > 0 ? 3 : 0).toFixed(1)}"
            rx="3"
            fill="#FF6800"
            opacity="0.92"
          />
          ${
            showLabel
              ? `<text x="${xCenter.toFixed(1)}" y="${height - 12}" text-anchor="middle" font-size="11" fill="#746767">${esc(
                  formatShortDate(pt)
                )}</text>`
              : ""
          }
        </g>
      `;
    });

    container.innerHTML = `
      <div style="position:relative;width:100%;">
        <div style="display:flex;gap:16px;align-items:center;justify-content:flex-end;margin-bottom:4px;font-size:12px;color:#746767;">
          <span style="display:inline-flex;align-items:center;gap:6px;">
            <span style="width:10px;height:10px;border-radius:3px;background:#FF6800;display:inline-block;"></span>
            Kirim
          </span>
          <span style="display:inline-flex;align-items:center;gap:6px;">
            <span style="width:10px;height:10px;border-radius:3px;background:#FF6800;display:inline-block;"></span>
            Chiqim
          </span>
        </div>
        <div
          id="anInvChartTooltip"
          style="display:none;position:absolute;z-index:10;pointer-events:none;background:#402022;color:#ffffff;padding:9px 12px;border-radius:10px;font-size:12px;line-height:1.5;box-shadow:0 8px 20px rgba(64, 32, 34,0.24);white-space:nowrap;"
        ></div>
        <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:auto;display:block;overflow:visible;">
          ${gridLines.join("")}
          <line x1="${padLeft}" y1="${padTop + plotH}" x2="${width - padRight}" y2="${padTop + plotH}" stroke="#DCCFBA" stroke-width="1" />
          ${groups.join("")}
        </svg>
      </div>
    `;

    const tooltip = container.querySelector("#anInvChartTooltip");
    const wrapper = container.firstElementChild;

    container.querySelectorAll(".an-inv-group").forEach((g) => {
      const idx = Number(g.getAttribute("data-idx"));
      const pt = series[idx];

      g.addEventListener("mouseenter", () => {
        if (!tooltip || !pt) return;
        tooltip.innerHTML = `
          <div style="font-weight:700;color:#FF8F29;margin-bottom:3px;">${esc(pt.label || pt.date)}</div>
          <div>Kirim: <strong>${esc(formatFullMoney(pt.inflowValue))}</strong> (${esc(
          formatQty(pt.inflowQty)
        )} birlik)</div>
          <div>Chiqim: <strong>${esc(formatFullMoney(pt.outflowValue))}</strong> (${esc(
          formatQty(pt.outflowQty)
        )} birlik)</div>
          <div>Jami amallar: <strong>${Number(pt.movementsCount || 0)} ta</strong></div>
        `;
        tooltip.style.display = "block";
      });

      g.addEventListener("mousemove", (e) => {
        if (!tooltip || !wrapper) return;
        const bounds = wrapper.getBoundingClientRect();
        const tooltipW = tooltip.offsetWidth || 255;
        const left = Math.min(
          Math.max(e.clientX - bounds.left + 12, 8),
          Math.max(bounds.width - tooltipW - 8, 8)
        );
        const top = Math.max(e.clientY - bounds.top - 105, 4);
        tooltip.style.left = `${left}px`;
        tooltip.style.top = `${top}px`;
      });

      g.addEventListener("mouseleave", () => {
        if (tooltip) tooltip.style.display = "none";
      });
    });
  }

  global.BogbonAdmin.analyticsCharts = {
    renderTrendChart,
    renderInventoryMovementChart,
  };
})(window);
