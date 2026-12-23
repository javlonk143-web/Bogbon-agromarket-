(function (global) {
  "use strict";

  global.BogbonAdmin = global.BogbonAdmin || {};

  /**
   * @typedef {Object} BrandColors
   * @property {string} primary
   * @property {string} accent
   * @property {string} forest_dark
   */

  /**
   * @typedef {Object} CompanySettings
   * @property {number} id
   * @property {string} company_name
   * @property {string} site_name
   * @property {string} short_description
   * @property {string|null} logo_light_path
   * @property {string|null} logo_light_url
   * @property {string|null} logo_dark_path
   * @property {string|null} logo_dark_url
   * @property {string|null} favicon_path
   * @property {string|null} favicon_url
   * @property {BrandColors} brand_colors
   */

  const STORAGE_KEY = "bogbon_admin_brand_v1";

  /** @type {BrandColors} */
  const DEFAULT_COLORS = {
    primary: "#FF6800",
    accent: "#FF8F29",
    forest_dark: "#402022",
  };

  // Eski standart yashil palitra bazada saqlangan bo'lsa, yangi brend ranglari ishlatiladi
  const LEGACY_COLORS = { primary: "#16A34A", accent: "#22C55E", forest_dark: "#14532D" };
  const DEFAULT_LOGO = "/images/brand/logo-orange.svg";

  /** @type {CompanySettings} */
  const DEFAULTS = {
    id: 1,
    company_name: "Bog‘Bon Agromarket",
    site_name: "Bog‘Bon Admin",
    short_description: "Agromarket CRM",
    logo_light_path: null,
    logo_light_url: null,
    logo_dark_path: null,
    logo_dark_url: null,
    favicon_path: null,
    favicon_url: null,
    brand_colors: Object.assign({}, DEFAULT_COLORS),
  };

  const HEX_RE = /^#[0-9a-fA-F]{6}$/;

  function isSafeUrl(url) {
    if (typeof url !== "string" || !url.trim()) return false;
    const trimmed = url.trim();
    if (/^https?:\/\//i.test(trimmed)) return true;
    if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
    return false;
  }

  function hexToRgb(hex) {
    if (!HEX_RE.test(hex)) return null;
    const clean = hex.slice(1);
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }

  function sanitizeColors(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const isLegacy = Object.keys(LEGACY_COLORS).every(
      (key) => String(src[key] || "").toUpperCase() === LEGACY_COLORS[key]
    );
    if (isLegacy) return Object.assign({}, DEFAULT_COLORS);
    return {
      primary: HEX_RE.test(src.primary) ? src.primary.toUpperCase() : DEFAULT_COLORS.primary,
      accent: HEX_RE.test(src.accent) ? src.accent.toUpperCase() : DEFAULT_COLORS.accent,
      forest_dark: HEX_RE.test(src.forest_dark)
        ? src.forest_dark.toUpperCase()
        : DEFAULT_COLORS.forest_dark,
    };
  }

  /** @param {Partial<CompanySettings>} input */
  function normalize(input) {
    const src = input && typeof input === "object" ? input : {};
    return {
      id: 1,
      company_name:
        typeof src.company_name === "string" && src.company_name.trim()
          ? src.company_name.trim()
          : DEFAULTS.company_name,
      site_name:
        typeof src.site_name === "string" && src.site_name.trim()
          ? src.site_name.trim()
          : DEFAULTS.site_name,
      short_description:
        typeof src.short_description === "string" ? src.short_description.trim() : "",
      logo_light_path: typeof src.logo_light_path === "string" ? src.logo_light_path : null,
      logo_light_url: isSafeUrl(src.logo_light_url) ? src.logo_light_url.trim() : null,
      logo_dark_path: typeof src.logo_dark_path === "string" ? src.logo_dark_path : null,
      logo_dark_url: isSafeUrl(src.logo_dark_url) ? src.logo_dark_url.trim() : null,
      favicon_path: typeof src.favicon_path === "string" ? src.favicon_path : null,
      favicon_url: isSafeUrl(src.favicon_url) ? src.favicon_url.trim() : null,
      brand_colors: sanitizeColors(src.brand_colors),
    };
  }

  function readLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return normalize(DEFAULTS);
      return normalize(JSON.parse(raw));
    } catch (_) {
      return normalize(DEFAULTS);
    }
  }

  function writeLocal(settings) {
    const clean = normalize(settings);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    } catch (_) {}
    return clean;
  }

  function getResolvedTheme() {
    const attr = document.documentElement.getAttribute("data-admin-theme");
    if (attr === "dark" || attr === "light") return attr;
    if (global.BogbonAdmin.themeManager) {
      return global.BogbonAdmin.themeManager.resolveTheme(
        global.BogbonAdmin.themeManager.readLocal().theme_mode
      );
    }
    return "light";
  }

  function isDefaultColors(colors) {
    return (
      colors.primary.toUpperCase() === DEFAULT_COLORS.primary &&
      colors.accent.toUpperCase() === DEFAULT_COLORS.accent &&
      colors.forest_dark.toUpperCase() === DEFAULT_COLORS.forest_dark
    );
  }

  function applyColors(colors, resolvedTheme) {
    const rootStyle = document.documentElement.style;
    const props = [
      "--fg-brand",
      "--fg-brand-strong",
      "--fg-brand-bright",
      "--fg-brand-gradient",
      "--fg-brand-soft",
      "--fg-brand-border",
      "--fg-brand-text",
      "--fg-glow",
    ];

    if (isDefaultColors(colors)) {
      props.forEach((p) => rootStyle.removeProperty(p));
      return;
    }

    const pRgb = hexToRgb(colors.primary);
    const aRgb = hexToRgb(colors.accent);
    if (!pRgb || !aRgb) return;

    const isDark = resolvedTheme === "dark";
    rootStyle.setProperty("--fg-brand", isDark ? colors.accent : colors.primary);
    rootStyle.setProperty("--fg-brand-strong", colors.primary);
    rootStyle.setProperty("--fg-brand-bright", colors.accent);
    rootStyle.setProperty(
      "--fg-brand-gradient",
      `linear-gradient(135deg, ${colors.primary} 0%, ${colors.accent} 100%)`
    );
    rootStyle.setProperty(
      "--fg-brand-soft",
      `rgba(${isDark ? aRgb.r : pRgb.r}, ${isDark ? aRgb.g : pRgb.g}, ${isDark ? aRgb.b : pRgb.b}, ${isDark ? 0.20 : 0.12})`
    );
    rootStyle.setProperty(
      "--fg-brand-border",
      `rgba(${isDark ? aRgb.r : pRgb.r}, ${isDark ? aRgb.g : pRgb.g}, ${isDark ? aRgb.b : pRgb.b}, ${isDark ? 0.42 : 0.30})`
    );
    rootStyle.setProperty("--fg-brand-text", isDark ? "#F2E9DB" : colors.forest_dark);
    rootStyle.setProperty(
      "--fg-glow",
      `0 8px 22px rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, ${isDark ? 0.36 : 0.24})`
    );
  }

  function applyFavicon(faviconUrl) {
    if (!faviconUrl || !isSafeUrl(faviconUrl)) return;
    let link = document.querySelector('link[data-bogbon-favicon="1"]') || document.querySelector('link[rel~="icon"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      link.setAttribute("data-bogbon-favicon", "1");
      document.head.appendChild(link);
    }
    link.href = faviconUrl;
  }

  function applySidebar(settings, resolvedTheme) {
    const header = document.querySelector("#bogbonSidebar .bogbon-sidebar-header");
    if (!header) return;

    const current = settings ? normalize(settings) : readLocal();
    const theme = resolvedTheme || getResolvedTheme();
    const logoUrl =
      theme === "dark"
        ? current.logo_dark_url || current.logo_light_url
        : current.logo_light_url || current.logo_dark_url;

    const children = Array.from(header.children);
    const markEl = children[0];
    const metaEl = children[1];

    if (markEl) {
      markEl.textContent = "";
      if (logoUrl && isSafeUrl(logoUrl)) {
        markEl.classList.add("has-custom-logo");
        markEl.style.background = "transparent";
        markEl.style.padding = "0";
        markEl.style.overflow = "hidden";
        const img = document.createElement("img");
        img.src = logoUrl;
        img.alt = current.site_name;
        img.className = "bogbon-dynamic-logo";
        markEl.appendChild(img);
      } else {
        markEl.classList.remove("has-custom-logo");
        const mark = document.createElement("img");
        mark.src = "/images/brand/mark-orange.svg";
        mark.alt = "";
        mark.className = "bogbon-logo-mark";
        const logo = document.createElement("img");
        logo.src = DEFAULT_LOGO;
        logo.alt = current.site_name;
        logo.className = "bogbon-dynamic-logo";
        markEl.append(mark, logo);
      }
    }

    if (metaEl) {
      const titleEl = metaEl.children[0];
      const subEl = metaEl.children[1];
      if (titleEl) {
        titleEl.textContent = current.site_name;
        // Standart logotipning o‘zi nomni bildiradi
        titleEl.hidden = !logoUrl;
      }
      if (subEl) subEl.textContent = current.short_description || current.company_name;
    }
  }

  function apply(settings, explicitTheme) {
    const current = settings ? normalize(settings) : readLocal();
    const resolvedTheme = explicitTheme || getResolvedTheme();

    applyColors(current.brand_colors, resolvedTheme);
    applySidebar(current, resolvedTheme);
    applyFavicon(current.favicon_url);

    if (current.site_name) {
      document.title = `${current.site_name} – Boshqaruv markazi`;
    }

    document.dispatchEvent(
      new CustomEvent("bogbon:brand-changed", {
        detail: { brand: current, resolvedTheme },
      })
    );
    return current;
  }

  async function syncFromSupabase(supabaseClient) {
    if (!supabaseClient) return readLocal();
    const { data, error } = await supabaseClient
      .from("company_settings")
      .select(
        "id, company_name, site_name, short_description, logo_light_path, logo_light_url, logo_dark_path, logo_dark_url, favicon_path, favicon_url, brand_colors"
      )
      .eq("id", 1)
      .maybeSingle();

    if (error) throw error;
    if (!data) return apply(readLocal());
    const saved = writeLocal(data);
    return apply(saved);
  }

  let initialized = false;
  function init() {
    if (initialized) return;
    initialized = true;
    document.addEventListener("bogbon:preferences-changed", (event) => {
      const theme = event && event.detail && event.detail.resolvedTheme;
      apply(readLocal(), theme);
    });
    apply(readLocal());
  }

  const brandManager = {
    DEFAULTS,
    DEFAULT_COLORS,
    STORAGE_KEY,
    isSafeUrl,
    sanitizeColors,
    normalize,
    readLocal,
    writeLocal,
    apply,
    applySidebar,
    applyColors,
    syncFromSupabase,
    init,
  };

  global.BogbonAdmin.brandManager = brandManager;
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
