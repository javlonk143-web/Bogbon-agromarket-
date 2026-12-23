// js/catalog-dynamic.js
// Bog'Bon Agromarket — Dinamik katalog joylashuvlari, 6 ta dizayn, qurilma filtri va Realtime sinxronizatsiya

(function (global) {
  "use strict";

  const R = () => global.BogbonCategoryRenderer;
  const boundContainers = new WeakSet();

  function detectDevice() {
    const w = global.innerWidth || 1280;
    if (w < 640) return "mobile";
    if (w < 1024) return "tablet";
    return "desktop";
  }

  function isVisibleForCurrentDevice(cat, device) {
    const dv = cat.device_visibility;
    if (!dv || typeof dv !== "object") return true;
    return dv[device] !== false;
  }

  function parseDateBound(val, isEnd) {
    if (!val) return null;
    const str = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
      return new Date(`${str}T${isEnd ? "23:59:59.999" : "00:00:00.000"}`).getTime();
    }
    const t = new Date(str).getTime();
    return Number.isNaN(t) ? null : t;
  }

  function isWithinDateWindow(cat, nowMs) {
    const s = parseDateBound(cat.start_date, false);
    if (s !== null && nowMs < s) return false;
    const e = parseDateBound(cat.end_date, true);
    if (e !== null && nowMs > e) return false;
    return true;
  }

  function isPublishable(cat, device, nowMs) {
    if (!cat) return false;
    if (cat.is_active === false) return false;
    if (cat.is_visible === false) return false;
    if (cat.status && cat.status !== "published") return false;
    if (!isVisibleForCurrentDevice(cat, device)) return false;
    if (!isWithinDateWindow(cat, nowMs)) return false;
    return true;
  }

  function hasPlacement(cat, placementKey) {
    const arr = Array.isArray(cat.placements) ? cat.placements : [];
    if (arr.length === 0) {
      return cat.parent_id ? placementKey === "catalog_bar" : placementKey === "catalog_tabs";
    }
    return arr.includes(placementKey);
  }

  function sortCats(list) {
    return [...list].sort((a, b) => {
      const d = Number(a.sort_order || 0) - Number(b.sort_order || 0);
      if (d !== 0) return d;
      return String(a.name || "").localeCompare(String(b.name || ""), "uz");
    });
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function ensureContainerAfterSearch(id, className) {
    let el = document.getElementById(id);
    if (el) return el;

    const searchInput = document.getElementById("catalogSearchInput");
    const grid = document.getElementById("catalogProductGrid");

    el = document.createElement("div");
    el.id = id;
    el.className = className || "";

    if (searchInput && searchInput.parentElement && searchInput.parentElement.parentNode) {
      searchInput.parentElement.parentNode.insertBefore(el, searchInput.parentElement.nextSibling);
      return el;
    }
    if (grid && grid.parentNode) {
      grid.parentNode.insertBefore(el, grid);
      return el;
    }
    return null;
  }

  function applyCategoryFilter(cat) {
    if (typeof global.onDynamicCategorySelected === "function") {
      global.onDynamicCategorySelected(cat);
      return;
    }
    if (typeof global.selectCatalogCategory === "function" && cat.name) {
      global.selectCatalogCategory(cat.name);
      return;
    }
    const searchInput = document.getElementById("catalogSearchInput");
    if (searchInput) {
      searchInput.value = cat.name || "";
      searchInput.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }

  function bindCardClicks(container, categories) {
    if (!container) return;
    const byKey = new Map();
    categories.forEach((c, idx) => {
      const key = String(c.slug || c.id || idx);
      byKey.set(key, c);
    });

    container.querySelectorAll("[data-cat-slug]").forEach((node, idx) => {
      if (!node.getAttribute("data-cat-slug")) {
        node.setAttribute("data-cat-slug", String(categories[idx]?.id || idx));
      }
    });

    if (boundContainers.has(container)) return;
    boundContainers.add(container);

    container.addEventListener("click", (e) => {
      const node = e.target.closest("[data-cat-slug]");
      if (!node || !container.contains(node)) return;

      const key = String(node.getAttribute("data-cat-slug") || "");
      const cat = byKey.get(key);
      if (!cat) return;

      container.querySelectorAll("[data-cat-slug]").forEach((b) => {
        b.style.outline = "none";
      });
      node.style.outline = "2px solid #FF6800";

      applyCategoryFilter(cat);
    });
  }

  function renderPlacementBlock(containerId, categories, device, options = {}) {
    const el = document.getElementById(containerId);
    if (!el || !R()) return;

    if (!categories || categories.length === 0) {
      if (containerId !== "catalogCategoryBar") {
        el.innerHTML = "";
      }
      return;
    }

    el.innerHTML = R().renderCategoryCollection(categories, {
      device,
      showCount: options.showCount !== false,
    });
    bindCardClicks(el, categories);
  }

  function renderAllPlacements() {
    const raw = Array.isArray(global.DB_CATEGORIES) ? global.DB_CATEGORIES : [];
    const device = detectDevice();
    const nowMs = Date.now();
    const activeCats = sortCats(raw.filter((c) => isPublishable(c, device, nowMs)));

    // 1. Ichki kategoriyalar qatori (faqat placement mos kelsa yangilaydi)
    ensureContainerAfterSearch("catalogCategoryBar", "my-2");
    const barCats = activeCats.filter((c) => hasPlacement(c, "catalog_bar"));
    if (barCats.length > 0) {
      renderPlacementBlock("catalogCategoryBar", barCats, device, { showCount: true });
    } else if (typeof global.renderCatalogCategories === "function") {
      global.renderCatalogCategories();
    }

    // 2. Katalog yuqori tablari
    const tabCats = activeCats.filter((c) => hasPlacement(c, "catalog_tabs"));
    renderPlacementBlock("dynamicCatalogTabs", tabCats, device, { showCount: false });

    // 3. Bosh sahifa asosiy kataloglar qismi
    const homeCats = activeCats.filter((c) => hasPlacement(c, "homepage_main"));
    renderPlacementBlock("homepageCategoriesBlock", homeCats, device, { showCount: true });

    // 4. Header menyu
    const headerEl = document.getElementById("headerCategoriesMenu");
    if (headerEl) {
      const headerCats = activeCats.filter((c) => hasPlacement(c, "header_menu"));
      headerEl.innerHTML = headerCats
        .map((c, idx) => {
          const key = escapeHtml(c.slug || c.id || idx);
          return `<button type="button" data-cat-slug="${key}" class="px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:text-[#FF6800] transition shrink-0">${escapeHtml(c.name || "")}</button>`;
        })
        .join("");
      bindCardClicks(headerEl, headerCats);
    }

    // 5. Sidebar
    const sideCats = activeCats.filter((c) => hasPlacement(c, "sidebar"));
    renderPlacementBlock("sidebarCategoriesBlock", sideCats, device, { showCount: true });
  }

  async function fetchFreshCategories() {
    if (!global.supabaseClient) return;
    const { data, error } = await global.supabaseClient
      .from("categories")
      .select("*")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });

    if (!error && Array.isArray(data)) {
      global.DB_CATEGORIES = data;
      renderAllPlacements();
    }
  }

  function subscribeRealtime() {
    if (!global.supabaseClient || global._bogbonCatRealtimeBound) return;
    global._bogbonCatRealtimeBound = true;

    global.supabaseClient
      .channel("public:categories-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "categories" },
        () => {
          fetchFreshCategories();
        }
      )
      .subscribe();
  }

  let resizeTimer = null;
  global.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => renderAllPlacements(), 200);
  });

  global.BogbonDynamicCatalog = {
    renderAllPlacements,
    fetchFreshCategories,
    subscribeRealtime,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      setTimeout(() => {
        fetchFreshCategories();
        subscribeRealtime();
      }, 300);
    });
  } else {
    setTimeout(() => {
      fetchFreshCategories();
      subscribeRealtime();
    }, 300);
  }
})(window);
