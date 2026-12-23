(function (global) {
  "use strict";

  global.BogbonAdmin = global.BogbonAdmin || {};

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  const DEFAULT_SECTIONS = [
    { id: "dashboard", label: "Dashboard", route: "/admin", icon: "layout-dashboard" },
    { id: "products", label: "Mahsulotlar", route: "/admin/products", icon: "package" },
    { id: "categories", label: "Katalog va kategoriyalar", route: "/admin/categories", icon: "folder-tree" },
    { id: "orders", label: "Buyurtmalar", route: "/admin/orders", icon: "shopping-bag" },
    { id: "customers", label: "Mijozlar", route: "/admin/customers", icon: "users" },
    { id: "inventory", label: "Ombor nazorati", route: "/admin/inventory", icon: "warehouse" },
    { id: "analytics", label: "Tahlil va hisobotlar", route: "/admin/analytics", icon: "bar-chart-3" },
    { id: "settings", label: "Sozlamalar", route: "/admin/settings", icon: "settings" },
  ];

  function resolveSections() {
    const nav = global.BogbonAdmin.navigation || global.BogbonAdmin.navConfig || {};
    const rawList = Array.isArray(nav)
      ? nav
      : Array.isArray(nav.sections)
      ? nav.sections
      : Array.isArray(nav.items)
      ? nav.items
      : DEFAULT_SECTIONS;

    const normalized = rawList.map((item) => ({
      id: item.id || item.key || "dashboard",
      label: item.label || item.title || item.name || "Bo‘lim",
      route: item.route || item.path || (item.id === "dashboard" ? "/admin" : `/admin/${item.id}`),
      icon: item.icon || "circle",
      description: item.description || "",
    }));

    if (!normalized.some((s) => s.id === "categories" || s.route === "/admin/categories")) {
      const prodIdx = normalized.findIndex((s) => s.id === "products");
      const catItem = {
        id: "categories",
        label: "Katalog va kategoriyalar",
        route: "/admin/categories",
        icon: "folder-tree",
      };
      if (prodIdx >= 0) {
        normalized.splice(prodIdx + 1, 0, catItem);
      } else {
        normalized.push(catItem);
      }
    }

    if (!normalized.some((s) => s.id === "orders" || s.route === "/admin/orders")) {
      const catIdx = normalized.findIndex((s) => s.id === "categories");
      const ordItem = {
        id: "orders",
        label: "Buyurtmalar",
        route: "/admin/orders",
        icon: "shopping-bag",
      };
      if (catIdx >= 0) {
        normalized.splice(catIdx + 1, 0, ordItem);
      } else {
        normalized.push(ordItem);
      }
    }

    if (!normalized.some((s) => s.id === "customers" || s.route === "/admin/customers")) {
      const ordIdx = normalized.findIndex((s) => s.id === "orders");
      const custItem = {
        id: "customers",
        label: "Mijozlar",
        route: "/admin/customers",
        icon: "users",
      };
      if (ordIdx >= 0) {
        normalized.splice(ordIdx + 1, 0, custItem);
      } else {
        normalized.push(custItem);
      }
    }

    if (!normalized.some((s) => s.id === "analytics" || s.route === "/admin/analytics")) {
      const settingsIdx = normalized.findIndex((s) => s.id === "settings");
      const analyticsItem = {
        id: "analytics",
        label: "Tahlil va hisobotlar",
        route: "/admin/analytics",
        icon: "bar-chart-3",
      };
      if (settingsIdx >= 0) {
        normalized.splice(settingsIdx, 0, analyticsItem);
      } else {
        normalized.push(analyticsItem);
      }
    }

    return normalized;
  }

  function findSectionByRoute(sections, routeOrId) {
    if (!routeOrId || routeOrId === "/admin" || routeOrId === "/admin/") {
      return sections.find((s) => s.id === "dashboard") || sections[0] || null;
    }
    const clean = String(routeOrId).replace(/\/+$/, "");
    return (
      sections.find((s) => s.route === clean || s.id === clean) ||
      sections[0] ||
      null
    );
  }

  function renderComingSoon(container, section) {
    container.innerHTML = `
      <div class="prd-wrap">
        <section class="prd-card" style="padding:36px 24px;text-align:center;">
          <div style="width:48px;height:48px;margin:0 auto 12px;border-radius:14px;background:#E6F4EA;color:#00774A;display:flex;align-items:center;justify-content:center;">
            <i data-lucide="${escapeHtml(section.icon || "layers")}" style="width:22px;height:22px;"></i>
          </div>
          <h2 class="prd-title" style="margin-bottom:6px;">${escapeHtml(section.label)}</h2>
          <p class="prd-subtitle" style="max-width:460px;margin:0 auto 16px;">
            ${escapeHtml(section.description || "Ushbu modul keyingi bosqichda bazaga ulanadi.")}
          </p>
          <span class="prd-count-pill">Bosqichma-bosqich ulanmoqda</span>
        </section>
      </div>
    `;
  }

  function initAppShell() {
    const sidebarEl = document.getElementById("bogbonSidebar");
    const overlayEl = document.getElementById("sidebarOverlay");
    const mobileMenuBtn = document.getElementById("mobileMenuBtn");
    const pageHeading = document.getElementById("pageHeading");
    const pageRouteBadge = document.getElementById("pageRouteBadge");
    const viewContainer = document.getElementById("adminViewContainer");

    const sections = resolveSections();
    let activeSection = findSectionByRoute(sections, window.location.pathname);

    function closeMobileSidebar() {
      sidebarEl?.classList.remove("is-open");
      overlayEl?.classList.remove("is-visible");
    }

    function openMobileSidebar() {
      sidebarEl?.classList.add("is-open");
      overlayEl?.classList.add("is-visible");
    }

    function renderSidebar() {
      if (!sidebarEl) return;

      sidebarEl.innerHTML = `
        <div class="bogbon-sidebar-header" style="padding:18px 18px;border-bottom:1px solid #EADFCD;display:flex;align-items:center;gap:10px;">
          <div style="width:34px;height:34px;border-radius:10px;background:#FF6800;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:15px;">
            B
          </div>
          <div>
            <div style="font-weight:800;font-size:15px;color:#402022;line-height:1.2;">Bog‘Bon Admin</div>
            <div style="font-size:11.5px;color:#746767;">Agromarket CRM</div>
          </div>
        </div>

        <nav class="bogbon-sidebar-nav" style="padding:12px 10px;display:flex;flex-direction:column;gap:4px;">
          ${sections
            .map((s) => {
              const isAct = s.id === activeSection?.id;
              return `
                <button
                  type="button"
                  data-nav-id="${escapeHtml(s.id)}"
                  data-nav-route="${escapeHtml(s.route)}"
                  class="bogbon-nav-item ${isAct ? "is-active" : ""}"
                  style="display:flex;align-items:center;gap:10px;width:100%;padding:10px 12px;border:none;border-radius:12px;text-align:left;font-size:13.5px;font-weight:${
                    isAct ? "700" : "600"
                  };background:${isAct ? "#E6F4EA" : "transparent"};color:${
                isAct ? "#00774A" : "#5A3E3F"
              };cursor:pointer;transition:all 0.15s ease;"
                >
                  <i data-lucide="${escapeHtml(s.icon || "circle")}" style="width:17px;height:17px;flex-shrink:0;"></i>
                  <span>${escapeHtml(s.label)}</span>
                </button>
              `;
            })
            .join("")}
        </nav>
      `;

      sidebarEl.querySelectorAll("[data-nav-route]").forEach((btn) => {
        btn.addEventListener("click", () => {
          navigateTo(btn.getAttribute("data-nav-route"));
          closeMobileSidebar();
        });
      });

      if (global.lucide && typeof global.lucide.createIcons === "function") {
        global.lucide.createIcons({ root: sidebarEl });
      }
      if (global.BogbonAdmin.brandManager) {
    global.BogbonAdmin.brandManager.applySidebar();
  }
    }

    function renderActiveSection(section) {
      if (!section || !viewContainer) return;

      if (pageHeading) pageHeading.textContent = section.label;
      if (pageRouteBadge) pageRouteBadge.textContent = section.route;

      const pages = global.BogbonAdmin.pages || {};
      const DashboardPage = pages.DashboardPage || global.BogbonAdmin.DashboardPage;
      const ProductsPage = pages.ProductsPage || global.BogbonAdmin.ProductsPage;
      const CategoriesPage = pages.CategoriesPage || global.BogbonAdmin.CategoriesPage;
      const OrdersPage = pages.OrdersPage || global.BogbonAdmin.OrdersPage;
      const CustomersPage = pages.CustomersPage || global.BogbonAdmin.CustomersPage;
      const InventoryPage = pages.InventoryPage || global.BogbonAdmin.InventoryPage;
      const AnalyticsPage = pages.AnalyticsPage || global.BogbonAdmin.AnalyticsPage;
      const SettingsPage = pages.SettingsPage || global.BogbonAdmin.SettingsPage;

      if (section.id === "dashboard" && DashboardPage) {
        const dashboardPage = new DashboardPage({
          container: viewContainer,
          navigate: navigateTo,
        });
        if (typeof dashboardPage.mount === "function") {
          dashboardPage.mount();
        } else if (typeof dashboardPage.render === "function") {
          dashboardPage.render();
        }
      } else if (section.id === "products" && ProductsPage) {
        const productsPage = new ProductsPage({
          container: viewContainer,
          navigate: navigateTo,
        });
        productsPage.mount();
      } else if (section.id === "categories" && CategoriesPage) {
        const categoriesPage = new CategoriesPage({
          container: viewContainer,
          navigate: navigateTo,
        });
        categoriesPage.mount();
      } else if (section.id === "orders" && OrdersPage) {
        const ordersPage = new OrdersPage({
          container: viewContainer,
          navigate: navigateTo,
        });
        ordersPage.mount();
      } else if (section.id === "customers" && CustomersPage) {
        const customersPage = new CustomersPage({
          container: viewContainer,
          navigate: navigateTo,
        });
        customersPage.mount();
      } else if (section.id === "inventory" && InventoryPage) {
        const inventoryPage = new InventoryPage({
          container: viewContainer,
          navigate: navigateTo,
        });
        inventoryPage.mount();
      } else if (section.id === "analytics" && AnalyticsPage) {
        const analyticsPage = new AnalyticsPage({
          container: viewContainer,
          navigate: navigateTo,
        });
        analyticsPage.mount();
        } else if (section.id === "settings" && SettingsPage) {
  const settingsPage = new SettingsPage({
    container: viewContainer,
    navigate: navigateTo,
  });
  settingsPage.mount();
      } else {
        renderComingSoon(viewContainer, section);
        if (global.lucide && typeof global.lucide.createIcons === "function") {
          global.lucide.createIcons({ root: viewContainer });
        }
      }
    }

    function navigateTo(routeOrId, push = true) {
      const target = findSectionByRoute(sections, routeOrId);
      if (!target) return;

      activeSection = target;

      if (push && window.location.pathname !== target.route) {
        try {
          window.history.pushState({ route: target.route }, "", target.route);
        } catch (_) {}
      }

      renderSidebar();
      renderActiveSection(target);
    }

    mobileMenuBtn?.addEventListener("click", openMobileSidebar);
    overlayEl?.addEventListener("click", closeMobileSidebar);

    window.addEventListener("popstate", () => {
      navigateTo(window.location.pathname, false);
    });

    global.BogbonAdmin.navigate = navigateTo;

    renderSidebar();
    renderActiveSection(activeSection);

    if (global.lucide && typeof global.lucide.createIcons === "function") {
      global.lucide.createIcons();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAppShell);
  } else {
    initAppShell();
  }
})(window);
