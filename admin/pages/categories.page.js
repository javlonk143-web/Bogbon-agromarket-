(function (global) {
  "use strict";

  global.BogbonAdmin = global.BogbonAdmin || {};
  global.BogbonAdmin.pages = global.BogbonAdmin.pages || {};

  const R = () => global.BogbonCategoryRenderer;
  const PLACEMENT_OPTIONS = [
    ["homepage_main", "Bosh sahifa (asosiy kataloglar)"],
    ["catalog_tabs", "Katalog yuqori tablari"],
    ["catalog_bar", "Ichki kategoriya qatori"],
    ["header_menu", "Header / navigatsiya menyusi"],
    ["sidebar", "Yon panel (Sidebar)"],
    ["products_page", "Mahsulotlar sahifasi"],
    ["category_page", "Maxsus katalog sahifasi"],
    ["landing_page", "Katalog landing sahifasi"],
  ];

  const DISPLAY_OPTIONS = [
    ["grid", "Grid — kartochkalar katak"],
    ["list", "List — ro‘yxat shaklida"],
    ["horizontal_scroll", "Horizontal Scroll — suriladigan"],
    ["image_card", "Image Card — katta rasmli"],
    ["banner", "Banner — keng banner"],
    ["compact_card", "Compact Card — ixcham"],
  ];

  function escapeHtml(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatDate(iso) {
    if (!iso) return "—";
    try {
      return new Date(iso).toLocaleString("uz-UZ", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch (_) {
      return "—";
    }
  }

  function toDatetimeLocal(iso) {
    if (!iso) return "";
    try {
      const d = new Date(iso);
      const pad = (n) => String(n).padStart(2, "0");
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
        d.getHours()
      )}:${pad(d.getMinutes())}`;
    } catch (_) {
      return "";
    }
  }

  function defaultDesign() {
    return {
      card_size: "md",
      card_shape: "rounded",
      border_radius: 16,
      image_position: "top",
      image_height: 140,
      title_position: "bottom",
      show_title: true,
      text_size: 14,
      section_bg: "#ffffff",
      card_bg: "#FBF7F0",
      gap: 12,
      cols_desktop: 4,
      cols_tablet: 3,
      cols_mobile: 2,
    };
  }

  class CategoriesPage {
    constructor(options = {}) {
      this.container = options.container;
      this.state = {
        mode: "list",
        formTab: "basic", // basic | products | placement | design | preview
        previewDevice: "desktop", // desktop | tablet | mobile
        editingCategory: null,
        deleteDialog: null,
        previewModalCat: null,
        loading: true,
        saving: false,
        uploading: false,
        uploadingBanner: false,
        slugTouched: false,
        error: null,
        notice: null,
        items: [],
        allCategories: [],
        productsPool: [],
        productsLoaded: false,
        productSearch: "",
        selectedProductIds: [],
        summary: { total: 0, active: 0, inactive: 0, draft: 0, published: 0, rootCount: 0, subCount: 0 },
        filters: { q: "", status: "all", parent: "all", placement: "all" },
        form: this._emptyForm(),
      };
      this._searchTimer = null;
    }

    _emptyForm() {
      return {
        name: "",
        slug: "",
        description: "",
        icon: "",
        image_url: "",
        banner_url: "",
        parent_id: "",
        sort_order: 0,
        is_active: true,
        is_visible: true,
        status: "published",
        placements: ["catalog_tabs", "catalog_bar"],
        display_type: "compact_card",
        design_config: defaultDesign(),
        device_visibility: { desktop: true, tablet: true, mobile: true },
        products_limit: 24,
        start_date: "",
        end_date: "",
      };
    }

    _formFromCategory(cat) {
      return {
        name: cat.name || "",
        slug: cat.slug || "",
        description: cat.description || "",
        icon: cat.icon || "",
        image_url: cat.image_url || "",
        banner_url: cat.banner_url || "",
        parent_id: cat.parent_id || "",
        sort_order: Number(cat.sort_order || 0),
        is_active: cat.is_active !== false,
        is_visible: cat.is_visible !== false,
        status: cat.status || "published",
        placements: Array.isArray(cat.placements) ? [...cat.placements] : ["catalog_bar"],
        display_type: cat.display_type || "compact_card",
        design_config: { ...defaultDesign(), ...(cat.design_config || {}) },
        device_visibility: {
          desktop: cat.device_visibility?.desktop !== false,
          tablet: cat.device_visibility?.tablet !== false,
          mobile: cat.device_visibility?.mobile !== false,
        },
        products_limit: Number(cat.products_limit || 24),
        start_date: toDatetimeLocal(cat.start_date),
        end_date: toDatetimeLocal(cat.end_date),
      };
    }

    async mount() {
      await this.loadCategories();
    }

    async loadCategories() {
      this.state.loading = true;
      this.state.error = null;
      this.render();

      const res = await global.BogbonAdmin.categoriesService.listCategories(this.state.filters);
      this.state.loading = false;

      if (!res.ok) {
        this.state.error = res.error;
      } else {
        this.state.items = res.data.items || [];
        this.state.allCategories = res.data.allCategories || [];
        this.state.summary = res.data.summary || this.state.summary;
      }
      this.render();
    }

    async ensureProductsLoaded() {
      if (this.state.productsLoaded) return;
      const res = await global.BogbonAdmin.categoriesService.listProductsForLinking();
      if (res.ok) {
        this.state.productsPool = res.data || [];
        this.state.productsLoaded = true;
        if (this.state.editingCategory) {
          const cid = String(this.state.editingCategory.id);
          this.state.selectedProductIds = this.state.productsPool
            .filter((p) => String(p.category_id || "") === cid)
            .map((p) => String(p.id));
        }
        this.render();
      }
    }

    openCreateForm(parentId = "") {
      this.state.mode = "form";
      this.state.formTab = "basic";
      this.state.editingCategory = null;
      this.state.slugTouched = false;
      this.state.error = null;
      this.state.notice = null;
      this.state.selectedProductIds = [];
      this.state.form = this._emptyForm();
      if (parentId) {
        this.state.form.parent_id = parentId;
        this.state.form.placements = ["catalog_bar"];
      }
      this.render();
    }

    openEditForm(cat) {
      this.state.mode = "form";
      this.state.formTab = "basic";
      this.state.editingCategory = cat;
      this.state.slugTouched = true;
      this.state.error = null;
      this.state.notice = null;
      this.state.form = this._formFromCategory(cat);
      this.state.selectedProductIds = this.state.productsLoaded
        ? this.state.productsPool
            .filter((p) => String(p.category_id || "") === String(cat.id))
            .map((p) => String(p.id))
        : [];
      this.render();
    }

    backToList() {
      this.state.mode = "list";
      this.state.editingCategory = null;
      this.state.error = null;
      this.render();
    }

    _getAvailableParentOptions() {
      const editingId = this.state.editingCategory ? String(this.state.editingCategory.id) : null;
      const all = this.state.allCategories || [];
      if (!editingId) return all;

      const blocked = new Set([editingId]);
      let added = true;
      while (added) {
        added = false;
        for (const c of all) {
          if (c.parent_id && blocked.has(String(c.parent_id)) && !blocked.has(String(c.id))) {
            blocked.add(String(c.id));
            added = true;
          }
        }
      }
      return all.filter((c) => !blocked.has(String(c.id)));
    }

    async handleSubmit(publishStatus) {
      const f = this.state.form;
      if (!String(f.name).trim()) {
        this.state.formTab = "basic";
        this.state.error = "Kategoriya nomi kiritilishi shart.";
        this.render();
        return;
      }

      const isEdit = Boolean(this.state.editingCategory);
      this.state.saving = true;
      this.state.error = null;
      this.render();

      const payload = {
        ...f,
        name: String(f.name).trim(),
        slug: String(f.slug).trim() || global.BogbonAdmin.categoriesService.slugify(f.name),
        description: String(f.description).trim() || null,
        icon: String(f.icon).trim() || null,
        image_url: String(f.image_url).trim() || null,
        banner_url: String(f.banner_url).trim() || null,
        parent_id: f.parent_id || null,
        sort_order: Number(f.sort_order) || 0,
        status: publishStatus || f.status || "published",
        products_limit: Number(f.products_limit) || 24,
        start_date: f.start_date || null,
        end_date: f.end_date || null,
      };

      if (this.state.productsLoaded) {
        payload.product_ids = this.state.selectedProductIds;
      }

      const service = global.BogbonAdmin.categoriesService;
      const res = isEdit
        ? await service.updateCategory(this.state.editingCategory.id, payload)
        : await service.createCategory(payload);

      this.state.saving = false;
      if (!res.ok) {
        this.state.error = res.error;
        this.render();
        return;
      }

      this.state.mode = "list";
      this.state.editingCategory = null;
      this.state.notice =
        payload.status === "draft"
          ? "Kategoriya qoralama (Draft) sifatida saqlandi — saytga hali chiqmaydi."
          : isEdit
          ? "Kategoriya yangilandi va saytda nashr etildi."
          : "Kategoriya yaratildi va saytda nashr etildi.";
      await this.loadCategories();
    }

    async handleImageUpload(file, field = "image_url") {
      if (!file) return;
      const flag = field === "banner_url" ? "uploadingBanner" : "uploading";
      this.state[flag] = true;
      this.state.error = null;
      this.render();

      try {
        const res = await global.BogbonAdmin.categoriesService.uploadCategoryImage(file);
        if (!res.ok) {
          this.state.error = res.error;
        } else {
          this.state.form[field] = res.url;
        }
      } catch (err) {
        this.state.error = err?.message || "Rasmni yuklashda xatolik.";
      } finally {
        this.state[flag] = false;
        this.render();
      }
    }

    async handleQuickPatch(cat, patch, msg) {
      const res = await global.BogbonAdmin.categoriesService.updateCategory(cat.id, patch);
      if (!res.ok) {
        this.state.error = res.error;
        this.render();
        return;
      }
      this.state.notice = msg;
      await this.loadCategories();
    }

    async handleDuplicate(cat) {
      const res = await global.BogbonAdmin.categoriesService.duplicateCategory(cat.id);
      if (!res.ok) {
        this.state.error = res.error;
        this.render();
        return;
      }
      this.state.notice = `«${cat.name}» kategoriyasidan Draft nusxa yaratildi.`;
      await this.loadCategories();
    }

    async handleDeleteRequest(cat, force = false) {
      const res = await global.BogbonAdmin.categoriesService.deleteCategory(cat.id, force);
      if (!res.ok && res.requiresConfirmation) {
        this.state.deleteDialog = {
          category: cat,
          message: res.error,
        };
        this.render();
        return;
      }
      this.state.deleteDialog = null;
      if (!res.ok) {
        this.state.error = res.error;
        this.render();
        return;
      }
      this.state.notice = res.data?.message || "Kategoriya o‘chirildi.";
      await this.loadCategories();
    }

    _renderListView() {
      const { items, summary, filters, loading } = this.state;
      const pLabels = R()?.PLACEMENT_LABELS || {};
      const dLabels = R()?.DISPLAY_TYPE_LABELS || {};

      return `
        <div class="prd-wrap">
          <section class="prd-card">
            <div class="prd-header">
              <div>
                <div class="prd-title-row">
                  <h2 class="prd-title">Katalog va kategoriyalar</h2>
                  <span class="prd-count-pill">Jami: ${summary.total}</span>
                </div>
                <p class="prd-subtitle">
                  Asosiy: ${summary.rootCount} • Ichki: ${summary.subCount} • Nashr: ${summary.published || 0} • Qoralama: ${summary.draft || 0}
                </p>
              </div>

              <button id="catOpenCreateBtn" type="button" class="prd-btn prd-btn-primary">
                <i data-lucide="folder-plus" style="width:16px;height:16px;"></i>
                <span>Yangi katalog</span>
              </button>
            </div>

            <div class="bg-filter-row" style="display:grid;grid-template-columns:2fr 1fr 1fr 1fr auto;gap:10px;margin-top:14px;">
              <input id="catSearchInput" type="search" value="${escapeHtml(filters.q)}" placeholder="Nomi, slug yoki tavsif..." class="prd-input" />
              <select id="catParentFilter" class="prd-select">
                <option value="all" ${filters.parent === "all" ? "selected" : ""}>Daraja: Barchasi</option>
                <option value="root" ${filters.parent === "root" ? "selected" : ""}>Asosiy</option>
                <option value="sub" ${filters.parent === "sub" ? "selected" : ""}>Ichki</option>
              </select>
              <select id="catPlacementFilter" class="prd-select">
                <option value="all" ${filters.placement === "all" ? "selected" : ""}>Joylashuv: Barchasi</option>
                ${PLACEMENT_OPTIONS.map(
                  ([k, lbl]) => `<option value="${k}" ${filters.placement === k ? "selected" : ""}>${lbl}</option>`
                ).join("")}
              </select>
              <select id="catStatusFilter" class="prd-select">
                <option value="all" ${filters.status === "all" ? "selected" : ""}>Holati: Barchasi</option>
                <option value="published" ${filters.status === "published" ? "selected" : ""}>Nashr etilgan</option>
                <option value="draft" ${filters.status === "draft" ? "selected" : ""}>Qoralama (Draft)</option>
                <option value="active" ${filters.status === "active" ? "selected" : ""}>Faol</option>
                <option value="inactive" ${filters.status === "inactive" ? "selected" : ""}>Nofaol</option>
              </select>
              <button id="catResetFilterBtn" type="button" class="prd-btn" title="Tozalash">
                <i data-lucide="rotate-ccw" style="width:15px;height:15px;"></i>
              </button>
            </div>
          </section>

          ${this.state.error ? `<div class="prd-alert prd-alert-error">${escapeHtml(this.state.error)}</div>` : ""}
          ${this.state.notice ? `<div class="prd-alert prd-alert-success">${escapeHtml(this.state.notice)}</div>` : ""}

          <section class="prd-card">
            ${
              loading
                ? `<div style="padding:36px;text-align:center;color:#746767;font-weight:700;">Kataloglar yuklanmoqda...</div>`
                : items.length === 0
                ? `<div style="padding:36px;text-align:center;color:#746767;">Katalog topilmadi.</div>`
                : `
                <div class="prd-table-wrap">
                  <table class="prd-table">
                    <thead>
                      <tr>
                        <th>Rasm</th>
                        <th>Nomi</th>
                        <th>Ichki / Mahsulot</th>
                        <th>Joylashuv</th>
                        <th>Dizayn</th>
                        <th>Tartib</th>
                        <th>Holati</th>
                        <th>Yangilangan</th>
                        <th>Amallar</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${items
                        .map(
                          (c) => `
                        <tr>
                          <td>
                            ${
                              c.image_url
                                ? `<img src="${escapeHtml(c.image_url)}" alt="${escapeHtml(c.name)}" class="prd-thumb" />`
                                : `<span class="prd-thumb-placeholder"><i data-lucide="folder" style="width:18px;height:18px;"></i></span>`
                            }
                          </td>
                          <td class="prd-name-cell">
                            <div class="prd-name-title">
                              ${c.parent_id ? `<span style="color:#00774A;margin-right:4px;">↳</span>` : ""}
                              ${escapeHtml(c.name)}
                            </div>
                            <div class="prd-name-sub"><code>${escapeHtml(c.slug)}</code>${c.parent_name ? ` • ${escapeHtml(c.parent_name)}` : ""}</div>
                          </td>
                          <td>
                            <div style="font-size:12px;font-weight:700;color:#402022;">${c.children_count} ichki</div>
                            <div style="font-size:12px;font-weight:700;color:#00774A;">${c.products_count} mahsulot</div>
                          </td>
                          <td style="max-width:190px;">
                            <div style="display:flex;flex-wrap:wrap;gap:4px;">
                              ${(c.placements || [])
                                .slice(0, 3)
                                .map(
                                  (p) =>
                                    `<span style="font-size:10px;padding:2px 6px;border-radius:6px;background:#F6EFE3;color:#5A3E3F;font-weight:700;">${escapeHtml(
                                      pLabels[p] || p
                                    )}</span>`
                                )
                                .join("")}
                            </div>
                          </td>
                          <td><span style="font-size:12px;font-weight:600;color:#5A3E3F;">${escapeHtml(
                            dLabels[c.display_type] || c.display_type || "compact_card"
                          )}</span></td>
                          <td>
                            <div style="display:flex;align-items:center;gap:4px;">
                              <span style="font-weight:800;min-width:20px;">${Number(c.sort_order || 0)}</span>
                              <button type="button" data-cat-action="order-up" data-cat-id="${escapeHtml(c.id)}" class="prd-icon-action" title="Yuqoriga">↑</button>
                              <button type="button" data-cat-action="order-down" data-cat-id="${escapeHtml(c.id)}" class="prd-icon-action" title="Pastga">↓</button>
                            </div>
                          </td>
                          <td>
                            <span class="prd-badge ${c.status === "published" && c.is_active && c.is_visible ? "prd-badge-active" : "prd-badge-inactive"}">
                              ${
                                c.status === "draft"
                                  ? "Qoralama"
                                  : !c.is_active
                                  ? "Nofaol"
                                  : !c.is_visible
                                  ? "Yashirin"
                                  : "Nashr"
                              }
                            </span>
                          </td>
                          <td style="font-size:12px;color:#746767;white-space:nowrap;">${formatDate(c.updated_at || c.created_at)}</td>
                          <td>
                            <div class="prd-actions-cell">
                              <button type="button" data-cat-action="preview" data-cat-id="${escapeHtml(c.id)}" title="Ko‘rish" class="prd-icon-action"><i data-lucide="eye" style="width:14px;height:14px;"></i></button>
                              <button type="button" data-cat-action="toggle-visible" data-cat-id="${escapeHtml(c.id)}" title="${c.is_visible ? "Saytdan yashirish" : "Saytda ko‘rsatish"}" class="prd-icon-action"><i data-lucide="${c.is_visible ? "eye-off" : "globe"}" style="width:14px;height:14px;"></i></button>
                              <button type="button" data-cat-action="sub" data-cat-id="${escapeHtml(c.id)}" title="Ichki katalog qo‘shish" class="prd-icon-action"><i data-lucide="folder-plus" style="width:14px;height:14px;"></i></button>
                              <button type="button" data-cat-action="duplicate" data-cat-id="${escapeHtml(c.id)}" title="Nusxalash" class="prd-icon-action"><i data-lucide="copy" style="width:14px;height:14px;"></i></button>
                              <button type="button" data-cat-action="edit" data-cat-id="${escapeHtml(c.id)}" title="Tahrirlash" class="prd-icon-action"><i data-lucide="pencil" style="width:14px;height:14px;"></i></button>
                              <button type="button" data-cat-action="delete" data-cat-id="${escapeHtml(c.id)}" title="O‘chirish" class="prd-icon-action is-danger"><i data-lucide="trash-2" style="width:14px;height:14px;"></i></button>
                            </div>
                          </td>
                        </tr>`
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>`
            }
          </section>
        </div>
      `;
    }

    _renderPreviewBlock(catObj, device) {
      const widthMap = { desktop: "100%", tablet: "680px", mobile: "360px" };
      const sampleList =
        catObj.display_type === "banner" || catObj.display_type === "list"
          ? [catObj]
          : [catObj, { ...catObj, name: `${catObj.name || "Katalog"} 2`, slug: "sample-2" }, { ...catObj, name: `${catObj.name || "Katalog"} 3`, slug: "sample-3" }];

      const html = R()
        ? R().renderCategoryCollection(sampleList, {
            displayType: catObj.display_type,
            designConfig: catObj.design_config,
            device,
          })
        : `<div style="padding:16px;color:#b91c1c;">category-renderer.js ulanmagan!</div>`;

      return `
        <div style="background:#F6EFE3;padding:16px;border-radius:14px;display:flex;justify-content:center;overflow-x:auto;">
          <div style="width:${widthMap[device] || "100%"};max-width:100%;background:#fff;border:1px solid #DCCFBA;border-radius:12px;padding:12px;box-sizing:border-box;">
            ${html}
          </div>
        </div>
      `;
    }

    _renderFormView() {
      const { form, formTab, editingCategory, saving, uploading, uploadingBanner, previewDevice } = this.state;
      const isEdit = Boolean(editingCategory);
      const parents = this._getAvailableParentOptions();
      const d = form.design_config;

      const tabs = [
        ["basic", "1. Asosiy"],
        ["products", "2. Mahsulotlar"],
        ["placement", "3. Joylashuv"],
        ["design", "4. Dizayn"],
        ["preview", "5. Live Preview"],
      ];

      let bodyHtml = "";

      if (formTab === "basic") {
        bodyHtml = `
          <div class="prd-form-grid-2">
            <div class="prd-field">
              <label class="prd-label">Katalog nomi <span class="prd-req">*</span></label>
              <input data-bind="name" type="text" value="${escapeHtml(form.name)}" placeholder="Masalan: Sug‘orish tizimlari" class="prd-input" />
            </div>
            <div class="prd-field">
              <label class="prd-label">URL / Slug</label>
              <input data-bind="slug" type="text" value="${escapeHtml(form.slug)}" placeholder="avtomatik-yaratiladi" class="prd-input" />
            </div>
            <div class="prd-field">
              <label class="prd-label">Ota katalog (Ixtiyoriy)</label>
              <select data-bind="parent_id" class="prd-select">
                <option value="">— Asosiy katalog —</option>
                ${parents
                  .map(
                    (o) =>
                      `<option value="${escapeHtml(o.id)}" ${String(form.parent_id) === String(o.id) ? "selected" : ""}>${
                        o.parent_name ? `${escapeHtml(o.parent_name)} → ` : ""
                      }${escapeHtml(o.name)}</option>`
                  )
                  .join("")}
              </select>
            </div>
            <div class="prd-field">
              <label class="prd-label">Belgi (Icon — masalan: fa-droplet yoki 🌱)</label>
              <input data-bind="icon" type="text" value="${escapeHtml(form.icon)}" placeholder="🌱 yoki fa-seedling" class="prd-input" />
            </div>
            <div class="prd-field">
              <label class="prd-label">Tartib raqami</label>
              <input data-bind="sort_order" type="number" value="${escapeHtml(form.sort_order)}" class="prd-input" />
            </div>
            <div class="prd-field" style="justify-content:center;gap:10px;display:flex;flex-direction:column;">
              <label class="prd-check-label"><input data-bind="is_active" type="checkbox" ${form.is_active ? "checked" : ""} /> <span>Faol holatda</span></label>
              <label class="prd-check-label"><input data-bind="is_visible" type="checkbox" ${form.is_visible ? "checked" : ""} /> <span>Saytda ko‘rsatish</span></label>
            </div>
          </div>

          <div class="prd-field" style="margin-top:14px;">
            <label class="prd-label">Tavsif</label>
            <textarea data-bind="description" class="prd-textarea" placeholder="Katalog haqida qisqacha...">${escapeHtml(form.description)}</textarea>
          </div>

          <div class="prd-form-grid-2" style="margin-top:14px;">
            <div class="prd-field">
              <label class="prd-label">Katalog rasmi</label>
              <div class="prd-image-box">
                ${form.image_url ? `<img src="${escapeHtml(form.image_url)}" class="prd-main-preview" />` : `<div class="prd-main-preview" style="display:flex;align-items:center;justify-content:center;color:#A39A97;font-size:12px;">Rasm yo‘q</div>`}
                <div style="flex:1;display:flex;flex-direction:column;gap:8px;">
                  <label class="prd-btn prd-btn-primary" style="cursor:pointer;width:fit-content;">
                    <span>${uploading ? "Yuklanmoqda..." : "Rasm yuklash"}</span>
                    <input id="catImageFileInput" type="file" accept="image/jpeg,image/png,image/webp" hidden ${uploading ? "disabled" : ""} />
                  </label>
                  <input data-bind="image_url" type="text" value="${escapeHtml(form.image_url)}" placeholder="https://..." class="prd-input" />
                </div>
              </div>
            </div>
            <div class="prd-field">
              <label class="prd-label">Banner rasmi (Banner dizayni uchun)</label>
              <div class="prd-image-box">
                ${form.banner_url ? `<img src="${escapeHtml(form.banner_url)}" class="prd-main-preview" />` : `<div class="prd-main-preview" style="display:flex;align-items:center;justify-content:center;color:#A39A97;font-size:12px;">Banner yo‘q</div>`}
                <div style="flex:1;display:flex;flex-direction:column;gap:8px;">
                  <label class="prd-btn" style="cursor:pointer;width:fit-content;">
                    <span>${uploadingBanner ? "Yuklanmoqda..." : "Banner yuklash"}</span>
                    <input id="catBannerFileInput" type="file" accept="image/jpeg,image/png,image/webp" hidden ${uploadingBanner ? "disabled" : ""} />
                  </label>
                  <input data-bind="banner_url" type="text" value="${escapeHtml(form.banner_url)}" placeholder="https://..." class="prd-input" />
                </div>
              </div>
            </div>
          </div>
        `;
      } else if (formTab === "products") {
        const q = this.state.productSearch.trim().toLowerCase();
        const filtered = (this.state.productsPool || []).filter(
          (p) => !q || String(p.name || "").toLowerCase().includes(q)
        );
        bodyHtml = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px;">
            <input id="catProdSearch" type="search" value="${escapeHtml(this.state.productSearch)}" placeholder="Mahsulot qidirish..." class="prd-input" style="max-width:340px;" />
            <span class="prd-count-pill">Tanlangan: ${this.state.selectedProductIds.length} ta</span>
          </div>
          ${
            !this.state.productsLoaded
              ? `<div style="padding:24px;text-align:center;color:#746767;">Mahsulotlar yuklanmoqda...</div>`
              : `<div style="max-height:360px;overflow-y:auto;border:1px solid #EADFCD;border-radius:12px;">
                  ${filtered
                    .map((p) => {
                      const pid = String(p.id);
                      const checked = this.state.selectedProductIds.includes(pid);
                      return `
                        <label style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-bottom:1px solid #F6EFE3;cursor:pointer;">
                          <input type="checkbox" data-prod-check="${escapeHtml(pid)}" ${checked ? "checked" : ""} />
                          <span style="font-weight:700;font-size:13px;color:#402022;flex:1;">${escapeHtml(p.name)}</span>
                          <span style="font-size:12px;color:#746767;">${escapeHtml(p.category || "—")}</span>
                        </label>`;
                    })
                    .join("")}
                </div>`
          }
        `;
      } else if (formTab === "placement") {
        bodyHtml = `
          <div class="prd-field">
            <label class="prd-label">Saytdagi joylashuvlar (bir nechta tanlash mumkin)</label>
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px;margin-top:6px;">
              ${PLACEMENT_OPTIONS.map(([key, label]) => {
                const checked = form.placements.includes(key);
                return `
                  <label class="prd-check-label" style="padding:10px 12px;border:1px solid ${checked ? "#FF6800" : "#EADFCD"};background:${checked ? "#FFF1DE" : "#fff"};border-radius:10px;">
                    <input type="checkbox" data-placement="${key}" ${checked ? "checked" : ""} />
                    <span>${label}</span>
                  </label>`;
              }).join("")}
            </div>
          </div>

          <div class="prd-form-grid-2" style="margin-top:16px;">
            <div class="prd-field">
              <label class="prd-label">Ko‘rsatiladigan mahsulotlar limiti</label>
              <input data-bind="products_limit" type="number" min="1" max="200" value="${escapeHtml(form.products_limit)}" class="prd-input" />
            </div>
            <div class="prd-field">
              <label class="prd-label">Qurilmalarda ko‘rinishi</label>
              <div style="display:flex;gap:14px;padding-top:8px;">
                <label class="prd-check-label"><input type="checkbox" data-device="desktop" ${form.device_visibility.desktop ? "checked" : ""} /> Desktop</label>
                <label class="prd-check-label"><input type="checkbox" data-device="tablet" ${form.device_visibility.tablet ? "checked" : ""} /> Tablet</label>
                <label class="prd-check-label"><input type="checkbox" data-device="mobile" ${form.device_visibility.mobile ? "checked" : ""} /> Mobile</label>
              </div>
            </div>
            <div class="prd-field">
              <label class="prd-label">Ko‘rsatishni boshlash sanasi (ixtiyoriy)</label>
              <input data-bind="start_date" type="datetime-local" value="${escapeHtml(form.start_date)}" class="prd-input" />
            </div>
            <div class="prd-field">
              <label class="prd-label">Ko‘rsatishni tugatish sanasi (ixtiyoriy)</label>
              <input data-bind="end_date" type="datetime-local" value="${escapeHtml(form.end_date)}" class="prd-input" />
            </div>
          </div>
        `;
      } else if (formTab === "design") {
        bodyHtml = `
          <div class="prd-form-grid-2">
            <div class="prd-field">
              <label class="prd-label">Dizayn turi (Display type)</label>
              <select data-bind="display_type" class="prd-select">
                ${DISPLAY_OPTIONS.map(([k, l]) => `<option value="${k}" ${form.display_type === k ? "selected" : ""}>${l}</option>`).join("")}
              </select>
            </div>
            <div class="prd-field">
              <label class="prd-label">Kartochka o‘lchami</label>
              <select data-design="card_size" class="prd-select">
                <option value="sm" ${d.card_size === "sm" ? "selected" : ""}>Kichik (sm)</option>
                <option value="md" ${d.card_size === "md" ? "selected" : ""}>O‘rta (md)</option>
                <option value="lg" ${d.card_size === "lg" ? "selected" : ""}>Katta (lg)</option>
              </select>
            </div>
            <div class="prd-field">
              <label class="prd-label">Kartochka shakli</label>
              <select data-design="card_shape" class="prd-select">
                <option value="rounded" ${d.card_shape === "rounded" ? "selected" : ""}>Yumaloq (rounded)</option>
                <option value="square" ${d.card_shape === "square" ? "selected" : ""}>To‘rtburchak (square)</option>
                <option value="pill" ${d.card_shape === "pill" ? "selected" : ""}>Kapsula (pill)</option>
              </select>
            </div>
            <div class="prd-field">
              <label class="prd-label">Burchak radiusi (px)</label>
              <input data-design="border_radius" type="number" min="0" max="32" value="${escapeHtml(d.border_radius)}" class="prd-input" />
            </div>
            <div class="prd-field">
              <label class="prd-label">Rasm joylashuvi</label>
              <select data-design="image_position" class="prd-select">
                <option value="top" ${d.image_position === "top" ? "selected" : ""}>Tepada</option>
                <option value="left" ${d.image_position === "left" ? "selected" : ""}>Chapda</option>
                <option value="background" ${d.image_position === "background" ? "selected" : ""}>Fon sifatida</option>
                <option value="none" ${d.image_position === "none" ? "selected" : ""}>Rasmsiz</option>
              </select>
            </div>
            <div class="prd-field">
              <label class="prd-label">Rasm balandligi (px)</label>
              <input data-design="image_height" type="number" min="60" max="360" value="${escapeHtml(d.image_height)}" class="prd-input" />
            </div>
            <div class="prd-field">
              <label class="prd-label">Sarlavha joylashuvi</label>
              <select data-design="title_position" class="prd-select">
                <option value="bottom" ${d.title_position === "bottom" ? "selected" : ""}>Pastda</option>
                <option value="top" ${d.title_position === "top" ? "selected" : ""}>Tepada</option>
                <option value="hidden" ${d.title_position === "hidden" ? "selected" : ""}>Yashirin</option>
              </select>
            </div>
            <div class="prd-field">
              <label class="prd-label">Matn o‘lchami (px)</label>
              <input data-design="text_size" type="number" min="11" max="28" value="${escapeHtml(d.text_size)}" class="prd-input" />
            </div>
            <div class="prd-field">
              <label class="prd-label">Blok fon rangi</label>
              <input data-design="section_bg" type="color" value="${escapeHtml(d.section_bg)}" class="prd-input" style="height:40px;padding:4px;" />
            </div>
            <div class="prd-field">
              <label class="prd-label">Kartochka fon rangi</label>
              <input data-design="card_bg" type="color" value="${escapeHtml(d.card_bg)}" class="prd-input" style="height:40px;padding:4px;" />
            </div>
            <div class="prd-field">
              <label class="prd-label">Elementlar oralig‘i (gap px)</label>
              <input data-design="gap" type="number" min="4" max="40" value="${escapeHtml(d.gap)}" class="prd-input" />
            </div>
            <div class="prd-field">
              <label class="prd-label">Bir qatorda ustunlar (D / T / M)</label>
              <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;">
                <input data-design="cols_desktop" type="number" min="1" max="6" value="${escapeHtml(d.cols_desktop)}" class="prd-input" title="Desktop" />
                <input data-design="cols_tablet" type="number" min="1" max="4" value="${escapeHtml(d.cols_tablet)}" class="prd-input" title="Tablet" />
                <input data-design="cols_mobile" type="number" min="1" max="3" value="${escapeHtml(d.cols_mobile)}" class="prd-input" title="Mobile" />
              </div>
            </div>
          </div>
        `;
      } else if (formTab === "preview") {
        bodyHtml = `
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
            <div style="font-size:13px;font-weight:700;color:#5A3E3F;">Haqiqiy sayt renderer bilan jonli ko‘rinish</div>
            <div style="display:flex;gap:6px;">
              ${["desktop", "tablet", "mobile"]
                .map(
                  (dev) =>
                    `<button type="button" data-preview-device="${dev}" class="prd-btn ${
                      previewDevice === dev ? "prd-btn-primary" : ""
                    }">${dev === "desktop" ? "Desktop" : dev === "tablet" ? "Tablet" : "Mobile"}</button>`
                )
                .join("")}
            </div>
          </div>
          ${this._renderPreviewBlock({ ...form, products_count: this.state.selectedProductIds.length || editingCategory?.products_count || 12 }, previewDevice)}
        `;
      }

      return `
        <div class="prd-wrap">
          <section class="prd-card">
            <div class="prd-header">
              <div>
                <h2 class="prd-title">${isEdit ? `Tahrirlash: ${escapeHtml(form.name)}` : "Yangi katalog yaratish"}</h2>
                <p class="prd-subtitle">Joylashuv, dizayn va Live Preview sozlamalari to‘g‘ridan-to‘g‘ri sayt bilan sinxronlanadi.</p>
              </div>
              <button id="catBackBtn" type="button" class="prd-btn">← Ro‘yxatga qaytish</button>
            </div>

            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:14px;border-bottom:1px solid #EADFCD;padding-bottom:10px;">
              ${tabs
                .map(
                  ([key, label]) =>
                    `<button type="button" data-form-tab="${key}" class="prd-btn ${formTab === key ? "prd-btn-primary" : ""}">${label}</button>`
                )
                .join("")}
            </div>
          </section>

          ${this.state.error ? `<div class="prd-alert prd-alert-error">${escapeHtml(this.state.error)}</div>` : ""}

          <section class="prd-card">
            ${bodyHtml}

            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-top:20px;padding-top:14px;border-top:1px solid #EADFCD;">
              <button id="catCancelBtn" type="button" class="prd-btn">Bekor qilish</button>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button id="catSaveDraftBtn" type="button" class="prd-btn" ${saving ? "disabled" : ""}>Qoralama saqlash (Draft)</button>
                <button id="catPublishBtn" type="button" class="prd-btn prd-btn-primary" ${saving ? "disabled" : ""}>
                  ${saving ? "Saqlanmoqda..." : "Saqlash va nashr qilish"}
                </button>
              </div>
            </div>
          </section>
        </div>
      `;
    }

    _renderModals() {
      let html = "";
      if (this.state.deleteDialog) {
        const dlg = this.state.deleteDialog;
        html += `
          <div class="prd-modal-backdrop">
            <div class="prd-modal">
              <h3 style="margin:0 0 8px;font-size:17px;font-weight:800;color:#b91c1c;">O‘chirishni tasdiqlang</h3>
              <p style="margin:0 0 18px;font-size:13px;color:#746767;line-height:1.5;">
                <strong>${escapeHtml(dlg.category.name)}</strong><br/>${escapeHtml(dlg.message)}
              </p>
              <div style="display:flex;justify-content:flex-end;gap:8px;">
                <button id="catDelCancelBtn" type="button" class="prd-btn">Bekor qilish</button>
                <button id="catDelConfirmBtn" type="button" class="prd-btn prd-btn-danger">Ha, o‘chirish</button>
              </div>
            </div>
          </div>`;
      }

      if (this.state.previewModalCat) {
        const c = this.state.previewModalCat;
        html += `
          <div class="prd-modal-backdrop">
            <div class="prd-modal" style="max-width:760px;width:94%;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
                <h3 style="margin:0;font-size:16px;font-weight:800;">Ko‘rinish: ${escapeHtml(c.name)}</h3>
                <button id="catPrevCloseBtn" type="button" class="prd-btn">Yopish</button>
              </div>
              ${this._renderPreviewBlock(c, "desktop")}
            </div>
          </div>`;
      }
      return html;
    }

    render() {
      if (!this.container) return;
      this.container.innerHTML =
        (this.state.mode === "form" ? this._renderFormView() : this._renderListView()) +
        this._renderModals();
      this._bindEvents();
      if (global.lucide && typeof global.lucide.createIcons === "function") {
        global.lucide.createIcons({ root: this.container });
      }
    }

    _bindEvents() {
      const root = this.container;

      root.querySelector("#catOpenCreateBtn")?.addEventListener("click", () => this.openCreateForm());
      root.querySelector("#catBackBtn")?.addEventListener("click", () => this.backToList());
      root.querySelector("#catCancelBtn")?.addEventListener("click", () => this.backToList());
      root.querySelector("#catSaveDraftBtn")?.addEventListener("click", () => this.handleSubmit("draft"));
      root.querySelector("#catPublishBtn")?.addEventListener("click", () => this.handleSubmit("published"));

      root.querySelector("#catSearchInput")?.addEventListener("input", (e) => {
        this.state.filters.q = e.target.value;
        clearTimeout(this._searchTimer);
        this._searchTimer = setTimeout(() => this.loadCategories(), 300);
      });
      root.querySelector("#catParentFilter")?.addEventListener("change", (e) => {
        this.state.filters.parent = e.target.value;
        this.loadCategories();
      });
      root.querySelector("#catPlacementFilter")?.addEventListener("change", (e) => {
        this.state.filters.placement = e.target.value;
        this.loadCategories();
      });
      root.querySelector("#catStatusFilter")?.addEventListener("change", (e) => {
        this.state.filters.status = e.target.value;
        this.loadCategories();
      });
      root.querySelector("#catResetFilterBtn")?.addEventListener("click", () => {
        this.state.filters = { q: "", status: "all", parent: "all", placement: "all" };
        this.loadCategories();
      });

      root.querySelectorAll("[data-cat-action]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const action = btn.getAttribute("data-cat-action");
          const id = btn.getAttribute("data-cat-id");
          const cat = this.state.items.find((x) => String(x.id) === String(id));
          if (!cat) return;

          if (action === "edit") this.openEditForm(cat);
          else if (action === "sub") this.openCreateForm(cat.id);
          else if (action === "duplicate") this.handleDuplicate(cat);
          else if (action === "preview") {
            this.state.previewModalCat = cat;
            this.render();
          } else if (action === "toggle-visible") {
            this.handleQuickPatch(
              cat,
              { is_visible: !cat.is_visible },
              cat.is_visible ? "Katalog saytdan yashirildi." : "Katalog saytda qayta ko‘rsatildi."
            );
          } else if (action === "order-up") {
            this.handleQuickPatch(cat, { sort_order: Number(cat.sort_order || 0) - 1 }, "Tartib yangilandi.");
          } else if (action === "order-down") {
            this.handleQuickPatch(cat, { sort_order: Number(cat.sort_order || 0) + 1 }, "Tartib yangilandi.");
          } else if (action === "delete") {
            if (cat.products_count > 0 || cat.children_count > 0) {
              this.state.deleteDialog = {
                category: cat,
                message: `Ushbu katalogda ${cat.products_count} ta mahsulot va ${cat.children_count} ta ichki katalog bor. O‘chirilsa mahsulotlar saqlanib qoladi.`,
              };
              this.render();
            } else {
              this.handleDeleteRequest(cat, true);
            }
          }
        });
      });

      root.querySelectorAll("[data-form-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const tab = btn.getAttribute("data-form-tab");
          this.state.formTab = tab;
          if (tab === "products") this.ensureProductsLoaded();
          this.render();
        });
      });

      root.querySelectorAll("[data-preview-device]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.state.previewDevice = btn.getAttribute("data-preview-device");
          this.render();
        });
      });

      root.querySelectorAll("[data-bind]").forEach((el) => {
        const key = el.getAttribute("data-bind");
        const ev = el.type === "checkbox" || el.tagName === "SELECT" ? "change" : "input";
        el.addEventListener(ev, (e) => {
          if (el.type === "checkbox") {
            this.state.form[key] = e.target.checked;
          } else {
            this.state.form[key] = e.target.value;
            if (key === "name" && !this.state.slugTouched) {
              this.state.form.slug = global.BogbonAdmin.categoriesService.slugify(e.target.value);
              const slugEl = root.querySelector('[data-bind="slug"]');
              if (slugEl) slugEl.value = this.state.form.slug;
            }
            if (key === "slug") this.state.slugTouched = true;
          }
        });
      });

      root.querySelectorAll("[data-design]").forEach((el) => {
        const key = el.getAttribute("data-design");
        const ev = el.tagName === "SELECT" || el.type === "color" ? "change" : "input";
        el.addEventListener(ev, (e) => {
          this.state.form.design_config[key] =
            el.type === "number" ? Number(e.target.value) : e.target.value;
        });
      });

      root.querySelectorAll("[data-placement]").forEach((el) => {
        el.addEventListener("change", (e) => {
          const key = el.getAttribute("data-placement");
          const set = new Set(this.state.form.placements);
          if (e.target.checked) set.add(key);
          else set.delete(key);
          this.state.form.placements = Array.from(set);
          this.render();
        });
      });

      root.querySelectorAll("[data-device]").forEach((el) => {
        el.addEventListener("change", (e) => {
          const key = el.getAttribute("data-device");
          this.state.form.device_visibility[key] = e.target.checked;
        });
      });

      root.querySelector("#catProdSearch")?.addEventListener("input", (e) => {
        this.state.productSearch = e.target.value;
        this.render();
      });

      root.querySelectorAll("[data-prod-check]").forEach((el) => {
        el.addEventListener("change", (e) => {
          const pid = el.getAttribute("data-prod-check");
          const set = new Set(this.state.selectedProductIds);
          if (e.target.checked) set.add(pid);
          else set.delete(pid);
          this.state.selectedProductIds = Array.from(set);
        });
      });

      root.querySelector("#catImageFileInput")?.addEventListener("change", (e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        this.handleImageUpload(file, "image_url");
      });

      root.querySelector("#catBannerFileInput")?.addEventListener("change", (e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        this.handleImageUpload(file, "banner_url");
      });

      root.querySelector("#catDelCancelBtn")?.addEventListener("click", () => {
        this.state.deleteDialog = null;
        this.render();
      });
      root.querySelector("#catDelConfirmBtn")?.addEventListener("click", () => {
        if (this.state.deleteDialog?.category) {
          this.handleDeleteRequest(this.state.deleteDialog.category, true);
        }
      });
      root.querySelector("#catPrevCloseBtn")?.addEventListener("click", () => {
        this.state.previewModalCat = null;
        this.render();
      });
    }
  }

  global.BogbonAdmin.pages.CategoriesPage = CategoriesPage;
})(window);
