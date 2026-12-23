// admin/js/homepage-builder.media.js
// Bogbon Admin — Home Page Builder Media Manager & Image Picker

(function (global) {
  "use strict";

  global.BogbonAdmin = global.BogbonAdmin || {};

  const FOLDERS = [
    { id: "all", label: "Barcha rasmlar" },
    { id: "hero", label: "Hero Banner" },
    { id: "promo", label: "Promo / Aksiyalar" },
    { id: "categories", label: "Kategoriyalar" },
    { id: "general", label: "Umumiy fayllar" },
  ];

  let modalRoot = null;
  let state = {
    isOpen: false,
    mode: "manager", // "manager" | "picker"
    activeFolder: "all",
    searchQuery: "",
    items: [],
    selectedId: null,
    loading: false,
    uploading: false,
    statusMsg: "",
    statusType: "info",
    onSelectCallback: null,
    onChangedCallback: null,
  };

  function escapeHtml(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatBytes(bytes) {
    const n = Number(bytes || 0);
    if (!n) return "0 KB";
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  }

  function formatDate(iso) {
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

  function ensureStyles() {
    if (document.getElementById("bogbon-hpb-media-styles")) return;
    const style = document.createElement("style");
    style.id = "bogbon-hpb-media-styles";
    style.textContent = `
      .hpb-media-backdrop {
        position: fixed;
        inset: 0;
        z-index: 9990;
        background: rgba(64, 32, 34, 0.55);
        backdrop-filter: blur(4px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
      }
      .hpb-media-dialog {
        width: min(1140px, 100%);
        height: min(84vh, 780px);
        background: #ffffff;
        border: 1px solid #EADFCD;
        border-radius: 16px;
        box-shadow: 0 24px 60px rgba(64, 32, 34, 0.22);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        font-family: Montserrat, system-ui, sans-serif;
        color: #402022;
      }
      .hpb-media-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 14px 20px;
        border-bottom: 1px solid #EADFCD;
        background: #FBF7F0;
      }
      .hpb-media-head h3 {
        margin: 0;
        font-size: 16px;
        font-weight: 700;
        color: #402022;
      }
      .hpb-media-head p {
        margin: 2px 0 0;
        font-size: 12px;
        color: #746767;
      }
      .hpb-media-toolbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 12px 20px;
        border-bottom: 1px solid #EADFCD;
        background: #ffffff;
      }
      .hpb-media-tabs {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .hpb-media-tab {
        border: 1px solid #EADFCD;
        background: #FBF7F0;
        color: #746767;
        font-size: 12.5px;
        font-weight: 600;
        padding: 6px 12px;
        border-radius: 8px;
        cursor: pointer;
        transition: all 0.15s ease;
      }
      .hpb-media-tab:hover {
        background: #F6EFE3;
        color: #402022;
      }
      .hpb-media-tab.active {
        background: #FF6800;
        border-color: #FF6800;
        color: #ffffff;
      }
      .hpb-media-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .hpb-media-search {
        height: 34px;
        padding: 0 12px;
        border: 1px solid #DCCFBA;
        border-radius: 8px;
        font-size: 13px;
        width: 210px;
        outline: none;
      }
      .hpb-media-search:focus {
        border-color: #FF6800;
        box-shadow: 0 0 0 3px rgba(21, 128, 61, 0.12);
      }
      .hpb-media-body {
        flex: 1;
        min-height: 0;
        display: grid;
        grid-template-columns: 1fr 310px;
      }
      @media (max-width: 860px) {
        .hpb-media-body {
          grid-template-columns: 1fr;
        }
        .hpb-media-inspector {
          display: none;
        }
      }
      .hpb-media-main {
        padding: 16px 20px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .hpb-media-dropzone {
        border: 2px dashed #DCCFBA;
        border-radius: 12px;
        padding: 14px 16px;
        background: #FBF7F0;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        transition: all 0.15s ease;
        cursor: pointer;
      }
      .hpb-media-dropzone.dragover {
        border-color: #FF6800;
        background: #E6F4EA;
      }
      .hpb-media-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
        gap: 12px;
      }
      .hpb-media-card {
        border: 2px solid #EADFCD;
        border-radius: 12px;
        overflow: hidden;
        background: #ffffff;
        cursor: pointer;
        transition: all 0.15s ease;
        display: flex;
        flex-direction: column;
      }
      .hpb-media-card:hover {
        border-color: #A39A97;
        transform: translateY(-1px);
      }
      .hpb-media-card.selected {
        border-color: #FF6800;
        box-shadow: 0 0 0 3px rgba(21, 128, 61, 0.15);
      }
      .hpb-media-thumb {
        height: 112px;
        background: repeating-conic-gradient(#F6EFE3 0% 25%, #ffffff 0% 50%) 50% / 14px 14px;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
      }
      .hpb-media-thumb img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
      .hpb-media-meta {
        padding: 8px 10px;
      }
      .hpb-media-name {
        font-size: 12px;
        font-weight: 600;
        color: #402022;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .hpb-media-sub {
        font-size: 11px;
        color: #746767;
        margin-top: 2px;
      }
      .hpb-media-inspector {
        border-left: 1px solid #EADFCD;
        background: #FBF7F0;
        padding: 16px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .hpb-media-preview-box {
        width: 100%;
        height: 160px;
        border-radius: 10px;
        border: 1px solid #EADFCD;
        background: #ffffff;
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .hpb-media-preview-box img {
        max-width: 100%;
        max-height: 100%;
        object-fit: contain;
      }
      .hpb-media-field label {
        display: block;
        font-size: 11.5px;
        font-weight: 600;
        color: #5A3E3F;
        margin-bottom: 4px;
      }
      .hpb-media-field input,
      .hpb-media-field select {
        width: 100%;
        height: 32px;
        padding: 0 10px;
        border: 1px solid #DCCFBA;
        border-radius: 7px;
        font-size: 12.5px;
        background: #ffffff;
        box-sizing: border-box;
      }
      .hpb-media-foot {
        padding: 12px 20px;
        border-top: 1px solid #EADFCD;
        background: #FBF7F0;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }
      .hpb-m-btn {
        height: 34px;
        padding: 0 14px;
        border-radius: 8px;
        font-size: 13px;
        font-weight: 600;
        border: 1px solid #DCCFBA;
        background: #ffffff;
        color: #402022;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .hpb-m-btn:hover:not(:disabled) {
        background: #F6EFE3;
      }
      .hpb-m-btn:disabled {
        opacity: 0.55;
        cursor: not-allowed;
      }
      .hpb-m-btn-primary {
        background: #FF6800;
        border-color: #FF6800;
        color: #ffffff;
      }
      .hpb-m-btn-primary:hover:not(:disabled) {
        background: #144835;
      }
      .hpb-m-btn-danger {
        background: #fef2f2;
        border-color: #fecaca;
        color: #b91c1c;
      }
      .hpb-m-btn-danger:hover:not(:disabled) {
        background: #fee2e2;
      }
    `;
    document.head.appendChild(style);
  }

  function getSelectedItem() {
    if (!state.selectedId) return null;
    return state.items.find((i) => i.id === state.selectedId) || null;
  }

  function getFilteredItems() {
    const q = state.searchQuery.trim().toLowerCase();
    return state.items.filter((item) => {
      if (state.activeFolder !== "all" && item.folder !== state.activeFolder) {
        return false;
      }
      if (q && !String(item.file_name || "").toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }

  function setStatus(msg, type = "info") {
    state.statusMsg = msg;
    state.statusType = type;
    renderModal();
  }

  async function refreshFromServer() {
    const service = global.BogbonAdmin.homepageService;
    if (!service) return;
    state.loading = true;
    renderModal();

    const res = await service.listMedia({ folder: "all", q: "" });
    state.loading = false;
    if (res.ok && Array.isArray(res.data?.media)) {
      state.items = res.data.media;
      if (!state.selectedId && state.items[0]) {
        state.selectedId = state.items[0].id;
      }
    } else if (!res.ok) {
      state.statusMsg = res.error || "Media ro‘yxatini yuklab bo‘lmadi.";
      state.statusType = "error";
    }
    renderModal();
  }

  async function handleFilesUpload(fileList) {
    const service = global.BogbonAdmin.homepageService;
    if (!service || !fileList || !fileList.length) return;

    const files = Array.from(fileList).slice(0, 6);
    const targetFolder = state.activeFolder === "all" ? "general" : state.activeFolder;

    state.uploading = true;
    state.statusMsg = `${files.length} ta fayl yuklanmoqda...`;
    state.statusType = "info";
    renderModal();

    let uploadedCount = 0;
    let lastError = "";

    for (const f of files) {
      const res = await service.uploadMediaFile(f, { folder: targetFolder });
      if (res.ok && res.data?.item) {
        uploadedCount += 1;
        state.items = [res.data.item, ...state.items.filter((x) => x.id !== res.data.item.id)];
        state.selectedId = res.data.item.id;
      } else {
        lastError = res.error || "Yuklashda xatolik.";
      }
    }

    state.uploading = false;
    if (uploadedCount > 0) {
      state.statusMsg = `${uploadedCount} ta rasm muvaffaqiyatli yuklandi.`;
      state.statusType = "success";
      if (typeof state.onChangedCallback === "function") {
        state.onChangedCallback(state.items);
      }
    } else {
      state.statusMsg = lastError || "Rasm yuklanmadi.";
      state.statusType = "error";
    }
    renderModal();
  }

  async function handleSaveMeta() {
    const item = getSelectedItem();
    const service = global.BogbonAdmin.homepageService;
    if (!item || !service || !modalRoot) return;

    const altUz = modalRoot.querySelector("#hpb-m-alt-uz")?.value || "";
    const altRu = modalRoot.querySelector("#hpb-m-alt-ru")?.value || "";
    const altEn = modalRoot.querySelector("#hpb-m-alt-en")?.value || "";
    const folder = modalRoot.querySelector("#hpb-m-folder")?.value || item.folder || "general";

    const res = await service.updateMedia(item.id, {
      altText: { uz: altUz, ru: altRu, en: altEn },
      folder,
    });

    if (res.ok && res.data?.item) {
      state.items = state.items.map((x) => (x.id === item.id ? res.data.item : x));
      setStatus("Rasm ma'lumotlari saqlandi.", "success");
      if (typeof state.onChangedCallback === "function") {
        state.onChangedCallback(state.items);
      }
    } else {
      setStatus(res.error || "Ma'lumotlarni saqlab bo‘lmadi.", "error");
    }
  }

  async function handleDeleteSelected() {
    const item = getSelectedItem();
    const service = global.BogbonAdmin.homepageService;
    if (!item || !service) return;

    const confirmed = global.confirm(
      `"${item.file_name}" rasmini Media Manager va Storage dan butunlay o‘chirmoqchimisiz?`
    );
    if (!confirmed) return;

    const res = await service.deleteMedia(item.id);
    if (res.ok) {
      state.items = state.items.filter((x) => x.id !== item.id);
      state.selectedId = state.items[0]?.id || null;
      setStatus("Rasm o‘chirildi.", "success");
      if (typeof state.onChangedCallback === "function") {
        state.onChangedCallback(state.items);
      }
    } else {
      setStatus(res.error || "Rasmni o‘chirib bo‘lmadi.", "error");
    }
  }

  function confirmSelection() {
    const item = getSelectedItem();
    if (!item) return;
    if (typeof state.onSelectCallback === "function") {
      state.onSelectCallback({
        url: item.public_url,
        altText: item.alt_text || { uz: "", ru: "", en: "" },
        item,
      });
    }
    close();
  }

  function renderModal() {
    if (!state.isOpen) {
      if (modalRoot) {
        modalRoot.remove();
        modalRoot = null;
      }
      return;
    }

    ensureStyles();
    if (!modalRoot) {
      modalRoot = document.createElement("div");
      modalRoot.className = "hpb-media-backdrop";
      modalRoot.addEventListener("click", (e) => {
        if (e.target === modalRoot) close();
      });
      document.body.appendChild(modalRoot);
    }

    const filtered = getFilteredItems();
    const selected = getSelectedItem();
    const statusColor =
      state.statusType === "error"
        ? "#b91c1c"
        : state.statusType === "success"
        ? "#00774A"
        : "#004762";

    modalRoot.innerHTML = `
      <div class="hpb-media-dialog" role="dialog" aria-modal="true" aria-label="Media Manager">
        <div class="hpb-media-head">
          <div>
            <h3>${state.mode === "picker" ? "Rasm tanlash (Media Manager)" : "Media Manager — Rasmlar kutubxonasi"}</h3>
            <p>Supabase Storage (homepage-media) • JPEG, PNG, WebP, SVG, AVIF • Maksimal 5 MB</p>
          </div>
          <button type="button" class="hpb-m-btn" data-action="close">✕ Yopish</button>
        </div>

        <div class="hpb-media-toolbar">
          <div class="hpb-media-tabs">
            ${FOLDERS.map(
              (f) => `
              <button
                type="button"
                class="hpb-media-tab ${state.activeFolder === f.id ? "active" : ""}"
                data-folder="${escapeHtml(f.id)}"
              >${escapeHtml(f.label)}</button>
            `
            ).join("")}
          </div>
          <div class="hpb-media-actions">
            <input
              type="search"
              class="hpb-media-search"
              placeholder="Fayl nomi bo‘yicha qidirish..."
              value="${escapeHtml(state.searchQuery)}"
              data-role="search"
            />
            <button type="button" class="hpb-m-btn" data-action="refresh" ${state.loading ? "disabled" : ""}>
              ↻ Yangilash
            </button>
            <button type="button" class="hpb-m-btn hpb-m-btn-primary" data-action="trigger-upload" ${
              state.uploading ? "disabled" : ""
            }>
              + Rasm yuklash
            </button>
            <input type="file" id="hpb-media-file-input" accept="image/jpeg,image/png,image/webp,image/svg+xml,image/avif" multiple hidden />
          </div>
        </div>

        <div class="hpb-media-body">
          <div class="hpb-media-main">
            <div class="hpb-media-dropzone" data-role="dropzone">
              <div>
                <strong style="font-size:13px;color:#402022;">
                  ${state.uploading ? "Yuklanmoqda, kuting..." : "Rasmlarni shu yerga tashlang yoki kompyuterdan tanlang"}
                </strong>
                <div style="font-size:12px;color:#746767;margin-top:2px;">
                  Tanlangan papka: <b>${escapeHtml(
                    FOLDERS.find((f) => f.id === state.activeFolder)?.label || "Umumiy"
                  )}</b>
                </div>
              </div>
              <span class="hpb-m-btn" style="pointer-events:none;">Fayl tanlash</span>
            </div>

            ${
              state.loading
                ? `<div style="padding:36px;text-align:center;color:#746767;font-size:13px;">Rasmlar yuklanmoqda...</div>`
                : filtered.length === 0
                ? `<div style="padding:40px;text-align:center;color:#746767;font-size:13px;border:1px dashed #EADFCD;border-radius:12px;">
                    Ushbu bo‘limda rasmlar topilmadi. Yuqoridagi <b>+ Rasm yuklash</b> tugmasi orqali yangi rasm qo‘shing.
                   </div>`
                : `<div class="hpb-media-grid">
                    ${filtered
                      .map(
                        (item) => `
                      <div
                        class="hpb-media-card ${item.id === state.selectedId ? "selected" : ""}"
                        data-select-id="${escapeHtml(item.id)}"
                      >
                        <div class="hpb-media-thumb">
                          <img src="${escapeHtml(item.public_url)}" alt="${escapeHtml(
                          item.alt_text?.uz || item.file_name
                        )}" loading="lazy" />
                        </div>
                        <div class="hpb-media-meta">
                          <div class="hpb-media-name" title="${escapeHtml(item.file_name)}">${escapeHtml(
                          item.file_name
                        )}</div>
                          <div class="hpb-media-sub">${formatBytes(item.size_bytes)} • ${escapeHtml(
                          item.folder || "general"
                        )}</div>
                        </div>
                      </div>
                    `
                      )
                      .join("")}
                  </div>`
            }
          </div>

          <aside class="hpb-media-inspector">
            ${
              !selected
                ? `<div style="color:#746767;font-size:12.5px;text-align:center;margin-top:40px;">
                    Tafsilotlarni ko‘rish va tahrirlash uchun chap tomondan rasm tanlang.
                   </div>`
                : `
                <div class="hpb-media-preview-box">
                  <img src="${escapeHtml(selected.public_url)}" alt="${escapeHtml(selected.file_name)}" />
                </div>
                <div style="font-size:12px;color:#746767;line-height:1.5;">
                  <div><strong>Fayl:</strong> ${escapeHtml(selected.file_name)}</div>
                  <div><strong>Hajmi:</strong> ${formatBytes(selected.size_bytes)} (${escapeHtml(
                    selected.mime_type
                  )})</div>
                  <div><strong>Sana:</strong> ${formatDate(selected.created_at)}</div>
                </div>

                <div class="hpb-media-field">
                  <label>Papka</label>
                  <select id="hpb-m-folder">
                    ${FOLDERS.filter((f) => f.id !== "all")
                      .map(
                        (f) =>
                          `<option value="${escapeHtml(f.id)}" ${
                            selected.folder === f.id ? "selected" : ""
                          }>${escapeHtml(f.label)}</option>`
                      )
                      .join("")}
                  </select>
                </div>

                <div class="hpb-media-field">
                  <label>SEO Alt matn (O‘zbekcha)</label>
                  <input type="text" id="hpb-m-alt-uz" value="${escapeHtml(selected.alt_text?.uz || "")}" />
                </div>
                <div class="hpb-media-field">
                  <label>SEO Alt matn (Русский)</label>
                  <input type="text" id="hpb-m-alt-ru" value="${escapeHtml(selected.alt_text?.ru || "")}" />
                </div>
                <div class="hpb-media-field">
                  <label>SEO Alt matn (English)</label>
                  <input type="text" id="hpb-m-alt-en" value="${escapeHtml(selected.alt_text?.en || "")}" />
                </div>

                <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px;">
                  <button type="button" class="hpb-m-btn" data-action="save-meta" style="flex:1;">Saqlash</button>
                  <button type="button" class="hpb-m-btn" data-action="copy-url">URL nusxa</button>
                  <button type="button" class="hpb-m-btn hpb-m-btn-danger" data-action="delete-item">O‘chirish</button>
                </div>
              `
            }
          </aside>
        </div>

        <div class="hpb-media-foot">
          <div style="font-size:12.5px;font-weight:600;color:${statusColor};">
            ${escapeHtml(state.statusMsg || `Jami ${filtered.length} ta fayl ko‘rsatilmoqda`)}
          </div>
          <div style="display:flex;gap:8px;">
            <button type="button" class="hpb-m-btn" data-action="close">Bekor qilish</button>
            ${
              state.mode === "picker"
                ? `<button type="button" class="hpb-m-btn hpb-m-btn-primary" data-action="confirm-select" ${
                    !selected ? "disabled" : ""
                  }>Tanlangan rasmni qo‘llash</button>`
                : ""
            }
          </div>
        </div>
      </div>
    `;

    bindModalEvents();
  }

  function bindModalEvents() {
    if (!modalRoot) return;

    modalRoot.querySelectorAll("[data-action='close']").forEach((btn) => {
      btn.onclick = close;
    });

    const refreshBtn = modalRoot.querySelector("[data-action='refresh']");
    if (refreshBtn) refreshBtn.onclick = refreshFromServer;

    const fileInput = modalRoot.querySelector("#hpb-media-file-input");
    const uploadBtn = modalRoot.querySelector("[data-action='trigger-upload']");
    if (uploadBtn && fileInput) {
      uploadBtn.onclick = () => fileInput.click();
    }
    if (fileInput) {
      fileInput.onchange = (e) => {
        if (e.target.files?.length) {
          handleFilesUpload(e.target.files);
          e.target.value = "";
        }
      };
    }

    const dropzone = modalRoot.querySelector("[data-role='dropzone']");
    if (dropzone && fileInput) {
      dropzone.onclick = () => fileInput.click();
      dropzone.ondragover = (e) => {
        e.preventDefault();
        dropzone.classList.add("dragover");
      };
      dropzone.ondragleave = () => dropzone.classList.remove("dragover");
      dropzone.ondrop = (e) => {
        e.preventDefault();
        dropzone.classList.remove("dragover");
        if (e.dataTransfer?.files?.length) {
          handleFilesUpload(e.dataTransfer.files);
        }
      };
    }

    modalRoot.querySelectorAll("[data-folder]").forEach((tab) => {
      tab.onclick = () => {
        state.activeFolder = tab.getAttribute("data-folder") || "all";
        renderModal();
      };
    });

    const searchInput = modalRoot.querySelector("[data-role='search']");
    if (searchInput) {
      searchInput.oninput = (e) => {
        state.searchQuery = e.target.value || "";
        renderModal();
        const nextInput = modalRoot?.querySelector("[data-role='search']");
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(nextInput.value.length, nextInput.value.length);
        }
      };
    }

    modalRoot.querySelectorAll("[data-select-id]").forEach((card) => {
      card.onclick = () => {
        state.selectedId = card.getAttribute("data-select-id");
        renderModal();
      };
      card.ondblclick = () => {
        state.selectedId = card.getAttribute("data-select-id");
        if (state.mode === "picker") {
          confirmSelection();
        }
      };
    });

    const saveMetaBtn = modalRoot.querySelector("[data-action='save-meta']");
    if (saveMetaBtn) saveMetaBtn.onclick = handleSaveMeta;

    const deleteBtn = modalRoot.querySelector("[data-action='delete-item']");
    if (deleteBtn) deleteBtn.onclick = handleDeleteSelected;

    const copyBtn = modalRoot.querySelector("[data-action='copy-url']");
    if (copyBtn) {
      copyBtn.onclick = async () => {
        const item = getSelectedItem();
        if (!item) return;
        try {
          await navigator.clipboard.writeText(item.public_url);
          setStatus("Rasm havolasi (URL) buferga nusxalandi.", "success");
        } catch (_) {
          setStatus(item.public_url, "info");
        }
      };
    }

    const confirmBtn = modalRoot.querySelector("[data-action='confirm-select']");
    if (confirmBtn) confirmBtn.onclick = confirmSelection;
  }

  function openPicker({ folder = "all", currentUrl = "", onSelect = null, onMediaChanged = null } = {}) {
    const service = global.BogbonAdmin.homepageService;
    const cached = service ? service.getCachedMedia() : [];
    const matched = currentUrl ? cached.find((m) => m.public_url === currentUrl) : null;

    state = {
      ...state,
      isOpen: true,
      mode: "picker",
      activeFolder: FOLDERS.some((f) => f.id === folder) ? folder : "all",
      searchQuery: "",
      items: cached,
      selectedId: matched?.id || cached[0]?.id || null,
      statusMsg: "",
      statusType: "info",
      onSelectCallback: onSelect,
      onChangedCallback: onMediaChanged,
    };

    renderModal();
    if (cached.length === 0) {
      refreshFromServer();
    }
  }

  function openManager({ initialMedia = null, onMediaChanged = null } = {}) {
    const service = global.BogbonAdmin.homepageService;
    const items = Array.isArray(initialMedia)
      ? initialMedia
      : service
      ? service.getCachedMedia()
      : [];

    state = {
      ...state,
      isOpen: true,
      mode: "manager",
      activeFolder: "all",
      searchQuery: "",
      items,
      selectedId: items[0]?.id || null,
      statusMsg: "",
      statusType: "info",
      onSelectCallback: null,
      onChangedCallback: onMediaChanged,
    };

    renderModal();
    if (items.length === 0) {
      refreshFromServer();
    }
  }

  function close() {
    state.isOpen = false;
    renderModal();
  }

  global.BogbonAdmin.homepageMedia = {
    FOLDERS,
    openPicker,
    openManager,
    close,
  };
})(window);
