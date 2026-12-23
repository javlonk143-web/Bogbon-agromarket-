// admin/js/homepage-builder.preview.js
// Bogbon Admin — Home Page Builder izolyatsiyalangan Desktop (1280px) va Mobile (375px) Live Preview

(function (global) {
  "use strict";

  global.BogbonAdmin = global.BogbonAdmin || {};

  const VIEWPORT_SPECS = {
    desktop: { width: 1280, label: "Desktop (1280px)" },
    mobile: { width: 375, label: "Mobile (375px)" },
  };

  const DEFAULT_CATEGORIES = [
    { name: "Elita urug‘lar", icon: "seed", desc: "Sertifikatlangan bug‘doy va sabzavot urug‘lari" },
    { name: "Mineral va suyuq o‘g‘itlar", icon: "flask", desc: "NPK, mikroelementlar va fertirigatsiya" },
    { name: "Biostimulyatorlar", icon: "sprout", desc: "Ildiz va hosil rivojini tezlatuvchilar" },
    { name: "Himoya vositalari", icon: "shield", desc: "Fungitsid, insektitsid va gerbitsidlar" },
    { name: "Sug‘orish uskunalari", icon: "droplet", desc: "Tomchilatib va yomg‘irlatib sug‘orish" },
  ];

  let hostEl = null;
  let iframeEl = null;
  let resizeObserver = null;
  let renderTimer = null;

  let state = {
    sections: [],
    theme: {
      palette: "light-blue-glass",
      primaryColor: "#00774A",
      secondaryColor: "#004762",
      surfaceColor: "#FFFFFF",
      borderRadius: 16,
      fontFamily: "Inter, system-ui, sans-serif",
    },
    selectedSectionId: null,
    viewport: "desktop", // "desktop" | "mobile"
    lang: "uz", // "uz" | "ru" | "en"
    catalog: { products: [], categories: [] },
    onSelectSection: null,
  };

  // =========================================================================
  // XAVFSIZLIK YORDAMCHILARI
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

  function sanitizeImg(val) {
    const s = String(val ?? "").trim();
    if (!s) return "";
    if (s.startsWith("/") && !s.startsWith("//")) return s.replace(/[<>"'`\s]/g, "");
    if (/^https:\/\//i.test(s)) return s.replace(/[<>"'`]/g, "");
    return "";
  }

  function t(value, lang = state.lang) {
    const reg = global.BogbonAdmin.homepageRegistry;
    if (reg && typeof reg.getLocalizedText === "function") {
      return reg.getLocalizedText(value, lang);
    }
    if (!value) return "";
    if (typeof value === "string") return value;
    return value[lang] || value.uz || value.ru || value.en || "";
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
  // HAR BIR BO‘LIM UCHUN HTML GENERATORLAR
  // =========================================================================

  function getContainerMaxWidth(widthKey) {
    if (widthKey === "lg") return "1024px";
    if (widthKey === "full") return "100%";
    return "1200px";
  }

  function getCardClass(cardStyle) {
    if (cardStyle === "glass-blue") return "bg-card card-glass-blue";
    if (cardStyle === "soft-emerald") return "bg-card card-soft-emerald";
    if (cardStyle === "bordered") return "bg-card card-bordered";
    return "bg-card card-clean-white";
  }

  function renderHeroBanner(sec, theme) {
    const c = sec.content || {};
    const d = sec.design || {};
    const badge = t(c.badge);
    const title = t(c.title);
    const subtitle = t(c.subtitle);
    const cta1 = t(c.primaryCtaText);
    const cta2 = t(c.secondaryCtaText);
    const imgUrl = sanitizeImg(c.imageUrl);
    const imgAlt = t(c.imageAlt) || title;
    const accent = sanitizeHex(d.accentColor, theme.primaryColor);
    const align = d.alignment || "left";

    return `
      <div class="hero-grid ${align === "center" ? "hero-centered" : ""}">
        <div class="hero-copy" style="text-align:${escapeHtml(align)};">
          ${
            badge
              ? `<span class="pill-badge" style="background:${accent}18;color:${accent};border-color:${accent}33;">${escapeHtml(
                  badge
                )}</span>`
              : ""
          }
          <h1 class="hero-title">${escapeHtml(title)}</h1>
          ${subtitle ? `<p class="hero-sub">${escapeHtml(subtitle)}</p>` : ""}
          <div class="hero-actions" style="justify-content:${
            align === "center" ? "center" : align === "right" ? "flex-end" : "flex-start"
          };">
            ${
              cta1
                ? `<span class="btn-solid" style="background:${accent};">${escapeHtml(cta1)}</span>`
                : ""
            }
            ${
              cta2
                ? `<span class="btn-outline" style="border-color:${accent}44;color:${accent};">${escapeHtml(
                    cta2
                  )}</span>`
                : ""
            }
          </div>
          <div class="hero-trust">
            <span>✓ Sertifikatlangan urug‘ va o‘g‘itlar</span>
            <span>✓ Jomboy omboridan tezkor yetkazish</span>
          </div>
        </div>

        <div class="hero-media">
          ${
            imgUrl
              ? `<div class="hero-img-wrap"><img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(imgAlt)}" /></div>`
              : `<div class="hero-placeholder" style="border-color:${accent}33;">
                  <div class="hp-top">
                    <span class="hp-dot" style="background:${accent};"></span>
                    <span>Bog‘bon Agromarket • Jomboy</span>
                  </div>
                  <div class="hp-stats">
                    <div class="hp-stat">
                      <strong>500+</strong>
                      <span>Agro-mahsulotlar</span>
                    </div>
                    <div class="hp-stat">
                      <strong>AI</strong>
                      <span>O‘simlik diagnostikasi</span>
                    </div>
                    <div class="hp-stat">
                      <strong>24/7</strong>
                      <span>Agronom maslahati</span>
                    </div>
                  </div>
                  <div class="hp-note">Banner rasmini o‘ng paneldagi <b>Media Manager</b> orqali tanlang</div>
                </div>`
          }
        </div>
      </div>
    `;
  }

  function renderAgroServicesBar(sec, theme) {
    const c = sec.content || {};
    const d = sec.design || {};
    const title = t(c.title);
    const subtitle = t(c.subtitle);
    const accent = sanitizeHex(d.accentColor, theme.secondaryColor);
    const cardCls = getCardClass(d.cardStyle);

    const services = [];
    if (c.showAiScanner !== false) {
      services.push({
        icon: "sparkles",
        badge: "AI Diagnostika",
        name: "AI O‘simlik Skaneri",
        desc: "Barg va meva rasmidan kasallik va zararkunandalarni aniqlash",
      });
    }
    if (c.showFertilizerCalc !== false) {
      services.push({
        icon: "flask",
        badge: "Agrokimyo",
        name: "O‘g‘itlash Kalkulyatori",
        desc: "Ekin turi va maydonga qarab NPK hamda fertirigatsiya me'yorlari",
      });
    }
    if (c.showIrrigationCalc !== false) {
      services.push({
        icon: "droplet",
        badge: "Gidromodul",
        name: "Sug‘orish Kalkulyatori",
        desc: "Tomchilatib sug‘orish uchun suv sarfi va uskuna hisob-kitobi",
      });
    }

    return `
      <div class="sec-head" style="text-align:${escapeHtml(d.alignment || "center")};">
        ${title ? `<h2 class="sec-title">${escapeHtml(title)}</h2>` : ""}
        ${subtitle ? `<p class="sec-sub">${escapeHtml(subtitle)}</p>` : ""}
      </div>
      ${
        services.length === 0
          ? `<div class="empty-hint">Barcha xizmat kartochkalari o‘chirib qo‘yilgan</div>`
          : `<div class="grid-3">
              ${services
                .map(
                  (s) => `
                <div class="${cardCls} srv-card">
                  <div class="srv-top">
                    <div class="icon-box" style="background:${accent}18;color:${accent};">
                      ${getSvgIcon(s.icon)}
                    </div>
                    <span class="mini-tag" style="color:${accent};background:${accent}14;">${escapeHtml(
                    s.badge
                  )}</span>
                  </div>
                  <h3>${escapeHtml(s.name)}</h3>
                  <p>${escapeHtml(s.desc)}</p>
                </div>
              `
                )
                .join("")}
            </div>`
      }
    `;
  }

  function renderCategoriesGrid(sec, theme) {
    const c = sec.content || {};
    const d = sec.design || {};
    const title = t(c.title);
    const subtitle = t(c.subtitle);
    const cols = Number(c.columns || 4);
    const showCounts = c.showProductCounts !== false;
    const accent = sanitizeHex(d.accentColor, theme.primaryColor);
    const cardCls = getCardClass(d.cardStyle);

    const liveCats = Array.isArray(state.catalog?.categories) ? state.catalog.categories : [];
    const items =
      liveCats.length > 0
        ? liveCats.slice(0, 8).map((cat, idx) => ({
            name: cat.name,
            count: cat.count,
            icon: DEFAULT_CATEGORIES[idx % DEFAULT_CATEGORIES.length].icon,
            desc: "Katalogdagi sertifikatlangan mahsulotlar",
          }))
        : DEFAULT_CATEGORIES.map((dc, i) => ({
            ...dc,
            count: (i + 1) * 14,
          }));

    return `
      <div class="sec-head" style="text-align:${escapeHtml(d.alignment || "left")};">
        ${title ? `<h2 class="sec-title">${escapeHtml(title)}</h2>` : ""}
        ${subtitle ? `<p class="sec-sub">${escapeHtml(subtitle)}</p>` : ""}
      </div>
      <div class="cat-grid cols-${cols}">
        ${items
          .map(
            (cat) => `
          <div class="${cardCls} cat-card">
            <div class="icon-box" style="background:${accent}16;color:${accent};">
              ${getSvgIcon(cat.icon)}
            </div>
            <div class="cat-info">
              <h3>${escapeHtml(cat.name)}</h3>
              <p>${escapeHtml(cat.desc)}</p>
              ${
                showCounts
                  ? `<span class="cat-count" style="color:${accent};">${Number(
                      cat.count || 0
                    )} ta mahsulot →</span>`
                  : ""
              }
            </div>
          </div>
        `
          )
          .join("")}
      </div>
    `;
  }

  function renderFeaturedProducts(sec, theme) {
    const c = sec.content || {};
    const d = sec.design || {};
    const title = t(c.title);
    const subtitle = t(c.subtitle);
    const ctaText = t(c.ctaText);
    const maxItems = Math.min(Math.max(Number(c.maxItems || 8), 2), 16);
    const sourceMode = c.sourceMode || "auto_popular";
    const pickedIds = Array.isArray(c.productIds) ? c.productIds.map(String) : [];
    const accent = sanitizeHex(d.accentColor, theme.primaryColor);
    const cardCls = getCardClass(d.cardStyle);

    const allProducts = Array.isArray(state.catalog?.products) ? state.catalog.products : [];
    let list = [];

    if (sourceMode === "manual" && pickedIds.length > 0) {
      const map = new Map(allProducts.map((p) => [String(p.id), p]));
      list = pickedIds.map((id) => map.get(id)).filter(Boolean);
    } else if (sourceMode === "auto_newest") {
      list = allProducts.slice().reverse().slice(0, maxItems);
    } else {
      list = allProducts.slice(0, maxItems);
    }

    if (list.length === 0) {
      list = [
        { name: "Timiryazevka 150 (Elita bug‘doy)", category: "Elita urug‘lar", price: 8500, unit: "kg" },
        { name: "NPK 20-20-20 + ME (Suvda eruvchan)", category: "Mineral o‘g‘itlar", price: 32000, unit: "kg" },
        { name: "Amino-Plus Biostimulyator 1L", category: "Biostimulyatorlar", price: 115000, unit: "dona" },
        { name: "Tomchilatib sug‘orish lentasi 16mm", category: "Sug‘orish", price: 1450, unit: "metr" },
      ].slice(0, maxItems);
    }

    return `
      <div class="sec-head-row">
        <div style="text-align:${escapeHtml(d.alignment || "left")};">
          ${title ? `<h2 class="sec-title">${escapeHtml(title)}</h2>` : ""}
          ${subtitle ? `<p class="sec-sub">${escapeHtml(subtitle)}</p>` : ""}
        </div>
        ${
          ctaText
            ? `<span class="btn-outline" style="border-color:${accent}44;color:${accent};">${escapeHtml(
                ctaText
              )}</span>`
            : ""
        }
      </div>

      <div class="prod-grid">
        ${list
          .map((p) => {
            const pImg = sanitizeImg(p.image_url);
            return `
            <div class="${cardCls} prod-card">
              <div class="prod-thumb">
                ${
                  pImg
                    ? `<img src="${escapeHtml(pImg)}" alt="${escapeHtml(p.name)}" />`
                    : `<div class="prod-no-img" style="color:${accent};">${getSvgIcon("sprout")}</div>`
                }
                <span class="prod-cat-tag">${escapeHtml(p.category || "Agro")}</span>
              </div>
              <div class="prod-body">
                <h4 title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</h4>
                <div class="prod-foot">
                  <div>
                    <div class="prod-price" style="color:${accent};">${escapeHtml(
              formatSum(p.price)
            )}</div>
                    <div class="prod-unit">1 ${escapeHtml(p.unit || "dona")}</div>
                  </div>
                  <span class="prod-cart-btn" style="background:${accent};">+</span>
                </div>
              </div>
            </div>
          `;
          })
          .join("")}
      </div>
    `;
  }

  function renderIrrigationPromo(sec, theme) {
    const c = sec.content || {};
    const d = sec.design || {};
    const badge = t(c.badge);
    const title = t(c.title);
    const desc = t(c.description);
    const ctaText = t(c.ctaText);
    const imgUrl = sanitizeImg(c.imageUrl);
    const imgAlt = t(c.imageAlt) || title;
    const accent = sanitizeHex(d.accentColor, theme.secondaryColor);
    const cardCls = getCardClass(d.cardStyle);

    return `
      <div class="${cardCls} promo-split">
        <div class="promo-text" style="text-align:${escapeHtml(d.alignment || "left")};">
          ${
            badge
              ? `<span class="pill-badge" style="background:${accent}18;color:${accent};border-color:${accent}33;">${escapeHtml(
                  badge
                )}</span>`
              : ""
          }
          ${title ? `<h2 class="sec-title">${escapeHtml(title)}</h2>` : ""}
          ${desc ? `<p class="sec-sub" style="margin-top:10px;">${escapeHtml(desc)}</p>` : ""}
          <div class="promo-chips">
            <span>• Magistral quvurlar va shlanglar</span>
            <span>• Filtrlar, klapanlar va fitinglar</span>
            <span>• Bepul gidravlik loyihalash</span>
          </div>
          ${
            ctaText
              ? `<div style="margin-top:18px;"><span class="btn-solid" style="background:${accent};">${escapeHtml(
                  ctaText
                )}</span></div>`
              : ""
          }
        </div>
        <div class="promo-media">
          ${
            imgUrl
              ? `<img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(imgAlt)}" />`
              : `<div class="promo-placeholder" style="border-color:${accent}33;color:${accent};">
                  ${getSvgIcon("droplet")}
                  <strong>Tomchilatib va yomg‘irlatib sug‘orish</strong>
                  <span>Omborda barcha butlovchi qismlar mavjud</span>
                </div>`
          }
        </div>
      </div>
    `;
  }

  function renderAboutAgromarket(sec, theme) {
    const c = sec.content || {};
    const d = sec.design || {};
    const title = t(c.title);
    const subtitle = t(c.subtitle);
    const highlights = Array.isArray(c.highlights) ? c.highlights : [];
    const accent = sanitizeHex(d.accentColor, theme.primaryColor);
    const cardCls = getCardClass(d.cardStyle);

    return `
      <div class="sec-head" style="text-align:${escapeHtml(d.alignment || "center")};">
        ${title ? `<h2 class="sec-title">${escapeHtml(title)}</h2>` : ""}
        ${subtitle ? `<p class="sec-sub">${escapeHtml(subtitle)}</p>` : ""}
      </div>
      <div class="grid-3">
        ${highlights
          .map(
            (h) => `
          <div class="${cardCls} about-card">
            <div class="icon-box" style="background:${accent}18;color:${accent};">
              ${getSvgIcon(h.icon || "shield-check")}
            </div>
            <h3>${escapeHtml(t(h.title))}</h3>
            <p>${escapeHtml(t(h.text))}</p>
          </div>
        `
          )
          .join("")}
      </div>
    `;
  }

  function renderContactsMap(sec, theme) {
    const c = sec.content || {};
    const d = sec.design || {};
    const title = t(c.title);
    const address = t(c.address);
    const phone = String(c.phone || "+998 93 889 88 08");
    const hours = t(c.workingHours);
    const showForm = c.showInquiryForm !== false;
    const showMap = c.showSatelliteMap !== false;
    const accent = sanitizeHex(d.accentColor, theme.secondaryColor);
    const cardCls = getCardClass(d.cardStyle);

    return `
      <div class="sec-head" style="text-align:${escapeHtml(d.alignment || "left")};">
        ${title ? `<h2 class="sec-title">${escapeHtml(title)}</h2>` : ""}
      </div>
      <div class="contact-grid">
        <div class="${cardCls} contact-info-card">
          <div class="c-row">
            <div class="icon-box" style="background:${accent}18;color:${accent};">${getSvgIcon("pin")}</div>
            <div>
              <strong>Manzilimiz</strong>
              <p>${escapeHtml(address)}</p>
            </div>
          </div>
          <div class="c-row">
            <div class="icon-box" style="background:${accent}18;color:${accent};">${getSvgIcon("phone")}</div>
            <div>
              <strong>Telefon / Telegram</strong>
              <p>${escapeHtml(phone)}</p>
            </div>
          </div>
          <div class="c-row">
            <div class="icon-box" style="background:${accent}18;color:${accent};">${getSvgIcon("clock")}</div>
            <div>
              <strong>Ish vaqti</strong>
              <p>${escapeHtml(hours)}</p>
            </div>
          </div>

          ${
            showMap
              ? `<div class="sat-map-box">
                  <div class="sat-pin" style="background:${accent};">📍 Bog‘bon Agromarket (Jomboy)</div>
                  <span>Sun'iy yo‘ldosh xaritasi ko‘rinishi</span>
                </div>`
              : ""
          }
        </div>

        ${
          showForm
            ? `<div class="${cardCls} contact-form-card">
                <h3>Agronomga savol yoki buyurtma qoldiring</h3>
                <div class="mock-input">Ismingiz va familiyangiz</div>
                <div class="mock-input">+998 (__) ___-__-__</div>
                <div class="mock-textarea">Ekin turi, maydon gektari yoki kerakli mahsulot...</div>
                <span class="btn-solid" style="background:${accent};width:100%;justify-content:center;">Xabarni yuborish</span>
              </div>`
            : ""
        }
      </div>
    `;
  }

  function renderSeasonalPromoBanner(sec, theme) {
    const c = sec.content || {};
    const d = sec.design || {};
    const badge = t(c.badge);
    const title = t(c.title);
    const desc = t(c.description);
    const ctaText = t(c.ctaText);
    const imgUrl = sanitizeImg(c.imageUrl);
    const accent = sanitizeHex(d.accentColor, theme.primaryColor);
    const cardCls = getCardClass(d.cardStyle);

    return `
      <div class="${cardCls} seasonal-box" style="border-left:5px solid ${accent};">
        <div class="seasonal-copy">
          ${
            badge
              ? `<span class="pill-badge" style="background:${accent}18;color:${accent};border-color:${accent}33;">${escapeHtml(
                  badge
                )}</span>`
              : ""
          }
          ${title ? `<h2 class="sec-title" style="font-size:22px;">${escapeHtml(title)}</h2>` : ""}
          ${desc ? `<p class="sec-sub">${escapeHtml(desc)}</p>` : ""}
        </div>
        <div class="seasonal-right">
          ${
            imgUrl
              ? `<img src="${escapeHtml(imgUrl)}" alt="" class="seasonal-thumb" />`
              : ""
          }
          ${
            ctaText
              ? `<span class="btn-solid" style="background:${accent};white-space:nowrap;">${escapeHtml(
                  ctaText
                )}</span>`
              : ""
          }
        </div>
      </div>
    `;
  }

  function renderSectionBody(sec, theme) {
    switch (sec.type) {
      case "hero_banner":
        return renderHeroBanner(sec, theme);
      case "agro_services_bar":
        return renderAgroServicesBar(sec, theme);
      case "categories_grid":
        return renderCategoriesGrid(sec, theme);
      case "featured_products":
        return renderFeaturedProducts(sec, theme);
      case "irrigation_promo":
        return renderIrrigationPromo(sec, theme);
      case "about_agromarket":
        return renderAboutAgromarket(sec, theme);
      case "contacts_map":
        return renderContactsMap(sec, theme);
      case "seasonal_promo_banner":
        return renderSeasonalPromoBanner(sec, theme);
      default:
        return `<div class="empty-hint">Noma'lum komponent: ${escapeHtml(sec.type)}</div>`;
    }
  }

  // =========================================================================
  // TO‘LIQ IFRAME HTML (SRCDOC) YARATISH
  // =========================================================================

  function buildPreviewDocument() {
    const theme = state.theme || {};
    const primary = sanitizeHex(theme.primaryColor, "#00774A");
    const secondary = sanitizeHex(theme.secondaryColor, "#004762");
    const surface = sanitizeHex(theme.surfaceColor, "#FFFFFF");
    const radius = Math.min(Math.max(Number(theme.borderRadius ?? 16), 0), 32);
    const fontFamily = String(theme.fontFamily || "Inter, system-ui, sans-serif").replace(/[<>"`;]/g, "");

    const visibleSections = (state.sections || []).filter((s) => s && s.visible !== false);
    const reg = global.BogbonAdmin.homepageRegistry;

    const sectionsHtml = visibleSections
      .map((sec) => {
        const d = sec.design || {};
        const bg = sanitizeHex(d.backgroundColor, "#FFFFFF");
        const fg = sanitizeHex(d.textColor, "#402022");
        const pt = Number(d.paddingTop ?? 48);
        const pb = Number(d.paddingBottom ?? 48);
        const maxW = getContainerMaxWidth(d.containerWidth);
        const isSelected = sec.id === state.selectedSectionId;
        const def = reg ? reg.getComponentDefinition(sec.type) : null;
        const typeLabel = def ? t(def.label, "uz") : sec.type;

        return `
          <section
            class="cms-sec-wrap ${isSelected ? "is-selected" : ""}"
            data-preview-section-id="${escapeHtml(sec.id)}"
            style="background:${bg};color:${fg};padding-top:${pt}px;padding-bottom:${pb}px;"
          >
            <div class="cms-sec-badge">${escapeHtml(typeLabel)}</div>
            <div class="cms-container" style="max-width:${maxW};">
              ${renderSectionBody(sec, theme)}
            </div>
          </section>
        `;
      })
      .join("");

    return `<!DOCTYPE html>
<html lang="${escapeHtml(state.lang)}">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>
  :root {
    --primary: ${primary};
    --secondary: ${secondary};
    --surface: ${surface};
    --radius: ${radius}px;
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: #ffffff;
    color: #402022;
    font-family: ${fontFamily};
    -webkit-font-smoothing: antialiased;
  }
  /* Simulyatsiya qilingan Bogbon Header */
  .site-header {
    position: sticky;
    top: 0;
    z-index: 40;
    background: rgba(255, 255, 255, 0.92);
    backdrop-filter: blur(10px);
    border-bottom: 1px solid #EADFCD;
    padding: 12px 24px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 10px;
    font-weight: 800;
    font-size: 17px;
    color: #402022;
  }
  .brand-logo {
    width: 34px;
    height: 34px;
    border-radius: 10px;
    background: linear-gradient(135deg, var(--primary), var(--secondary));
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 16px;
  }
  .nav-links {
    display: flex;
    align-items: center;
    gap: 18px;
    font-size: 13px;
    font-weight: 600;
    color: #746767;
  }
  .header-right {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .lang-pill {
    padding: 4px 10px;
    border-radius: 999px;
    background: #F6EFE3;
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    color: #5A3E3F;
  }
  .cart-pill {
    padding: 6px 12px;
    border-radius: 999px;
    background: var(--primary);
    color: #ffffff;
    font-size: 12px;
    font-weight: 600;
  }

  /* Section wrapper & Selection ring */
  .cms-sec-wrap {
    position: relative;
    transition: outline 0.15s ease;
    cursor: pointer;
    border-bottom: 1px solid rgba(148, 163, 184, 0.14);
  }
  .cms-sec-wrap:hover {
    outline: 2px dashed rgba(2, 132, 199, 0.55);
    outline-offset: -2px;
  }
  .cms-sec-wrap.is-selected {
    outline: 2.5px solid #004762;
    outline-offset: -2px;
  }
  .cms-sec-badge {
    position: absolute;
    top: 8px;
    right: 12px;
    z-index: 20;
    background: #402022;
    color: #ffffff;
    font-size: 11px;
    font-weight: 600;
    padding: 3px 9px;
    border-radius: 6px;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.15s ease;
  }
  .cms-sec-wrap:hover .cms-sec-badge,
  .cms-sec-wrap.is-selected .cms-sec-badge {
    opacity: 1;
  }
  .cms-sec-wrap.is-selected .cms-sec-badge {
    background: #004762;
  }

  .cms-container {
    margin: 0 auto;
    padding: 0 24px;
  }

  /* Card styles */
  .bg-card {
    border-radius: var(--radius);
    transition: transform 0.15s ease;
  }
  .card-clean-white {
    background: #ffffff;
    border: 1px solid #EADFCD;
    box-shadow: 0 4px 16px rgba(64, 32, 34, 0.04);
  }
  .card-glass-blue {
    background: rgba(255, 255, 255, 0.86);
    border: 1px solid #B6E4E5;
    box-shadow: 0 8px 24px rgba(2, 132, 199, 0.07);
  }
  .card-soft-emerald {
    background: #ffffff;
    border: 1px solid #B9E4C5;
    box-shadow: 0 6px 20px rgba(21, 128, 61, 0.06);
  }
  .card-bordered {
    background: #ffffff;
    border: 1.5px solid #DCCFBA;
  }

  /* Typography & Buttons */
  .pill-badge {
    display: inline-flex;
    align-items: center;
    padding: 5px 12px;
    border-radius: 999px;
    border: 1px solid transparent;
    font-size: 12px;
    font-weight: 700;
    margin-bottom: 12px;
  }
  .sec-head { margin-bottom: 26px; }
  .sec-head-row {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 24px;
    flex-wrap: wrap;
  }
  .sec-title {
    margin: 0;
    font-size: 26px;
    font-weight: 800;
    line-height: 1.22;
    letter-spacing: -0.02em;
  }
  .sec-sub {
    margin: 8px 0 0;
    font-size: 14.5px;
    line-height: 1.6;
    opacity: 0.78;
    max-width: 680px;
  }
  .btn-solid {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 11px 20px;
    border-radius: calc(var(--radius) * 0.7);
    color: #ffffff;
    font-size: 13.5px;
    font-weight: 700;
  }
  .btn-outline {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 10px 18px;
    border-radius: calc(var(--radius) * 0.7);
    border: 1.5px solid #DCCFBA;
    background: #ffffff;
    font-size: 13.5px;
    font-weight: 700;
  }
  .icon-box {
    width: 42px;
    height: 42px;
    border-radius: 12px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  /* Hero */
  .hero-grid {
    display: grid;
    grid-template-columns: 1.15fr 0.85fr;
    gap: 32px;
    align-items: center;
  }
  .hero-grid.hero-centered {
    grid-template-columns: 1fr;
  }
  .hero-title {
    margin: 0;
    font-size: 36px;
    font-weight: 800;
    line-height: 1.15;
    letter-spacing: -0.025em;
  }
  .hero-sub {
    margin: 14px 0 0;
    font-size: 15.5px;
    line-height: 1.65;
    opacity: 0.82;
  }
  .hero-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 22px;
  }
  .hero-trust {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
    margin-top: 20px;
    font-size: 12.5px;
    font-weight: 600;
    opacity: 0.75;
  }
  .hero-img-wrap {
    border-radius: var(--radius);
    overflow: hidden;
    border: 1px solid #EADFCD;
    box-shadow: 0 14px 32px rgba(64, 32, 34, 0.08);
    background: #ffffff;
  }
  .hero-img-wrap img {
    width: 100%;
    height: 310px;
    object-fit: cover;
    display: block;
  }
  .hero-placeholder {
    border-radius: var(--radius);
    border: 1.5px dashed #A39A97;
    background: rgba(255, 255, 255, 0.82);
    padding: 22px;
  }
  .hp-top {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    font-weight: 700;
    color: #5A3E3F;
  }
  .hp-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
  }
  .hp-stats {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
    margin: 18px 0;
  }
  .hp-stat {
    background: #FBF7F0;
    border: 1px solid #EADFCD;
    border-radius: 12px;
    padding: 12px;
  }
  .hp-stat strong {
    display: block;
    font-size: 18px;
    color: #402022;
  }
  .hp-stat span {
    font-size: 11px;
    color: #746767;
  }
  .hp-note {
    font-size: 12px;
    color: #746767;
  }

  /* Grids */
  .grid-3 {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 18px;
  }
  .srv-card, .about-card {
    padding: 20px;
  }
  .srv-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 14px;
  }
  .mini-tag {
    font-size: 11px;
    font-weight: 700;
    padding: 3px 9px;
    border-radius: 999px;
  }
  .srv-card h3, .about-card h3 {
    margin: 10px 0 6px;
    font-size: 16px;
    font-weight: 700;
  }
  .srv-card p, .about-card p {
    margin: 0;
    font-size: 13px;
    line-height: 1.55;
    color: #746767;
  }

  /* Categories */
  .cat-grid {
    display: grid;
    gap: 16px;
  }
  .cat-grid.cols-3 { grid-template-columns: repeat(3, 1fr); }
  .cat-grid.cols-4 { grid-template-columns: repeat(4, 1fr); }
  .cat-grid.cols-5 { grid-template-columns: repeat(5, 1fr); }
  .cat-card {
    padding: 18px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .cat-info h3 {
    margin: 0;
    font-size: 15px;
    font-weight: 700;
  }
  .cat-info p {
    margin: 5px 0 8px;
    font-size: 12.5px;
    color: #746767;
    line-height: 1.45;
  }
  .cat-count {
    font-size: 12px;
    font-weight: 700;
  }

  /* Products */
  .prod-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 16px;
  }
  .prod-card {
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
  .prod-thumb {
    position: relative;
    height: 150px;
    background: #FBF7F0;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .prod-thumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .prod-no-img {
    width: 52px;
    height: 52px;
    border-radius: 14px;
    background: #ffffff;
    border: 1px solid #EADFCD;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .prod-cat-tag {
    position: absolute;
    top: 8px;
    left: 8px;
    background: rgba(255, 255, 255, 0.92);
    border: 1px solid #EADFCD;
    font-size: 10.5px;
    font-weight: 700;
    padding: 3px 8px;
    border-radius: 6px;
    color: #5A3E3F;
  }
  .prod-body {
    padding: 14px;
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .prod-body h4 {
    margin: 0 0 10px;
    font-size: 14px;
    font-weight: 700;
    line-height: 1.35;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .prod-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .prod-price {
    font-size: 14px;
    font-weight: 800;
  }
  .prod-unit {
    font-size: 11px;
    color: #746767;
  }
  .prod-cart-btn {
    width: 30px;
    height: 30px;
    border-radius: 8px;
    color: #ffffff;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  /* Irrigation / Split Promo */
  .promo-split {
    padding: 28px;
    display: grid;
    grid-template-columns: 1.2fr 0.8fr;
    gap: 24px;
    align-items: center;
  }
  .promo-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 14px;
    font-size: 12.5px;
    font-weight: 600;
    color: #5A3E3F;
  }
  .promo-media img {
    width: 100%;
    height: 240px;
    object-fit: cover;
    border-radius: calc(var(--radius) * 0.8);
  }
  .promo-placeholder {
    height: 220px;
    border-radius: calc(var(--radius) * 0.8);
    border: 1.5px dashed;
    background: #FBF7F0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    text-align: center;
    padding: 16px;
  }
  .promo-placeholder span {
    font-size: 12px;
    color: #746767;
  }

  /* Seasonal */
  .seasonal-box {
    padding: 24px 28px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
  }
  .seasonal-right {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .seasonal-thumb {
    width: 96px;
    height: 68px;
    object-fit: cover;
    border-radius: 10px;
  }

  /* Contacts */
  .contact-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 20px;
  }
  .contact-info-card, .contact-form-card {
    padding: 22px;
  }
  .c-row {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    margin-bottom: 14px;
  }
  .c-row strong {
    display: block;
    font-size: 13px;
  }
  .c-row p {
    margin: 2px 0 0;
    font-size: 13px;
    color: #746767;
  }
  .sat-map-box {
    margin-top: 14px;
    height: 120px;
    border-radius: 12px;
    background: linear-gradient(135deg, #402022, #1e3a5f);
    color: #ffffff;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
  }
  .sat-pin {
    padding: 5px 12px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 700;
  }
  .sat-map-box span {
    font-size: 11px;
    opacity: 0.78;
  }
  .contact-form-card h3 {
    margin: 0 0 14px;
    font-size: 16px;
  }
  .mock-input {
    height: 38px;
    border: 1px solid #DCCFBA;
    border-radius: 9px;
    padding: 0 12px;
    display: flex;
    align-items: center;
    font-size: 12.5px;
    color: #A39A97;
    margin-bottom: 10px;
    background: #FBF7F0;
  }
  .mock-textarea {
    height: 74px;
    border: 1px solid #DCCFBA;
    border-radius: 9px;
    padding: 10px 12px;
    font-size: 12.5px;
    color: #A39A97;
    margin-bottom: 12px;
    background: #FBF7F0;
  }

  .empty-hint {
    padding: 28px;
    text-align: center;
    border: 1px dashed #DCCFBA;
    border-radius: 12px;
    color: #746767;
    font-size: 13px;
  }

  /* Simulyatsiya qilingan Footer */
  .site-footer {
    background: #402022;
    color: #DCCFBA;
    padding: 26px 24px;
    font-size: 12.5px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px;
  }

  /* Mobile (375px) moslashuvi */
  @media (max-width: 680px) {
    .nav-links { display: none; }
    .site-header { padding: 10px 14px; }
    .cms-container { padding: 0 14px; }
    .hero-grid, .promo-split, .contact-grid { grid-template-columns: 1fr; }
    .hero-title { font-size: 24px; }
    .sec-title { font-size: 20px; }
    .grid-3 { grid-template-columns: 1fr; }
    .cat-grid.cols-3, .cat-grid.cols-4, .cat-grid.cols-5 { grid-template-columns: repeat(2, 1fr); }
    .prod-grid { grid-template-columns: repeat(2, 1fr); gap: 10px; }
    .seasonal-box { flex-direction: column; align-items: flex-start; }
  }
</style>
</head>
<body>
  <header class="site-header">
    <div class="brand">
      <div class="brand-logo">🌱</div>
      <span>Bog‘bon Agromarket</span>
    </div>
    <nav class="nav-links">
      <span>Katalog</span>
      <span>AI Agronom</span>
      <span>Sug‘orish</span>
      <span>Aloqa</span>
    </nav>
    <div class="header-right">
      <span class="lang-pill">${escapeHtml(state.lang)}</span>
      <span class="cart-pill">Savat (0)</span>
    </div>
  </header>

  <main>
    ${
      sectionsHtml ||
      `<div style="padding:80px 24px;text-align:center;color:#746767;">
        Barcha bo‘limlar yashirilgan yoki ro‘yxat bo‘sh. Chap paneldan yangi bo‘lim qo‘shing.
      </div>`
    }
  </main>

  <footer class="site-footer">
    <strong>© 2026 Bog‘bon Agromarket — Jomboy</strong>
    <span>Home Page Builder Live Preview (${escapeHtml(VIEWPORT_SPECS[state.viewport]?.label || "Desktop")})</span>
  </footer>
</body>
</html>`;
  }

  // =========================================================================
  // MASSHTABLASH VA IFRAME RENDER
  // =========================================================================

  function applyScale() {
    if (!hostEl || !iframeEl) return;
    const stage = hostEl.querySelector(".hpb-pv-stage");
    const frameShell = hostEl.querySelector(".hpb-pv-shell");
    if (!stage || !frameShell) return;

    const spec = VIEWPORT_SPECS[state.viewport] || VIEWPORT_SPECS.desktop;
    const targetW = spec.width;
    const availW = Math.max(stage.clientWidth - 28, 300);
    const availH = Math.max(stage.clientHeight - 28, 360);

    const scale = state.viewport === "desktop" ? Math.min(1, availW / targetW) : Math.min(1, availW / (targetW + 18));
    const scaledW = Math.round(targetW * scale);
    const innerH = Math.max(Math.round(availH / scale), 420);

    frameShell.style.width = `${scaledW}px`;
    frameShell.style.height = `${availH}px`;

    iframeEl.style.width = `${targetW}px`;
    iframeEl.style.height = `${innerH}px`;
    iframeEl.style.transform = `scale(${scale})`;
    iframeEl.style.transformOrigin = "top left";
  }

  function bindIframeInteractions() {
    if (!iframeEl) return;
    try {
      const doc = iframeEl.contentDocument;
      if (!doc) return;

      doc.querySelectorAll("[data-preview-section-id]").forEach((el) => {
        el.addEventListener("click", (e) => {
          e.preventDefault();
          const secId = el.getAttribute("data-preview-section-id");
          if (secId && typeof state.onSelectSection === "function") {
            state.onSelectSection(secId);
          }
        });
      });
    } catch (_) {}
  }

  function renderIframe({ scrollToSelected = false } = {}) {
    if (!iframeEl) return;

    let prevScrollTop = 0;
    try {
      prevScrollTop = iframeEl.contentWindow?.scrollY || 0;
    } catch (_) {}

    const html = buildPreviewDocument();

    iframeEl.onload = () => {
      bindIframeInteractions();
      try {
        const win = iframeEl.contentWindow;
        const doc = iframeEl.contentDocument;
        if (scrollToSelected && state.selectedSectionId && doc) {
          const targetEl = doc.querySelector(
            `[data-preview-section-id="${CSS.escape(state.selectedSectionId)}"]`
          );
          if (targetEl) {
            targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
            return;
          }
        }
        if (win && prevScrollTop > 0) {
          win.scrollTo(0, prevScrollTop);
        }
      } catch (_) {}
    };

    iframeEl.srcdoc = html;
    applyScale();
  }

  function ensureShellStyles() {
    if (document.getElementById("bogbon-hpb-preview-styles")) return;
    const style = document.createElement("style");
    style.id = "bogbon-hpb-preview-styles";
    style.textContent = `
      .hpb-pv-root {
        width: 100%;
        height: 100%;
        display: flex;
        flex-direction: column;
        background: #EADFCD;
        background-image: radial-gradient(#DCCFBA 1px, transparent 1px);
        background-size: 16px 16px;
        overflow: hidden;
      }
      .hpb-pv-stage {
        flex: 1;
        min-height: 0;
        display: flex;
        align-items: flex-start;
        justify-content: center;
        padding: 14px;
        overflow: hidden;
      }
      .hpb-pv-shell {
        background: #ffffff;
        border-radius: 14px;
        box-shadow: 0 18px 44px rgba(64, 32, 34, 0.16);
        border: 1px solid #DCCFBA;
        overflow: hidden;
        transition: width 0.2s ease;
      }
      .hpb-pv-shell.is-mobile {
        border: 8px solid #402022;
        border-radius: 28px;
        box-shadow: 0 22px 50px rgba(64, 32, 34, 0.26);
      }
      .hpb-pv-iframe {
        border: 0;
        display: block;
        background: #ffffff;
      }
    `;
    document.head.appendChild(style);
  }

  function mount(containerEl, options = {}) {
    if (!containerEl) return;
    destroy();

    ensureShellStyles();
    hostEl = containerEl;
    if (options.viewport) state.viewport = options.viewport;
    if (options.lang) state.lang = options.lang;
    if (typeof options.onSelectSection === "function") {
      state.onSelectSection = options.onSelectSection;
    }

    hostEl.innerHTML = `
      <div class="hpb-pv-root">
        <div class="hpb-pv-stage">
          <div class="hpb-pv-shell ${state.viewport === "mobile" ? "is-mobile" : ""}">
            <iframe
              class="hpb-pv-iframe"
              title="Home Page Live Preview"
              sandbox="allow-same-origin"
            ></iframe>
          </div>
        </div>
      </div>
    `;

    iframeEl = hostEl.querySelector(".hpb-pv-iframe");

    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => applyScale());
      const stage = hostEl.querySelector(".hpb-pv-stage");
      if (stage) resizeObserver.observe(stage);
    }

    renderIframe();
  }

  function update(patch = {}) {
    const scrollToSelected = Boolean(patch.scrollToSelected);
    if (Array.isArray(patch.sections)) state.sections = patch.sections;
    if (patch.theme && typeof patch.theme === "object") state.theme = patch.theme;
    if (patch.selectedSectionId !== undefined) state.selectedSectionId = patch.selectedSectionId;
    if (patch.viewport && VIEWPORT_SPECS[patch.viewport]) state.viewport = patch.viewport;
    if (patch.lang) state.lang = patch.lang;
    if (patch.catalog) state.catalog = patch.catalog;
    if (typeof patch.onSelectSection === "function") state.onSelectSection = patch.onSelectSection;

    if (!hostEl) return;
    const shell = hostEl.querySelector(".hpb-pv-shell");
    if (shell) {
      shell.classList.toggle("is-mobile", state.viewport === "mobile");
    }

    clearTimeout(renderTimer);
    renderTimer = setTimeout(() => {
      renderIframe({ scrollToSelected });
    }, 60);
  }

  function setViewport(viewport) {
    if (!VIEWPORT_SPECS[viewport]) return;
    update({ viewport });
  }

  function setLang(lang) {
    if (!["uz", "ru", "en"].includes(lang)) return;
    update({ lang });
  }

  function scrollToSection(sectionId) {
    if (!iframeEl || !sectionId) return;
    try {
      const doc = iframeEl.contentDocument;
      const el = doc?.querySelector(`[data-preview-section-id="${CSS.escape(sectionId)}"]`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    } catch (_) {}
  }

  function destroy() {
    clearTimeout(renderTimer);
    if (resizeObserver) {
      try {
        resizeObserver.disconnect();
      } catch (_) {}
      resizeObserver = null;
    }
    if (hostEl) {
      hostEl.innerHTML = "";
      hostEl = null;
    }
    iframeEl = null;
  }

  global.BogbonAdmin.homepagePreview = {
    VIEWPORT_SPECS,
    mount,
    update,
    setViewport,
    setLang,
    scrollToSection,
    destroy,
  };
})(window);
