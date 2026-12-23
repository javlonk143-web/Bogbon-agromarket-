(function (global) {
  "use strict";

  global.BogbonAdmin = global.BogbonAdmin || {};
  global.BogbonAdmin.pages = global.BogbonAdmin.pages || {};

  const DEFAULT_CATEGORIES = [
    "O'g'itlar — Mineral o‘g‘itlar",
    "O'g'itlar — Mikroo‘g‘itlar",
    "O'g'itlar — Suyuq o‘g‘itlar",
    "O'simlik himoya vositalari",
    "Elita urug‘lar va duragaylar",
    "Sug‘orish va issiqxona jihozlari",
  ];

  const UNITS = ["dona", "kg", "litr", "qop", "metr", "o‘ram", "ml", "gr", "kg / L"];

  function escapeHtml(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatPrice(val) {
    if (val === null || val === undefined || val === "") return "—";
    return `${Number(val).toLocaleString("uz-UZ")} so‘m`;
  }

  function resolveProductBucket(formData = {}) {
    const raw = String(
      formData.storage_bucket ||
        formData.bucket ||
        formData.category_slug ||
        formData.category ||
        ""
    ).toLowerCase();

    if (raw.includes("pvc")) return "pvc";
    if (raw.includes("yomgir") || raw.includes("dojk") || raw.includes("yomg")) {
      return "yomgirlatib sugorish";
    }
    if (raw.includes("irrig") || raw.includes("sugor") || raw.includes("sug‘or")) {
      return "irrigetion system";
    }
    return "product-images";
  }

  function getStatusMeta(state) {
    switch (state) {
      case "active":
        return { label: "Faol", cls: "prd-badge-active" };
      case "inactive":
        return { label: "Faolsiz", cls: "prd-badge-inactive" };
      case "out_of_stock":
        return { label: "Tugagan", cls: "prd-badge-out" };
      case "archived":
        return { label: "Arxivlangan", cls: "prd-badge-archived" };
      default:
        return { label: "Faol", cls: "prd-badge-active" };
    }
  }

  class ProductsPage {
    constructor(options = {}) {
      this.container = options.container;
      this.state = {
        mode: "list",
        editingProduct: null,
        previewProduct: null,
        confirmDialog: null,
        loading: true,
        saving: false,
        uploadingImage: false,
        error: null,
        notice: null,
        items: [],
        categories: [...DEFAULT_CATEGORIES],
        summary: { totalAll: 0, totalFiltered: 0 },
        pagination: { page: 1, pageSize: 12, totalItems: 0, totalPages: 1 },
        filters: {
          q: "",
          category: "all",
          minPrice: "",
          maxPrice: "",
          stockState: "all",
          status: "all",
          sort: "created_desc",
          page: 1,
          pageSize: 12,
        },
        formData: this._emptyForm(),
      };
      this._searchTimer = null;
    }

    _emptyForm() {
      return {
        name: "",
        category: DEFAULT_CATEGORIES[0],
        short_description: "",
        description: "",
        brand: "",
        sku: "",
        price: "",
        discount_price: "",
        purchase_price: "",
        image_url: "",
        gallery_images: [],
        stock_quantity: 10,
        min_stock: 5,
        unit: "dona",
        status: "active",
        is_featured: false,
        is_new: false,
        seo_title: "",
        seo_description: "",
      };
    }

    _formFromProduct(product) {
      return {
        name: product.name || "",
        category: product.category || DEFAULT_CATEGORIES[0],
        short_description: product.short_description || product.active_ingredient || "",
        description: product.description || "",
        brand: product.brand || "",
        sku: product.sku || "",
        price: product.price ?? "",
        discount_price: product.discount_price ?? "",
        purchase_price: product.purchase_price ?? "",
        image_url: product.image_url || "",
        gallery_images: Array.isArray(product.gallery_images) ? [...product.gallery_images] : [],
        stock_quantity: typeof product.stock_quantity === "number" ? product.stock_quantity : 0,
        min_stock: typeof product.min_stock === "number" ? product.min_stock : 5,
        unit: product.unit || "dona",
        status: product.status || "active",
        is_featured: Boolean(product.is_featured),
        is_new: Boolean(product.is_new),
        seo_title: product.seo_title || "",
        seo_description: product.seo_description || "",
      };
    }

    async mount() {
      await this.loadProducts();
    }

    async loadProducts() {
      this.state.loading = true;
      this.state.error = null;
      this.render();

      const res = await global.BogbonAdmin.productsService.listProducts(this.state.filters);

      this.state.loading = false;
      if (!res.ok) {
        this.state.error = res.error;
      } else {
        this.state.items = res.data.items || [];
        this.state.summary = res.data.summary || { totalAll: 0, totalFiltered: 0 };
        this.state.pagination = res.data.pagination || this.state.pagination;
        this.state.categories = Array.from(
          new Set([...DEFAULT_CATEGORIES, ...(res.data.categories || [])])
        );
      }
      this.render();
    }

    openCreateForm() {
      this.state.mode = "form";
      this.state.editingProduct = null;
      this.state.error = null;
      this.state.notice = null;
      this.state.formData = this._emptyForm();
      this.render();
    }

    openEditForm(product) {
      this.state.mode = "form";
      this.state.editingProduct = product;
      this.state.error = null;
      this.state.notice = null;
      this.state.formData = this._formFromProduct(product);
      this.render();
    }

    backToList() {
      this.state.mode = "list";
      this.state.editingProduct = null;
      this.state.error = null;
      this.render();
    }

    _syncFormInputsToState() {
      const root = this.container;
      if (!root) return;
      const getVal = (id) => root.querySelector(`#${id}`)?.value ?? "";
      const getCheck = (id) => Boolean(root.querySelector(`#${id}`)?.checked);

      this.state.formData = {
        ...this.state.formData,
        name: getVal("prdName"),
        category: getVal("prdCategory"),
        short_description: getVal("prdShortDesc"),
        description: getVal("prdFullDesc"),
        brand: getVal("prdBrand"),
        sku: getVal("prdSku"),
        price: getVal("prdPrice"),
        discount_price: getVal("prdDiscountPrice"),
        purchase_price: getVal("prdPurchasePrice"),
        image_url: getVal("prdImageUrl"),
        stock_quantity: Number(getVal("prdStockQty")),
        min_stock: Number(getVal("prdMinStock")),
        unit: getVal("prdUnit"),
        status: getVal("prdStatus"),
        is_featured: getCheck("prdIsFeatured"),
        is_new: getCheck("prdIsNew"),
        seo_title: getVal("prdSeoTitle"),
        seo_description: getVal("prdSeoDesc"),
      };
    }

    _computeChangedFields(original, current) {
      const diff = {};
      const keys = [
        "name",
        "category",
        "short_description",
        "description",
        "brand",
        "sku",
        "price",
        "discount_price",
        "purchase_price",
        "image_url",
        "gallery_images",
        "stock_quantity",
        "min_stock",
        "unit",
        "status",
        "is_featured",
        "is_new",
        "seo_title",
        "seo_description",
      ];

      keys.forEach((key) => {
        const prevVal = original[key];
        const nextVal = current[key];

        if (key === "gallery_images") {
          if (JSON.stringify(prevVal || []) !== JSON.stringify(nextVal || [])) {
            diff[key] = nextVal;
          }
          return;
        }

        const normPrev = prevVal === null || prevVal === undefined ? "" : String(prevVal);
        const normNext = nextVal === null || nextVal === undefined ? "" : String(nextVal);
        if (normPrev !== normNext) {
          diff[key] = nextVal === "" ? null : nextVal;
        }
      });

      return diff;
    }

    async handleFormSubmit(e) {
      e.preventDefault();
      this._syncFormInputsToState();

      const service = global.BogbonAdmin.productsService;
      const errors = service.validateProductForm(this.state.formData);
      if (errors.length > 0) {
        this.state.error = errors.join(" ");
        this.render();
        return;
      }

      this.state.saving = true;
      this.state.error = null;
      this.render();

      if (!this.state.editingProduct) {
        const payload = {
          ...this.state.formData,
          price: Number(this.state.formData.price),
          discount_price:
            this.state.formData.discount_price === ""
              ? null
              : Number(this.state.formData.discount_price),
          purchase_price:
            this.state.formData.purchase_price === ""
              ? null
              : Number(this.state.formData.purchase_price),
        };

        const res = await service.createProduct(payload);
        this.state.saving = false;

        if (!res.ok) {
          this.state.error = res.error;
          this.render();
          return;
        }

        this.state.mode = "list";
        this.state.notice = "Yangi mahsulot muvaffaqiyatli qo‘shildi.";
        await this.loadProducts();
      } else {
        const originalForm = this._formFromProduct(this.state.editingProduct);
        const diff = this._computeChangedFields(originalForm, this.state.formData);

        if (Object.keys(diff).length === 0) {
          this.state.saving = false;
          this.state.mode = "list";
          this.state.notice = "Hech qanday o‘zgarish kiritilmadi.";
          this.render();
          return;
        }

        if (diff.price !== undefined) diff.price = Number(diff.price);
        if (diff.discount_price !== undefined && diff.discount_price !== null) {
          diff.discount_price = Number(diff.discount_price);
        }
        if (diff.purchase_price !== undefined && diff.purchase_price !== null) {
          diff.purchase_price = Number(diff.purchase_price);
        }

        const res = await service.updateProduct(this.state.editingProduct.id, diff);

        this.state.saving = false;
        if (!res.ok) {
          this.state.error = res.error;
          this.render();
          return;
        }

        this.state.mode = "list";
        this.state.editingProduct = null;
        this.state.notice = "Mahsulot ma'lumotlari yangilandi.";
        await this.loadProducts();
      }
    }

    async handleMainImageUpload(file) {
      if (!file) return;
      this._syncFormInputsToState();
      this.state.uploadingImage = true;
      this.state.error = null;
      this.render();

      try {
        const bucket = resolveProductBucket(this.state.formData);
        const res = await global.BogbonAdmin.productsService.uploadProductImage(file, bucket);
        this.state.uploadingImage = false;
        if (!res.ok) {
          this.state.error = res.error;
        } else {
          this.state.formData.image_url = res.url;
        }
      } catch (err) {
        this.state.uploadingImage = false;
        this.state.error = err.message || "Rasmni yuklashda xatolik.";
      }
      this.render();
    }

    async handleGalleryUpload(files) {
      if (!files || files.length === 0) return;
      this._syncFormInputsToState();
      this.state.uploadingImage = true;
      this.state.error = null;
      this.render();

      const uploaded = [];
      try {
        const bucket = resolveProductBucket(this.state.formData);
        const remaining = Math.max(0, 5 - (this.state.formData.gallery_images?.length || 0));
        for (const file of Array.from(files).slice(0, remaining)) {
          const res = await global.BogbonAdmin.productsService.uploadProductImage(file, bucket);
          if (!res.ok) {
            this.state.error = res.error;
            this.state.uploadingImage = false;
            this.render();
            return;
          }
          uploaded.push(res.url);
        }
        this.state.formData.gallery_images = [
          ...(this.state.formData.gallery_images || []),
          ...uploaded,
        ].slice(0, 5);
      } catch (err) {
        this.state.error = err.message || "Qo‘shimcha rasmni yuklashda xatolik.";
      }
      this.state.uploadingImage = false;
      this.render();
    }

    async toggleProductActive(product) {
      const nextStatus = product.status === "active" ? "inactive" : "active";
      const res = await global.BogbonAdmin.productsService.updateProduct(product.id, {
        status: nextStatus,
      });

      if (!res.ok) {
        this.state.error = res.error;
        this.render();
        return;
      }

      this.state.notice =
        nextStatus === "active"
          ? "Mahsulot qayta faollashtirildi."
          : "Mahsulot vaqtincha faolsizlantirildi.";
      await this.loadProducts();
    }

    async confirmActionExecute() {
      const dialog = this.state.confirmDialog;
      if (!dialog) return;

      const { type, product } = dialog;
      this.state.confirmDialog = null;

      if (type === "archive") {
        const res = await global.BogbonAdmin.productsService.updateProduct(product.id, {
          status: "archived",
        });
        if (!res.ok) {
          this.state.error = res.error;
          this.render();
          return;
        }
        this.state.notice = "Mahsulot arxivga o‘tkazildi.";
        await this.loadProducts();
      } else if (type === "delete") {
        const res = await global.BogbonAdmin.productsService.deleteProduct(product.id);
        if (!res.ok) {
          this.state.error = res.error;
          this.render();
          return;
        }
        this.state.notice = res.data.message || "Mahsulot o‘chirildi.";
        await this.loadProducts();
      }
    }

    _renderListView() {
      const { items, categories, summary, pagination, filters, loading } = this.state;

      return `
        <div class="prd-wrap">
          <section class="prd-card">
            <div class="prd-header">
              <div>
                <div class="prd-title-row">
                  <h2 class="prd-title">Mahsulotlar</h2>
                  <span class="prd-count-pill">Jami: ${summary.totalAll} ta</span>
                </div>
                <p class="prd-subtitle">Bogbon Agromarket katalogi, narxlar va ombor qoldig‘i boshqaruvi</p>
              </div>

              <button id="prdOpenCreateBtn" type="button" class="prd-btn prd-btn-primary">
                <i data-lucide="plus" style="width:16px;height:16px;"></i>
                <span>Yangi mahsulot</span>
              </button>
            </div>

            <div class="prd-filters-grid">
              <input
                id="prdSearchInput"
                type="search"
                value="${escapeHtml(filters.q)}"
                placeholder="Mahsulot nomi, SKU yoki brend..."
                class="prd-input"
              />

              <select id="prdFilterCategory" aria-label="Kategoriya" class="prd-select">
                <option value="all" ${filters.category === "all" ? "selected" : ""}>Barcha kategoriyalar</option>
                ${categories
                  .map(
                    (cat) =>
                      `<option value="${escapeHtml(cat)}" ${
                        filters.category === cat ? "selected" : ""
                      }>${escapeHtml(cat)}</option>`
                  )
                  .join("")}
              </select>

              <input
                id="prdFilterMinPrice"
                type="number"
                min="0"
                value="${escapeHtml(filters.minPrice)}"
                placeholder="Min narx"
                class="prd-input"
              />

              <input
                id="prdFilterMaxPrice"
                type="number"
                min="0"
                value="${escapeHtml(filters.maxPrice)}"
                placeholder="Max narx"
                class="prd-input"
              />

              <select id="prdFilterStock" aria-label="Ombor holati" class="prd-select">
                <option value="all" ${filters.stockState === "all" ? "selected" : ""}>Ombor: Barchasi</option>
                <option value="in_stock" ${filters.stockState === "in_stock" ? "selected" : ""}>Omborda bor</option>
                <option value="low_stock" ${filters.stockState === "low_stock" ? "selected" : ""}>Kam qolgan</option>
                <option value="out_of_stock" ${filters.stockState === "out_of_stock" ? "selected" : ""}>Tugagan</option>
              </select>

              <select id="prdFilterStatus" aria-label="Faollik holati" class="prd-select">
                <option value="all" ${filters.status === "all" ? "selected" : ""}>Holat: Barchasi</option>
                <option value="active" ${filters.status === "active" ? "selected" : ""}>Faol</option>
                <option value="inactive" ${filters.status === "inactive" ? "selected" : ""}>Faolsiz</option>
                <option value="out_of_stock" ${filters.status === "out_of_stock" ? "selected" : ""}>Tugagan</option>
                <option value="archived" ${filters.status === "archived" ? "selected" : ""}>Arxivlangan</option>
              </select>

              <select id="prdSortSelect" aria-label="Saralash" class="prd-select">
                <option value="created_desc" ${filters.sort === "created_desc" ? "selected" : ""}>Yangi qo‘shilganlar</option>
                <option value="created_asc" ${filters.sort === "created_asc" ? "selected" : ""}>Eski qo‘shilganlar</option>
                <option value="price_asc" ${filters.sort === "price_asc" ? "selected" : ""}>Narx: arzondan</option>
                <option value="price_desc" ${filters.sort === "price_desc" ? "selected" : ""}>Narx: qimmatdan</option>
                <option value="name_asc" ${filters.sort === "name_asc" ? "selected" : ""}>Nom: A–Z</option>
              </select>

              <button id="prdResetFiltersBtn" type="button" class="prd-btn" title="Filtrlarni tozalash">
                <i data-lucide="rotate-ccw" style="width:15px;height:15px;"></i>
              </button>
            </div>
          </section>

          ${
            this.state.error
              ? `<div class="prd-alert prd-alert-error" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">
                   <span>${escapeHtml(this.state.error)}</span>
                   <button id="prdOpenAuthBtn" type="button" class="prd-btn prd-btn-primary">Administrator sifatida kirish</button>
                 </div>`
              : ""
          }
          ${this.state.notice ? `<div class="prd-alert prd-alert-success">${escapeHtml(this.state.notice)}</div>` : ""}

          <section class="prd-card">
            ${
              loading
                ? `<div style="padding:36px;text-align:center;color:#64748b;font-weight:700;">Mahsulotlar yuklanmoqda...</div>`
                : items.length === 0
                ? `<div style="padding:36px;text-align:center;color:#64748b;">
                     <strong style="display:block;color:#0f172a;margin-bottom:4px;">Mahsulotlar topilmadi</strong>
                     Tanlangan filter bo‘yicha mos mahsulot mavjud emas.
                   </div>`
                : `
              <div class="prd-table-wrap">
                <table class="prd-table">
                  <thead>
                    <tr>
                      <th>Rasm</th>
                      <th>Mahsulot nomi</th>
                      <th>SKU / Kod</th>
                      <th>Kategoriya</th>
                      <th>Narxi</th>
                      <th>Chegirmali narx</th>
                      <th>Omborda</th>
                      <th>Holati</th>
                      <th>Amal</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${items
                      .map((p) => {
                        const st = getStatusMeta(p.computed_state);
                        const stockLabel =
                          p.stock_quantity !== null
                            ? `${p.stock_quantity} ${escapeHtml(p.unit || "dona")}`
                            : p.in_stock === false
                            ? "0"
                            : "Mavjud";

                        return `
                        <tr>
                          <td>
                            ${
                              p.image_url
                                ? `<img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.name)}" class="prd-thumb" />`
                                : `<span class="prd-thumb-placeholder"><i data-lucide="image" style="width:18px;height:18px;"></i></span>`
                            }
                          </td>
                          <td class="prd-name-cell">
                            <div class="prd-name-title">${escapeHtml(p.name)}</div>
                            ${p.brand ? `<div class="prd-name-sub">${escapeHtml(p.brand)}</div>` : ""}
                          </td>
                          <td>${p.sku ? `<code>${escapeHtml(p.sku)}</code>` : "—"}</td>
                          <td>${escapeHtml(p.category || "—")}</td>
                          <td><strong>${formatPrice(p.price)}</strong></td>
                          <td>${
                            p.discount_price !== null && p.discount_price !== undefined
                              ? `<span style="color:#16834a;font-weight:700;">${formatPrice(p.discount_price)}</span>`
                              : "—"
                          }</td>
                          <td>${stockLabel}</td>
                          <td><span class="prd-badge ${st.cls}">${st.label}</span></td>
                          <td>
                            <div class="prd-actions-cell">
                              <button type="button" data-prd-action="view" data-prd-id="${escapeHtml(p.id)}" title="Ko‘rish" class="prd-icon-action">
                                <i data-lucide="eye" style="width:15px;height:15px;"></i>
                              </button>
                              <button type="button" data-prd-action="edit" data-prd-id="${escapeHtml(p.id)}" title="Tahrirlash" class="prd-icon-action">
                                <i data-lucide="pencil" style="width:15px;height:15px;"></i>
                              </button>
                              <button type="button" data-prd-action="toggle" data-prd-id="${escapeHtml(p.id)}" title="${
                                p.status === "active" ? "Faolsizlantirish" : "Faollashtirish"
                              }" class="prd-icon-action">
                                <i data-lucide="${p.status === "active" ? "eye-off" : "check-circle"}" style="width:15px;height:15px;"></i>
                              </button>
                              <button type="button" data-prd-action="archive" data-prd-id="${escapeHtml(p.id)}" title="Arxivlash" class="prd-icon-action">
                                <i data-lucide="archive" style="width:15px;height:15px;"></i>
                              </button>
                              <button type="button" data-prd-action="delete" data-prd-id="${escapeHtml(p.id)}" title="O‘chirish" class="prd-icon-action is-danger">
                                <i data-lucide="trash-2" style="width:15px;height:15px;"></i>
                              </button>
                            </div>
                          </td>
                        </tr>
                      `;
                      })
                      .join("")}
                  </tbody>
                </table>
              </div>

              <div class="prd-pagination">
                <div>
                  Ko‘rsatilmoqda: <strong>${items.length}</strong> / Jami topilgan: <strong>${pagination.totalItems}</strong> ta (Sahifa ${pagination.page} / ${pagination.totalPages})
                </div>
                <div class="prd-page-controls">
                  <button id="prdPrevPageBtn" type="button" class="prd-btn" ${pagination.page <= 1 ? "disabled" : ""}>
                    Oldingi
                  </button>
                  <button id="prdNextPageBtn" type="button" class="prd-btn" ${
                    pagination.page >= pagination.totalPages ? "disabled" : ""
                  }>
                    Keyingi
                  </button>
                </div>
              </div>
              `
            }
          </section>
        </div>
      `;
    }

    _renderFormView() {
      const { editingProduct, formData, categories, saving, uploadingImage } = this.state;
      const isEdit = Boolean(editingProduct);

      return `
        <div class="prd-wrap">
          <section class="prd-card">
            <div class="prd-header">
              <div>
                <h2 class="prd-title">${isEdit ? "Mahsulotni tahrirlash" : "Yangi mahsulot qo‘shish"}</h2>
                <p class="prd-subtitle">Majburiy maydonlar (<span class="prd-req">*</span>) bilan belgilangan. Barcha narxlar UZS valyutasida kiritiladi.</p>
              </div>
              <button id="prdBackToListBtn" type="button" class="prd-btn">
                <i data-lucide="arrow-left" style="width:16px;height:16px;"></i>
                <span>Ro‘yxatga qaytish</span>
              </button>
            </div>
          </section>

          ${this.state.error ? `<div class="prd-alert prd-alert-error">${escapeHtml(this.state.error)}</div>` : ""}

          <form id="prdProductForm" class="prd-form-sections">
            <section class="prd-card">
              <h3 class="prd-section-title">A. Asosiy ma'lumotlar</h3>
              <div class="prd-form-grid-2">
                <div class="prd-field">
                  <label class="prd-label" for="prdName">Mahsulot nomi <span class="prd-req">*</span></label>
                  <input id="prdName" type="text" required value="${escapeHtml(formData.name)}" placeholder="Masalan: Karbamid (Mochevina N-46%)" class="prd-input" />
                </div>

                <div class="prd-field">
                  <label class="prd-label" for="prdCategory">Kategoriya <span class="prd-req">*</span></label>
                  <input id="prdCategory" list="prdCategoryOptions" required value="${escapeHtml(formData.category)}" placeholder="Kategoriyani tanlang yoki yozing" class="prd-input" />
                  <datalist id="prdCategoryOptions">
                    ${categories.map((c) => `<option value="${escapeHtml(c)}"></option>`).join("")}
                  </datalist>
                </div>

                <div class="prd-field">
                  <label class="prd-label" for="prdBrand">Ishlab chiqaruvchi / Brend</label>
                  <input id="prdBrand" type="text" value="${escapeHtml(formData.brand)}" placeholder="Masalan: Syngenta, Navoiyazot" class="prd-input" />
                </div>

                <div class="prd-field">
                  <label class="prd-label" for="prdSku">Mahsulot kodi (SKU)</label>
                  <input id="prdSku" type="text" value="${escapeHtml(formData.sku)}" placeholder="Masalan: BGB-FRT-001" class="prd-input" />
                </div>
              </div>

              <div class="prd-field" style="margin-top:14px;">
                <label class="prd-label" for="prdShortDesc">Qisqa tavsif / Ta'sir etuvchi modda</label>
                <input id="prdShortDesc" type="text" value="${escapeHtml(formData.short_description)}" placeholder="Qisqacha tarkibi yoki qo‘llash maqsadi" class="prd-input" />
              </div>

              <div class="prd-field" style="margin-top:14px;">
                <label class="prd-label" for="prdFullDesc">To‘liq tavsif va qo‘llash yo‘riqnomasi</label>
                <textarea id="prdFullDesc" class="prd-textarea" placeholder="Ekinlar, sarf me'yori va agronomik xususiyatlar...">${escapeHtml(
                  formData.description
                )}</textarea>
              </div>
            </section>

            <section class="prd-card">
              <h3 class="prd-section-title">B. Narxlar (Valyuta: UZS)</h3>
              <div class="prd-form-grid-3">
                <div class="prd-field">
                  <label class="prd-label" for="prdPrice">Asosiy narx (UZS) <span class="prd-req">*</span></label>
                  <input id="prdPrice" type="number" min="0" step="100" required value="${escapeHtml(formData.price)}" placeholder="0" class="prd-input" />
                </div>

                <div class="prd-field">
                  <label class="prd-label" for="prdDiscountPrice">Chegirmali narx (UZS)</label>
                  <input id="prdDiscountPrice" type="number" min="0" step="100" value="${escapeHtml(formData.discount_price)}" placeholder="Ixtiyoriy" class="prd-input" />
                  <span class="prd-hint">Asosiy narxdan katta bo‘lmasligi kerak.</span>
                </div>

                <div class="prd-field">
                  <label class="prd-label" for="prdPurchasePrice">Xarid narxi (Faqat admin uchun)</label>
                  <input id="prdPurchasePrice" type="number" min="0" step="100" value="${escapeHtml(formData.purchase_price)}" placeholder="Tannarx (saytda ko‘rinmaydi)" class="prd-input" />
                </div>
              </div>
            </section>

            <section class="prd-card">
              <h3 class="prd-section-title">C. Mahsulot rasmlari</h3>
              <div class="prd-image-box">
                ${
                  formData.image_url
                    ? `<img src="${escapeHtml(formData.image_url)}" alt="Asosiy rasm" class="prd-main-preview" />`
                    : `<div class="prd-main-preview" style="display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:12px;">Rasm yo‘q</div>`
                }
                <div style="flex:1;min-width:220px;display:flex;flex-direction:column;gap:8px;">
                  <label class="prd-label">Asosiy mahsulot rasmi (JPG, PNG, WebP — max 5 MB)</label>
                  <div style="display:flex;flex-wrap:wrap;gap:8px;">
                    <label class="prd-btn prd-btn-primary" style="cursor:pointer;">
                      <i data-lucide="upload" style="width:15px;height:15px;"></i>
                      <span>${uploadingImage ? "Yuklanmoqda..." : "Rasm yuklash"}</span>
                      <input id="prdMainImageFile" type="file" accept="image/jpeg,image/png,image/webp" hidden ${uploadingImage ? "disabled" : ""} />
                    </label>
                    ${
                      formData.image_url
                        ? `<button id="prdRemoveMainImgBtn" type="button" class="prd-btn prd-btn-danger">O‘chirish</button>`
                        : ""
                    }
                  </div>
                  <input id="prdImageUrl" type="text" value="${escapeHtml(formData.image_url)}" placeholder="Yoki rasm havolasi (https://...)" class="prd-input" />
                </div>
              </div>

              <div class="prd-field" style="margin-top:14px;">
                <label class="prd-label">Qo‘shimcha rasmlar (galereya)</label>
                <div style="display:flex;align-items:center;gap:10px;">
                  <label class="prd-btn" style="cursor:pointer;">
                    <i data-lucide="images" style="width:15px;height:15px;"></i>
                    <span>Qo‘shimcha rasmlar tanlash</span>
                    <input id="prdGalleryFiles" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden ${uploadingImage ? "disabled" : ""} />
                  </label>
                  <span class="prd-hint">Bir vaqtda 5 tagacha rasm yuklash mumkin.</span>
                </div>
                ${
                  formData.gallery_images.length > 0
                    ? `<div class="prd-gallery-grid">
                        ${formData.gallery_images
                          .map(
                            (url, idx) => `
                            <div class="prd-gallery-item">
                              <img src="${escapeHtml(url)}" alt="Galereya ${idx + 1}" />
                              <button type="button" data-remove-gallery="${idx}" class="prd-gallery-remove" title="O‘chirish">&times;</button>
                            </div>
                          `
                          )
                          .join("")}
                      </div>`
                    : ""
                }
              </div>
            </section>

            <section class="prd-card">
              <h3 class="prd-section-title">D. Ombor va o‘lchov birligi</h3>
              <div class="prd-form-grid-3">
                <div class="prd-field">
                  <label class="prd-label" for="prdStockQty">Mavjud miqdor <span class="prd-req">*</span></label>
                  <input id="prdStockQty" type="number" min="0" step="1" required value="${escapeHtml(formData.stock_quantity)}" class="prd-input" />
                </div>

                <div class="prd-field">
                  <label class="prd-label" for="prdMinStock">Minimal zaxira ogohlantirishi <span class="prd-req">*</span></label>
                  <input id="prdMinStock" type="number" min="0" step="1" required value="${escapeHtml(formData.min_stock)}" class="prd-input" />
                </div>

                <div class="prd-field">
                  <label class="prd-label" for="prdUnit">O‘lchov birligi <span class="prd-req">*</span></label>
                  <select id="prdUnit" class="prd-select">
                    ${UNITS.map(
                      (u) =>
                        `<option value="${escapeHtml(u)}" ${
                          formData.unit === u ? "selected" : ""
                        }>${escapeHtml(u)}</option>`
                    ).join("")}
                  </select>
                </div>
              </div>
            </section>

            <section class="prd-card">
              <h3 class="prd-section-title">E. Saytda ko‘rinishi va SEO</h3>
              <p class="prd-hint">Tavsiya va Yangi bo‘limlari belgilarga qarab, Aksiyalar bo‘limi esa chegirmali narx asosida Supabase’dan avtomatik yangilanadi.</p>
              <div class="prd-form-grid-2">
                <div class="prd-field">
                  <label class="prd-label" for="prdStatus">Saytga chiqarish holati</label>
                  <select id="prdStatus" class="prd-select">
                    <option value="active" ${formData.status === "active" ? "selected" : ""}>Faol (Saytda ko‘rinadi)</option>
                    <option value="inactive" ${formData.status === "inactive" ? "selected" : ""}>Faolsiz (Vaqtincha yashirilgan)</option>
                    <option value="archived" ${formData.status === "archived" ? "selected" : ""}>Arxivlangan</option>
                  </select>
                </div>

                <div class="prd-field" style="justify-content:flex-end;">
                  <div class="prd-checks-row" style="padding-bottom:8px;">
                    <label class="prd-check-label">
                      <input id="prdIsFeatured" type="checkbox" ${formData.is_featured ? "checked" : ""} />
                      <span>Tavsiya etilgan mahsulot</span>
                    </label>
                    <label class="prd-check-label">
                      <input id="prdIsNew" type="checkbox" ${formData.is_new ? "checked" : ""} />
                      <span>Yangi mahsulot belgisi</span>
                    </label>
                  </div>
                </div>

                <div class="prd-field">
                  <label class="prd-label" for="prdSeoTitle">SEO sarlavhasi</label>
                  <input id="prdSeoTitle" type="text" value="${escapeHtml(formData.seo_title)}" placeholder="Google qidiruv sarlavhasi" class="prd-input" />
                </div>

                <div class="prd-field">
                  <label class="prd-label" for="prdSeoDesc">SEO tavsifi</label>
                  <input id="prdSeoDesc" type="text" value="${escapeHtml(formData.seo_description)}" placeholder="Qidiruv tizimlari uchun qisqa tavsif" class="prd-input" />
                </div>
              </div>

              <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:20px;padding-top:16px;border-top:1px solid #f1f5f9;">
                <button id="prdCancelFormBtn" type="button" class="prd-btn">Bekor qilish</button>
                <button type="submit" class="prd-btn prd-btn-primary" ${saving || uploadingImage ? "disabled" : ""}>
                  <i data-lucide="save" style="width:16px;height:16px;"></i>
                  <span>${saving ? "Saqlanmoqda..." : isEdit ? "O‘zgarishlarni saqlash" : "Mahsulotni saqlash"}</span>
                </button>
              </div>
            </section>
          </form>
        </div>
      `;
    }

    _renderModals() {
      const { previewProduct, confirmDialog } = this.state;
      let html = "";

      if (previewProduct) {
        const st = getStatusMeta(previewProduct.computed_state);
        html += `
          <div class="prd-modal-backdrop" id="prdPreviewBackdrop">
            <div class="prd-modal" style="max-width:600px;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
                <h3 style="margin:0;font-size:17px;font-weight:800;">${escapeHtml(previewProduct.name)}</h3>
                <button id="prdClosePreviewBtn" type="button" class="prd-icon-action">&times;</button>
              </div>
              <div style="display:flex;gap:14px;flex-wrap:wrap;margin-bottom:14px;">
                ${
                  previewProduct.image_url
                    ? `<img src="${escapeHtml(previewProduct.image_url)}" alt="" style="width:110px;height:110px;border-radius:12px;object-fit:cover;border:1px solid #e2e8f0;" />`
                    : ""
                }
                <div style="flex:1;min-width:220px;font-size:13px;line-height:1.6;">
                  <div><strong>Kategoriya:</strong> ${escapeHtml(previewProduct.category || "—")}</div>
                  <div><strong>SKU:</strong> ${escapeHtml(previewProduct.sku || "—")}</div>
                  <div><strong>Asosiy narx:</strong> ${formatPrice(previewProduct.price)}</div>
                  <div><strong>Chegirmali narx:</strong> ${formatPrice(previewProduct.discount_price)}</div>
                  <div><strong>Xarid narxi (Admin):</strong> ${formatPrice(previewProduct.purchase_price)}</div>
                  <div><strong>Ombor:</strong> ${
                    previewProduct.stock_quantity !== null
                      ? `${previewProduct.stock_quantity} ${escapeHtml(previewProduct.unit || "dona")}`
                      : "Mavjud"
                  } • <span class="prd-badge ${st.cls}">${st.label}</span></div>
                </div>
              </div>
              <p style="margin:0;font-size:13px;color:#475569;line-height:1.5;">
                ${escapeHtml(previewProduct.description || previewProduct.short_description || "Tavsif kiritilmagan.")}
              </p>
            </div>
          </div>
        `;
      }

      if (confirmDialog) {
        const isDelete = confirmDialog.type === "delete";
        html += `
          <div class="prd-modal-backdrop" id="prdConfirmBackdrop">
            <div class="prd-modal">
              <h3 style="margin:0 0 8px;font-size:17px;font-weight:800;">
                ${isDelete ? "Mahsulotni o‘chirishni tasdiqlang" : "Mahsulotni arxivlashni tasdiqlang"}
              </h3>
              <p style="margin:0 0 18px;font-size:13px;color:#475569;line-height:1.5;">
                <strong>${escapeHtml(confirmDialog.product.name)}</strong> mahsulotini
                ${
                  isDelete
                    ? "o‘chirmoqchimisiz? Agar mahsulot avvalgi buyurtmalarda qatnashgan bo‘lsa, tizim uni xavfsiz ravishda arxivga o‘tkazadi."
                    : "arxivlamoqchimisiz? Arxivlangan mahsulot sayt katalogida ko‘rinmaydi."
                }
              </p>
              <div style="display:flex;justify-content:flex-end;gap:8px;">
                <button id="prdConfirmCancelBtn" type="button" class="prd-btn">Bekor qilish</button>
                <button id="prdConfirmOkBtn" type="button" class="prd-btn ${
                  isDelete ? "prd-btn-danger" : "prd-btn-primary"
                }">
                  ${isDelete ? "Ha, o‘chirish" : "Ha, arxivlash"}
                </button>
              </div>
            </div>
          </div>
        `;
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

      root.querySelector("#prdOpenCreateBtn")?.addEventListener("click", () => {
        this.openCreateForm();
      });

      root.querySelector("#prdOpenAuthBtn")?.addEventListener("click", () => {
        if (global.BogbonAdmin.auth) {
          global.BogbonAdmin.auth.openLoginModal(() => this.loadProducts());
        }
      });

      const searchInput = root.querySelector("#prdSearchInput");
      if (searchInput) {
        searchInput.addEventListener("input", (e) => {
          this.state.filters.q = e.target.value;
          this.state.filters.page = 1;
          clearTimeout(this._searchTimer);
          this._searchTimer = setTimeout(() => this.loadProducts(), 320);
        });
      }

      const bindFilter = (id, key) => {
        root.querySelector(`#${id}`)?.addEventListener("change", (e) => {
          this.state.filters[key] = e.target.value;
          this.state.filters.page = 1;
          this.loadProducts();
        });
      };

      bindFilter("prdFilterCategory", "category");
      bindFilter("prdFilterMinPrice", "minPrice");
      bindFilter("prdFilterMaxPrice", "maxPrice");
      bindFilter("prdFilterStock", "stockState");
      bindFilter("prdFilterStatus", "status");
      bindFilter("prdSortSelect", "sort");

      root.querySelector("#prdResetFiltersBtn")?.addEventListener("click", () => {
        this.state.filters = {
          q: "",
          category: "all",
          minPrice: "",
          maxPrice: "",
          stockState: "all",
          status: "all",
          sort: "created_desc",
          page: 1,
          pageSize: 12,
        };
        this.loadProducts();
      });

      root.querySelector("#prdPrevPageBtn")?.addEventListener("click", () => {
        if (this.state.filters.page > 1) {
          this.state.filters.page -= 1;
          this.loadProducts();
        }
      });

      root.querySelector("#prdNextPageBtn")?.addEventListener("click", () => {
        if (this.state.filters.page < this.state.pagination.totalPages) {
          this.state.filters.page += 1;
          this.loadProducts();
        }
      });

      root.querySelectorAll("[data-prd-action]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const action = btn.getAttribute("data-prd-action");
          const id = btn.getAttribute("data-prd-id");
          const product = this.state.items.find((x) => String(x.id) === String(id));
          if (!product) return;

          if (action === "view") {
            this.state.previewProduct = product;
            this.render();
          } else if (action === "edit") {
            this.openEditForm(product);
          } else if (action === "toggle") {
            this.toggleProductActive(product);
          } else if (action === "archive" || action === "delete") {
            this.state.confirmDialog = { type: action, product };
            this.render();
          }
        });
      });

      root.querySelector("#prdBackToListBtn")?.addEventListener("click", () => this.backToList());
      root.querySelector("#prdCancelFormBtn")?.addEventListener("click", () => this.backToList());

      root.querySelector("#prdProductForm")?.addEventListener("submit", (e) => {
        this.handleFormSubmit(e);
      });

      root.querySelector("#prdMainImageFile")?.addEventListener("change", (e) => {
        const file = e.target.files && e.target.files[0];
        e.target.value = "";
        this.handleMainImageUpload(file);
      });

      root.querySelector("#prdRemoveMainImgBtn")?.addEventListener("click", () => {
        this._syncFormInputsToState();
        this.state.formData.image_url = "";
        this.render();
      });

      root.querySelector("#prdGalleryFiles")?.addEventListener("change", (e) => {
        const files = e.target.files;
        e.target.value = "";
        this.handleGalleryUpload(files);
      });

      root.querySelectorAll("[data-remove-gallery]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this._syncFormInputsToState();
          const idx = Number(btn.getAttribute("data-remove-gallery"));
          this.state.formData.gallery_images.splice(idx, 1);
          this.render();
        });
      });

      root.querySelector("#prdClosePreviewBtn")?.addEventListener("click", () => {
        this.state.previewProduct = null;
        this.render();
      });

      root.querySelector("#prdConfirmCancelBtn")?.addEventListener("click", () => {
        this.state.confirmDialog = null;
        this.render();
      });

      root.querySelector("#prdConfirmOkBtn")?.addEventListener("click", () => {
        this.confirmActionExecute();
      });
    }
  }

  global.BogbonAdmin.pages.ProductsPage = ProductsPage;
})(window);
