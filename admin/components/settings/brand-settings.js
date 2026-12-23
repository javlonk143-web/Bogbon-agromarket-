(function (global) {
  "use strict";

  global.BogbonAdmin = global.BogbonAdmin || {};
  global.BogbonAdmin.components = global.BogbonAdmin.components || {};

  const MAX_BYTES = 2 * 1024 * 1024; // 2 MB
  const HEX_RE = /^#[0-9a-fA-F]{6}$/;

  const ALLOWED_SVG_TAGS = new Set([
    "svg", "g", "path", "circle", "ellipse", "rect", "line", "polyline", "polygon",
    "defs", "lineargradient", "radialgradient", "stop", "clippath", "mask",
    "title", "desc", "symbol", "use",
  ]);

  const ALLOWED_SVG_ATTRS = new Set([
    "xmlns", "xmlns:xlink", "version", "id", "class", "viewbox", "width", "height",
    "x", "y", "x1", "y1", "x2", "y2", "cx", "cy", "r", "rx", "ry", "fx", "fy",
    "dx", "dy", "d", "points", "fill", "fill-rule", "fill-opacity",
    "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin",
    "stroke-miterlimit", "stroke-dasharray", "stroke-dashoffset", "stroke-opacity",
    "opacity", "transform", "gradientunits", "gradienttransform", "spreadmethod",
    "offset", "stop-color", "stop-opacity", "clip-path", "clip-rule", "clippathunits",
    "mask", "maskunits", "maskcontentunits", "preserveaspectratio",
    "href", "xlink:href", "style", "role", "aria-label", "aria-hidden", "focusable", "color",
  ]);

  const SAFE_STYLE_PROPS = new Set([
    "fill", "fill-rule", "fill-opacity", "stroke", "stroke-width",
    "stroke-linecap", "stroke-linejoin", "stroke-miterlimit", "stroke-opacity",
    "opacity", "stop-color", "stop-opacity", "display", "visibility",
  ]);

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function hasOnlyLocalUrlRefs(val) {
    const matches = String(val).match(/url\s*\([^)]*\)/gi);
    if (!matches) return true;
    return matches.every((m) => /^url\(\s*['"]?#[a-zA-Z0-9._-]+['"]?\s*\)$/i.test(m));
  }

  function sanitizeInlineStyle(rawStyle) {
    const cleanParts = [];
    String(rawStyle || "")
      .split(";")
      .forEach((part) => {
        const idx = part.indexOf(":");
        if (idx <= 0) return;
        const prop = part.slice(0, idx).trim().toLowerCase();
        const val = part.slice(idx + 1).trim();
        if (!SAFE_STYLE_PROPS.has(prop)) return;
        if (/expression|javascript:|vbscript:|data:|@import|\\/i.test(val)) return;
        if (!hasOnlyLocalUrlRefs(val)) return;
        cleanParts.push(`${prop}:${val}`);
      });
    return cleanParts.join(";");
  }

  /**
   * Brauzer darajasida qat'iy SVG sanitizatsiya (allowlist).
   * @param {string} rawText
   * @returns {Blob}
   */
  function sanitizeSvgToBlob(rawText) {
    if (/<!ENTITY|<!DOCTYPE/i.test(rawText)) {
      throw new Error("Xavfsizlik sababli DOCTYPE yoki ENTITY o‘z ichiga olgan SVG rad etildi.");
    }

    const doc = new DOMParser().parseFromString(rawText, "image/svg+xml");
    if (doc.getElementsByTagName("parsererror").length > 0) {
      throw new Error("SVG fayli noto‘g‘ri yoki buzilgan.");
    }

    const root = doc.documentElement;
    if (!root || root.localName.toLowerCase() !== "svg") {
      throw new Error("Fayl ildiz elementi <svg> emas.");
    }

    function walk(node) {
      const children = Array.from(node.childNodes);
      for (const child of children) {
        if (child.nodeType === 8 || child.nodeType === 7) {
          child.remove();
          continue;
        }
        if (child.nodeType === 1) {
          const tag = child.localName.toLowerCase();
          if (!ALLOWED_SVG_TAGS.has(tag)) {
            child.remove();
            continue;
          }
          sanitizeElementAttrs(child);
          walk(child);
        }
      }
    }

    function sanitizeElementAttrs(el) {
      const attrs = Array.from(el.attributes);
      for (const attr of attrs) {
        const nameLower = attr.name.toLowerCase();
        const val = attr.value || "";

        if (nameLower.startsWith("on") || !ALLOWED_SVG_ATTRS.has(nameLower)) {
          el.removeAttribute(attr.name);
          continue;
        }

        if (nameLower === "href" || nameLower === "xlink:href") {
          if (!/^#[a-zA-Z0-9._-]+$/.test(val.trim())) {
            el.removeAttribute(attr.name);
          }
          continue;
        }

        if (nameLower === "style") {
          const cleanStyle = sanitizeInlineStyle(val);
          if (cleanStyle) el.setAttribute("style", cleanStyle);
          else el.removeAttribute("style");
          continue;
        }

        if (/javascript:|vbscript:|data:/i.test(val) || !hasOnlyLocalUrlRefs(val)) {
          el.removeAttribute(attr.name);
        }
      }
    }

    sanitizeElementAttrs(root);
    walk(root);
    if (!root.getAttribute("xmlns")) {
      root.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    }

    const serialized = new XMLSerializer().serializeToString(root);
    return new Blob([serialized], { type: "image/svg+xml" });
  }

  async function validateAndPrepareAsset(file, allowIco) {
    if (!file) throw new Error("Fayl tanlanmadi.");
    if (file.size > MAX_BYTES) {
      throw new Error("Fayl hajmi 2 MB dan oshmasligi kerak.");
    }

    const name = String(file.name || "").toLowerCase();
    const ext = name.includes(".") ? name.split(".").pop() : "";
    const mime = String(file.type || "").toLowerCase();

    if (ext === "svg" || mime === "image/svg+xml") {
      const rawText = await file.text();
      const cleanBlob = sanitizeSvgToBlob(rawText);
      if (cleanBlob.size > MAX_BYTES) {
        throw new Error("Tozalangan SVG hajmi 2 MB dan oshib ketdi.");
      }
      return { blob: cleanBlob, ext: "svg", contentType: "image/svg+xml", sanitized: true };
    }

    if (ext === "png" || mime === "image/png") {
      return { blob: file, ext: "png", contentType: "image/png", sanitized: false };
    }

    if (ext === "webp" || mime === "image/webp") {
      return { blob: file, ext: "webp", contentType: "image/webp", sanitized: false };
    }

    if (
      allowIco &&
      (ext === "ico" || mime === "image/x-icon" || mime === "image/vnd.microsoft.icon")
    ) {
      return { blob: file, ext: "ico", contentType: "image/x-icon", sanitized: false };
    }

    throw new Error(
      allowIco
        ? "Faqat PNG, WebP, SVG yoki ICO formatlari ruxsat etiladi."
        : "Logo uchun faqat PNG, SVG yoki WebP formatlari ruxsat etiladi."
    );
  }

  class BrandSettingsComponent {
    constructor(options = {}) {
      this.service = global.BogbonAdmin.services.settings;
      this.brandManager = global.BogbonAdmin.brandManager;
      this.onDirtyChange = typeof options.onDirtyChange === "function" ? options.onDirtyChange : () => {};
      this.onNotify = typeof options.onNotify === "function" ? options.onNotify : () => {};
      this.onRenderRequest = typeof options.onRenderRequest === "function" ? options.onRenderRequest : () => {};

      const initial = this.brandManager.readLocal();
      this.saved = this._clone(initial);
      this.draft = this._clone(initial);
      this.pending = { logo_light: null, logo_dark: null, favicon: null };
      this.previewUrls = { logo_light: null, logo_dark: null, favicon: null };

      this.canEdit = false;
      this.source = "local";
      this.warning = null;
      this.isLoaded = false;
      this.uploadStep = null;
    }

    _clone(obj) {
      return {
        id: 1,
        company_name: obj.company_name,
        site_name: obj.site_name,
        short_description: obj.short_description,
        logo_light_path: obj.logo_light_path,
        logo_light_url: obj.logo_light_url,
        logo_dark_path: obj.logo_dark_path,
        logo_dark_url: obj.logo_dark_url,
        favicon_path: obj.favicon_path,
        favicon_url: obj.favicon_url,
        brand_colors: Object.assign({}, obj.brand_colors),
      };
    }

    async load() {
      const res = await this.service.loadCompanySettings();
      this.saved = this._clone(res.data);
      this.draft = this._clone(res.data);
      this.canEdit = Boolean(res.canEdit);
      this.source = res.source;
      this.warning = res.warning;
      this.isLoaded = true;
      this._clearPending();
    }

    _revokePreview(slotKey) {
      if (this.previewUrls[slotKey]) {
        try {
          URL.revokeObjectURL(this.previewUrls[slotKey]);
        } catch (_) {}
        this.previewUrls[slotKey] = null;
      }
    }

    _clearPending() {
      ["logo_light", "logo_dark", "favicon"].forEach((k) => {
        this._revokePreview(k);
        this.pending[k] = null;
      });
    }

    destroy() {
      this._clearPending();
      if (this.isDirty) {
        this.brandManager.apply(this.saved);
      }
    }

    get isDirty() {
      const hasPending = Boolean(
        this.pending.logo_light || this.pending.logo_dark || this.pending.favicon
      );
      if (hasPending) return true;

      return (
        this.draft.company_name !== this.saved.company_name ||
        this.draft.site_name !== this.saved.site_name ||
        this.draft.short_description !== this.saved.short_description ||
        JSON.stringify(this.draft.brand_colors) !== JSON.stringify(this.saved.brand_colors)
      );
    }

    discard() {
      this._clearPending();
      this.draft = this._clone(this.saved);
      this.brandManager.apply(this.saved);
      this.uploadStep = null;
      this.onDirtyChange();
      this.onRenderRequest();
    }

    validate() {
      const name = String(this.draft.company_name || "").trim();
      const site = String(this.draft.site_name || "").trim();
      const desc = String(this.draft.short_description || "").trim();
      const c = this.draft.brand_colors;

      if (name.length < 2 || name.length > 120) {
        return "Kompaniya nomi 2 tadan 120 tagacha belgidan iborat bo‘lishi kerak.";
      }
      if (site.length < 2 || site.length > 80) {
        return "Sayt nomi 2 tadan 80 tagacha belgidan iborat bo‘lishi kerak.";
      }
      if (desc.length > 220) {
        return "Qisqa tavsif 220 ta belgidan oshmasligi kerak.";
      }
      if (!HEX_RE.test(c.primary) || !HEX_RE.test(c.accent) || !HEX_RE.test(c.forest_dark)) {
        return "Brend ranglari #RRGGBB formatida bo‘lishi kerak.";
      }
      return null;
    }

    async save() {
      if (!this.canEdit) {
        throw new Error("Faqat Super Admin brend sozlamalarini o‘zgartira oladi.");
      }
      const validationErr = this.validate();
      if (validationErr) throw new Error(validationErr);

      this.uploadStep = "Tayyorlanmoqda...";
      this.onRenderRequest();

      try {
        const res = await this.service.saveCompanySettings(
          {
            company_name: this.draft.company_name.trim(),
            site_name: this.draft.site_name.trim(),
            short_description: this.draft.short_description.trim(),
            brand_colors: this.draft.brand_colors,
          },
          this.saved,
          this.pending,
          (stepText) => {
            this.uploadStep = stepText;
            const statusEl = document.querySelector("[data-brand-upload-status]");
            if (statusEl) statusEl.textContent = stepText;
          }
        );

        this._clearPending();
        this.saved = this._clone(res.data);
        this.draft = this._clone(res.data);
        this.uploadStep = null;
        this.onDirtyChange();
        return res.message;
      } catch (err) {
        this.uploadStep = null;
        throw err;
      }
    }

    _slotPreviewUrl(slotKey, savedUrl) {
      const p = this.pending[slotKey];
      if (p && p.removed && !p.blob) return null;
      if (this.previewUrls[slotKey]) return this.previewUrls[slotKey];
      return savedUrl && this.brandManager.isSafeUrl(savedUrl) ? savedUrl : null;
    }

    _renderAssetSlot(slot) {
      const previewUrl = this._slotPreviewUrl(slot.key, slot.savedUrl);
      const isPending = Boolean(this.pending[slot.key]);
      const disabledAttr = this.canEdit ? "" : "disabled";

      return `
        <div class="stg-upload-card">
          <div class="stg-upload-head">
            <div>
              <div class="stg-upload-title">${escapeHtml(slot.title)}</div>
              <div class="stg-upload-meta">${escapeHtml(slot.hint)}</div>
            </div>
            ${
              isPending
                ? `<span class="stg-meta-pill is-pending">Saqlanmagan</span>`
                : ""
            }
          </div>

          <div class="stg-upload-preview ${slot.previewClass}">
            ${
              previewUrl
                ? `<img src="${escapeHtml(previewUrl)}" alt="${escapeHtml(slot.title)}" class="stg-asset-img ${slot.isFavicon ? "is-favicon" : ""}" />`
                : `<div class="stg-upload-empty">
                     <i data-lucide="image"></i>
                     <span>Yuklanmagan</span>
                   </div>`
            }
          </div>

          <div class="stg-upload-actions">
            <label class="stg-btn ${this.canEdit ? "" : "is-disabled"}">
              <i data-lucide="upload" style="width:14px;height:14px;"></i>
              <span>${previewUrl ? "Almashtirish" : "Yuklash"}</span>
              <input
                type="file"
                accept="${escapeHtml(slot.accept)}"
                data-brand-file="${slot.key}"
                hidden
                ${disabledAttr}
              />
            </label>

            ${
              previewUrl && this.canEdit
                ? `<button type="button" class="stg-btn stg-btn-danger" data-brand-remove="${slot.key}">
                     <i data-lucide="trash-2" style="width:14px;height:14px;"></i>
                     O‘chirish
                   </button>`
                : ""
            }
          </div>
        </div>
      `;
    }

    render() {
      const disabledAttr = this.canEdit ? "" : "disabled";
      const noticeHtml = this.warning
        ? `<div class="stg-notice">
             <i data-lucide="shield-alert"></i>
             <span>${escapeHtml(this.warning)}</span>
           </div>`
        : `<div class="stg-notice is-info">
             <i data-lucide="shield-check"></i>
             <span>
               Fayllar <code>brand-assets</code> Storage bucketiga yuklanadi (max 2 MB). SVG fayllar yuklashdan oldin brauzerda xavfsiz sanitizatsiya qilinadi va faqat <code>&lt;img&gt;</code> orqali ko‘rsatiladi.
             </span>
           </div>`;

      const uploadStatusHtml = this.uploadStep
        ? `<div class="stg-notice is-info">
             <i data-lucide="loader-2" class="stg-spin"></i>
             <span data-brand-upload-status>${escapeHtml(this.uploadStep)}</span>
           </div>`
        : "";

      const c = this.draft.brand_colors;
      const colorFields = [
        { key: "primary", label: "Asosiy rang", hint: "Tugmalar, faol menyu va aksentlar." },
        { key: "accent", label: "Yorqin aksent", hint: "Gradient va Dark mode highlight." },
        { key: "forest_dark", label: "To‘q matn rangi", hint: "Yorug‘ rejimda sarlavha va matn." },
      ];

      return `
        <div class="stg-panel-head">
          <div>
            <h2 class="stg-panel-title">Bogbon brend sozlamalari</h2>
            <p class="stg-panel-desc">
              Logotiplar (Light / Dark), favicon, kompaniya nomi va brend ranglarini boshqaring. Saqlangach o‘zgarishlar butun admin panelda avtomatik yangilanadi.
            </p>
          </div>
          <span class="stg-meta-pill">${this.canEdit ? "Super Admin" : "Faqat ko‘rish"}</span>
        </div>

        ${!this.isLoaded ? `<p class="stg-section-hint">Brend sozlamalari yuklanmoqda...</p>` : noticeHtml}
        ${uploadStatusHtml}

        <section class="stg-section">
          <h3 class="stg-section-title">Asosiy ma’lumotlar</h3>
          <p class="stg-section-hint">Sidebar sarlavhasi va brauzer oynasida ko‘rsatiladigan nomlar.</p>

          <div class="stg-form-grid">
            <label class="stg-field">
              <span class="stg-field-label">Kompaniya nomi <span class="stg-req">*</span></span>
              <input
                type="text"
                class="stg-input"
                maxlength="120"
                data-brand-input="company_name"
                value="${escapeHtml(this.draft.company_name)}"
                placeholder="Bog‘bon Agromarket"
                ${disabledAttr}
              />
            </label>

            <label class="stg-field">
              <span class="stg-field-label">Admin sayt nomi <span class="stg-req">*</span></span>
              <input
                type="text"
                class="stg-input"
                maxlength="80"
                data-brand-input="site_name"
                value="${escapeHtml(this.draft.site_name)}"
                placeholder="Bogbon Admin"
                ${disabledAttr}
              />
            </label>

            <label class="stg-field stg-col-span-2">
              <span class="stg-field-label">Qisqa kompaniya tavsifi</span>
              <textarea
                class="stg-textarea"
                rows="2"
                maxlength="220"
                data-brand-input="short_description"
                placeholder="Agromarket boshqaruv markazi"
                ${disabledAttr}
              >${escapeHtml(this.draft.short_description)}</textarea>
            </label>
          </div>
        </section>

        <section class="stg-section">
          <h3 class="stg-section-title">Logotiplar va Favicon</h3>
          <p class="stg-section-hint">Light va Dark rejimlar uchun alohida logotip qo‘yishingiz mumkin. Tanlangan fayl saqlanmaguncha Storage’ga yuklanmaydi.</p>

          <div class="stg-upload-grid">
            ${this._renderAssetSlot({
              key: "logo_light",
              title: "Light mode logotipi",
              hint: "PNG, SVG, WebP (max 2 MB)",
              accept: "image/png,image/webp,image/svg+xml,.png,.webp,.svg",
              savedUrl: this.saved.logo_light_url,
              previewClass: "is-light-bg",
              isFavicon: false,
            })}
            ${this._renderAssetSlot({
              key: "logo_dark",
              title: "Dark mode logotipi",
              hint: "PNG, SVG, WebP (max 2 MB)",
              accept: "image/png,image/webp,image/svg+xml,.png,.webp,.svg",
              savedUrl: this.saved.logo_dark_url,
              previewClass: "is-dark-bg",
              isFavicon: false,
            })}
            ${this._renderAssetSlot({
              key: "favicon",
              title: "Favicon",
              hint: "PNG, SVG, WebP, ICO (max 2 MB)",
              accept: "image/png,image/webp,image/svg+xml,image/x-icon,.png,.webp,.svg,.ico",
              savedUrl: this.saved.favicon_url,
              previewClass: "is-checker-bg",
              isFavicon: true,
            })}
          </div>
        </section>

        <section class="stg-section">
          <div class="stg-section-row">
            <div>
              <h3 class="stg-section-title">Brend ranglari</h3>
              <p class="stg-section-hint">Rangni o‘zgartirish darhol interfeysda sinab ko‘riladi.</p>
            </div>
            ${
              this.canEdit
                ? `<button type="button" class="stg-btn" data-brand-reset-colors>
                     <i data-lucide="rotate-ccw" style="width:14px;height:14px;"></i>
                     Standart ranglar
                   </button>`
                : ""
            }
          </div>

          <div class="stg-color-grid">
            ${colorFields
              .map(
                (f) => `
                  <div class="stg-color-card">
                    <span class="stg-field-label">${escapeHtml(f.label)}</span>
                    <div class="stg-color-row">
                      <input
                        type="color"
                        class="stg-color-picker"
                        data-brand-color-picker="${f.key}"
                        value="${escapeHtml(c[f.key])}"
                        aria-label="${escapeHtml(f.label)}"
                        ${disabledAttr}
                      />
                      <input
                        type="text"
                        class="stg-input stg-hex-input"
                        maxlength="7"
                        data-brand-color-hex="${f.key}"
                        value="${escapeHtml(c[f.key])}"
                        placeholder="#00774A"
                        ${disabledAttr}
                      />
                    </div>
                    <span class="stg-color-hint">${escapeHtml(f.hint)}</span>
                  </div>
                `
              )
              .join("")}
          </div>
        </section>
      `;
    }

    bindEvents(root) {
      if (!root) return;

      // Matn maydonlari — fokus yo'qolmasligi uchun to'liq re-rendersiz ishlaydi
      root.querySelectorAll("[data-brand-input]").forEach((el) => {
        el.addEventListener("input", () => {
          const key = el.getAttribute("data-brand-input");
          this.draft[key] = el.value;
          this.onDirtyChange();
        });
      });

      // Rang picker va hex input
      root.querySelectorAll("[data-brand-color-picker]").forEach((picker) => {
        picker.addEventListener("input", () => {
          const key = picker.getAttribute("data-brand-color-picker");
          const val = picker.value.toUpperCase();
          this.draft.brand_colors[key] = val;
          const hexEl = root.querySelector(`[data-brand-color-hex="${key}"]`);
          if (hexEl) hexEl.value = val;
          this.brandManager.applyColors(
            this.draft.brand_colors,
            document.documentElement.getAttribute("data-admin-theme")
          );
          this.onDirtyChange();
        });
      });

      root.querySelectorAll("[data-brand-color-hex]").forEach((hexEl) => {
        hexEl.addEventListener("input", () => {
          const key = hexEl.getAttribute("data-brand-color-hex");
          const val = hexEl.value.trim().toUpperCase();
          if (HEX_RE.test(val)) {
            this.draft.brand_colors[key] = val;
            const picker = root.querySelector(`[data-brand-color-picker="${key}"]`);
            if (picker) picker.value = val;
            this.brandManager.applyColors(
              this.draft.brand_colors,
              document.documentElement.getAttribute("data-admin-theme")
            );
          } else {
            this.draft.brand_colors[key] = val;
          }
          this.onDirtyChange();
        });
      });

      // Standart ranglarga qaytarish
      const resetColorsBtn = root.querySelector("[data-brand-reset-colors]");
      if (resetColorsBtn) {
        resetColorsBtn.addEventListener("click", () => {
          this.draft.brand_colors = Object.assign({}, this.brandManager.DEFAULT_COLORS);
          this.brandManager.applyColors(
            this.draft.brand_colors,
            document.documentElement.getAttribute("data-admin-theme")
          );
          this.onDirtyChange();
          this.onRenderRequest();
        });
      }

      // Fayl yuklash (validatsiya + SVG sanitizatsiya + lokal preview)
      root.querySelectorAll("[data-brand-file]").forEach((input) => {
        input.addEventListener("change", async () => {
          const file = input.files && input.files[0];
          const slotKey = input.getAttribute("data-brand-file");
          input.value = "";
          if (!file || !this.canEdit) return;

          try {
            const prepared = await validateAndPrepareAsset(file, slotKey === "favicon");
            this._revokePreview(slotKey);
            this.previewUrls[slotKey] = URL.createObjectURL(prepared.blob);
            this.pending[slotKey] = {
              blob: prepared.blob,
              ext: prepared.ext,
              contentType: prepared.contentType,
              removed: false,
            };
            this.onNotify(
              prepared.sanitized
                ? "SVG fayl sanitizatsiya qilindi va oldindan ko‘rishga qo‘yildi. Saqlash tugmasini bosing."
                : "Rasm oldindan ko‘rishga qo‘yildi. Doimiy yuklash uchun Saqlash tugmasini bosing.",
              "success"
            );
            this.onDirtyChange();
            this.onRenderRequest();
          } catch (err) {
            this.onNotify(err.message || "Faylni o‘qib bo‘lmadi.", "error");
          }
        });
      });

      // Faylni o'chirish belgisi
      root.querySelectorAll("[data-brand-remove]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const slotKey = btn.getAttribute("data-brand-remove");
          if (!this.canEdit) return;
          this._revokePreview(slotKey);
          const hadSaved = Boolean(this.saved[`${slotKey}_url`] || this.saved[`${slotKey}_path`]);
          this.pending[slotKey] = hadSaved ? { blob: null, removed: true } : null;
          this.onDirtyChange();
          this.onRenderRequest();
        });
      });
    }
  }

  global.BogbonAdmin.components.BrandSettingsComponent = BrandSettingsComponent;
})(window);
