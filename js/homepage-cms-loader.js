// js/homepage-cms-loader.js
// Bogbon Agromarket — Ommaviy sayt uchun PUBLISHED Home Page yuklovchi xavfsiz modul

(function (global) {
  "use strict";

  const CONFIG_ENDPOINT = "/api/admin/dashboard?resource=homepage_config";
  const SLOT_SELECTOR = "#bogbon-home-cms-slot, [data-home-cms-slot]";
  const ROOT_CONTAINER_ID = "bogbon-cms-homepage";

  const DEFAULT_CATEGORIES = [
    { name: "Elita urug‘lar", icon: "seed", desc: "Sertifikatlangan bug‘doy va sabzavot urug‘lari" },
    { name: "Mineral va suyuq o‘g‘itlar", icon: "flask", desc: "NPK, mikroelementlar va fertirigatsiya" },
    { name: "Biostimulyatorlar", icon: "sprout", desc: "Ildiz va hosil rivojini tezlatuvchilar" },
    { name: "Himoya vositalari", icon: "shield", desc: "Fungitsid, insektitsid va gerbitsidlar" },
    { name: "Sug‘orish uskunalari", icon: "droplet", desc: "Tomchilatib va yomg‘irlatib sug‘orish" },
  ];

  let cmsPayload = null;
  let currentLang = detectActiveLang();

  // =========================================================================
  // XAVFSIZLIK VA TIL YORDAMCHILARI
  // =========================================================================

  function escapeHtml(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function sanitizeHex(val, fallback = "#FFFFFF") {
    const s = String(val ?? "").trim();
    return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(s) ? s.toUpperCase() : fallback;
  }

  function sanitizeUrl(val, fallback = "#") {
    const s = String(val ?? "").trim();
    if (!s) return fallback;
    if (s.startsWith("#") || (s.startsWith("/") && !s.startsWith("//"))) {
      return s.replace(/[<>"'`\s]/g, "") || fallback;
    }
    if (/^(https:\/\/|tel:|mailto:)/i.test(s)) {
      return s.replace(/[<>"'`]/g, "");
    }
    return fallback;
  }

  function sanitizeImg(val) {
    const s = String(val ?? "").trim();
    if (!s) return "";
    if (s.startsWith("/") && !s.startsWith("//")) return s.replace(/[<>"'`\s]/g, "");
    if (/^https:\/\//i.test(s)) return s.replace(/[<>"'`]/g, "");
    return "";
  }

  function detectActiveLang() {
    const htmlLang = String(document.documentElement.lang || "").toLowerCase().slice(0, 2);
    if (["uz", "ru", "en"].includes(htmlLang)) return htmlLang;

    try {
      for (const k of ["bogbon_lang", "lang", "language", "i18nextLng"]) {
        const saved = String(localStorage.getItem(k) || "").toLowerCase().slice(0, 2);
        if (["uz", "ru", "en"].includes(saved)) return saved;
      }
    } catch (_) {}

    return "uz";
  }

  function t(val, lang = currentLang) {
    if (val === null || val === undefined) return "";
    if (typeof val === "string") return val;
    if (typeof val === "object") {
      return String(val[lang] || val.uz || val.ru || val.en || "");
    }
    return String(val);
  }

  function formatSum(price) {
    const n = Number(price || 0);
    if (!Number.isFinite(n) || n <= 0) return "Kelishilgan narx";
    return `${Math.round(n).toLocaleString("ru-RU")} so‘m`;
  }

  function getSvgIcon(name) {
    const icons = {
      "shield-check": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>`,
      sprout: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 20h10"/><path d="M10 20c5.5-2.5.8-6.4 3-10"/><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z"/><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z"/></svg>`,
      truck: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>`,
      sparkles: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>`,
      flask: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 3h6"/><path d="M10 9h4"/><path d="M10 3v6L4 19a1 1 0 0 0 .85 1.5h14.3A1 1 0 0 0 20 19L14 9V3"/></svg>`,
      droplet: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>`,
      seed: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2C7 7 5 11.5 5 15a7 7 0 0 0 14 0c0-3.5-2-8-7-13z"/></svg>`,
      pin: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`,
      phone: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`,
      clock: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
    };
    return icons[name] || icons["shield-check"];
  }

  // =========================================================================
  // SCOPED STILLAR
  // =========================================================================

  function ensureStyles(theme = {}) {
    let style = document.getElementById("bogbon-cms-live-styles");
    if (!style) {
      style = document.createElement("style");
      style.id = "bogbon-cms-live-styles";
      document.head.appendChild(style);
    }

    const primary = sanitizeHex(theme.primaryColor, "#00774A");
    const secondary = sanitizeHex(theme.secondaryColor, "#004762");
    const radius = Math.min(Math.max(Number(theme.borderRadius ?? 16), 0), 32);
    const font = String(theme.fontFamily || "Inter, system-ui, sans-serif").replace(/[<>"`;]/g, "");

    style.textContent = `
      #${ROOT_CONTAINER_ID} {
        --cms-primary: ${primary};
        --cms-secondary: ${secondary};
        --cms-radius: ${radius}px;
        font-family: ${font};
        color: #402022;
        background: #ffffff;
      }
      #${ROOT_CONTAINER_ID} * { box-sizing: border-box; }
      #${ROOT_CONTAINER_ID} .cms-sec {
        border-bottom: 1px solid rgba(148, 163, 184, 0.14);
      }
      #${ROOT_CONTAINER_ID} .cms-wrap {
        margin: 0 auto;
        padding: 0 24px;
      }
      #${ROOT_CONTAINER_ID} .cms-card {
        border-radius: var(--cms-radius);
        transition: transform 0.18s ease, box-shadow 0.18s ease;
      }
      #${ROOT_CONTAINER_ID} .cms-card:hover {
        transform: translateY(-2px);
      }
      #${ROOT_CONTAINER_ID} .card-clean-white {
        background: #ffffff;
        border: 1px solid #EADFCD;
        box-shadow: 0 4px 16px rgba(64, 32, 34, 0.04);
      }
      #${ROOT_CONTAINER_ID} .card-glass-blue {
        background: rgba(255, 255, 255, 0.88);
        border: 1px solid #B6E4E5;
        box-shadow: 0 8px 24px rgba(0, 71, 98, 0.07);
      }
      #${ROOT_CONTAINER_ID} .card-soft-emerald {
        background: #ffffff;
        border: 1px solid #88D49E;
        box-shadow: 0 6px 20px rgba(21, 128, 61, 0.06);
      }
      #${ROOT_CONTAINER_ID} .card-bordered {
        background: #ffffff;
        border: 1.5px solid #EADFCD;
      }
      #${ROOT_CONTAINER_ID} .cms-pill {
        display: inline-flex;
        align-items: center;
        padding: 5px 12px;
        border-radius: 999px;
        border: 1px solid transparent;
        font-size: 12px;
        font-weight: 700;
        margin-bottom: 12px;
      }
      #${ROOT_CONTAINER_ID} .cms-head { margin-bottom: 26px; }
      #${ROOT_CONTAINER_ID} .cms-head-row {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: 16px;
        margin-bottom: 24px;
        flex-wrap: wrap;
      }
      #${ROOT_CONTAINER_ID} .cms-title {
        margin: 0;
        font-size: 28px;
        font-weight: 800;
        line-height: 1.22;
        letter-spacing: -0.02em;
      }
      #${ROOT_CONTAINER_ID} .cms-sub {
        margin: 8px 0 0;
        font-size: 15px;
        line-height: 1.6;
        opacity: 0.8;
        max-width: 680px;
      }
      #${ROOT_CONTAINER_ID} .cms-btn-solid {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        padding: 12px 22px;
        border-radius: calc(var(--cms-radius) * 0.7);
        color: #ffffff;
        font-size: 14px;
        font-weight: 700;
        text-decoration: none;
        border: 0;
        cursor: pointer;
      }
      #${ROOT_CONTAINER_ID} .cms-btn-outline {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        padding: 11px 20px;
        border-radius: calc(var(--cms-radius) * 0.7);
        border: 1.5px solid #EADFCD;
        background: #ffffff;
        font-size: 14px;
        font-weight: 700;
        text-decoration: none;
        cursor: pointer;
      }
      #${ROOT_CONTAINER_ID} .cms-icon-box {
        width: 44px;
        height: 44px;
        border-radius: 12px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }
      #${ROOT_CONTAINER_ID} .cms-hero-grid {
        display: grid;
        grid-template-columns: 1.15fr 0.85fr;
        gap: 34px;
        align-items: center;
      }
      #${ROOT_CONTAINER_ID} .cms-hero-grid.centered { grid-template-columns: 1fr; }
      #${ROOT_CONTAINER_ID} .cms-hero-title {
        margin: 0;
        font-size: 38px;
        font-weight: 800;
        line-height: 1.15;
        letter-spacing: -0.025em;
      }
      #${ROOT_CONTAINER_ID} .cms-hero-sub {
        margin: 14px 0 0;
        font-size: 16px;
        line-height: 1.65;
        opacity: 0.84;
      }
      #${ROOT_CONTAINER_ID} .cms-hero-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        margin-top: 22px;
      }
      #${ROOT_CONTAINER_ID} .cms-hero-img {
        width: 100%;
        height: 330px;
        object-fit: cover;
        border-radius: var(--cms-radius);
        border: 1px solid #EADFCD;
        box-shadow: 0 16px 36px rgba(64, 32, 34, 0.08);
        display: block;
      }
      #${ROOT_CONTAINER_ID} .cms-grid-3 {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 18px;
      }
      #${ROOT_CONTAINER_ID} .cms-srv-card, #${ROOT_CONTAINER_ID} .cms-about-card {
        padding: 22px;
        text-decoration: none;
        color: inherit;
        display: block;
      }
      #${ROOT_CONTAINER_ID} .cms-srv-card h3, #${ROOT_CONTAINER_ID} .cms-about-card h3 {
        margin: 12px 0 6px;
        font-size: 16.5px;
        font-weight: 700;
      }
      #${ROOT_CONTAINER_ID} .cms-srv-card p, #${ROOT_CONTAINER_ID} .cms-about-card p {
        margin: 0;
        font-size: 13.5px;
        line-height: 1.55;
        color: #746767;
      }
      #${ROOT_CONTAINER_ID} .cms-cat-grid { display: grid; gap: 16px; }
      #${ROOT_CONTAINER_ID} .cms-cat-grid.cols-3 { grid-template-columns: repeat(3, 1fr); }
      #${ROOT_CONTAINER_ID} .cms-cat-grid.cols-4 { grid-template-columns: repeat(4, 1fr); }
      #${ROOT_CONTAINER_ID} .cms-cat-grid.cols-5 { grid-template-columns: repeat(5, 1fr); }
      #${ROOT_CONTAINER_ID} .cms-cat-card {
        padding: 18px;
        text-decoration: none;
        color: inherit;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      #${ROOT_CONTAINER_ID} .cms-cat-card h3 { margin: 0; font-size: 15.5px; font-weight: 700; }
      #${ROOT_CONTAINER_ID} .cms-cat-card p { margin: 4px 0 8px; font-size: 12.5px; color: #746767; }
      #${ROOT_CONTAINER_ID} .cms-prod-grid {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 16px;
      }
      #${ROOT_CONTAINER_ID} .cms-prod-card {
        overflow: hidden;
        display: flex;
        flex-direction: column;
      }
      #${ROOT_CONTAINER_ID} .cms-prod-thumb {
        position: relative;
        height: 165px;
        background: #FBF7F0;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      #${ROOT_CONTAINER_ID} .cms-prod-thumb img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      #${ROOT_CONTAINER_ID} .cms-prod-body {
        padding: 14px;
        flex: 1;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }
      #${ROOT_CONTAINER_ID} .cms-prod-body h4 {
        margin: 0 0 10px;
        font-size: 14.5px;
        font-weight: 700;
        line-height: 1.35;
      }
      #${ROOT_CONTAINER_ID} .cms-split {
        padding: 28px;
        display: grid;
        grid-template-columns: 1.2fr 0.8fr;
        gap: 24px;
        align-items: center;
      }
      #${ROOT_CONTAINER_ID} .cms-split img {
        width: 100%;
        height: 250px;
        object-fit: cover;
        border-radius: calc(var(--cms-radius) * 0.8);
      }
      #${ROOT_CONTAINER_ID} .cms-seasonal {
        padding: 24px 28px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 20px;
      }
      #${ROOT_CONTAINER_ID} .cms-contact-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 20px;
      }
      #${ROOT_CONTAINER_ID} .cms-c-card { padding: 24px; }
      #${ROOT_CONTAINER_ID} .cms-c-input {
        width: 100%;
        border: 1px solid #EADFCD;
        border-radius: 9px;
        padding: 10px 12px;
        font-size: 13.5px;
        margin-bottom: 10px;
        font-family: inherit;
      }
      @media (max-width: 900px) {
        #${ROOT_CONTAINER_ID} .cms-hero-grid,
        #${ROOT_CONTAINER_ID} .cms-split,
        #${ROOT_CONTAINER_ID} .cms-contact-grid { grid-template-columns: 1fr; }
        #${ROOT_CONTAINER_ID} .cms-grid-3 { grid-template-columns: 1fr; }
        #${ROOT_CONTAINER_ID} .cms-cat-grid.cols-3,
        #${ROOT_CONTAINER_ID} .cms-cat-grid.cols-4,
        #${ROOT_CONTAINER_ID} .cms-cat-grid.cols-5,
        #${ROOT_CONTAINER_ID} .cms-prod-grid { grid-template-columns: repeat(2, 1fr); }
        #${ROOT_CONTAINER_ID} .cms-hero-title { font-size: 27px; }
        #${ROOT_CONTAINER_ID} .cms-seasonal { flex-direction: column; align-items: flex-start; }
      }
    `;
  }

  // =========================================================================
  // BO‘LIMLARNI RENDER QILISH
  // =========================================================================

  function cardClass(style) {
    if (style === "glass-blue") return "cms-card card-glass-blue";
    if (style === "soft-emerald") return "cms-card card-soft-emerald";
    if (style === "bordered") return "cms-card card-bordered";
    return "cms-card card-clean-white";
  }

  function renderSection(sec, theme, catalog) {
    const c = sec.content || {};
    const d = sec.design || {};
    const bg = sanitizeHex(d.backgroundColor, "#FFFFFF");
    const fg = sanitizeHex(d.textColor, "#402022");
    const accent = sanitizeHex(d.accentColor, sanitizeHex(theme.primaryColor, "#00774A"));
    const pt = Math.min(Math.max(Number(d.paddingTop ?? 48), 0), 140);
    const pb = Math.min(Math.max(Number(d.paddingBottom ?? 48), 0), 140);
    const maxW = d.containerWidth === "lg" ? "1024px" : d.containerWidth === "full" ? "100%" : "1200px";
    const align = ["left", "center", "right"].includes(d.alignment) ? d.alignment : "left";
    const cls = cardClass(d.cardStyle);

    let inner = "";

    if (sec.type === "hero_banner") {
      const badge = t(c.badge);
      const title = t(c.title);
      const subtitle = t(c.subtitle);
      const cta1 = t(c.primaryCtaText);
      const cta1Url = sanitizeUrl(c.primaryCtaUrl, "#catalog");
      const cta2 = t(c.secondaryCtaText);
      const cta2Url = sanitizeUrl(c.secondaryCtaUrl, "#ai-scanner");
      const img = sanitizeImg(c.imageUrl);

      inner = `
        <div class="cms-hero-grid ${align === "center" ? "centered" : ""}">
          <div style="text-align:${align};">
            ${
              badge
                ? `<span class="cms-pill" style="background:${accent}18;color:${accent};border-color:${accent}33;">${escapeHtml(
                    badge
                  )}</span>`
                : ""
            }
            <h1 class="cms-hero-title">${escapeHtml(title)}</h1>
            ${subtitle ? `<p class="cms-hero-sub">${escapeHtml(subtitle)}</p>` : ""}
            <div class="cms-hero-actions" style="justify-content:${
              align === "center" ? "center" : align === "right" ? "flex-end" : "flex-start"
            };">
              ${
                cta1
                  ? `<a href="${escapeHtml(cta1Url)}" class="cms-btn-solid" style="background:${accent};">${escapeHtml(
                      cta1
                    )}</a>`
                  : ""
              }
              ${
                cta2
                  ? `<a href="${escapeHtml(cta2Url)}" class="cms-btn-outline" style="border-color:${accent}44;color:${accent};">${escapeHtml(
                      cta2
                    )}</a>`
                  : ""
              }
            </div>
          </div>
          ${
            img
              ? `<div><img class="cms-hero-img" src="${escapeHtml(img)}" alt="${escapeHtml(
                  t(c.imageAlt) || title
                )}" loading="eager" /></div>`
              : ""
          }
        </div>
      `;
    } else if (sec.type === "agro_services_bar") {
      const services = [];
      if (c.showAiScanner !== false) {
        services.push({
          icon: "sparkles",
          href: "#ai-scanner",
          name: "AI O‘simlik Skaneri",
          desc: "Barg va meva rasmidan kasallik va zararkunandalarni aniqlash",
        });
      }
      if (c.showFertilizerCalc !== false) {
        services.push({
          icon: "flask",
          href: "#fertilizer-calc",
          name: "O‘g‘itlash Kalkulyatori",
          desc: "Ekin turi va maydonga qarab NPK hamda fertirigatsiya me'yorlari",
        });
      }
      if (c.showIrrigationCalc !== false) {
        services.push({
          icon: "droplet",
          href: "#irrigation-calc",
          name: "Sug‘orish Kalkulyatori",
          desc: "Tomchilatib sug‘orish uchun suv sarfi va uskuna hisob-kitobi",
        });
      }
      inner = `
        <div class="cms-head" style="text-align:${align};">
          <h2 class="cms-title">${escapeHtml(t(c.title))}</h2>
          ${t(c.subtitle) ? `<p class="cms-sub">${escapeHtml(t(c.subtitle))}</p>` : ""}
        </div>
        <div class="cms-grid-3">
          ${services
            .map(
              (s) => `
            <a href="${s.href}" class="${cls} cms-srv-card">
              <div class="cms-icon-box" style="background:${accent}18;color:${accent};">${getSvgIcon(s.icon)}</div>
              <h3>${escapeHtml(s.name)}</h3>
              <p>${escapeHtml(s.desc)}</p>
            </a>
          `
            )
            .join("")}
        </div>
      `;
    } else if (sec.type === "categories_grid") {
      const cols = Math.min(Math.max(Number(c.columns || 4), 3), 5);
      const showCounts = c.showProductCounts !== false;
      const countsObj = catalog?.categoryCounts || {};
      const entries = Object.entries(countsObj);
      const items =
        entries.length > 0
          ? entries.slice(0, 8).map(([name, count], idx) => ({
              name,
              count,
              icon: DEFAULT_CATEGORIES[idx % DEFAULT_CATEGORIES.length].icon,
              desc: "Sertifikatlangan agro-mahsulotlar",
            }))
          : DEFAULT_CATEGORIES.map((dc) => ({ ...dc, count: 0 }));

      inner = `
        <div class="cms-head" style="text-align:${align};">
          <h2 class="cms-title">${escapeHtml(t(c.title))}</h2>
          ${t(c.subtitle) ? `<p class="cms-sub">${escapeHtml(t(c.subtitle))}</p>` : ""}
        </div>
        <div class="cms-cat-grid cols-${cols}">
          ${items
            .map(
              (cat) => `
            <a href="#catalog" data-cms-filter-category="${escapeHtml(cat.name)}" class="${cls} cms-cat-card">
              <div class="cms-icon-box" style="background:${accent}16;color:${accent};">${getSvgIcon(cat.icon)}</div>
              <div>
                <h3>${escapeHtml(cat.name)}</h3>
                <p>${escapeHtml(cat.desc)}</p>
                ${
                  showCounts && cat.count > 0
                    ? `<strong style="font-size:12.5px;color:${accent};">${Number(cat.count)} ta mahsulot →</strong>`
                    : ""
                }
              </div>
            </a>
          `
            )
            .join("")}
        </div>
      `;
    } else if (sec.type === "featured_products") {
      const allProds = Array.isArray(catalog?.products) ? catalog.products : [];
      const maxItems = Math.min(Math.max(Number(c.maxItems || 8), 2), 16);
      const picked = Array.isArray(c.productIds) ? c.productIds.map(String) : [];
      let list = [];

      if (c.sourceMode === "manual" && picked.length > 0) {
        const map = new Map(allProds.map((p) => [String(p.id), p]));
        list = picked.map((id) => map.get(id)).filter(Boolean);
      } else {
        list = allProds.slice(0, maxItems);
      }

      if (list.length === 0) return "";

      inner = `
        <div class="cms-head-row">
          <div style="text-align:${align};">
            <h2 class="cms-title">${escapeHtml(t(c.title))}</h2>
            ${t(c.subtitle) ? `<p class="cms-sub">${escapeHtml(t(c.subtitle))}</p>` : ""}
          </div>
          ${
            t(c.ctaText)
              ? `<a href="${escapeHtml(sanitizeUrl(c.ctaUrl, "#catalog"))}" class="cms-btn-outline" style="border-color:${accent}44;color:${accent};">${escapeHtml(
                  t(c.ctaText)
                )}</a>`
              : ""
          }
        </div>
        <div class="cms-prod-grid">
          ${list
            .map((p) => {
              const pImg = sanitizeImg(p.image_url);
              return `
              <div class="${cls} cms-prod-card">
                <div class="cms-prod-thumb">
                  ${
                    pImg
                      ? `<img src="${escapeHtml(pImg)}" alt="${escapeHtml(p.name)}" loading="lazy" />`
                      : `<div style="color:${accent};">${getSvgIcon("sprout")}</div>`
                  }
                </div>
                <div class="cms-prod-body">
                  <h4>${escapeHtml(p.name)}</h4>
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                    <div>
                      <div style="font-size:14.5px;font-weight:800;color:${accent};">${escapeHtml(
                formatSum(p.price)
              )}</div>
                      <div style="font-size:11.5px;color:#746767;">1 ${escapeHtml(p.unit || "dona")}</div>
                    </div>
                    <button
                      type="button"
                      data-cms-add-cart="${escapeHtml(p.id)}"
                      style="width:34px;height:34px;border:0;border-radius:9px;background:${accent};color:#fff;font-size:18px;font-weight:700;cursor:pointer;"
                      title="Savatga qo‘shish"
                    >+</button>
                  </div>
                </div>
              </div>
            `;
            })
            .join("")}
        </div>
      `;
    } else if (sec.type === "irrigation_promo") {
      const img = sanitizeImg(c.imageUrl);
      inner = `
        <div class="${cls} cms-split">
          <div style="text-align:${align};">
            ${
              t(c.badge)
                ? `<span class="cms-pill" style="background:${accent}18;color:${accent};border-color:${accent}33;">${escapeHtml(
                    t(c.badge)
                  )}</span>`
                : ""
            }
            <h2 class="cms-title">${escapeHtml(t(c.title))}</h2>
            ${t(c.description) ? `<p class="cms-sub" style="margin-top:10px;">${escapeHtml(t(c.description))}</p>` : ""}
            ${
              t(c.ctaText)
                ? `<div style="margin-top:20px;"><a href="${escapeHtml(
                    sanitizeUrl(c.ctaUrl, "#irrigation")
                  )}" class="cms-btn-solid" style="background:${accent};">${escapeHtml(t(c.ctaText))}</a></div>`
                : ""
            }
          </div>
          ${img ? `<div><img src="${escapeHtml(img)}" alt="${escapeHtml(t(c.imageAlt) || t(c.title))}" loading="lazy" /></div>` : ""}
        </div>
      `;
    } else if (sec.type === "about_agromarket") {
      const highlights = Array.isArray(c.highlights) ? c.highlights : [];
      inner = `
        <div class="cms-head" style="text-align:${align};">
          <h2 class="cms-title">${escapeHtml(t(c.title))}</h2>
          ${t(c.subtitle) ? `<p class="cms-sub">${escapeHtml(t(c.subtitle))}</p>` : ""}
        </div>
        <div class="cms-grid-3">
          ${highlights
            .map(
              (h) => `
            <div class="${cls} cms-about-card">
              <div class="cms-icon-box" style="background:${accent}18;color:${accent};">${getSvgIcon(
                h.icon || "shield-check"
              )}</div>
              <h3>${escapeHtml(t(h.title))}</h3>
              <p>${escapeHtml(t(h.text))}</p>
            </div>
          `
            )
            .join("")}
        </div>
      `;
    } else if (sec.type === "contacts_map") {
      const phone = String(c.phone || "+998 93 889 88 08");
      const telHref = `tel:${phone.replace(/[^+\d]/g, "")}`;
      inner = `
        <div class="cms-head" style="text-align:${align};">
          <h2 class="cms-title">${escapeHtml(t(c.title))}</h2>
        </div>
        <div class="cms-contact-grid">
          <div class="${cls} cms-c-card">
            <div style="display:flex;gap:12px;margin-bottom:14px;">
              <div class="cms-icon-box" style="background:${accent}18;color:${accent};">${getSvgIcon("pin")}</div>
              <div><strong>Manzilimiz</strong><p style="margin:3px 0 0;color:#746767;font-size:14px;">${escapeHtml(
                t(c.address)
              )}</p></div>
            </div>
            <div style="display:flex;gap:12px;margin-bottom:14px;">
              <div class="cms-icon-box" style="background:${accent}18;color:${accent};">${getSvgIcon("phone")}</div>
              <div><strong>Telefon</strong><p style="margin:3px 0 0;font-size:14px;"><a href="${escapeHtml(
                telHref
              )}" style="color:${accent};font-weight:700;text-decoration:none;">${escapeHtml(phone)}</a></p></div>
            </div>
            <div style="display:flex;gap:12px;">
              <div class="cms-icon-box" style="background:${accent}18;color:${accent};">${getSvgIcon("clock")}</div>
              <div><strong>Ish vaqti</strong><p style="margin:3px 0 0;color:#746767;font-size:14px;">${escapeHtml(
                t(c.workingHours)
              )}</p></div>
            </div>
          </div>

          ${
            c.showInquiryForm !== false
              ? `<form class="${cls} cms-c-card" data-cms-inquiry-form="1">
                  <h3 style="margin:0 0 12px;font-size:17px;">Agronomga savol yoki buyurtma qoldiring</h3>
                  <input type="text" name="name" required class="cms-c-input" placeholder="Ismingiz va familiyangiz" />
                  <input type="tel" name="phone" required class="cms-c-input" placeholder="+998 (__) ___-__-__" />
                  <textarea name="message" rows="3" required class="cms-c-input" placeholder="Ekin turi yoki kerakli mahsulot..."></textarea>
                  <button type="submit" class="cms-btn-solid" style="background:${accent};width:100%;">Xabarni yuborish</button>
                </form>`
              : ""
          }
        </div>
      `;
    } else if (sec.type === "seasonal_promo_banner") {
      const img = sanitizeImg(c.imageUrl);
      inner = `
        <div class="${cls} cms-seasonal" style="border-left:5px solid ${accent};">
          <div>
            ${
              t(c.badge)
                ? `<span class="cms-pill" style="background:${accent}18;color:${accent};border-color:${accent}33;">${escapeHtml(
                    t(c.badge)
                  )}</span>`
                : ""
            }
            <h2 class="cms-title" style="font-size:23px;">${escapeHtml(t(c.title))}</h2>
            ${t(c.description) ? `<p class="cms-sub">${escapeHtml(t(c.description))}</p>` : ""}
          </div>
          <div style="display:flex;align-items:center;gap:14px;">
            ${img ? `<img src="${escapeHtml(img)}" alt="" style="width:104px;height:72px;object-fit:cover;border-radius:10px;" />` : ""}
            ${
              t(c.ctaText)
                ? `<a href="${escapeHtml(sanitizeUrl(c.ctaUrl, "#catalog"))}" class="cms-btn-solid" style="background:${accent};white-space:nowrap;">${escapeHtml(
                    t(c.ctaText)
                  )}</a>`
                : ""
            }
          </div>
        </div>
      `;
    }

    if (!inner) return "";

    return `
      <section class="cms-sec" data-cms-section="${escapeHtml(sec.type)}" style="background:${bg};color:${fg};padding-top:${pt}px;padding-bottom:${pb}px;">
        <div class="cms-wrap" style="max-width:${maxW};">${inner}</div>
      </section>
    `;
  }

  // =========================================================================
  // INTERAKTIV HODISALAR
  // =========================================================================

  function bindEvents(rootEl, catalog) {
    const prodMap = new Map((catalog?.products || []).map((p) => [String(p.id), p]));

    rootEl.querySelectorAll("[data-cms-add-cart]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pid = String(btn.getAttribute("data-cms-add-cart"));
        const prod = prodMap.get(pid);
        if (!prod) return;

        if (typeof global.addToCart === "function") {
          global.addToCart(prod);
        } else if (global.BogbonCart && typeof global.BogbonCart.add === "function") {
          global.BogbonCart.add(prod);
        } else {
          global.dispatchEvent(new CustomEvent("bogbon:add-to-cart", { detail: prod }));
        }

        const prev = btn.textContent;
        btn.textContent = "✓";
        setTimeout(() => {
          btn.textContent = prev;
        }, 900);
      });
    });

    rootEl.querySelectorAll("[data-cms-filter-category]").forEach((link) => {
      link.addEventListener("click", () => {
        const cat = link.getAttribute("data-cms-filter-category");
        global.dispatchEvent(new CustomEvent("bogbon:select-category", { detail: { category: cat } }));
      });
    });

    const form = rootEl.querySelector("[data-cms-inquiry-form]");
    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const name = String(fd.get("name") || "").trim();
        const phone = String(fd.get("phone") || "").trim();
        const message = String(fd.get("message") || "").trim();
        const text = encodeURIComponent(
          `Assalomu alaykum! Bog‘Bon Agromarket saytidan so‘rov:\nIsm: ${name}\nTel: ${phone}\nXabar: ${message}`
        );
        global.open(`https://t.me/+998938898808?text=${text}`, "_blank", "noopener");
        form.reset();
      });
    }
  }

  // =========================================================================
  // XAVFSIZ RENDER (FAQAT MAXSUS SLOT TOPILGANDA CHIZADI, HECH NARSANI YASHIRMAYDI)
  // =========================================================================

  function renderPublishedHomepage() {
    if (!cmsPayload || !Array.isArray(cmsPayload.sections) || cmsPayload.sections.length === 0) {
      return;
    }

    const slot = document.querySelector(SLOT_SELECTOR);
    if (!slot) {
      // Slot hali index.html ga qo‘yilmagan bo‘lsa, mavjud sayt dizayniga umuman tegmaymiz
      return;
    }

    const visibleSections = cmsPayload.sections.filter((s) => s && s.visible !== false);
    if (visibleSections.length === 0) return;

    ensureStyles(cmsPayload.theme_settings || {});

    let rootEl = slot.querySelector(`#${ROOT_CONTAINER_ID}`);
    if (!rootEl) {
      rootEl = document.createElement("div");
      rootEl.id = ROOT_CONTAINER_ID;
      slot.innerHTML = "";
      slot.appendChild(rootEl);
    }

    rootEl.innerHTML = visibleSections
      .map((sec) => renderSection(sec, cmsPayload.theme_settings || {}, cmsPayload.catalog || {}))
      .join("");

    bindEvents(rootEl, cmsPayload.catalog || {});
  }

  function watchLanguageChanges() {
    document.addEventListener("click", (e) => {
      const langBtn = e.target.closest("[data-lang], [data-set-lang], .lang-btn");
      if (!langBtn) return;
      setTimeout(() => {
        const nextLang = detectActiveLang();
        if (nextLang !== currentLang) {
          currentLang = nextLang;
          renderPublishedHomepage();
        }
      }, 40);
    });

    if (typeof MutationObserver !== "undefined") {
      const obs = new MutationObserver(() => {
        const nextLang = detectActiveLang();
        if (nextLang !== currentLang) {
          currentLang = nextLang;
          renderPublishedHomepage();
        }
      });
      obs.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    }
  }

  async function loadPublishedConfig() {
    try {
      const res = await fetch(CONFIG_ENDPOINT, {
        method: "GET",
        headers: { Accept: "application/json" },
      });
      if (!res.ok) return;

      const json = await res.json();
      if (!json || !json.ok || json.fallback || !json.data) {
        return;
      }

      cmsPayload = json.data;
      renderPublishedHomepage();
    } catch (_) {}
  }

  function init() {
    watchLanguageChanges();
    loadPublishedConfig();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  global.BogbonHomepageCMS = {
    reload: loadPublishedConfig,
    setLang: (lang) => {
      if (["uz", "ru", "en"].includes(lang)) {
        currentLang = lang;
        renderPublishedHomepage();
      }
    },
  };
})(window);
