(function (global) {
  "use strict";

  const PLACEMENT_LABELS = {
    homepage_main: "Bosh sahifa (asosiy)",
    catalog_tabs: "Katalog yuqori tablari",
    catalog_bar: "Ichki kategoriya qatori",
    header_menu: "Header menyu",
    sidebar: "Yon panel (Sidebar)",
    products_page: "Mahsulotlar sahifasi",
    category_page: "Maxsus katalog sahifasi",
    landing_page: "Katalog landing sahifasi",
  };

  const DISPLAY_TYPE_LABELS = {
    grid: "Grid (katak)",
    list: "List (ro‘yxat)",
    horizontal_scroll: "Gorizontal scroll",
    image_card: "Image Card (katta rasm)",
    banner: "Banner (keng)",
    compact_card: "Compact Card (ixcham)",
  };

  function escapeHtml(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function safeUrl(url) {
    const s = String(url || "").trim();
    if (!s) return "";
    if (s.startsWith("https://") || s.startsWith("http://") || s.startsWith("/")) {
      return s;
    }
    return "";
  }

  function normalizeDesign(cfg) {
    const src = cfg && typeof cfg === "object" ? cfg : {};
    return {
      card_size: ["sm", "md", "lg"].includes(src.card_size) ? src.card_size : "md",
      card_shape: ["rounded", "square", "pill"].includes(src.card_shape) ? src.card_shape : "rounded",
      border_radius: Number.isFinite(Number(src.border_radius)) ? Number(src.border_radius) : 16,
      image_position: ["top", "left", "background", "none"].includes(src.image_position)
        ? src.image_position
        : "top",
      image_height: Number.isFinite(Number(src.image_height)) ? Number(src.image_height) : 140,
      title_position: ["bottom", "top", "overlay", "hidden"].includes(src.title_position)
        ? src.title_position
        : "bottom",
      show_title: src.show_title !== false,
      text_size: Number.isFinite(Number(src.text_size)) ? Number(src.text_size) : 14,
      section_bg: /^#[0-9a-fA-F]{3,8}$/.test(String(src.section_bg || "")) ? src.section_bg : "#ffffff",
      card_bg: /^#[0-9a-fA-F]{3,8}$/.test(String(src.card_bg || "")) ? src.card_bg : "#FBF7F0",
      gap: Number.isFinite(Number(src.gap)) ? Number(src.gap) : 12,
      cols_desktop: Math.min(6, Math.max(1, Number(src.cols_desktop) || 4)),
      cols_tablet: Math.min(4, Math.max(1, Number(src.cols_tablet) || 3)),
      cols_mobile: Math.min(3, Math.max(1, Number(src.cols_mobile) || 2)),
    };
  }

  function getRadius(d) {
    if (d.card_shape === "square") return "4px";
    if (d.card_shape === "pill") return "999px";
    return `${d.border_radius}px`;
  }

  function getPadding(d) {
    if (d.card_size === "sm") return "8px 10px";
    if (d.card_size === "lg") return "16px 18px";
    return "12px 14px";
  }

  function renderIcon(icon) {
    const clean = String(icon || "").trim();
    if (!clean) return "";
    if (clean.startsWith("fa-")) {
      return `<i class="fa-solid ${escapeHtml(clean)}" style="margin-right:6px;"></i>`;
    }
    return `<span style="margin-right:6px;">${escapeHtml(clean)}</span>`;
  }

  function renderSingleCard(cat, displayType, design, opts = {}) {
    const d = normalizeDesign(design);
    const radius = getRadius(d);
    const pad = getPadding(d);
    const imgUrl = safeUrl(displayType === "banner" ? cat.banner_url || cat.image_url : cat.image_url);
    const title = escapeHtml(cat.name || "Katalog nomi");
    const desc = escapeHtml(cat.description || "");
    const countText =
      opts.showCount !== false && Number.isFinite(Number(cat.products_count))
        ? `${Number(cat.products_count)} ta mahsulot`
        : "";

    const titleHtml =
      d.show_title && d.title_position !== "hidden"
        ? `<div style="font-weight:700;font-size:${d.text_size}px;color:${
            displayType === "banner" || d.image_position === "background" ? "#ffffff" : "#402022"
          };line-height:1.25;">${renderIcon(cat.icon)}${title}</div>`
        : "";

    if (displayType === "compact_card") {
      return `
        <button type="button" data-cat-slug="${escapeHtml(cat.slug || "")}" style="display:inline-flex;align-items:center;gap:6px;padding:${pad};border-radius:${radius};background:${d.card_bg};border:1px solid #EADFCD;color:#402022;font-size:${d.text_size}px;font-weight:700;cursor:pointer;white-space:nowrap;">
          ${imgUrl && d.image_position !== "none" ? `<img src="${escapeHtml(imgUrl)}" alt="${title}" style="width:22px;height:22px;border-radius:6px;object-fit:cover;" />` : renderIcon(cat.icon)}
          ${d.show_title && d.title_position !== "hidden" ? `<span>${title}</span>` : ""}
        </button>
      `;
    }

    if (displayType === "banner") {
      const bgStyle = imgUrl
        ? `background:linear-gradient(90deg, rgba(64, 32, 34,0.78) 0%, rgba(64, 32, 34,0.35) 100%), url('${escapeHtml(imgUrl)}') center/cover no-repeat;`
        : `background:linear-gradient(135deg, #144835 0%, #00774A 100%);`;
      return `
        <div style="${bgStyle}min-height:${Math.max(120, d.image_height)}px;border-radius:${radius};padding:22px 24px;display:flex;flex-direction:column;justify-content:center;gap:6px;color:#fff;width:100%;box-sizing:border-box;">
          ${titleHtml}
          ${desc ? `<div style="font-size:${Math.max(12, d.text_size - 1)}px;color:rgba(255,255,255,0.88);max-width:520px;">${desc}</div>` : ""}
          ${countText ? `<div style="font-size:12px;font-weight:600;color:#88D49E;margin-top:4px;">${countText}</div>` : ""}
        </div>
      `;
    }

    if (displayType === "list") {
      return `
        <div style="display:flex;align-items:center;gap:12px;padding:${pad};border-radius:${radius};background:${d.card_bg};border:1px solid #EADFCD;">
          ${
            d.image_position !== "none"
              ? imgUrl
                ? `<img src="${escapeHtml(imgUrl)}" alt="${title}" style="width:52px;height:52px;border-radius:10px;object-fit:cover;flex-shrink:0;" />`
                : `<div style="width:52px;height:52px;border-radius:10px;background:#EADFCD;display:flex;align-items:center;justify-content:center;color:#746767;flex-shrink:0;font-size:18px;">${renderIcon(cat.icon) || "📦"}</div>`
              : ""
          }
          <div style="min-width:0;flex:1;">
            ${titleHtml}
            ${desc ? `<div style="font-size:12px;color:#746767;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${desc}</div>` : ""}
          </div>
          ${countText ? `<span style="font-size:12px;font-weight:700;color:#00774A;white-space:nowrap;">${countText}</span>` : ""}
        </div>
      `;
    }

    if (displayType === "image_card" || d.image_position === "background") {
      const bgStyle = imgUrl
        ? `background:linear-gradient(180deg, rgba(64, 32, 34,0.12) 0%, rgba(64, 32, 34,0.78) 100%), url('${escapeHtml(imgUrl)}') center/cover no-repeat;`
        : `background:linear-gradient(135deg, #144835 0%, #402022 100%);`;
      return `
        <div style="${bgStyle}height:${d.image_height}px;border-radius:${radius};padding:${pad};display:flex;flex-direction:column;justify-content:flex-end;box-sizing:border-box;overflow:hidden;">
          <div style="color:#fff;">
            ${d.show_title && d.title_position !== "hidden" ? `<div style="font-weight:800;font-size:${d.text_size}px;color:#fff;">${renderIcon(cat.icon)}${title}</div>` : ""}
            ${countText ? `<div style="font-size:11px;color:#E6F4EA;margin-top:2px;">${countText}</div>` : ""}
          </div>
        </div>
      `;
    }

    // Default: grid / horizontal_scroll card
    const isLeft = d.image_position === "left";
    const imgBlock =
      d.image_position !== "none"
        ? imgUrl
          ? `<img src="${escapeHtml(imgUrl)}" alt="${title}" style="${
              isLeft ? "width:64px;height:64px;flex-shrink:0;" : `width:100%;height:${d.image_height}px;`
            }object-fit:cover;border-radius:${Math.max(4, d.border_radius - 6)}px;" />`
          : `<div style="${
              isLeft ? "width:64px;height:64px;flex-shrink:0;" : `width:100%;height:${Math.min(110, d.image_height)}px;`
            }background:#EADFCD;border-radius:${Math.max(4, d.border_radius - 6)}px;display:flex;align-items:center;justify-content:center;color:#746767;font-size:12px;">Rasm yo‘q</div>`
        : "";

    const bodyBlock = `
      <div style="display:flex;flex-direction:column;gap:3px;min-width:0;">
        ${titleHtml}
        ${desc ? `<div style="font-size:12px;color:#746767;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">${desc}</div>` : ""}
        ${countText ? `<div style="font-size:11px;font-weight:700;color:#00774A;margin-top:2px;">${countText}</div>` : ""}
      </div>
    `;

    return `
      <div style="display:flex;flex-direction:${isLeft ? "row" : "column"};align-items:${isLeft ? "center" : "stretch"};gap:8px;padding:${pad};border-radius:${radius};background:${d.card_bg};border:1px solid #EADFCD;box-sizing:border-box;">
        ${d.title_position === "top" && !isLeft ? bodyBlock + imgBlock : imgBlock + bodyBlock}
      </div>
    `;
  }

  function renderCategoryCollection(categories, options = {}) {
    const list = Array.isArray(categories) ? categories : [];
    if (list.length === 0) return "";

    const sample = list[0];
    const displayType = options.displayType || sample.display_type || "compact_card";
    const d = normalizeDesign(options.designConfig || sample.design_config);
    const device = options.device || "desktop";
    const cols =
      device === "mobile" ? d.cols_mobile : device === "tablet" ? d.cols_tablet : d.cols_desktop;

    let wrapperStyle = `background:${d.section_bg};padding:10px;border-radius:12px;`;
    if (displayType === "compact_card") {
      wrapperStyle += `display:flex;flex-wrap:wrap;gap:${d.gap}px;align-items:center;`;
    } else if (displayType === "horizontal_scroll") {
      wrapperStyle += `display:flex;flex-wrap:nowrap;gap:${d.gap}px;overflow-x:auto;padding-bottom:12px;`;
    } else if (displayType === "list" || displayType === "banner") {
      wrapperStyle += `display:flex;flex-direction:column;gap:${d.gap}px;`;
    } else {
      wrapperStyle += `display:grid;grid-template-columns:repeat(${cols}, minmax(0, 1fr));gap:${d.gap}px;`;
    }

    const cardsHtml = list
      .map((cat) => {
        const inner = renderSingleCard(cat, displayType, d, options);
        if (displayType === "horizontal_scroll") {
          return `<div style="min-width:${device === "mobile" ? "165px" : "210px"};flex-shrink:0;">${inner}</div>`;
        }
        return inner;
      })
      .join("");

    return `<div style="${wrapperStyle}">${cardsHtml}</div>`;
  }

  global.BogbonCategoryRenderer = {
    PLACEMENT_LABELS,
    DISPLAY_TYPE_LABELS,
    normalizeDesign,
    renderSingleCard,
    renderCategoryCollection,
  };
})(window);
