// admin/js/homepage-builder.mount.js
// Bogbon Admin — Home Page Builder mustaqil router va sidebar ulash moduli

(function (global) {
  "use strict";

  global.BogbonAdmin = global.BogbonAdmin || {};

  const ROUTE_SLUG = "homepage-builder";
  const HOST_ID = "bogbon-hpb-route-host";

  let isMounted = false;
  let hiddenSiblings = [];

  // =========================================================================
  // SIDEBAR MENYUGA TUGMA QO‘SHISH
  // =========================================================================

  function injectSidebarLink() {
    if (document.querySelector(`[data-hpb-nav="1"]`)) return;

    const sidebarNav =
      document.querySelector(".sidebar-nav") ||
      document.querySelector("#sidebar-nav") ||
      document.querySelector("aside nav") ||
      document.querySelector(".admin-sidebar nav") ||
      document.querySelector("nav");

    if (!sidebarNav) return;

    // Mavjud menyu havolasidan klass va tuzilmani namuna sifatida olamiz
    const sampleLink =
      sidebarNav.querySelector("a[href*='#/']") ||
      sidebarNav.querySelector("[data-page]") ||
      sidebarNav.querySelector("a, button");

    const item = document.createElement("a");
    item.href = `#/${ROUTE_SLUG}`;
    item.setAttribute("data-hpb-nav", "1");
    item.setAttribute("data-page", ROUTE_SLUG);
    item.setAttribute("data-route", ROUTE_SLUG);

    if (sampleLink && sampleLink.className) {
      item.className = sampleLink.className
        .replace(/\bactive\b/g, "")
        .replace(/\bis-active\b/g, "")
        .trim();
    } else {
      item.style.cssText =
        "display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:10px;font-size:13.5px;font-weight:600;color:#5A3E3F;text-decoration:none;margin-top:4px;";
    }

    item.innerHTML = `
      <span style="display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="3" y="3" width="18" height="18" rx="3"/>
          <path d="M3 9h18"/>
          <path d="M9 21V9"/>
        </svg>
      </span>
      <span>Home Page Builder</span>
    `;

    item.addEventListener("click", (e) => {
      e.preventDefault();
      if (global.location.hash !== `#/${ROUTE_SLUG}`) {
        global.location.hash = `#/${ROUTE_SLUG}`;
      } else {
        activateBuilderRoute();
      }
    });

    // Agar ro‘yxat (ul/li) ichida bo‘lsa li bilan o‘raymiz
    if (sampleLink && sampleLink.parentElement && sampleLink.parentElement.tagName === "LI") {
      const li = document.createElement("li");
      li.className = sampleLink.parentElement.className || "";
      li.appendChild(item);
      sampleLink.parentElement.parentElement.appendChild(li);
    } else {
      sidebarNav.appendChild(item);
    }
  }

  function syncNavActiveState(active) {
    const navItems = document.querySelectorAll(
      "aside a, aside button, .sidebar a, .sidebar button, nav a, nav button"
    );
    navItems.forEach((el) => {
      const isHpb = el.getAttribute("data-hpb-nav") === "1";
      if (active) {
        if (isHpb) {
          el.classList.add("active", "is-active");
          el.style.background = "#E6F4EA";
          el.style.color = "#00774A";
        } else {
          el.classList.remove("active", "is-active");
        }
      } else if (isHpb) {
        el.classList.remove("active", "is-active");
        el.style.background = "";
        el.style.color = "";
      }
    });
  }

  // =========================================================================
  // ASOSIY KONTEYNERGA MOUNT / UNMOUNT
  // =========================================================================

  function resolveMainWorkspace() {
    return (
      document.querySelector("#admin-page-content") ||
      document.querySelector("#page-content") ||
      document.querySelector("#main-content") ||
      document.querySelector("#app-content") ||
      document.querySelector(".admin-main") ||
      document.querySelector("main")
    );
  }

  function isBuilderHash() {
    const h = String(global.location.hash || "").toLowerCase();
    return h === `#/${ROUTE_SLUG}` || h === `#${ROUTE_SLUG}` || h.startsWith(`#/${ROUTE_SLUG}?`);
  }

  function activateBuilderRoute() {
    const pageMod = global.BogbonAdmin.pages?.HomePageBuilderPage || global.BogbonAdmin.homePageBuilder;
    if (!pageMod) return;

    const workspace = resolveMainWorkspace();
    if (!workspace) return;

    injectSidebarLink();
    syncNavActiveState(true);

    if (isMounted && document.getElementById(HOST_ID)) {
      return;
    }

    // Mavjud boshqa admin sahifa bloklarini vaqtincha yashiramiz
    hiddenSiblings = [];
    Array.from(workspace.children).forEach((child) => {
      if (child.id !== HOST_ID && child.style.display !== "none") {
        hiddenSiblings.push({ el: child, prevDisplay: child.style.display || "" });
        child.style.display = "none";
      }
    });

    let host = document.getElementById(HOST_ID);
    if (!host) {
      host = document.createElement("div");
      host.id = HOST_ID;
      host.style.cssText = "width:100%;min-height:620px;";
      workspace.appendChild(host);
    }

    isMounted = true;
    pageMod.mount(host);
  }

  function deactivateBuilderRoute() {
    if (!isMounted) {
      syncNavActiveState(false);
      return;
    }

    const pageMod = global.BogbonAdmin.pages?.HomePageBuilderPage || global.BogbonAdmin.homePageBuilder;
    if (pageMod && typeof pageMod.unmount === "function") {
      pageMod.unmount();
    }

    const host = document.getElementById(HOST_ID);
    if (host) host.remove();

    hiddenSiblings.forEach(({ el, prevDisplay }) => {
      el.style.display = prevDisplay;
    });
    hiddenSiblings = [];

    isMounted = false;
    syncNavActiveState(false);
  }

  function handleRouteChange() {
    if (isBuilderHash()) {
      activateBuilderRoute();
    } else {
      deactivateBuilderRoute();
    }
  }

  // Boshqa menyu tugmalari bosilganda hash o‘zgarmasa ham builder yopilishini ta'minlash
  function bindGlobalNavGuard() {
    document.addEventListener("click", (e) => {
      const link = e.target.closest("[data-page], [data-route], aside a, .sidebar a");
      if (!link) return;
      if (link.getAttribute("data-hpb-nav") === "1") return;

      const targetRoute =
        link.getAttribute("data-page") ||
        link.getAttribute("data-route") ||
        link.getAttribute("href") ||
        "";

      if (targetRoute && !targetRoute.includes(ROUTE_SLUG) && isMounted) {
        if (isBuilderHash()) {
          history.replaceState(null, "", targetRoute.startsWith("#") ? targetRoute : "#/");
        }
        deactivateBuilderRoute();
      }
    });
  }

  function init() {
    injectSidebarLink();
    bindGlobalNavGuard();
    global.addEventListener("hashchange", handleRouteChange);

    // Admin panel kechikib render qilinsa sidebarni qayta tekshiramiz
    setTimeout(injectSidebarLink, 400);
    setTimeout(injectSidebarLink, 1200);

    if (isBuilderHash()) {
      activateBuilderRoute();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  global.BogbonAdmin.mountHomePageBuilder = activateBuilderRoute;
  global.BogbonAdmin.unmountHomePageBuilder = deactivateBuilderRoute;
})(window);
