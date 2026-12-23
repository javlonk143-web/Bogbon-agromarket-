// js/account/notifications.js
// Bogbon Smart Farmer — Bildirishnomalar Markazi (UI/UX + Sozlamalar)

(function (global) {
  "use strict";

  const CATEGORIES = [
    { key: "all", label: "Barchasi", icon: "layers" },
    { key: "orders", label: "Buyurtmalar", icon: "shopping-bag", color: "#144835", bg: "rgba(20, 72, 53,0.10)" },
    { key: "payments", label: "To‘lovlar", icon: "credit-card", color: "#0D9488", bg: "rgba(13,148,136,0.10)" },
    { key: "delivery", label: "Yetkazib berish", icon: "truck", color: "#004762", bg: "rgba(0, 71, 98,0.10)" },
    { key: "agro_calendar", label: "Agro Calendar", icon: "calendar-days", color: "#00774A", bg: "rgba(0, 119, 74,0.12)" },
    { key: "ai_agronom", label: "AI Agronom", icon: "bot", color: "#50037F", bg: "rgba(124,58,237,0.10)" },
    { key: "weather", label: "Ob-havo", icon: "cloud-sun-rain", color: "#D97706", bg: "rgba(217,119,6,0.12)" },
    { key: "system", label: "Tizim", icon: "shield-check", color: "#746767", bg: "rgba(71,85,105,0.10)" },
  ];

  const DEFAULT_PREFS = {
    in_app: true,
    push_desktop: true,
    push_mobile: true,
    sound_enabled: true,
    sound_volume: 70,
    sound_tone: "chime", // chime | soft | alert | bell
    important_only: false,
    categories: {
      orders: true,
      payments: true,
      delivery: true,
      agro_calendar: true,
      ai_agronom: true,
      weather: true,
      system: true,
    },
    dnd_enabled: false,
    dnd_start: "22:00",
    dnd_end: "07:00",
    dnd_allow_critical: true,
  };

  const PREFS_KEY = "bogbon_notif_prefs_v1";
  const PAGE_SIZE = 15;

  const state = {
    items: [],
    filter: "all",
    onlyUnread: false,
    page: 1,
    prefs: loadPrefs(),
    confirmClearOpen: false,
    settingsOpen: false,
    initialized: false,
  };

  function esc(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function loadPrefs() {
    try {
      const raw = JSON.parse(localStorage.getItem(PREFS_KEY) || "null");
      if (!raw || typeof raw !== "object") return structuredClone(DEFAULT_PREFS);
      return {
        ...DEFAULT_PREFS,
        ...raw,
        categories: { ...DEFAULT_PREFS.categories, ...(raw.categories || {}) },
      };
    } catch (_) {
      return structuredClone(DEFAULT_PREFS);
    }
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(state.prefs));
    } catch (_) {}
  }

  function getCatMeta(key) {
    return CATEGORIES.find((c) => c.key === key) || CATEGORIES[CATEGORIES.length - 1];
  }

  function formatDateGroup(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "Boshqa";
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const target = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const diffDays = Math.round((today - target) / 86400000);
    if (diffDays === 0) return "Bugun";
    if (diffDays === 1) return "Kecha";
    return d.toLocaleDateString("uz-UZ", {
      timeZone: "Asia/Tashkent",
      day: "2-digit",
      month: "long",
      year: d.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
    });
  }

  function formatTime(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString("uz-UZ", {
      timeZone: "Asia/Tashkent",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function refreshIcons() {
    if (global.lucide && typeof global.lucide.createIcons === "function") {
      global.lucide.createIcons();
    }
  }

  function syncBadges() {
    const unread = state.items.filter((n) => !n.is_read).length;
    const navBadge = document.getElementById("navNotificationsCountBadge");
    const hdrBadge = document.getElementById("dashNotifBadge");

    [navBadge, hdrBadge].forEach((el) => {
      if (!el) return;
      el.textContent = unread > 99 ? "99+" : String(unread);
      el.classList.toggle("hidden", unread === 0);
      if (el === hdrBadge) el.classList.toggle("inline-flex", unread > 0);
    });
  }

  function isIOS() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }

  function isStandalonePWA() {
    return window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
  }

  function getFilteredItems() {
    return state.items.filter((n) => {
      if (state.filter !== "all" && n.category !== state.filter) return false;
      if (state.onlyUnread && n.is_read) return false;
      return true;
    });
  }

  function renderPushBanner() {
    const supported = "Notification" in global && "serviceWorker" in navigator;
    if (!supported) {
      return `
        <div class="p-4 rounded-2xl border border-amber-200 bg-amber-50 flex items-center gap-3 text-xs font-bold text-amber-900">
          <i data-lucide="info" class="w-4 h-4 shrink-0"></i>
          <span>Bu brauzerda Web Push bildirishnomalari qo‘llab-quvvatlanmaydi. Sayt ichidagi xabarlar ishlashda davom etadi.</span>
        </div>`;
    }

    if (Notification.permission === "granted") return "";

    if (Notification.permission === "denied") {
      return `
        <div class="p-4 rounded-2xl border border-rose-200 bg-rose-50 flex items-center gap-3 text-xs font-bold text-rose-800">
          <i data-lucide="bell-off" class="w-4 h-4 shrink-0"></i>
          <span>Brauzer bildirishnomalari bloklangan. Ularni brauzer manzil satridagi qulf/sozlamalar belgisidan yoqishingiz mumkin.</span>
        </div>`;
    }

    const iosNote = isIOS() && !isStandalonePWA()
      ? `<div class="mt-1.5 text-[11.5px] font-semibold text-[#402022]">iPhone/iPad: Push ishlashi uchun Safari menyusidan <b>“Add to Home Screen”</b> orqali ilova sifatida o‘rnating.</div>`
      : "";

    return `
      <div class="p-4 sm:p-5 rounded-2xl border border-[#144835]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
           style="background:linear-gradient(135deg,rgba(20, 72, 53,0.07),rgba(0, 119, 74,0.10));">
        <div class="flex items-start gap-3">
          <span class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-white shadow-sm"
                style="background:linear-gradient(135deg,#144835,#00774A);">
            <i data-lucide="bell-ring" class="w-5 h-5"></i>
          </span>
          <div>
            <div class="text-sm font-extrabold text-[#402022]">Muhim xabarlarni o‘tkazib yubormang</div>
            <div class="text-xs font-semibold text-slate-600 mt-0.5">Buyurtma holati, to‘lov, Agro Calendar va ob-havo ogohlantirishlarini telefonda va kompyuterda oling.</div>
            ${iosNote}
          </div>
        </div>
        <button type="button" data-notif-action="enable-push" class="sf-btn sf-btn-primary shrink-0">
          <i data-lucide="bell"></i> Bildirishnomalarni yoqish
        </button>
      </div>`;
  }

  function renderPriorityBadge(priority) {
    if (priority === "critical") {
      return `<span class="px-2 py-0.5 rounded-full text-[10.5px] font-extrabold bg-rose-100 text-rose-700">Juda muhim</span>`;
    }
    if (priority === "high") {
      return `<span class="px-2 py-0.5 rounded-full text-[10.5px] font-extrabold bg-amber-100 text-amber-800">Muhim</span>`;
    }
    return "";
  }

  function renderList(filtered) {
    if (filtered.length === 0) {
      return `
        <div class="sf-empty" style="padding:40px 20px;">
          <span class="sf-empty-icon"><i data-lucide="bell-off"></i></span>
          <div style="font-size:15px;font-weight:800;color:#144835;">Bildirishnomalar topilmadi</div>
          <div style="font-size:13px;color:#746767;max-width:360px;">
            ${state.onlyUnread || state.filter !== "all"
              ? "Tanlangan filtr bo‘yicha hozircha xabarlar yo‘q."
              : "Buyurtma, to‘lov, Agro Calendar va AI Agronom xabarlari shu yerda ko‘rinadi."}
          </div>
        </div>`;
    }

    const visible = filtered.slice(0, state.page * PAGE_SIZE);
    const groups = new Map();
    visible.forEach((n) => {
      const label = formatDateGroup(n.created_at);
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push(n);
    });

    let html = "";
    groups.forEach((rows, label) => {
      html += `<div class="space-y-2.5">
        <div class="px-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">${esc(label)}</div>`;
      html += rows.map((n) => {
        const meta = getCatMeta(n.category);
        const unreadCls = n.is_read
          ? "bg-white border-slate-200/80"
          : "bg-[#E6F4EA] border-[#144835]/25 shadow-sm";
        return `
          <div class="p-4 rounded-2xl border ${unreadCls} transition hover:border-[#144835]/35 flex items-start gap-3.5">
            <span class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                  style="background:${esc(meta.bg)};color:${esc(meta.color)};">
              <i data-lucide="${esc(meta.icon)}" class="w-5 h-5"></i>
            </span>
            <div class="min-w-0 flex-1">
              <div class="flex items-start justify-between gap-2 flex-wrap">
                <div class="flex items-center gap-2 flex-wrap">
                  ${!n.is_read ? `<span class="w-2 h-2 rounded-full bg-[#00774A] shrink-0" title="O‘qilmagan"></span>` : ""}
                  <span class="text-sm font-extrabold text-[#402022]">${esc(n.title)}</span>
                  ${renderPriorityBadge(n.priority)}
                </div>
                <span class="text-[11px] font-bold text-slate-400 shrink-0">${esc(formatTime(n.created_at))}</span>
              </div>
              <p class="text-xs sm:text-[13px] font-medium text-slate-600 mt-1 leading-relaxed">${esc(n.body)}</p>
              <div class="mt-2.5 flex items-center justify-between gap-2 flex-wrap">
                <span class="text-[11px] font-bold" style="color:${esc(meta.color)};">${esc(meta.label)}</span>
                <div class="flex items-center gap-2">
                  ${n.action_url ? `<button type="button" data-notif-open="${esc(n.id)}" data-notif-url="${esc(n.action_url)}" class="text-xs font-extrabold text-[#402022] hover:underline">Ko‘rish &rarr;</button>` : ""}
                  ${!n.is_read ? `<button type="button" data-notif-read="${esc(n.id)}" class="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-[#144835] text-[11px] font-bold text-slate-700">O‘qildi</button>` : ""}
                </div>
              </div>
            </div>
          </div>`;
      }).join("");
      html += `</div>`;
    });

    if (filtered.length > visible.length) {
      html += `
        <div class="pt-2 text-center">
          <button type="button" data-notif-action="load-more" class="sf-btn">
            Yana ko‘rsatish (${filtered.length - visible.length} ta qoldi)
          </button>
        </div>`;
    }

    return html;
  }

  function renderSettingsModal() {
    if (!state.settingsOpen) return "";
    const p = state.prefs;
    const toggleRow = (key, title, desc, checked, scope = "root") => `
      <label class="flex items-center justify-between gap-3 py-2.5 border-b border-slate-100 last:border-0 cursor-pointer">
        <div class="min-w-0">
          <div class="text-xs sm:text-sm font-extrabold text-[#402022]">${esc(title)}</div>
          ${desc ? `<div class="text-[11.5px] font-medium text-slate-500">${esc(desc)}</div>` : ""}
        </div>
        <input type="checkbox" ${checked ? "checked" : ""} data-pref-scope="${scope}" data-pref-key="${key}"
               class="w-4 h-4 accent-[#144835] shrink-0 rounded cursor-pointer">
      </label>`;

    return `
      <div id="notifSettingsModal" class="fixed inset-0 z-[10045] flex items-center justify-center p-4" role="dialog" aria-modal="true">
        <div class="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" data-notif-action="close-settings"></div>
        <div class="relative w-full max-w-lg max-h-[88vh] bg-white rounded-3xl shadow-2xl border border-[#144835]/15 flex flex-col overflow-hidden">
          <div class="px-5 py-4 flex items-center justify-between text-white shrink-0"
               style="background:linear-gradient(125deg,#144835,#00774A);">
            <div>
              <h3 class="text-base font-extrabold">Bildirishnoma sozlamalari</h3>
              <p class="text-[11.5px] text-white/90 font-semibold">Kanallar, ovoz va tinch vaqt rejimi</p>
            </div>
            <button type="button" data-notif-action="close-settings" class="w-9 h-9 rounded-xl bg-white/20 hover:bg-white/30 flex items-center justify-center">
              <i data-lucide="x" class="w-5 h-5"></i>
            </button>
          </div>
          <div class="p-5 overflow-y-auto space-y-5">
            <div>
              <div class="text-[11px] font-extrabold uppercase tracking-wider text-[#402022] mb-1">Kanallar</div>
              ${toggleRow("in_app", "Sayt ichidagi bildirishnomalar", "Header va ro‘yxatda real-time ko‘rsatish", p.in_app)}
              ${toggleRow("push_desktop", "Kompyuterga push yuborish", "Windows / macOS brauzer xabarlari", p.push_desktop)}
              ${toggleRow("push_mobile", "Telefonga push yuborish", "Android va qo‘llab-quvvatlanadigan iOS PWA", p.push_mobile)}
              ${toggleRow("important_only", "Faqat muhim bildirishnomalar", "Oddiy eslatmalarni cheklash", p.important_only)}
            </div>

            <div>
              <div class="text-[11px] font-extrabold uppercase tracking-wider text-[#402022] mb-1">Ovozli ogohlantirish</div>
              ${toggleRow("sound_enabled", "Ovozli ogohlantirishni yoqish", "Sayt ochiq va faol bo‘lganda ishlaydi", p.sound_enabled)}
              <div class="pt-2 space-y-2.5">
                <div class="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>Ovoz balandligi</span>
                  <span id="notifVolLabel">${p.sound_volume}%</span>
                </div>
                <input type="range" min="0" max="100" value="${p.sound_volume}" data-pref-vol
                       class="w-full accent-[#144835]">
                <div class="flex items-center gap-2">
                  <select data-pref-tone class="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-slate-50 outline-none">
                    <option value="chime" ${p.sound_tone === "chime" ? "selected" : ""}>Chime (standart)</option>
                    <option value="soft" ${p.sound_tone === "soft" ? "selected" : ""}>Yumshoq signal</option>
                    <option value="bell" ${p.sound_tone === "bell" ? "selected" : ""}>Qo‘ng‘iroq</option>
                    <option value="alert" ${p.sound_tone === "alert" ? "selected" : ""}>Muhim ogohlantirish</option>
                  </select>
                  <button type="button" data-notif-action="test-sound" class="sf-btn text-xs">
                    <i data-lucide="volume-2"></i> Sinash
                  </button>
                </div>
              </div>
            </div>

            <div>
              <div class="text-[11px] font-extrabold uppercase tracking-wider text-[#402022] mb-1">Kategoriyalar</div>
              ${CATEGORIES.filter((c) => c.key !== "all")
                .map((c) => toggleRow(c.key, c.label, "", p.categories[c.key] !== false, "cat"))
                .join("")}
            </div>

            <div class="p-4 rounded-2xl bg-[#FBF7F0] border border-[#144835]/15 space-y-2.5">
              ${toggleRow("dnd_enabled", "Tinch vaqt (Do Not Disturb)", "Belgilangan soatlarda oddiy xabarlar kelmaydi", p.dnd_enabled)}
              <div class="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label class="block text-[11px] font-bold text-slate-600 mb-1">Boshlanishi</label>
                  <input type="time" value="${esc(p.dnd_start)}" data-pref-time="dnd_start"
                         class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold">
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-slate-600 mb-1">Tugashi</label>
                  <input type="time" value="${esc(p.dnd_end)}" data-pref-time="dnd_end"
                         class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold">
                </div>
              </div>
              ${toggleRow("dnd_allow_critical", "Muhim xavfsizlik xabarlariga ruxsat", "Tinch vaqtda ham o‘tkazib yuborilmasin", p.dnd_allow_critical)}
            </div>
          </div>
          <div class="px-5 py-3.5 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-2 shrink-0">
            <button type="button" data-notif-action="close-settings" class="sf-btn">Yopish</button>
            <button type="button" data-notif-action="save-settings" class="sf-btn sf-btn-primary">Saqlash</button>
          </div>
        </div>
      </div>`;
  }

  function renderConfirmClearModal() {
    if (!state.confirmClearOpen) return "";
    return `
      <div class="fixed inset-0 z-[10046] flex items-center justify-center p-4" role="dialog" aria-modal="true">
        <div class="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" data-notif-action="cancel-clear"></div>
        <div class="relative w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl border border-rose-100 text-center space-y-3">
          <div class="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <i data-lucide="trash-2" class="w-6 h-6"></i>
          </div>
          <h3 class="text-base font-black text-[#402022]">Barchasini tozalash</h3>
          <p class="text-xs font-semibold text-slate-600">Barcha bildirishnomalar ro‘yxatdan o‘chiriladi. Davom etasizmi?</p>
          <div class="flex items-center justify-center gap-2 pt-2">
            <button type="button" data-notif-action="cancel-clear" class="sf-btn">Bekor qilish</button>
            <button type="button" data-notif-action="confirm-clear" class="sf-btn" style="background:#E11D48;border-color:#E11D48;color:#fff;">Ha, tozalash</button>
          </div>
        </div>
      </div>`;
  }

  function render() {
    const panel = document.getElementById("tabPanel_notifications");
    if (!panel) return;

    const totalCount = state.items.length;
    const unreadCount = state.items.filter((n) => !n.is_read).length;
    const importantCount = state.items.filter((n) => n.priority === "high" || n.priority === "critical").length;
    const filtered = getFilteredItems();

    panel.innerHTML = `
      ${renderPushBanner()}

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div class="dash-card p-4 sm:p-5 flex items-center justify-between">
          <div>
            <div class="text-xs font-bold text-slate-500">Barcha bildirishnomalar</div>
            <div class="text-2xl sm:text-3xl font-black text-[#402022] mt-1">${totalCount}</div>
          </div>
          <span class="sf-kpi-icon"><i data-lucide="bell"></i></span>
        </div>
        <div class="dash-card p-4 sm:p-5 flex items-center justify-between">
          <div>
            <div class="text-xs font-bold text-slate-500">O‘qilmagan</div>
            <div class="text-2xl sm:text-3xl font-black text-[#00774A] mt-1">${unreadCount}</div>
          </div>
          <span class="sf-kpi-icon"><i data-lucide="mail-open"></i></span>
        </div>
        <div class="dash-card p-4 sm:p-5 flex items-center justify-between">
          <div>
            <div class="text-xs font-bold text-slate-500">Muhim</div>
            <div class="text-2xl sm:text-3xl font-black text-amber-600 mt-1">${importantCount}</div>
          </div>
          <span class="sf-kpi-icon"><i data-lucide="alert-triangle"></i></span>
        </div>
      </div>

      <div class="dash-card p-4 sm:p-6 space-y-4">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h2 class="text-base sm:text-lg font-black text-[#402022]">Bildirishnomalar markazi</h2>
            <p class="text-[11.5px] font-semibold text-slate-500">Buyurtmalar, to‘lovlar, Agro Calendar va AI Agronom xabarlari</p>
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            <button type="button" data-notif-action="mark-all-read" class="sf-btn text-xs" ${unreadCount === 0 ? "disabled style='opacity:0.5;cursor:not-allowed;'" : ""}>
              <i data-lucide="check-check"></i> Barchasini o‘qilgan deb belgilash
            </button>
            <button type="button" data-notif-action="open-settings" class="sf-btn text-xs">
              <i data-lucide="sliders-horizontal"></i> Sozlamalar
            </button>
            <button type="button" data-notif-action="ask-clear" class="sf-btn text-xs" style="color:#B42318;border-color:rgba(180,35,24,0.25);" ${totalCount === 0 ? "disabled style='opacity:0.5;cursor:not-allowed;color:#B42318;'" : ""}>
              <i data-lucide="trash-2"></i> Tozalash
            </button>
          </div>
        </div>

        <div class="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          ${CATEGORIES.map((c) => {
            const active = state.filter === c.key;
            return `
              <button type="button" data-notif-cat="${c.key}"
                      class="px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap border transition flex items-center gap-1.5 ${
                        active
                          ? "text-white border-transparent shadow-sm"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:border-[#144835]/40"
                      }"
                      ${active ? 'style="background:linear-gradient(125deg,#144835,#00774A);"' : ""}>
                <i data-lucide="${c.icon}" class="w-3.5 h-3.5"></i> ${esc(c.label)}
              </button>`;
          }).join("")}
          <button type="button" data-notif-action="toggle-unread"
                  class="ml-auto px-3 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap border ${
                    state.onlyUnread
                      ? "bg-[#F2E9DB] text-[#402022] border-[#144835]/30"
                      : "bg-white text-slate-600 border-slate-200"
                  }">
            Faqat o‘qilmagan
          </button>
        </div>

        <div class="space-y-4">
          ${renderList(filtered)}
        </div>
      </div>

      ${renderSettingsModal()}
      ${renderConfirmClearModal()}
    `;

    syncBadges();
    refreshIcons();
  }

  function handleAction(action) {
    if (action === "open-settings") { state.settingsOpen = true; render(); return; }
    if (action === "close-settings") { state.settingsOpen = false; render(); return; }
    if (action === "save-settings") {
      savePrefs();
      state.settingsOpen = false;
      render();
      global.showToast?.("Bildirishnoma sozlamalari saqlandi.");
      if (typeof global.BogbonNotifications?.onPrefsSaved === "function") {
        global.BogbonNotifications.onPrefsSaved(state.prefs);
      }
      return;
    }
    if (action === "mark-all-read") {
      state.items.forEach((n) => { n.is_read = true; });
      render();
      global.showToast?.("Barcha bildirishnomalar o‘qilgan deb belgilandi.");
      global.BogbonNotifications?.onMarkAllRead?.();
      return;
    }
    if (action === "ask-clear") { state.confirmClearOpen = true; render(); return; }
    if (action === "cancel-clear") { state.confirmClearOpen = false; render(); return; }
    if (action === "confirm-clear") {
      state.items = [];
      state.confirmClearOpen = false;
      render();
      global.showToast?.("Bildirishnomalar tozalandi.");
      global.BogbonNotifications?.onClearAll?.();
      return;
    }
    if (action === "toggle-unread") { state.onlyUnread = !state.onlyUnread; state.page = 1; render(); return; }
    if (action === "load-more") { state.page += 1; render(); return; }
    if (action === "enable-push") {
      if (typeof global.BogbonNotifications?.requestPushPermission === "function") {
        global.BogbonNotifications.requestPushPermission().finally(render);
      } else {
        global.showToast?.("Push moduli 5-bosqichda ulanadi.");
      }
      return;
    }
    if (action === "test-sound") {
      if (typeof global.BogbonNotifAudio?.play === "function") {
        global.BogbonNotifAudio.play(state.prefs.sound_tone, state.prefs.sound_volume);
      } else {
        global.showToast?.("Ovozli signal 6-bosqichda ulanadi.");
      }
    }
  }

  function bindEvents() {
    document.addEventListener("click", (e) => {
      const actionBtn = e.target.closest("[data-notif-action]");
      if (actionBtn) { handleAction(actionBtn.getAttribute("data-notif-action")); return; }

      const catBtn = e.target.closest("[data-notif-cat]");
      if (catBtn) {
        state.filter = catBtn.getAttribute("data-notif-cat") || "all";
        state.page = 1;
        render();
        return;
      }

      const readBtn = e.target.closest("[data-notif-read]");
      if (readBtn) {
        const id = readBtn.getAttribute("data-notif-read");
        const row = state.items.find((n) => String(n.id) === String(id));
        if (row) row.is_read = true;
        render();
        global.BogbonNotifications?.onMarkRead?.(id);
        return;
      }

      const openBtn = e.target.closest("[data-notif-open]");
      if (openBtn) {
        const id = openBtn.getAttribute("data-notif-open");
        const url = openBtn.getAttribute("data-notif-url") || "";
        const row = state.items.find((n) => String(n.id) === String(id));
        if (row) row.is_read = true;
        global.BogbonNotifications?.onMarkRead?.(id);
        syncBadges();
        if (url.startsWith("#tab:")) {
          global.switchDashboardTab?.(url.slice(5));
        } else if (url && /^(\/|https:\/\/)/i.test(url)) {
          global.location.href = url;
        }
      }
    });

    document.addEventListener("change", (e) => {
      const t = e.target;
      if (t.matches("[data-pref-key]")) {
        const key = t.getAttribute("data-pref-key");
        const scope = t.getAttribute("data-pref-scope");
        if (scope === "cat") state.prefs.categories[key] = !!t.checked;
        else state.prefs[key] = !!t.checked;
      } else if (t.matches("[data-pref-tone]")) {
        state.prefs.sound_tone = t.value;
      } else if (t.matches("[data-pref-time]")) {
        state.prefs[t.getAttribute("data-pref-time")] = t.value;
      }
    });

    document.addEventListener("input", (e) => {
      if (e.target.matches("[data-pref-vol]")) {
        state.prefs.sound_volume = Number(e.target.value || 0);
        const lbl = document.getElementById("notifVolLabel");
        if (lbl) lbl.textContent = `${state.prefs.sound_volume}%`;
      }
    });
  }

  function init() {
    if (state.initialized) return;
    state.initialized = true;
    bindEvents();
    render();
  }

  global.BogbonNotifications = {
    init,
    render,
    setItems(items) {
      state.items = Array.isArray(items) ? items : [];
      render();
    },
    prependItem(item) {
      if (!item) return;
      state.items = [item, ...state.items.filter((x) => String(x.id) !== String(item.id))];
      render();
    },
    getPrefs: () => state.prefs,
    setPrefs(next) {
      if (next && typeof next === "object") {
        state.prefs = {
          ...DEFAULT_PREFS,
          ...next,
          categories: { ...DEFAULT_PREFS.categories, ...(next.categories || {}) },
        };
        savePrefs();
        render();
      }
    },
    // Keyingi bosqichlarda (3-5) backend va push bilan ulanadi
    onMarkRead: null,
    onMarkAllRead: null,
    onClearAll: null,
    onPrefsSaved: null,
    requestPushPermission: null,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
