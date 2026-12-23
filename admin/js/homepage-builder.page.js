// admin/js/homepage-builder.page.js
// Bogbon Admin — Home Page Builder asosiy sahifa moduli (Section Manager, Builder Editor, Design Editor, Draft/Publish)

(function (global) {
  "use strict";

  global.BogbonAdmin = global.BogbonAdmin || {};
  global.BogbonAdmin.pages = global.BogbonAdmin.pages || {};

  const QUICK_BG_SWATCHES = ["#FFFFFF", "#FBF7F0", "#E3F4F6", "#E3F4F6", "#E6F4EA", "#FEFCE8"];
  const QUICK_ACCENT_SWATCHES = ["#00774A", "#004762", "#0F766E", "#00774A", "#004762", "#B45309"];

  let rootContainer = null;
  let draggedSectionId = null;

  let state = {
    loading: true,
    saving: false,
    publishing: false,
    error: "",
    toast: null, // { type: "success" | "error" | "info", text: "" }
    toastTimer: null,

    draft: null,
    published: null,
    sections: [],
    theme: {
      palette: "light-blue-glass",
      primaryColor: "#00774A",
      secondaryColor: "#004762",
      surfaceColor: "#FFFFFF",
      borderRadius: 16,
      fontFamily: "Inter, system-ui, sans-serif",
    },
    versions: [],
    catalog: { products: [], categories: [] },

    selectedSectionId: null,
    rightTab: "content", // "content" | "design"
    activeLang: "uz", // "uz" | "ru" | "en"
    viewport: "desktop", // "desktop" | "mobile"

    isDirtyLocal: false, // Brauzerda hali Save Draft bosilmagan o‘zgarish bormi
    hasUnpublishedChanges: false, // Draft va Published orasida farq bormi

    activeModal: null, // null | "add_section" | "publish_confirm" | "versions_history"
    productSearchQuery: "",
  };

  // =========================================================================
  // YORDAMCHI FUNKSIYALAR
  // =========================================================================

  function escapeHtml(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function getRegistry() {
    return global.BogbonAdmin.homepageRegistry;
  }

  function getService() {
    return global.BogbonAdmin.homepageService;
  }

  function getMedia() {
    return global.BogbonAdmin.homepageMedia;
  }

  function getPreview() {
    return global.BogbonAdmin.homepagePreview;
  }

  function showToast(text, type = "info") {
    clearTimeout(state.toastTimer);
    state.toast = { text, type };
    renderTopStatus();
    state.toastTimer = setTimeout(() => {
      state.toast = null;
      renderTopStatus();
    }, 4200);
  }

  function formatDateTime(iso) {
    if (!iso) return "—";
    try {
      return new Date(iso).toLocaleString("uz-UZ", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch (_) {
      return String(iso).slice(0, 16);
    }
  }

  function getSelectedSection() {
    if (!state.selectedSectionId) return null;
    return state.sections.find((s) => s.id === state.selectedSectionId) || null;
  }

  function t(val, lang = state.activeLang) {
    const reg = getRegistry();
    if (reg) return reg.getLocalizedText(val, lang);
    if (!val) return "";
    return typeof val === "string" ? val : val[lang] || val.uz || "";
  }

  function syncPreview({ scrollToSelected = false } = {}) {
    const pv = getPreview();
    if (!pv) return;
    pv.update({
      sections: state.sections,
      theme: state.theme,
      selectedSectionId: state.selectedSectionId,
      viewport: state.viewport,
      lang: state.activeLang,
      catalog: state.catalog,
      scrollToSelected,
      onSelectSection: (secId) => {
        if (state.selectedSectionId !== secId) {
          state.selectedSectionId = secId;
          renderSectionList();
          renderRightPanel();
          syncPreview({ scrollToSelected: false });
        }
      },
    });
  }

  function markLocalChanged() {
    state.isDirtyLocal = true;
    state.hasUnpublishedChanges = true;
    renderTopStatus();
  }

  // =========================================================================
  // STILLAR (SCOPED CSS)
  // =========================================================================

  function ensureStyles() {
    if (document.getElementById("bogbon-hpb-page-styles")) return;
    const style = document.createElement("style");
    style.id = "bogbon-hpb-page-styles";
    style.textContent = `
      .hpb-shell {
        display: flex;
        flex-direction: column;
        height: calc(100vh - 68px);
        min-height: 620px;
        background: #F6EFE3;
        color: #402022;
        font-family: Montserrat, system-ui, sans-serif;
        border-radius: 14px;
        border: 1px solid #EADFCD;
        overflow: hidden;
      }
      /* Top Toolbar */
      .hpb-topbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 10px 16px;
        background: #ffffff;
        border-bottom: 1px solid #EADFCD;
        z-index: 15;
      }
      .hpb-top-left, .hpb-top-center, .hpb-top-right {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .hpb-title-group h2 {
        margin: 0;
        font-size: 15.5px;
        font-weight: 800;
        color: #402022;
      }
      .hpb-status-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 4px 10px;
        border-radius: 999px;
        font-size: 11.5px;
        font-weight: 700;
      }
      .hpb-status-pill.is-synced {
        background: #E6F4EA;
        color: #00774A;
        border: 1px solid #B9E4C5;
      }
      .hpb-status-pill.is-draft {
        background: #fffbeb;
        color: #b45309;
        border: 1px solid #fde68a;
      }
      .hpb-seg-group {
        display: inline-flex;
        background: #F6EFE3;
        padding: 3px;
        border-radius: 9px;
        border: 1px solid #EADFCD;
      }
      .hpb-seg-btn {
        border: 0;
        background: transparent;
        color: #746767;
        font-size: 12px;
        font-weight: 700;
        padding: 5px 10px;
        border-radius: 6px;
        cursor: pointer;
        transition: all 0.15s ease;
      }
      .hpb-seg-btn.active {
        background: #ffffff;
        color: #402022;
        box-shadow: 0 1px 3px rgba(64, 32, 34, 0.1);
      }
      .hpb-btn {
        height: 33px;
        padding: 0 12px;
        border-radius: 8px;
        font-size: 12.5px;
        font-weight: 600;
        border: 1px solid #DCCFBA;
        background: #ffffff;
        color: #402022;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        transition: all 0.15s ease;
      }
      .hpb-btn:hover:not(:disabled) {
        background: #FBF7F0;
        border-color: #A39A97;
      }
      .hpb-btn:disabled {
        opacity: 0.55;
        cursor: not-allowed;
      }
      .hpb-btn-primary {
        background: #FF6800;
        border-color: #FF6800;
        color: #ffffff;
      }
      .hpb-btn-primary:hover:not(:disabled) {
        background: #144835;
        border-color: #144835;
      }
      .hpb-btn-blue {
        background: #004762;
        border-color: #004762;
        color: #ffffff;
      }
      .hpb-btn-blue:hover:not(:disabled) {
        background: #004762;
      }
      .hpb-btn-danger {
        background: #fef2f2;
        border-color: #fecaca;
        color: #b91c1c;
      }
      .hpb-btn-danger:hover:not(:disabled) {
        background: #fee2e2;
      }

      /* Toast banner */
      .hpb-toast-bar {
        padding: 7px 16px;
        font-size: 12.5px;
        font-weight: 600;
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .hpb-toast-bar.success { background: #E6F4EA; color: #144835; border-bottom: 1px solid #B9E4C5; }
      .hpb-toast-bar.error { background: #fee2e2; color: #991b1b; border-bottom: 1px solid #fecaca; }
      .hpb-toast-bar.info { background: #E3F4F6; color: #075985; border-bottom: 1px solid #B6E4E5; }

      /* 3-Column Workspace */
      .hpb-workspace {
        flex: 1;
        min-height: 0;
        display: grid;
        grid-template-columns: 280px 1fr 340px;
      }
      @media (max-width: 1180px) {
        .hpb-workspace {
          grid-template-columns: 240px 1fr 300px;
        }
      }
      @media (max-width: 920px) {
        .hpb-shell {
          height: auto;
        }
        .hpb-workspace {
          grid-template-columns: 1fr;
        }
        .hpb-preview-col {
          height: 520px;
        }
      }

      /* Left Column: Section Manager */
      .hpb-left-col {
        background: #ffffff;
        border-right: 1px solid #EADFCD;
        display: flex;
        flex-direction: column;
        min-height: 0;
      }
      .hpb-col-head {
        padding: 12px 14px;
        border-bottom: 1px solid #EADFCD;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .hpb-col-head h3 {
        margin: 0;
        font-size: 13px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.03em;
        color: #5A3E3F;
      }
      .hpb-sec-list {
        flex: 1;
        overflow-y: auto;
        padding: 10px;
        display: flex;
        flex-direction: column;
        gap: 7px;
      }
      .hpb-sec-item {
        border: 1.5px solid #EADFCD;
        border-radius: 10px;
        padding: 9px 10px;
        background: #ffffff;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        cursor: pointer;
        transition: all 0.14s ease;
        user-select: none;
      }
      .hpb-sec-item:hover {
        border-color: #A39A97;
        background: #FBF7F0;
      }
      .hpb-sec-item.active {
        border-color: #004762;
        background: #E3F4F6;
        box-shadow: 0 2px 8px rgba(2, 132, 199, 0.1);
      }
      .hpb-sec-item.is-hidden {
        opacity: 0.58;
        background: #FBF7F0;
      }
      .hpb-sec-item.drag-over {
        border-top: 3px solid #FF6800;
      }
      .hpb-sec-main {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        flex: 1;
      }
      .hpb-drag-handle {
        color: #A39A97;
        font-size: 14px;
        cursor: grab;
        padding: 2px;
      }
      .hpb-sec-titles {
        min-width: 0;
      }
      .hpb-sec-name {
        font-size: 12.5px;
        font-weight: 700;
        color: #402022;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .hpb-sec-sub {
        font-size: 11px;
        color: #746767;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .hpb-sec-tools {
        display: flex;
        align-items: center;
        gap: 2px;
      }
      .hpb-icon-btn {
        width: 24px;
        height: 24px;
        border: 0;
        background: transparent;
        border-radius: 6px;
        color: #746767;
        font-size: 12px;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .hpb-icon-btn:hover:not(:disabled) {
        background: #EADFCD;
        color: #402022;
      }
      .hpb-icon-btn:disabled {
        opacity: 0.35;
        cursor: not-allowed;
      }
      .hpb-left-foot {
        padding: 10px 12px;
        border-top: 1px solid #EADFCD;
        background: #FBF7F0;
      }

      /* Center Column: Preview */
      .hpb-preview-col {
        min-width: 0;
        min-height: 0;
        position: relative;
      }

      /* Right Column: Builder & Design Editor */
      .hpb-right-col {
        background: #ffffff;
        border-left: 1px solid #EADFCD;
        display: flex;
        flex-direction: column;
        min-height: 0;
      }
      .hpb-right-tabs {
        display: grid;
        grid-template-columns: 1fr 1fr;
        border-bottom: 1px solid #EADFCD;
        background: #FBF7F0;
      }
      .hpb-rtab {
        border: 0;
        background: transparent;
        padding: 11px 10px;
        font-size: 12.5px;
        font-weight: 700;
        color: #746767;
        cursor: pointer;
        border-bottom: 2.5px solid transparent;
      }
      .hpb-rtab.active {
        color: #402022;
        background: #ffffff;
        border-bottom-color: #FF6800;
      }
      .hpb-right-body {
        flex: 1;
        overflow-y: auto;
        padding: 14px;
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .hpb-editor-card {
        border: 1px solid #EADFCD;
        border-radius: 10px;
        padding: 12px;
        background: #FBF7F0;
      }
      .hpb-editor-card h4 {
        margin: 0 0 10px;
        font-size: 12px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.03em;
        color: #5A3E3F;
      }
      .hpb-field {
        display: flex;
        flex-direction: column;
        gap: 5px;
        margin-bottom: 11px;
      }
      .hpb-field:last-child {
        margin-bottom: 0;
      }
      .hpb-field-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
      }
      .hpb-field label {
        font-size: 12px;
        font-weight: 600;
        color: #5A3E3F;
      }
      .hpb-lang-tag {
        font-size: 10px;
        font-weight: 800;
        padding: 1px 6px;
        border-radius: 4px;
        background: #E3F4F6;
        color: #004762;
        text-transform: uppercase;
      }
      .hpb-input, .hpb-select, .hpb-textarea {
        width: 100%;
        border: 1px solid #DCCFBA;
        border-radius: 8px;
        padding: 7px 10px;
        font-size: 12.5px;
        font-family: inherit;
        color: #402022;
        background: #ffffff;
        box-sizing: border-box;
      }
      .hpb-textarea {
        min-height: 74px;
        resize: vertical;
        line-height: 1.45;
      }
      .hpb-input:focus, .hpb-select:focus, .hpb-textarea:focus {
        outline: none;
        border-color: #FF6800;
        box-shadow: 0 0 0 3px rgba(21, 128, 61, 0.12);
      }
      .hpb-toggle-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 7px 10px;
        border: 1px solid #EADFCD;
        border-radius: 8px;
        background: #ffffff;
        font-size: 12.5px;
        font-weight: 600;
      }
      .hpb-color-row {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .hpb-color-row input[type="color"] {
        width: 34px;
        height: 32px;
        padding: 2px;
        border: 1px solid #DCCFBA;
        border-radius: 7px;
        background: #ffffff;
        cursor: pointer;
      }
      .hpb-swatches {
        display: flex;
        gap: 5px;
        margin-top: 4px;
      }
      .hpb-swatch {
        width: 20px;
        height: 20px;
        border-radius: 5px;
        border: 1px solid #A39A97;
        cursor: pointer;
      }
      .hpb-img-box {
        border: 1px solid #DCCFBA;
        border-radius: 9px;
        padding: 8px;
        background: #ffffff;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .hpb-img-box img {
        width: 100%;
        height: 110px;
        object-fit: cover;
        border-radius: 6px;
        background: #F6EFE3;
      }
      .hpb-prod-list {
        max-height: 210px;
        overflow-y: auto;
        border: 1px solid #DCCFBA;
        border-radius: 8px;
        background: #ffffff;
        padding: 6px;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .hpb-prod-opt {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 5px 7px;
        border-radius: 6px;
        font-size: 12px;
        cursor: pointer;
      }
      .hpb-prod-opt:hover {
        background: #F6EFE3;
      }

      /* Modals (Add Section / Publish / Versions) */
      .hpb-modal-overlay {
        position: fixed;
        inset: 0;
        z-index: 9980;
        background: rgba(64, 32, 34, 0.52);
        backdrop-filter: blur(3px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
      }
      .hpb-modal-card {
        width: min(680px, 100%);
        max-height: 85vh;
        background: #ffffff;
        border-radius: 16px;
        border: 1px solid #EADFCD;
        box-shadow: 0 24px 56px rgba(64, 32, 34, 0.22);
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .hpb-modal-head {
        padding: 14px 18px;
        border-bottom: 1px solid #EADFCD;
        background: #FBF7F0;
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .hpb-modal-head h3 {
        margin: 0;
        font-size: 15.5px;
        font-weight: 800;
      }
      .hpb-modal-body {
        padding: 16px 18px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .hpb-modal-foot {
        padding: 12px 18px;
        border-top: 1px solid #EADFCD;
        background: #FBF7F0;
        display: flex;
        justify-content: flex-end;
        gap: 8px;
      }
      .hpb-comp-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 10px;
      }
      @media (max-width: 600px) {
        .hpb-comp-grid { grid-template-columns: 1fr; }
      }
      .hpb-comp-card {
        border: 1.5px solid #EADFCD;
        border-radius: 12px;
        padding: 12px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 10px;
        background: #ffffff;
      }
      .hpb-comp-card.disabled {
        opacity: 0.55;
        background: #FBF7F0;
      }
      .hpb-ver-row {
        border: 1px solid #EADFCD;
        border-radius: 10px;
        padding: 10px 12px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        background: #ffffff;
      }
    `;
    document.head.appendChild(style);
  }

  // =========================================================================
  // MA'LUMOTLARNI YUKLASH VA SAQLASH AMALLARI
  // =========================================================================

  async function loadInitialData() {
    const service = getService();
    const reg = getRegistry();
    if (!service || !reg) {
      state.loading = false;
      state.error = "Home Page Builder servislari yuklanmadi (registry/service).";
      renderFullLayout();
      return;
    }

    state.loading = true;
    state.error = "";
    renderFullLayout();

    const res = await service.init();
    if (res.aborted) return;

    state.loading = false;
    if (!res.ok) {
      state.error = res.error || "Ma'lumotlarni yuklab bo‘lmadi.";
      renderFullLayout();
      return;
    }

    const data = res.data || {};
    state.draft = data.draft || null;
    state.published = data.published || null;
    state.versions = Array.isArray(data.versions) ? data.versions : [];
    state.catalog = data.catalog || { products: [], categories: [] };
    state.hasUnpublishedChanges = Boolean(data.hasUnpublishedChanges);
    state.isDirtyLocal = false;

    const rawSections =
      Array.isArray(state.draft?.sections) && state.draft.sections.length > 0
        ? state.draft.sections
        : reg.getDefaultSections();

    state.sections = reg.sanitizeSectionsList(rawSections);
    state.theme = reg.normalizeTheme(state.draft?.theme_settings || {});
    state.selectedSectionId = state.sections[0]?.id || null;

    renderFullLayout();
  }

  async function handleSaveDraft({ createSnapshot = false } = {}) {
    const service = getService();
    if (!service || state.saving) return;

    state.saving = true;
    renderTopStatus();

    const res = await service.saveDraft({
      sections: state.sections,
      theme_settings: state.theme,
      createSnapshot,
      note: createSnapshot ? "Qo‘lda saqlangan qoralama nusxasi" : "",
    });

    state.saving = false;
    if (!res.ok) {
      showToast(res.error || "Qoralamani saqlashda xatolik.", "error");
      return;
    }

    state.draft = res.data.draft;
    state.published = res.data.published;
    state.hasUnpublishedChanges = Boolean(res.data.hasUnpublishedChanges);
    state.isDirtyLocal = false;
    showToast("Qoralama (Draft) Supabase bazasiga saqlandi.", "success");
  }

  async function handlePublishConfirm(note = "") {
    const service = getService();
    if (!service || state.publishing) return;

    state.publishing = true;
    state.activeModal = null;
    renderModal();
    renderTopStatus();

    const res = await service.publish({
      sections: state.sections,
      theme_settings: state.theme,
      note,
    });

    state.publishing = false;
    if (!res.ok) {
      showToast(res.error || "Nashr qilishda xatolik yuz berdi.", "error");
      return;
    }

    state.draft = res.data.draft;
    state.published = res.data.published;
    state.versions = Array.isArray(res.data.versions) ? res.data.versions : state.versions;
    state.hasUnpublishedChanges = false;
    state.isDirtyLocal = false;
    showToast(
      `Versiya #${state.published?.version_number || ""} muvaffaqiyatli tasdiqlandi va ommaviy saytga chiqarildi!`,
      "success"
    );
  }

  async function handleDiscardDraft() {
    const service = getService();
    const reg = getRegistry();
    if (!service || !reg) return;

    const ok = global.confirm(
      "Tasdiqlanmagan barcha qoralama o‘zgarishlarni bekor qilib, saytdagi oxirgi nashr (Published) holatiga qaytarasizmi?"
    );
    if (!ok) return;

    state.saving = true;
    renderTopStatus();

    const res = await service.discardDraft();
    state.saving = false;

    if (!res.ok) {
      showToast(res.error || "Qoralamani bekor qilib bo‘lmadi.", "error");
      return;
    }

    state.draft = res.data.draft;
    state.published = res.data.published;
    state.sections = reg.sanitizeSectionsList(state.draft?.sections || reg.getDefaultSections());
    state.theme = reg.normalizeTheme(state.draft?.theme_settings || {});
    state.selectedSectionId = state.sections[0]?.id || null;
    state.hasUnpublishedChanges = false;
    state.isDirtyLocal = false;

    renderSectionList();
    renderRightPanel();
    syncPreview({ scrollToSelected: false });
    showToast("Qoralama oxirgi nashr holatiga qaytarildi.", "info");
  }

  async function handleRollbackVersion(versionId) {
    const service = getService();
    const reg = getRegistry();
    if (!service || !reg || !versionId) return;

    const ok = global.confirm(
      "Tanlangan oldingi versiyani Qoralama (Draft) holatiga tiklaysizmi? (Saytga chiqarish uchun keyin 'Saytga chiqarish' tugmasini bosasiz)"
    );
    if (!ok) return;

    state.saving = true;
    state.activeModal = null;
    renderModal();
    renderTopStatus();

    const res = await service.rollback(versionId);
    state.saving = false;

    if (!res.ok) {
      showToast(res.error || "Versiyani tiklashda xatolik.", "error");
      return;
    }

    state.draft = res.data.draft;
    state.published = res.data.published;
    state.versions = Array.isArray(res.data.versions) ? res.data.versions : state.versions;
    state.sections = reg.sanitizeSectionsList(state.draft?.sections || []);
    state.theme = reg.normalizeTheme(state.draft?.theme_settings || {});
    state.selectedSectionId = state.sections[0]?.id || null;
    state.hasUnpublishedChanges = Boolean(res.data.hasUnpublishedChanges);
    state.isDirtyLocal = false;

    renderSectionList();
    renderRightPanel();
    syncPreview({ scrollToSelected: false });
    showToast("Oldingi versiya qoralamaga tiklandi. Tekshirib 'Saytga chiqarish' tugmasini bosing.", "success");
  }

  // =========================================================================
  // SECTION MANAGER AMALLARI (ADD, REORDER, TOGGLE, DUPLICATE, DELETE)
  // =========================================================================

  function addSectionByType(type) {
    const reg = getRegistry();
    if (!reg) return;
    const def = reg.getComponentDefinition(type);
    if (!def) return;

    const existingCount = state.sections.filter((s) => s.type === type).length;
    const maxAllowed = def.maxInstances || (def.allowMultiple ? 5 : 1);
    if (existingCount >= maxAllowed) {
      showToast(`"${t(def.label, "uz")}" bo‘limidan ko‘pi bilan ${maxAllowed} ta qo‘shish mumkin.`, "error");
      return;
    }

    const newSec = reg.createSection(type);
    state.sections.push(newSec);
    state.selectedSectionId = newSec.id;
    state.rightTab = "content";
    state.activeModal = null;

    markLocalChanged();
    renderModal();
    renderSectionList();
    renderRightPanel();
    syncPreview({ scrollToSelected: true });
    showToast(`"${t(def.label, "uz")}" bo‘limi qo‘shildi.`, "success");
  }

  function moveSection(fromIdx, toIdx) {
    if (
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= state.sections.length ||
      toIdx >= state.sections.length ||
      fromIdx === toIdx
    ) {
      return;
    }
    const updated = state.sections.slice();
    const [moved] = updated.splice(fromIdx, 1);
    updated.splice(toIdx, 0, moved);
    state.sections = updated;

    markLocalChanged();
    renderSectionList();
    syncPreview({ scrollToSelected: false });
  }

  function toggleSectionVisibility(secId) {
    const sec = state.sections.find((s) => s.id === secId);
    if (!sec) return;
    sec.visible = sec.visible === false ? true : false;
    markLocalChanged();
    renderSectionList();
    syncPreview({ scrollToSelected: false });
  }

  function duplicateSectionById(secId) {
    const reg = getRegistry();
    if (!reg) return;
    const idx = state.sections.findIndex((s) => s.id === secId);
    if (idx === -1) return;

    const target = state.sections[idx];
    const def = reg.getComponentDefinition(target.type);
    if (!def) return;

    const existingCount = state.sections.filter((s) => s.type === target.type).length;
    const maxAllowed = def.maxInstances || (def.allowMultiple ? 5 : 1);
    if (existingCount >= maxAllowed) {
      showToast(`Bu komponent turi bo‘yicha maksimal limit (${maxAllowed} ta) to‘lgan.`, "error");
      return;
    }

    const copy = reg.duplicateSection(target);
    if (!copy) return;

    state.sections.splice(idx + 1, 0, copy);
    state.selectedSectionId = copy.id;
    markLocalChanged();
    renderSectionList();
    renderRightPanel();
    syncPreview({ scrollToSelected: true });
    showToast("Bo‘lim nusxasi yaratildi.", "info");
  }

  function deleteSectionById(secId) {
    const idx = state.sections.findIndex((s) => s.id === secId);
    if (idx === -1) return;
    const target = state.sections[idx];
    if (target.locked) {
      showToast("Qulflangan bo‘limni o‘chirib bo‘lmaydi.", "error");
      return;
    }
    if (state.sections.length <= 1) {
      showToast("Sahifada kamida bitta bo‘lim qolishi kerak.", "error");
      return;
    }

    state.sections.splice(idx, 1);
    if (state.selectedSectionId === secId) {
      state.selectedSectionId = state.sections[Math.max(0, idx - 1)]?.id || null;
    }

    markLocalChanged();
    renderSectionList();
    renderRightPanel();
    syncPreview({ scrollToSelected: false });
    showToast("Bo‘lim o‘chirildi.", "info");
  }

  // =========================================================================
  // RENDER: YUQORI PANEL (TOPBAR + TOAST)
  // =========================================================================

  function renderTopStatus() {
    if (!rootContainer) return;
    const topHost = rootContainer.querySelector("#hpb-topbar-host");
    if (!topHost) return;

    const pubVer = state.published?.version_number || 1;
    let statusClass = "is-synced";
    let statusText = `● Saytda nashr qilingan (v#${pubVer})`;

    if (state.isDirtyLocal) {
      statusClass = "is-draft";
      statusText = "● Saqlanmagan o‘zgarishlar bor";
    } else if (state.hasUnpublishedChanges) {
      statusClass = "is-draft";
      statusText = `● Qoralama saqlangan (v#${pubVer} dan farqli)`;
    }

    topHost.innerHTML = `
      <div class="hpb-topbar">
        <div class="hpb-top-left">
          <div class="hpb-title-group">
            <h2>Home Page Builder</h2>
          </div>
          <span class="hpb-status-pill ${statusClass}">${escapeHtml(statusText)}</span>
        </div>

        <div class="hpb-top-center">
          <div class="hpb-seg-group" title="Ko‘rish o‘lchami">
            <button type="button" class="hpb-seg-btn ${
              state.viewport === "desktop" ? "active" : ""
            }" data-set-viewport="desktop">🖥 Desktop (1280px)</button>
            <button type="button" class="hpb-seg-btn ${
              state.viewport === "mobile" ? "active" : ""
            }" data-set-viewport="mobile">📱 Mobile (375px)</button>
          </div>

          <div class="hpb-seg-group" title="Tahrirlash va ko‘rish tili">
            ${["uz", "ru", "en"]
              .map(
                (lng) => `
              <button type="button" class="hpb-seg-btn ${
                state.activeLang === lng ? "active" : ""
              }" data-set-lang="${lng}">${lng.toUpperCase()}</button>
            `
              )
              .join("")}
          </div>
        </div>

        <div class="hpb-top-right">
          <button type="button" class="hpb-btn" data-action="open-media">🖼 Media Manager</button>
          <button type="button" class="hpb-btn" data-action="open-versions">🕒 Versiyalar (${
            state.versions.length
          })</button>
          ${
            state.hasUnpublishedChanges || state.isDirtyLocal
              ? `<button type="button" class="hpb-btn hpb-btn-danger" data-action="discard-draft" ${
                  state.saving || state.publishing ? "disabled" : ""
                }>↺ Bekor qilish</button>`
              : ""
          }
          <button type="button" class="hpb-btn hpb-btn-blue" data-action="save-draft" ${
            state.saving || state.publishing ? "disabled" : ""
          }>
            ${state.saving ? "Saqlanmoqda..." : "💾 Qoralamani saqlash"}
          </button>
          <button type="button" class="hpb-btn hpb-btn-primary" data-action="open-publish" ${
            state.saving || state.publishing ? "disabled" : ""
          }>
            ${state.publishing ? "Nashr qilinmoqda..." : "🚀 Saytga chiqarish"}
          </button>
        </div>
      </div>

      ${
        state.toast
          ? `<div class="hpb-toast-bar ${escapeHtml(state.toast.type)}">
              <span>${escapeHtml(state.toast.text)}</span>
              <button type="button" style="border:0;background:transparent;font-weight:700;cursor:pointer;color:inherit;" data-action="close-toast">✕</button>
            </div>`
          : ""
      }
    `;

    // Bind Topbar events
    topHost.querySelectorAll("[data-set-viewport]").forEach((btn) => {
      btn.onclick = () => {
        state.viewport = btn.getAttribute("data-set-viewport");
        renderTopStatus();
        syncPreview({ scrollToSelected: false });
      };
    });

    topHost.querySelectorAll("[data-set-lang]").forEach((btn) => {
      btn.onclick = () => {
        state.activeLang = btn.getAttribute("data-set-lang");
        renderTopStatus();
        renderSectionList();
        renderRightPanel();
        syncPreview({ scrollToSelected: false });
      };
    });

    const openMediaBtn = topHost.querySelector("[data-action='open-media']");
    if (openMediaBtn) {
      openMediaBtn.onclick = () => {
        const media = getMedia();
        if (media) media.openManager();
      };
    }

    const openVerBtn = topHost.querySelector("[data-action='open-versions']");
    if (openVerBtn) {
      openVerBtn.onclick = () => {
        state.activeModal = "versions_history";
        renderModal();
      };
    }

    const discardBtn = topHost.querySelector("[data-action='discard-draft']");
    if (discardBtn) discardBtn.onclick = handleDiscardDraft;

    const saveDraftBtn = topHost.querySelector("[data-action='save-draft']");
    if (saveDraftBtn) saveDraftBtn.onclick = () => handleSaveDraft({ createSnapshot: false });

    const publishBtn = topHost.querySelector("[data-action='open-publish']");
    if (publishBtn) {
      publishBtn.onclick = () => {
        state.activeModal = "publish_confirm";
        renderModal();
      };
    }

    const closeToastBtn = topHost.querySelector("[data-action='close-toast']");
    if (closeToastBtn) {
      closeToastBtn.onclick = () => {
        state.toast = null;
        renderTopStatus();
      };
    }
  }

  // =========================================================================
  // RENDER: CHAP PANEL — SECTION MANAGER (DRAG & DROP)
  // =========================================================================

  function renderSectionList() {
    if (!rootContainer) return;
    const listHost = rootContainer.querySelector("#hpb-sec-list-host");
    if (!listHost) return;

    const reg = getRegistry();

    listHost.innerHTML = state.sections
      .map((sec, idx) => {
        const def = reg ? reg.getComponentDefinition(sec.type) : null;
        const typeTitle = def ? t(def.label, "uz") : sec.type;
        const customTitle = t(sec.content?.title, state.activeLang);
        const isSelected = sec.id === state.selectedSectionId;
        const isHidden = sec.visible === false;

        const existingCount = state.sections.filter((s) => s.type === sec.type).length;
        const maxAllowed = def ? def.maxInstances || (def.allowMultiple ? 5 : 1) : 1;
        const canDuplicate = existingCount < maxAllowed;

        return `
          <div
            class="hpb-sec-item ${isSelected ? "active" : ""} ${isHidden ? "is-hidden" : ""}"
            draggable="true"
            data-sec-id="${escapeHtml(sec.id)}"
            data-sec-idx="${idx}"
          >
            <div class="hpb-sec-main">
              <span class="hpb-drag-handle" title="Sudrab joyini o‘zgartirish">⋮⋮</span>
              <div class="hpb-sec-titles">
                <div class="hpb-sec-name">${idx + 1}. ${escapeHtml(typeTitle)}</div>
                <div class="hpb-sec-sub">${escapeHtml(customTitle || (isHidden ? "Yashirilgan" : "Faol bo‘lim"))}</div>
              </div>
            </div>

            <div class="hpb-sec-tools">
              <button type="button" class="hpb-icon-btn" data-sec-act="up" title="Yuqoriga" ${
                idx === 0 ? "disabled" : ""
              }>↑</button>
              <button type="button" class="hpb-icon-btn" data-sec-act="down" title="Pastga" ${
                idx === state.sections.length - 1 ? "disabled" : ""
              }>↓</button>
              <button type="button" class="hpb-icon-btn" data-sec-act="toggle" title="${
                isHidden ? "Ko‘rsatish" : "Yashirish"
              }">${isHidden ? "🙈" : "👁"}</button>
              ${
                canDuplicate
                  ? `<button type="button" class="hpb-icon-btn" data-sec-act="dup" title="Nusxalash">⧉</button>`
                  : ""
              }
              <button type="button" class="hpb-icon-btn" data-sec-act="del" title="O‘chirish" ${
                sec.locked || state.sections.length <= 1 ? "disabled" : ""
              }>🗑</button>
            </div>
          </div>
        `;
      })
      .join("");

    // Bind item click, actions & Drag-and-Drop
    listHost.querySelectorAll(".hpb-sec-item").forEach((el) => {
      const secId = el.getAttribute("data-sec-id");
      const idx = Number(el.getAttribute("data-sec-idx"));

      el.onclick = (e) => {
        if (e.target.closest("[data-sec-act]")) return;
        state.selectedSectionId = secId;
        renderSectionList();
        renderRightPanel();
        syncPreview({ scrollToSelected: true });
      };

      el.querySelectorAll("[data-sec-act]").forEach((btn) => {
        btn.onclick = (e) => {
          e.stopPropagation();
          const act = btn.getAttribute("data-sec-act");
          if (act === "up") moveSection(idx, idx - 1);
          else if (act === "down") moveSection(idx, idx + 1);
          else if (act === "toggle") toggleSectionVisibility(secId);
          else if (act === "dup") duplicateSectionById(secId);
          else if (act === "del") deleteSectionById(secId);
        };
      });

      el.ondragstart = (e) => {
        draggedSectionId = secId;
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", secId);
      };

      el.ondragover = (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        el.classList.add("drag-over");
      };

      el.ondragleave = () => {
        el.classList.remove("drag-over");
      };

      el.ondrop = (e) => {
        e.preventDefault();
        el.classList.remove("drag-over");
        const fromIdx = state.sections.findIndex((s) => s.id === draggedSectionId);
        const toIdx = state.sections.findIndex((s) => s.id === secId);
        draggedSectionId = null;
        if (fromIdx !== -1 && toIdx !== -1 && fromIdx !== toIdx) {
          moveSection(fromIdx, toIdx);
        }
      };

      el.ondragend = () => {
        draggedSectionId = null;
        listHost.querySelectorAll(".hpb-sec-item").forEach((n) => n.classList.remove("drag-over"));
      };
    });
  }

  // =========================================================================
  // RENDER: O‘NG PANEL — BUILDER EDITOR (CONTENT) VA DESIGN EDITOR
  // =========================================================================

  function renderFieldControl(sec, field) {
    const val = sec.content?.[field.key];
    const lang = state.activeLang;

    if (field.type === "i18n_text" || field.type === "i18n_textarea") {
      const obj = typeof val === "object" && val !== null ? val : { uz: String(val || ""), ru: "", en: "" };
      const curText = obj[lang] || "";
      return `
        <div class="hpb-field">
          <div class="hpb-field-head">
            <label>${escapeHtml(field.label)}</label>
            <span class="hpb-lang-tag">${escapeHtml(lang)}</span>
          </div>
          ${
            field.type === "i18n_textarea"
              ? `<textarea class="hpb-textarea" data-field-key="${escapeHtml(field.key)}" data-field-kind="i18n" maxlength="${
                  field.maxLength || 1000
                }">${escapeHtml(curText)}</textarea>`
              : `<input type="text" class="hpb-input" data-field-key="${escapeHtml(
                  field.key
                )}" data-field-kind="i18n" maxlength="${field.maxLength || 250}" value="${escapeHtml(
                  curText
                )}" />`
          }
        </div>
      `;
    }

    if (field.type === "text" || field.type === "url") {
      return `
        <div class="hpb-field">
          <label>${escapeHtml(field.label)}</label>
          <input
            type="text"
            class="hpb-input"
            data-field-key="${escapeHtml(field.key)}"
            data-field-kind="${escapeHtml(field.type)}"
            placeholder="${escapeHtml(field.placeholder || "")}"
            value="${escapeHtml(val || "")}"
          />
        </div>
      `;
    }

    if (field.type === "number") {
      return `
        <div class="hpb-field">
          <label>${escapeHtml(field.label)}</label>
          <input
            type="number"
            class="hpb-input"
            data-field-key="${escapeHtml(field.key)}"
            data-field-kind="number"
            min="${field.min ?? 1}"
            max="${field.max ?? 100}"
            value="${Number(val ?? field.min ?? 4)}"
          />
        </div>
      `;
    }

    if (field.type === "select") {
      return `
        <div class="hpb-field">
          <label>${escapeHtml(field.label)}</label>
          <select class="hpb-select" data-field-key="${escapeHtml(field.key)}" data-field-kind="select">
            ${(field.options || [])
              .map(
                (opt) => `
              <option value="${escapeHtml(opt.value)}" ${String(val) === String(opt.value) ? "selected" : ""}>
                ${escapeHtml(opt.label)}
              </option>
            `
              )
              .join("")}
          </select>
        </div>
      `;
    }

    if (field.type === "toggle") {
      return `
        <div class="hpb-field">
          <label class="hpb-toggle-row">
            <span>${escapeHtml(field.label)}</span>
            <input type="checkbox" data-field-key="${escapeHtml(field.key)}" data-field-kind="toggle" ${
        val !== false ? "checked" : ""
      } />
          </label>
        </div>
      `;
    }

    if (field.type === "image") {
      const imgUrl = String(val || "").trim();
      return `
        <div class="hpb-field">
          <label>${escapeHtml(field.label)}</label>
          <div class="hpb-img-box">
            ${
              imgUrl
                ? `<img src="${escapeHtml(imgUrl)}" alt="Preview" />`
                : `<div style="height:72px;border:1px dashed #DCCFBA;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:12px;color:#746767;">
                    Rasm tanlanmagan
                  </div>`
            }
            <div style="display:flex;gap:6px;">
              <button type="button" class="hpb-btn hpb-btn-blue" style="flex:1;justify-content:center;" data-pick-image="${escapeHtml(
                field.key
              )}" data-pick-folder="${escapeHtml(field.folder || "all")}">
                🖼 Media Manager’dan tanlash
              </button>
              ${
                imgUrl
                  ? `<button type="button" class="hpb-btn hpb-btn-danger" data-clear-image="${escapeHtml(
                      field.key
                    )}">✕</button>`
                  : ""
              }
            </div>
          </div>
        </div>
      `;
    }

    if (field.type === "product_picker") {
      if (sec.content?.sourceMode !== "manual") {
        return `<div style="font-size:11.5px;color:#746767;background:#ffffff;padding:8px 10px;border-radius:8px;border:1px dashed #DCCFBA;margin-bottom:10px;">
          Mahsulotlarni qo‘lda tanlash uchun yuqorida <b>"Qo‘lda tanlash (Katalogdan)"</b> rejimini tanlang.
        </div>`;
      }
      const picked = new Set(Array.isArray(val) ? val.map(String) : []);
      const q = state.productSearchQuery.trim().toLowerCase();
      const filteredProds = (state.catalog.products || []).filter((p) => {
        if (!q) return true;
        return (
          String(p.name || "").toLowerCase().includes(q) ||
          String(p.sku || "").toLowerCase().includes(q)
        );
      });

      return `
        <div class="hpb-field">
          <div class="hpb-field-head">
            <label>${escapeHtml(field.label)}</label>
            <span class="hpb-lang-tag">${picked.size} ta tanlangan</span>
          </div>
          <input
            type="search"
            class="hpb-input"
            placeholder="Mahsulot nomi yoki SKU qidirish..."
            value="${escapeHtml(state.productSearchQuery)}"
            data-role="prod-picker-search"
          />
          <div class="hpb-prod-list">
            ${
              filteredProds.length === 0
                ? `<div style="padding:12px;text-align:center;font-size:12px;color:#746767;">Mahsulot topilmadi</div>`
                : filteredProds
                    .slice(0, 60)
                    .map(
                      (p) => `
                  <label class="hpb-prod-opt">
                    <input type="checkbox" data-toggle-product-id="${escapeHtml(p.id)}" ${
                        picked.has(String(p.id)) ? "checked" : ""
                      } />
                    <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(
                      p.name
                    )}</span>
                    <span style="font-size:11px;color:#746767;">${Number(p.price || 0).toLocaleString(
                      "ru-RU"
                    )}</span>
                  </label>
                `
                    )
                    .join("")
            }
          </div>
        </div>
      `;
    }

    if (field.type === "highlights_list") {
      const list = Array.isArray(val) ? val : [];
      return `
        <div class="hpb-field">
          <label>${escapeHtml(field.label)} (${lang.toUpperCase()})</label>
          ${list
            .map(
              (item, i) => `
            <div style="border:1px solid #DCCFBA;border-radius:8px;padding:8px;background:#ffffff;margin-bottom:6px;">
              <div style="font-size:11px;font-weight:700;color:#746767;margin-bottom:4px;">#${i + 1} Kartochka</div>
              <input
                type="text"
                class="hpb-input"
                style="margin-bottom:5px;"
                placeholder="Sarlavha (${lang.toUpperCase()})"
                data-hl-idx="${i}"
                data-hl-prop="title"
                value="${escapeHtml(item?.title?.[lang] || "")}"
              />
              <textarea
                class="hpb-textarea"
                style="min-height:54px;"
                placeholder="Tavsif (${lang.toUpperCase()})"
                data-hl-idx="${i}"
                data-hl-prop="text"
              >${escapeHtml(item?.text?.[lang] || "")}</textarea>
            </div>
          `
            )
            .join("")}
        </div>
      `;
    }

    return "";
  }

  function renderContentTab(sec, def) {
    if (!sec || !def) {
      return `<div style="text-align:center;color:#746767;padding:32px 12px;font-size:13px;">
        Tahrirlash uchun chap paneldan yoki preview oynasidan biror bo‘limni tanlang.
      </div>`;
    }

    return `
      <div class="hpb-editor-card">
        <h4>${escapeHtml(t(def.label, "uz"))}</h4>
        <p style="margin:0 0 12px;font-size:12px;color:#746767;line-height:1.45;">
          ${escapeHtml(t(def.description, "uz"))}
        </p>
        ${def.fields.map((f) => renderFieldControl(sec, f)).join("")}
      </div>
    `;
  }

  function renderDesignTab(sec) {
    const reg = getRegistry();
    const d = sec?.design || {};
    const th = state.theme || {};
    const presets = reg ? Object.values(reg.THEME_PRESETS) : [];

    return `
      ${
        sec
          ? `
        <div class="hpb-editor-card">
          <h4>Tanlangan bo‘lim dizayni</h4>

          <div class="hpb-field">
            <label>Fon rangi (Background)</label>
            <div class="hpb-color-row">
              <input type="color" data-design-key="backgroundColor" value="${escapeHtml(d.backgroundColor || "#FFFFFF")}" />
              <input type="text" class="hpb-input" data-design-key="backgroundColor" value="${escapeHtml(
                d.backgroundColor || "#FFFFFF"
              )}" />
            </div>
            <div class="hpb-swatches">
              ${QUICK_BG_SWATCHES.map(
                (hex) =>
                  `<span class="hpb-swatch" style="background:${hex};" data-design-swatch="backgroundColor" data-hex="${hex}" title="${hex}"></span>`
              ).join("")}
            </div>
          </div>

          <div class="hpb-field">
            <label>Matn rangi (Text Color)</label>
            <div class="hpb-color-row">
              <input type="color" data-design-key="textColor" value="${escapeHtml(d.textColor || "#402022")}" />
              <input type="text" class="hpb-input" data-design-key="textColor" value="${escapeHtml(
                d.textColor || "#402022"
              )}" />
            </div>
          </div>

          <div class="hpb-field">
            <label>Aksent va tugmalar rangi</label>
            <div class="hpb-color-row">
              <input type="color" data-design-key="accentColor" value="${escapeHtml(d.accentColor || "#00774A")}" />
              <input type="text" class="hpb-input" data-design-key="accentColor" value="${escapeHtml(
                d.accentColor || "#00774A"
              )}" />
            </div>
            <div class="hpb-swatches">
              ${QUICK_ACCENT_SWATCHES.map(
                (hex) =>
                  `<span class="hpb-swatch" style="background:${hex};" data-design-swatch="accentColor" data-hex="${hex}" title="${hex}"></span>`
              ).join("")}
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div class="hpb-field">
              <label>Yuqori oraliq (px)</label>
              <input type="number" class="hpb-input" min="0" max="140" data-design-key="paddingTop" value="${Number(
                d.paddingTop ?? 48
              )}" />
            </div>
            <div class="hpb-field">
              <label>Pastki oraliq (px)</label>
              <input type="number" class="hpb-input" min="0" max="140" data-design-key="paddingBottom" value="${Number(
                d.paddingBottom ?? 48
              )}" />
            </div>
          </div>

          <div class="hpb-field">
            <label>Konteyner kengligi</label>
            <select class="hpb-select" data-design-key="containerWidth">
              <option value="lg" ${d.containerWidth === "lg" ? "selected" : ""}>O‘rtacha (1024px)</option>
              <option value="xl" ${d.containerWidth === "xl" ? "selected" : ""}>Keng standart (1200px)</option>
              <option value="full" ${d.containerWidth === "full" ? "selected" : ""}>To‘liq ekran (100%)</option>
            </select>
          </div>

          <div class="hpb-field">
            <label>Matn tekislash</label>
            <select class="hpb-select" data-design-key="alignment">
              <option value="left" ${d.alignment === "left" ? "selected" : ""}>Chapdan (Left)</option>
              <option value="center" ${d.alignment === "center" ? "selected" : ""}>Markazda (Center)</option>
              <option value="right" ${d.alignment === "right" ? "selected" : ""}>O‘ngdan (Right)</option>
            </select>
          </div>

          <div class="hpb-field">
            <label>Kartochka uslubi</label>
            <select class="hpb-select" data-design-key="cardStyle">
              <option value="glass-blue" ${d.cardStyle === "glass-blue" ? "selected" : ""}>Moviy shisha (Glass Blue)</option>
              <option value="clean-white" ${d.cardStyle === "clean-white" ? "selected" : ""}>Toza oq (Clean White)</option>
              <option value="soft-emerald" ${d.cardStyle === "soft-emerald" ? "selected" : ""}>Yumshoq zumrad (Soft Emerald)</option>
              <option value="bordered" ${d.cardStyle === "bordered" ? "selected" : ""}>Chegarali (Bordered)</option>
            </select>
          </div>
        </div>
      `
          : ""
      }

      <div class="hpb-editor-card">
        <h4>Umumiy sayt mavzusi (Global Theme)</h4>

        <div class="hpb-field">
          <label>Tayyor rang palitrasi</label>
          <select class="hpb-select" data-theme-preset="1">
            ${presets
              .map(
                (p) => `<option value="${escapeHtml(p.id)}" ${th.palette === p.id ? "selected" : ""}>${escapeHtml(
                  p.name
                )}</option>`
              )
              .join("")}
          </select>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <div class="hpb-field">
            <label>Asosiy rang</label>
            <input type="color" style="width:100%;height:32px;" data-theme-key="primaryColor" value="${escapeHtml(
              th.primaryColor || "#00774A"
            )}" />
          </div>
          <div class="hpb-field">
            <label>Ikkinchi rang</label>
            <input type="color" style="width:100%;height:32px;" data-theme-key="secondaryColor" value="${escapeHtml(
              th.secondaryColor || "#004762"
            )}" />
          </div>
        </div>

        <div class="hpb-field">
          <label>Burchaklar yumaloqligi (${Number(th.borderRadius ?? 16)}px)</label>
          <input type="range" min="0" max="32" data-theme-key="borderRadius" value="${Number(
            th.borderRadius ?? 16
          )}" />
        </div>
      </div>
    `;
  }

  function renderRightPanel() {
    if (!rootContainer) return;
    const rightHost = rootContainer.querySelector("#hpb-right-panel-host");
    if (!rightHost) return;

    const reg = getRegistry();
    const sec = getSelectedSection();
    const def = sec && reg ? reg.getComponentDefinition(sec.type) : null;

    rightHost.innerHTML = `
      <div class="hpb-right-tabs">
        <button type="button" class="hpb-rtab ${state.rightTab === "content" ? "active" : ""}" data-rtab="content">
          ✎ Kontent
        </button>
        <button type="button" class="hpb-rtab ${state.rightTab === "design" ? "active" : ""}" data-rtab="design">
          🎨 Dizayn
        </button>
      </div>
      <div class="hpb-right-body">
        ${state.rightTab === "design" ? renderDesignTab(sec) : renderContentTab(sec, def)}
      </div>
    `;

    bindRightPanelEvents(rightHost, sec);
  }

  function bindRightPanelEvents(rightHost, sec) {
    const reg = getRegistry();

    rightHost.querySelectorAll("[data-rtab]").forEach((btn) => {
      btn.onclick = () => {
        state.rightTab = btn.getAttribute("data-rtab");
        renderRightPanel();
      };
    });

    if (sec) {
      // Content fields
      rightHost.querySelectorAll("[data-field-key]").forEach((el) => {
        const key = el.getAttribute("data-field-key");
        const kind = el.getAttribute("data-field-kind");

        const handler = () => {
          sec.content = sec.content || {};
          if (kind === "i18n") {
            const cur =
              typeof sec.content[key] === "object" && sec.content[key] !== null
                ? sec.content[key]
                : { uz: "", ru: "", en: "" };
            cur[state.activeLang] = reg ? reg.sanitizePlainText(el.value, 1200) : el.value;
            sec.content[key] = cur;
          } else if (kind === "toggle") {
            sec.content[key] = Boolean(el.checked);
          } else if (kind === "number") {
            sec.content[key] = Number(el.value || 1);
          } else if (kind === "select") {
            const numVal = Number(el.value);
            sec.content[key] = !Number.isNaN(numVal) && String(numVal) === el.value ? numVal : el.value;
            if (key === "sourceMode") {
              renderRightPanel();
            }
          } else if (kind === "url") {
            sec.content[key] = el.value;
          } else {
            sec.content[key] = reg ? reg.sanitizePlainText(el.value, 300) : el.value;
          }

          markLocalChanged();
          renderSectionList();
          syncPreview({ scrollToSelected: false });
        };

        if (kind === "toggle" || kind === "select") {
          el.onchange = handler;
        } else {
          el.oninput = handler;
          el.onchange = handler;
        }
      });

      // Image picker trigger
      rightHost.querySelectorAll("[data-pick-image]").forEach((btn) => {
        btn.onclick = () => {
          const fieldKey = btn.getAttribute("data-pick-image");
          const folder = btn.getAttribute("data-pick-folder") || "all";
          const media = getMedia();
          if (!media) return;
          media.openPicker({
            folder,
            currentUrl: sec.content?.[fieldKey] || "",
            onSelect: ({ url, altText }) => {
              sec.content[fieldKey] = url;
              if (sec.content.imageAlt !== undefined && altText) {
                sec.content.imageAlt = altText;
              }
              markLocalChanged();
              renderRightPanel();
              syncPreview({ scrollToSelected: false });
              showToast("Rasm bo‘limga biriktirildi.", "success");
            },
          });
        };
      });

      // Clear image
      rightHost.querySelectorAll("[data-clear-image]").forEach((btn) => {
        btn.onclick = () => {
          const fieldKey = btn.getAttribute("data-clear-image");
          sec.content[fieldKey] = "";
          markLocalChanged();
          renderRightPanel();
          syncPreview({ scrollToSelected: false });
        };
      });

      // Product picker search & checkboxes
      const prodSearch = rightHost.querySelector("[data-role='prod-picker-search']");
      if (prodSearch) {
        prodSearch.oninput = (e) => {
          state.productSearchQuery = e.target.value || "";
          renderRightPanel();
          const next = rightHost.querySelector("[data-role='prod-picker-search']");
          if (next) {
            next.focus();
            next.setSelectionRange(next.value.length, next.value.length);
          }
        };
      }

      rightHost.querySelectorAll("[data-toggle-product-id]").forEach((cb) => {
        cb.onchange = () => {
          const pid = String(cb.getAttribute("data-toggle-product-id"));
          const list = Array.isArray(sec.content.productIds) ? sec.content.productIds.map(String) : [];
          if (cb.checked && !list.includes(pid)) {
            list.push(pid);
          } else if (!cb.checked) {
            const idx = list.indexOf(pid);
            if (idx !== -1) list.splice(idx, 1);
          }
          sec.content.productIds = list;
          markLocalChanged();
          renderRightPanel();
          syncPreview({ scrollToSelected: false });
        };
      });

      // Highlights list (about_agromarket)
      rightHost.querySelectorAll("[data-hl-idx]").forEach((el) => {
        el.oninput = () => {
          const idx = Number(el.getAttribute("data-hl-idx"));
          const prop = el.getAttribute("data-hl-prop");
          if (!Array.isArray(sec.content.highlights) || !sec.content.highlights[idx]) return;
          sec.content.highlights[idx][prop] = sec.content.highlights[idx][prop] || { uz: "", ru: "", en: "" };
          sec.content.highlights[idx][prop][state.activeLang] = el.value;
          markLocalChanged();
          syncPreview({ scrollToSelected: false });
        };
      });

      // Section Design fields
      rightHost.querySelectorAll("[data-design-key]").forEach((el) => {
        const dKey = el.getAttribute("data-design-key");
        const applyDesignVal = () => {
          sec.design = sec.design || {};
          if (dKey === "paddingTop" || dKey === "paddingBottom") {
            sec.design[dKey] = Math.min(Math.max(Number(el.value || 0), 0), 140);
          } else if (dKey === "backgroundColor" || dKey === "textColor" || dKey === "accentColor") {
            const hex = el.value.trim();
            if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex)) {
              sec.design[dKey] = hex.toUpperCase();
            }
          } else {
            sec.design[dKey] = el.value;
          }
          markLocalChanged();
          syncPreview({ scrollToSelected: false });
        };
        el.oninput = applyDesignVal;
        el.onchange = applyDesignVal;
      });

      rightHost.querySelectorAll("[data-design-swatch]").forEach((sw) => {
        sw.onclick = () => {
          const dKey = sw.getAttribute("data-design-swatch");
          const hex = sw.getAttribute("data-hex");
          sec.design[dKey] = hex;
          markLocalChanged();
          renderRightPanel();
          syncPreview({ scrollToSelected: false });
        };
      });
    }

    // Global Theme fields
    const presetSel = rightHost.querySelector("[data-theme-preset]");
    if (presetSel && reg) {
      presetSel.onchange = () => {
        const preset = reg.THEME_PRESETS[presetSel.value];
        if (preset) {
          state.theme = deepClone(preset);
          markLocalChanged();
          renderRightPanel();
          syncPreview({ scrollToSelected: false });
        }
      };
    }

    rightHost.querySelectorAll("[data-theme-key]").forEach((el) => {
      const tKey = el.getAttribute("data-theme-key");
      const updateTheme = () => {
        if (tKey === "borderRadius") {
          state.theme.borderRadius = Number(el.value || 16);
        } else {
          state.theme[tKey] = el.value;
        }
        markLocalChanged();
        syncPreview({ scrollToSelected: false });
      };
      el.oninput = updateTheme;
      el.onchange = updateTheme;
    });
  }

  // =========================================================================
  // RENDER: MODALLAR (ADD SECTION, PUBLISH CONFIRM, VERSIONS HISTORY)
  // =========================================================================

  function renderModal() {
    if (!rootContainer) return;
    const modalHost = rootContainer.querySelector("#hpb-modal-host");
    if (!modalHost) return;

    if (!state.activeModal) {
      modalHost.innerHTML = "";
      return;
    }

    const reg = getRegistry();

    if (state.activeModal === "add_section" && reg) {
      const components = reg.getAllComponents();
      modalHost.innerHTML = `
        <div class="hpb-modal-overlay" data-modal-backdrop="1">
          <div class="hpb-modal-card">
            <div class="hpb-modal-head">
              <h3>Xavfsiz komponentlar kutubxonasi</h3>
              <button type="button" class="hpb-btn" data-close-modal="1">✕ Yopish</button>
            </div>
            <div class="hpb-modal-body">
              <p style="margin:0 0 6px;font-size:12.5px;color:#746767;">
                Faqat Bog‘bon Agromarket dizayn tizimiga moslashtirilgan tasdiqlangan bo‘limlarni qo‘shishingiz mumkin.
              </p>
              <div class="hpb-comp-grid">
                ${components
                  .map((comp) => {
                    const count = state.sections.filter((s) => s.type === comp.type).length;
                    const max = comp.maxInstances || (comp.allowMultiple ? 5 : 1);
                    const isFull = count >= max;
                    return `
                    <div class="hpb-comp-card ${isFull ? "disabled" : ""}">
                      <div>
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                          <strong style="font-size:13.5px;color:#402022;">${escapeHtml(
                            t(comp.label, "uz")
                          )}</strong>
                          <span style="font-size:11px;font-weight:700;color:#746767;">${count}/${max}</span>
                        </div>
                        <p style="margin:6px 0 0;font-size:12px;color:#746767;line-height:1.45;">
                          ${escapeHtml(t(comp.description, "uz"))}
                        </p>
                      </div>
                      <button
                        type="button"
                        class="hpb-btn hpb-btn-primary"
                        style="justify-content:center;"
                        data-add-comp-type="${escapeHtml(comp.type)}"
                        ${isFull ? "disabled" : ""}
                      >
                        ${isFull ? "Limit to‘lgan" : "+ Sahifaga qo‘shish"}
                      </button>
                    </div>
                  `;
                  })
                  .join("")}
              </div>
            </div>
          </div>
        </div>
      `;
    } else if (state.activeModal === "publish_confirm") {
      const nextVer = Number(state.published?.version_number || 0) + 1;
      const visibleCount = state.sections.filter((s) => s.visible !== false).length;

      modalHost.innerHTML = `
        <div class="hpb-modal-overlay" data-modal-backdrop="1">
          <div class="hpb-modal-card" style="width:min(480px,100%);">
            <div class="hpb-modal-head">
              <h3>Ommaviy saytga chiqarish (Publish)</h3>
              <button type="button" class="hpb-btn" data-close-modal="1">✕</button>
            </div>
            <div class="hpb-modal-body">
              <div style="padding:12px;border-radius:10px;background:#E6F4EA;border:1px solid #B9E4C5;font-size:13px;color:#144835;line-height:1.5;">
                Tasdiqlashdan so‘ng <b>${visibleCount} ta faol bo‘lim</b> darhol barcha tashrif buyuruvchilar uchun asosiy sahifada (<b>Versiya #${nextVer}</b>) ko‘rinadi.
              </div>
              <div class="hpb-field" style="margin-top:6px;">
                <label>Nashr izohi (Versiyalar tarixi va Audit uchun)</label>
                <input
                  type="text"
                  id="hpb-publish-note-input"
                  class="hpb-input"
                  placeholder="Masalan: Bahorgi urug‘lar aksiyasi banneri qo‘shildi"
                />
              </div>
            </div>
            <div class="hpb-modal-foot">
              <button type="button" class="hpb-btn" data-close-modal="1">Bekor qilish</button>
              <button type="button" class="hpb-btn hpb-btn-primary" data-confirm-publish="1">
                🚀 Tasdiqlash va Nashr qilish
              </button>
            </div>
          </div>
        </div>
      `;
    } else if (state.activeModal === "versions_history") {
      modalHost.innerHTML = `
        <div class="hpb-modal-overlay" data-modal-backdrop="1">
          <div class="hpb-modal-card">
            <div class="hpb-modal-head">
              <h3>Versiyalar tarixi va Orqaga qaytarish (Rollback)</h3>
              <button type="button" class="hpb-btn" data-close-modal="1">✕ Yopish</button>
            </div>
            <div class="hpb-modal-body">
              ${
                state.versions.length === 0
                  ? `<div style="text-align:center;color:#746767;padding:24px;">Hozircha saqlangan versiyalar yo‘q.</div>`
                  : state.versions
                      .map((v) => {
                        const badgeText =
                          v.status === "published_release"
                            ? "Nashr qilingan"
                            : v.status === "rollback_backup"
                            ? "Rollback zaxira"
                            : "Qoralama nusxa";
                        const badgeBg = v.status === "published_release" ? "#E6F4EA" : "#F6EFE3";
                        const badgeColor = v.status === "published_release" ? "#144835" : "#746767";
                        return `
                        <div class="hpb-ver-row">
                          <div>
                            <div style="display:flex;align-items:center;gap:8px;">
                              <strong style="font-size:13.5px;">Versiya #${Number(v.version_number || 1)}</strong>
                              <span style="font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:${badgeBg};color:${badgeColor};">
                                ${badgeText}
                              </span>
                            </div>
                            <div style="font-size:12px;color:#5A3E3F;margin-top:3px;">${escapeHtml(
                              v.note || "Izoh kiritilmagan"
                            )}</div>
                            <div style="font-size:11px;color:#746767;margin-top:2px;">${formatDateTime(
                              v.created_at
                            )}</div>
                          </div>
                          <button type="button" class="hpb-btn" data-rollback-id="${escapeHtml(v.id)}">
                            ↺ Qoralamaga tiklash
                          </button>
                        </div>
                      `;
                      })
                      .join("")
              }
            </div>
          </div>
        </div>
      `;
    }

    // Bind Modal events
    const backdrop = modalHost.querySelector("[data-modal-backdrop]");
    if (backdrop) {
      backdrop.onclick = (e) => {
        if (e.target === backdrop) {
          state.activeModal = null;
          renderModal();
        }
      };
    }

    modalHost.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.onclick = () => {
        state.activeModal = null;
        renderModal();
      };
    });

    modalHost.querySelectorAll("[data-add-comp-type]").forEach((btn) => {
      btn.onclick = () => addSectionByType(btn.getAttribute("data-add-comp-type"));
    });

    const confirmPubBtn = modalHost.querySelector("[data-confirm-publish]");
    if (confirmPubBtn) {
      confirmPubBtn.onclick = () => {
        const note = modalHost.querySelector("#hpb-publish-note-input")?.value || "";
        handlePublishConfirm(note);
      };
    }

    modalHost.querySelectorAll("[data-rollback-id]").forEach((btn) => {
      btn.onclick = () => handleRollbackVersion(btn.getAttribute("data-rollback-id"));
    });
  }

  // =========================================================================
  // ASOSIY LAYOUT VA PUBLIC INTERFEYS
  // =========================================================================

  function renderFullLayout() {
    if (!rootContainer) return;
    ensureStyles();

    if (state.loading) {
      rootContainer.innerHTML = `
        <div class="hpb-shell" style="align-items:center;justify-content:center;">
          <div style="text-align:center;color:#746767;">
            <div style="font-size:15px;font-weight:700;margin-bottom:6px;">Home Page Builder yuklanmoqda...</div>
            <div style="font-size:12.5px;">Supabase draft va published konfiguratsiyalar tekshirilmoqda</div>
          </div>
        </div>
      `;
      return;
    }

    if (state.error) {
      rootContainer.innerHTML = `
        <div class="hpb-shell" style="align-items:center;justify-content:center;padding:24px;">
          <div style="max-width:440px;text-align:center;background:#ffffff;padding:24px;border-radius:14px;border:1px solid #fecaca;">
            <div style="font-size:15px;font-weight:800;color:#b91c1c;margin-bottom:8px;">Xatolik yuz berdi</div>
            <div style="font-size:13px;color:#746767;margin-bottom:16px;">${escapeHtml(state.error)}</div>
            <button type="button" class="hpb-btn hpb-btn-primary" id="hpb-retry-btn">↻ Qayta yuklash</button>
          </div>
        </div>
      `;
      const retryBtn = rootContainer.querySelector("#hpb-retry-btn");
      if (retryBtn) retryBtn.onclick = loadInitialData;
      return;
    }

    rootContainer.innerHTML = `
      <div class="hpb-shell">
        <div id="hpb-topbar-host"></div>

        <div class="hpb-workspace">
          <aside class="hpb-left-col">
            <div class="hpb-col-head">
              <h3>Bo‘limlar (${state.sections.length})</h3>
              <button type="button" class="hpb-btn hpb-btn-primary" style="height:28px;padding:0 10px;font-size:12px;" id="hpb-open-add-sec">
                + Qo‘shish
              </button>
            </div>
            <div class="hpb-sec-list" id="hpb-sec-list-host"></div>
            <div class="hpb-left-foot">
              <div style="font-size:11px;color:#746767;line-height:1.4;">
                Tartibni o‘zgartirish uchun bo‘limlarni <b>⋮⋮</b> orqali sudrang yoki ↑↓ tugmalaridan foydalaning.
              </div>
            </div>
          </aside>

          <main class="hpb-preview-col" id="hpb-preview-host"></main>

          <aside class="hpb-right-col" id="hpb-right-panel-host"></aside>
        </div>

        <div id="hpb-modal-host"></div>
      </div>
    `;

    const addSecBtn = rootContainer.querySelector("#hpb-open-add-sec");
    if (addSecBtn) {
      addSecBtn.onclick = () => {
        state.activeModal = "add_section";
        renderModal();
      };
    }

    renderTopStatus();
    renderSectionList();
    renderRightPanel();
    renderModal();

    const pvHost = rootContainer.querySelector("#hpb-preview-host");
    const pv = getPreview();
    if (pv && pvHost) {
      pv.mount(pvHost, {
        viewport: state.viewport,
        lang: state.activeLang,
      });
      syncPreview({ scrollToSelected: false });
    }
  }

  function mount(container) {
    if (!container) return;
    unmount();
    rootContainer = container;
    loadInitialData();
  }

  function unmount() {
    clearTimeout(state.toastTimer);
    const pv = getPreview();
    if (pv) pv.destroy();
    const media = getMedia();
    if (media) media.close();
    if (rootContainer) {
      rootContainer.innerHTML = "";
      rootContainer = null;
    }
  }

  const pageModule = {
    id: "homepage-builder",
    title: "Home Page Builder",
    mount,
    render: mount,
    unmount,
    destroy: unmount,
  };

  global.BogbonAdmin.pages.HomePageBuilderPage = pageModule;
  global.BogbonAdmin.homePageBuilder = pageModule;
})(window);
