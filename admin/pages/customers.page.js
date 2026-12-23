(function (global) {
  "use strict";

  global.BogbonAdmin = global.BogbonAdmin || {};
  global.BogbonAdmin.pages = global.BogbonAdmin.pages || {};

  const ORDER_STATUS_LABELS = {
    new: "Yangi",
    confirmed: "Tasdiqlangan",
    processing: "Tayyorlanmoqda",
    shipped: "Yo‘lda",
    delivered: "Yetkazib berildi",
    cancelled: "Bekor qilindi",
  };

  function escapeHtml(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatMoney(val) {
    return `${Number(val || 0).toLocaleString("ru-RU")} so‘m`;
  }

  function formatDate(iso, withTime = false) {
    if (!iso) return "—";
    try {
      const opts = { year: "numeric", month: "2-digit", day: "2-digit" };
      if (withTime) {
        opts.hour = "2-digit";
        opts.minute = "2-digit";
      }
      return new Date(iso).toLocaleString("uz-UZ", opts);
    } catch (_) {
      return "—";
    }
  }

  function renderAvatar(c) {
    if (c.avatar_url) {
      return `<img src="${escapeHtml(c.avatar_url)}" alt="" style="width:36px;height:36px;border-radius:999px;object-fit:cover;border:1px solid #EADFCD;" />`;
    }
    const initials = String(c.full_name || "M")
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0].toUpperCase())
      .join("");
    return `<span style="width:36px;height:36px;border-radius:999px;background:#E6F4EA;color:#00774A;border:1px solid #B9E4C5;display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:12.5px;">${escapeHtml(
      initials || "M"
    )}</span>`;
  }

  function renderTypeBadges(isCustomer, isFarmer) {
    const badges = [];
    if (isFarmer) {
      badges.push(
        `<span style="display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:999px;font-size:11.5px;font-weight:700;background:#E6F4EA;color:#00774A;border:1px solid #B9E4C5;">Fermer</span>`
      );
    }
    if (isCustomer || badges.length === 0) {
      badges.push(
        `<span style="display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:999px;font-size:11.5px;font-weight:700;background:#E3F4F6;color:#004762;border:1px solid #B6E4E5;">Oddiy xaridor</span>`
      );
    }
    return `<div style="display:flex;flex-wrap:wrap;gap:4px;">${badges.join("")}</div>`;
  }

  function renderStatusBadge(status) {
    if (status === "blocked") {
      return `<span style="display:inline-flex;align-items:center;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700;background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;">Bloklangan</span>`;
    }
    return `<span style="display:inline-flex;align-items:center;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700;background:#E6F4EA;color:#144835;border:1px solid #88D49E;">Faol</span>`;
  }

  class CustomersPage {
    constructor(options = {}) {
      this.container = options.container;
      this.navigate = options.navigate;
      this.state = {
        loading: true,
        detailLoading: false,
        actionBusy: false,
        error: null,
        notice: null,
        detailError: null,
        items: [],
        regions: [],
        stats: { total: 0, regular_customers: 0, farmers: 0, active: 0, blocked: 0 },
        pagination: { page: 1, pageSize: 12, totalItems: 0, totalPages: 1 },
        filters: {
          q: "",
          type: "all",
          status: "all",
          region: "all",
          page: 1,
          pageSize: 12,
        },
        selectedDetail: null,
        blockModal: null, // { customerId, fullName, targetStatus }
      };
      this._searchTimer = null;
    }

    async mount() {
      await this.loadCustomers();
    }

    async loadCustomers() {
      this.state.loading = true;
      this.state.error = null;
      this.render();

      const res = await global.BogbonAdmin.customersService.listCustomers(this.state.filters);
      this.state.loading = false;

      if (!res.ok) {
        this.state.error = res.error;
      } else {
        this.state.items = res.data.items || [];
        this.state.stats = res.data.stats || this.state.stats;
        this.state.regions = res.data.regions || [];
        this.state.pagination = res.data.pagination || this.state.pagination;
      }
      this.render();
    }

    async openProfileDrawer(customerId) {
      this.state.detailLoading = true;
      this.state.detailError = null;
      this.state.selectedDetail = { customer: { id: customerId } };
      this.render();

      const res = await global.BogbonAdmin.customersService.getCustomerDetails(customerId);
      this.state.detailLoading = false;

      if (!res.ok) {
        this.state.detailError = res.error;
      } else {
        this.state.selectedDetail = res.data;
      }
      this.render();
    }

    closeProfileDrawer() {
      this.state.selectedDetail = null;
      this.state.detailError = null;
      this.render();
    }

    async handleSavePersonalInfo(customerId) {
      const root = this.container;
      const payload = {
        first_name: root.querySelector("#crmEditFirstName")?.value || "",
        last_name: root.querySelector("#crmEditLastName")?.value || "",
        phone: root.querySelector("#crmEditPhone")?.value || "",
        email: root.querySelector("#crmEditEmail")?.value || "",
        region: root.querySelector("#crmEditRegion")?.value || "",
        district: root.querySelector("#crmEditDistrict")?.value || "",
        address: root.querySelector("#crmEditAddress")?.value || "",
        is_customer: Boolean(root.querySelector("#crmRoleCustomer")?.checked),
        is_farmer: Boolean(root.querySelector("#crmRoleFarmer")?.checked),
      };

      this.state.actionBusy = true;
      this.state.detailError = null;
      this.render();

      const res = await global.BogbonAdmin.customersService.updateProfile(customerId, payload);
      this.state.actionBusy = false;

      if (!res.ok) {
        this.state.detailError = res.error;
        this.render();
        return;
      }

      this.state.notice = "Mijoz shaxsiy ma'lumotlari saqlandi.";
      await Promise.all([this.loadCustomers(), this.openProfileDrawer(customerId)]);
    }

    async handleSaveFarmerInfo(customerId) {
      const root = this.container;
      const payload = {
        farm_name: root.querySelector("#crmFarmName")?.value || "",
        land_area_ha: Number(root.querySelector("#crmFarmArea")?.value || 0),
        crop_types: root.querySelector("#crmFarmCrops")?.value || "",
        irrigation_type: root.querySelector("#crmFarmIrrigation")?.value || "",
      };

      this.state.actionBusy = true;
      this.state.detailError = null;
      this.render();

      const res = await global.BogbonAdmin.customersService.saveFarmerProfile(customerId, payload);
      this.state.actionBusy = false;

      if (!res.ok) {
        this.state.detailError = res.error;
        this.render();
        return;
      }

      this.state.notice = "Fermer xo‘jaligi ma'lumotlari saqlandi.";
      await Promise.all([this.loadCustomers(), this.openProfileDrawer(customerId)]);
    }

    async handleAddField(customerId) {
      const root = this.container;
      const field_name = root.querySelector("#crmNewFieldName")?.value.trim() || "";
      const area_ha = Number(root.querySelector("#crmNewFieldArea")?.value || 0);
      const crop_type = root.querySelector("#crmNewFieldCrop")?.value.trim() || "";
      const irrigation_type = root.querySelector("#crmNewFieldIrrig")?.value.trim() || "";

      if (!field_name) {
        this.state.detailError = "Dala nomini kiriting.";
        this.render();
        return;
      }

      this.state.actionBusy = true;
      this.state.detailError = null;
      this.render();

      const res = await global.BogbonAdmin.customersService.addField(customerId, {
        field_name,
        area_ha,
        crop_type,
        irrigation_type,
      });
      this.state.actionBusy = false;

      if (!res.ok) {
        this.state.detailError = res.error;
        this.render();
        return;
      }

      this.state.notice = "Yangi dala qo‘shildi.";
      await this.openProfileDrawer(customerId);
    }

    async handleAddAddress(customerId) {
      const root = this.container;
      const label = root.querySelector("#crmNewAddrLabel")?.value.trim() || "Yetkazib berish manzili";
      const address_line = root.querySelector("#crmNewAddrLine")?.value.trim() || "";

      if (!address_line) {
        this.state.detailError = "Manzilni kiriting.";
        this.render();
        return;
      }

      this.state.actionBusy = true;
      this.state.detailError = null;
      this.render();

      const res = await global.BogbonAdmin.customersService.addAddress(customerId, {
        label,
        address_line,
      });
      this.state.actionBusy = false;

      if (!res.ok) {
        this.state.detailError = res.error;
        this.render();
        return;
      }

      this.state.notice = "Yangi manzil qo‘shildi.";
      await this.openProfileDrawer(customerId);
    }

    async handleAddNote(customerId) {
      const note = this.container.querySelector("#crmNewNoteTextarea")?.value.trim() || "";
      if (!note) {
        this.state.detailError = "Izoh matnini kiriting.";
        this.render();
        return;
      }

      this.state.actionBusy = true;
      this.state.detailError = null;
      this.render();

      const res = await global.BogbonAdmin.customersService.addNote(customerId, note);
      this.state.actionBusy = false;

      if (!res.ok) {
        this.state.detailError = res.error;
        this.render();
        return;
      }

      this.state.notice = "Administrator izohi qo‘shildi.";
      await this.openProfileDrawer(customerId);
    }

    async handleConfirmBlockToggle() {
      const bm = this.state.blockModal;
      if (!bm) return;
      const reason = this.container.querySelector("#crmBlockReasonInput")?.value.trim() || "";
      if (bm.targetStatus === "blocked" && !reason) {
        alert("Bloklash sababini kiriting.");
        return;
      }

      this.state.actionBusy = true;
      this.state.detailError = null;
      this.state.blockModal = null;
      this.render();

      const res = await global.BogbonAdmin.customersService.toggleBlock(
        bm.customerId,
        bm.targetStatus,
        reason
      );
      this.state.actionBusy = false;

      if (!res.ok) {
        this.state.detailError = res.error;
        this.render();
        return;
      }

      this.state.notice =
        bm.targetStatus === "blocked"
          ? "Mijoz profili bloklandi (buyurtmalar tarixi saqlab qolindi)."
          : "Mijoz profili blokdan chiqarildi.";

      await Promise.all([
        this.loadCustomers(),
        this.state.selectedDetail ? this.openProfileDrawer(bm.customerId) : Promise.resolve(),
      ]);
    }

    _renderStatCards() {
      const { stats, filters } = this.state;
      const cards = [
        {
          id: "all",
          label: "Jami mijozlar",
          count: stats.total,
          accent: "#402022",
          active: filters.type === "all" && filters.status === "all",
        },
        {
          id: "customer",
          label: "Oddiy xaridorlar",
          count: stats.regular_customers,
          accent: "#004762",
          active: filters.type === "customer",
        },
        {
          id: "farmer",
          label: "Fermerlar",
          count: stats.farmers,
          accent: "#00774A",
          active: filters.type === "farmer",
        },
        {
          id: "active",
          label: "Faol mijozlar",
          count: stats.active,
          accent: "#144835",
          active: filters.status === "active",
        },
      ];

      return `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;margin-bottom:14px;">
          ${cards
            .map(
              (c) => `
              <button
                type="button"
                data-crm-kpi="${c.id}"
                style="text-align:left;padding:15px 16px;border-radius:16px;background:#ffffff;border:1.5px solid ${
                  c.active ? "#FF6800" : "#EADFCD"
                };box-shadow:${
                c.active ? "0 4px 12px rgba(22,163,74,0.12)" : "none"
              };cursor:pointer;transition:all 0.15s ease;"
              >
                <div style="font-size:12.5px;font-weight:600;color:#746767;margin-bottom:6px;">${escapeHtml(c.label)}</div>
                <div style="font-size:24px;font-weight:800;color:${c.accent};line-height:1.1;">${c.count}</div>
              </button>
            `
            )
            .join("")}
        </div>
      `;
    }

    _renderProfileDrawer() {
      const d = this.state.selectedDetail;
      if (!d) return "";

      const {
        customer = {},
        roles = { is_customer: true, is_farmer: false },
        farmer_profile = null,
        fields = [],
        addresses = [],
        orders = [],
        purchase_summary = { total_orders: 0, completed_orders: 0, cancelled_orders: 0, total_spent: 0, last_order_date: null },
        favorites = [],
        notes = [],
      } = d;

      const isBlocked = customer.status === "blocked";

      return `
        <div class="prd-modal-backdrop" id="crmDrawerBackdrop" style="justify-content:flex-end;padding:0;">
          <div style="width:100%;max-width:740px;height:100vh;overflow-y:auto;background:#ffffff;padding:24px;box-shadow:-12px 0 36px rgba(64, 32, 34,0.16);display:flex;flex-direction:column;gap:16px;">
            <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #EADFCD;padding-bottom:14px;">
              <div style="display:flex;align-items:center;gap:12px;">
                ${renderAvatar(customer)}
                <div>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <h3 style="margin:0;font-size:18px;font-weight:800;color:#402022;">
                      ${escapeHtml(customer.full_name || "Mijoz profili")}
                    </h3>
                    <span class="prd-count-pill">${escapeHtml(customer.customer_code || "")}</span>
                    ${renderStatusBadge(customer.status)}
                  </div>
                  <div style="font-size:12px;color:#746767;margin-top:3px;">
                    Ro‘yxatdan o‘tgan: ${formatDate(customer.created_at, true)}
                  </div>
                </div>
              </div>
              <button id="crmCloseDrawerBtn" type="button" class="prd-btn">
                <i data-lucide="x" style="width:16px;height:16px;"></i>
                <span>Yopish</span>
              </button>
            </div>

            ${this.state.detailError ? `<div class="prd-alert prd-alert-error">${escapeHtml(this.state.detailError)}</div>` : ""}

            ${
              this.state.detailLoading
                ? `<div style="padding:48px;text-align:center;color:#746767;font-weight:700;">Mijoz profili yuklanmoqda...</div>`
                : `
              <!-- 3. JAMI XARIDLAR STATISTIKASI -->
              <section style="border:1px solid #EADFCD;border-radius:14px;padding:14px;background:#FBF7F0;">
                <h4 style="margin:0 0 10px;font-size:13.5px;font-weight:800;color:#402022;">3. Jami xaridlar ko‘rsatkichlari</h4>
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;">
                  <div style="background:#fff;padding:10px;border-radius:10px;border:1px solid #EADFCD;">
                    <div style="font-size:11px;color:#746767;">Jami buyurtmalar</div>
                    <div style="font-size:17px;font-weight:800;color:#402022;">${purchase_summary.total_orders} ta</div>
                  </div>
                  <div style="background:#fff;padding:10px;border-radius:10px;border:1px solid #EADFCD;">
                    <div style="font-size:11px;color:#746767;">Yakunlangan</div>
                    <div style="font-size:17px;font-weight:800;color:#00774A;">${purchase_summary.completed_orders} ta</div>
                  </div>
                  <div style="background:#fff;padding:10px;border-radius:10px;border:1px solid #EADFCD;">
                    <div style="font-size:11px;color:#746767;">Bekor qilingan</div>
                    <div style="font-size:17px;font-weight:800;color:#b91c1c;">${purchase_summary.cancelled_orders} ta</div>
                  </div>
                  <div style="background:#fff;padding:10px;border-radius:10px;border:1px solid #EADFCD;">
                    <div style="font-size:11px;color:#746767;">Jami xarid summasi</div>
                    <div style="font-size:15px;font-weight:800;color:#00774A;">${formatMoney(purchase_summary.total_spent)}</div>
                  </div>
                  <div style="background:#fff;padding:10px;border-radius:10px;border:1px solid #EADFCD;">
                    <div style="font-size:11px;color:#746767;">Oxirgi buyurtma</div>
                    <div style="font-size:12.5px;font-weight:700;color:#5A3E3F;">${formatDate(purchase_summary.last_order_date)}</div>
                  </div>
                </div>
              </section>

              <!-- 1. SHAXSIY MA'LUMOTLAR -->
              <section style="border:1px solid #EADFCD;border-radius:14px;padding:14px;">
                <h4 style="margin:0 0 10px;font-size:14px;font-weight:800;color:#402022;">1. Shaxsiy ma'lumotlar va mijoz turlari</h4>
                <div class="prd-form-grid-2">
                  <div class="prd-field">
                    <label class="prd-label">Ism</label>
                    <input id="crmEditFirstName" type="text" value="${escapeHtml(customer.first_name || "")}" class="prd-input" />
                  </div>
                  <div class="prd-field">
                    <label class="prd-label">Familiya</label>
                    <input id="crmEditLastName" type="text" value="${escapeHtml(customer.last_name || "")}" class="prd-input" />
                  </div>
                  <div class="prd-field">
                    <label class="prd-label">Telefon raqami</label>
                    <input id="crmEditPhone" type="text" value="${escapeHtml(customer.phone || "")}" class="prd-input" />
                  </div>
                  <div class="prd-field">
                    <label class="prd-label">Email</label>
                    <input id="crmEditEmail" type="email" value="${escapeHtml(customer.email || "")}" class="prd-input" />
                  </div>
                  <div class="prd-field">
                    <label class="prd-label">Viloyat</label>
                    <input id="crmEditRegion" type="text" value="${escapeHtml(customer.region || "")}" placeholder="Masalan: Samarqand" class="prd-input" />
                  </div>
                  <div class="prd-field">
                    <label class="prd-label">Tuman</label>
                    <input id="crmEditDistrict" type="text" value="${escapeHtml(customer.district || "")}" placeholder="Masalan: Jomboy" class="prd-input" />
                  </div>
                </div>
                <div class="prd-field" style="margin-top:8px;">
                  <label class="prd-label">Asosiy manzil</label>
                  <input id="crmEditAddress" type="text" value="${escapeHtml(customer.address || "")}" class="prd-input" />
                </div>
                <div style="display:flex;align-items:center;gap:18px;margin-top:10px;font-size:13px;">
                  <label style="display:inline-flex;align-items:center;gap:6px;font-weight:700;cursor:pointer;">
                    <input id="crmRoleCustomer" type="checkbox" ${roles.is_customer ? "checked" : ""} />
                    <span>Oddiy xaridor</span>
                  </label>
                  <label style="display:inline-flex;align-items:center;gap:6px;font-weight:700;cursor:pointer;">
                    <input id="crmRoleFarmer" type="checkbox" ${roles.is_farmer ? "checked" : ""} />
                    <span>Fermer xo‘jaligi</span>
                  </label>
                </div>
                <div style="margin-top:10px;display:flex;justify-content:flex-end;">
                  <button id="crmSavePersonalBtn" type="button" class="prd-btn prd-btn-primary" ${this.state.actionBusy ? "disabled" : ""}>
                    Shaxsiy ma'lumotlarni saqlash
                  </button>
                </div>
              </section>

              <!-- 6. FERMER BO'LSA, DALALAR VA EKINLAR -->
              <section style="border:1px solid #B9E4C5;border-radius:14px;padding:14px;background:#E6F4EA;">
                <h4 style="margin:0 0 10px;font-size:14px;font-weight:800;color:#144835;">
                  6. Fermer xo‘jaligi, dalalar va ekinlar
                </h4>
                <div class="prd-form-grid-2">
                  <div class="prd-field">
                    <label class="prd-label">Xo‘jalik nomi</label>
                    <input id="crmFarmName" type="text" value="${escapeHtml(farmer_profile?.farm_name || "")}" placeholder="Masalan: Bog‘bon fermer xo‘jaligi" class="prd-input" />
                  </div>
                  <div class="prd-field">
                    <label class="prd-label">Umumiy yer maydoni (gektar)</label>
                    <input id="crmFarmArea" type="number" step="0.01" min="0" value="${escapeHtml(farmer_profile?.land_area_ha ?? 0)}" class="prd-input" />
                  </div>
                  <div class="prd-field">
                    <label class="prd-label">Ekin turlari (vergul bilan)</label>
                    <input id="crmFarmCrops" type="text" value="${escapeHtml(
                      Array.isArray(farmer_profile?.crop_types) ? farmer_profile.crop_types.join(", ") : ""
                    )}" placeholder="Bug‘doy, Olxo‘ri, Pomidor..." class="prd-input" />
                  </div>
                  <div class="prd-field">
                    <label class="prd-label">Sug‘orish turi</label>
                    <input id="crmFarmIrrigation" type="text" value="${escapeHtml(farmer_profile?.irrigation_type || "")}" placeholder="Tomchilatib sug‘orish, Ariq..." class="prd-input" />
                  </div>
                </div>
                <div style="margin-top:10px;display:flex;justify-content:flex-end;">
                  <button id="crmSaveFarmerBtn" type="button" class="prd-btn prd-btn-primary" ${this.state.actionBusy ? "disabled" : ""}>
                    Fermer profilini saqlash
                  </button>
                </div>

                <div style="margin-top:14px;padding-top:12px;border-top:1px solid #B9E4C5;">
                  <div style="font-size:12.5px;font-weight:800;color:#144835;margin-bottom:8px;">Dalalar ro‘yxati (${fields.length} ta)</div>
                  ${
                    fields.length > 0
                      ? `<div class="prd-table-wrap" style="background:#fff;margin-bottom:10px;">
                          <table class="prd-table">
                            <thead>
                              <tr>
                                <th>Dala nomi</th>
                                <th>Maydoni</th>
                                <th>Ekin turi</th>
                                <th>Sug‘orish</th>
                              </tr>
                            </thead>
                            <tbody>
                              ${fields
                                .map(
                                  (f) => `
                                  <tr>
                                    <td><strong>${escapeHtml(f.field_name)}</strong></td>
                                    <td>${escapeHtml(f.area_ha)} ga</td>
                                    <td>${escapeHtml(f.crop_type || "—")}</td>
                                    <td>${escapeHtml(f.irrigation_type || "—")}</td>
                                  </tr>
                                `
                                )
                                .join("")}
                            </tbody>
                          </table>
                        </div>`
                      : `<div style="font-size:12.5px;color:#746767;margin-bottom:8px;">Hozircha dalalar kiritilmagan.</div>`
                  }
                  <div style="display:grid;grid-template-columns:1.5fr 0.8fr 1.2fr 1fr auto;gap:6px;">
                    <input id="crmNewFieldName" type="text" placeholder="Dala nomi" class="prd-input" />
                    <input id="crmNewFieldArea" type="number" step="0.1" min="0" placeholder="Ga" class="prd-input" />
                    <input id="crmNewFieldCrop" type="text" placeholder="Ekin turi" class="prd-input" />
                    <input id="crmNewFieldIrrig" type="text" placeholder="Sug‘orish" class="prd-input" />
                    <button id="crmAddFieldBtn" type="button" class="prd-btn prd-btn-primary" ${this.state.actionBusy ? "disabled" : ""}>+ Dala</button>
                  </div>
                </div>
              </section>

              <!-- 2. BUYURTMALAR TARIXI -->
              <section style="border:1px solid #EADFCD;border-radius:14px;padding:14px;">
                <h4 style="margin:0 0 10px;font-size:14px;font-weight:800;color:#402022;">2. Buyurtmalar tarixi (${orders.length} ta)</h4>
                ${
                  orders.length === 0
                    ? `<div style="font-size:13px;color:#746767;">Ushbu mijozda hali buyurtmalar mavjud emas.</div>`
                    : `<div class="prd-table-wrap">
                        <table class="prd-table">
                          <thead>
                            <tr>
                              <th>Buyurtma</th>
                              <th>Sana</th>
                              <th>Mahsulotlar</th>
                              <th>Summa</th>
                              <th>Holati</th>
                            </tr>
                          </thead>
                          <tbody>
                            ${orders
                              .map(
                                (o) => `
                                <tr>
                                  <td><strong>${escapeHtml(o.order_number)}</strong></td>
                                  <td>${formatDate(o.created_at, true)}</td>
                                  <td>${escapeHtml(
                                    (o.order_items || [])
                                      .map((it) => `${it.product_name || it.name} (${it.quantity || it.qty || 1})`)
                                      .join(", ") || "—"
                                  )}</td>
                                  <td><strong>${formatMoney(o.total_amount)}</strong></td>
                                  <td>${escapeHtml(ORDER_STATUS_LABELS[o.status] || o.status)}</td>
                                </tr>
                              `
                              )
                              .join("")}
                          </tbody>
                        </table>
                      </div>`
                }
              </section>

              <!-- 4. SEVIMLI MAHSULOTLAR VA 5. MANZILLAR -->
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
                <section style="border:1px solid #EADFCD;border-radius:14px;padding:14px;">
                  <h4 style="margin:0 0 10px;font-size:14px;font-weight:800;color:#402022;">4. Sevimli / ko‘p olingan mahsulotlar</h4>
                  ${
                    favorites.length === 0
                      ? `<div style="font-size:12.5px;color:#746767;">Ma'lumot topilmadi.</div>`
                      : `<div style="display:flex;flex-direction:column;gap:6px;">
                          ${favorites
                            .map(
                              (f) => `
                              <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 10px;background:#FBF7F0;border-radius:10px;font-size:12.5px;">
                                <strong>${escapeHtml(f.name)}</strong>
                                <span style="color:#00774A;font-weight:700;">${
                                  f.purchased_qty ? `${f.purchased_qty} ta olingan` : formatMoney(f.price)
                                }</span>
                              </div>
                            `
                            )
                            .join("")}
                        </div>`
                  }
                </section>

                <section style="border:1px solid #EADFCD;border-radius:14px;padding:14px;">
                  <h4 style="margin:0 0 10px;font-size:14px;font-weight:800;color:#402022;">5. Yetkazib berish manzillari</h4>
                  <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:8px;">
                    ${
                      addresses.length === 0
                        ? `<div style="font-size:12.5px;color:#746767;">Manzillar kiritilmagan.</div>`
                        : addresses
                            .map(
                              (a) => `
                              <div style="padding:7px 10px;background:#FBF7F0;border-radius:10px;font-size:12.5px;">
                                <div style="font-weight:700;color:#402022;">${escapeHtml(a.label || "Manzil")}</div>
                                <div style="color:#746767;">${escapeHtml(a.address_line)}</div>
                              </div>
                            `
                            )
                            .join("")
                    }
                  </div>
                  <div style="display:flex;flex-direction:column;gap:6px;">
                    <input id="crmNewAddrLabel" type="text" placeholder="Nomi (masalan: Dala ombori)" class="prd-input" />
                    <div style="display:flex;gap:6px;">
                      <input id="crmNewAddrLine" type="text" placeholder="To‘liq manzil..." class="prd-input" />
                      <button id="crmAddAddrBtn" type="button" class="prd-btn" ${this.state.actionBusy ? "disabled" : ""}>+</button>
                    </div>
                  </div>
                </section>
              </div>

              <!-- 7. ADMINISTRATOR IZOHLARI -->
              <section style="border:1px solid #EADFCD;border-radius:14px;padding:14px;">
                <h4 style="margin:0 0 10px;font-size:14px;font-weight:800;color:#402022;">7. Administrator izohlari</h4>
                <div style="display:flex;gap:8px;margin-bottom:10px;">
                  <textarea id="crmNewNoteTextarea" rows="2" placeholder="Mijoz bo‘yicha ichki CRM izohi yozing..." class="prd-textarea"></textarea>
                  <button id="crmAddNoteBtn" type="button" class="prd-btn prd-btn-primary" ${this.state.actionBusy ? "disabled" : ""}>
                    Saqlash
                  </button>
                </div>
                <div style="display:flex;flex-direction:column;gap:6px;">
                  ${
                    notes.length === 0
                      ? `<div style="font-size:12.5px;color:#746767;">Izohlar hali yo‘q.</div>`
                      : notes
                          .map(
                            (n) => `
                            <div style="padding:8px 10px;border-radius:10px;background:#FBF7F0;font-size:12.5px;">
                              <div style="color:#402022;">${escapeHtml(n.note)}</div>
                              <div style="font-size:11px;color:#746767;margin-top:3px;">
                                ${escapeHtml(n.created_by_email || "Admin")} • ${formatDate(n.created_at, true)}
                              </div>
                            </div>
                          `
                          )
                          .join("")
                  }
                </div>
              </section>

              <!-- 8. PROFIL HOLATI VA BLOKLASH -->
              <section style="border:1px solid ${isBlocked ? "#fecaca" : "#EADFCD"};border-radius:14px;padding:14px;background:${
                isBlocked ? "#fef2f2" : "#ffffff"
              };">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
                  <div>
                    <h4 style="margin:0 0 4px;font-size:14px;font-weight:800;color:#402022;">8. Profil holati</h4>
                    <div style="font-size:12.5px;color:#746767;">
                      ${
                        isBlocked
                          ? `Bloklangan (${formatDate(customer.blocked_at, true)}). Sabab: <strong>${escapeHtml(
                              customer.blocked_reason || "Ko‘rsatilmagan"
                            )}</strong>`
                          : "Profil faol holatda. Bloklanganda mijozning buyurtmalar tarixi o‘chirilmaydi."
                      }
                    </div>
                  </div>
                  <button
                    id="crmOpenBlockModalBtn"
                    type="button"
                    class="prd-btn ${isBlocked ? "prd-btn-primary" : "prd-btn-danger"}"
                    ${this.state.actionBusy ? "disabled" : ""}
                  >
                    ${isBlocked ? "Blokdan chiqarish" : "Mijozni bloklash"}
                  </button>
                </div>
              </section>
              `
            }
          </div>
        </div>
      `;
    }

    _renderBlockModal() {
      const bm = this.state.blockModal;
      if (!bm) return "";
      const isBlocking = bm.targetStatus === "blocked";

      return `
        <div class="prd-modal-backdrop" style="z-index:10060;">
          <div class="prd-modal">
            <h3 style="margin:0 0 8px;font-size:17px;font-weight:800;color:${isBlocking ? "#b91c1c" : "#00774A"};">
              ${isBlocking ? `Mijozni bloklash: ${escapeHtml(bm.fullName)}` : `Blokdan chiqarish: ${escapeHtml(bm.fullName)}`}
            </h3>
            <p style="margin:0 0 12px;font-size:13px;color:#746767;">
              ${
                isBlocking
                  ? "Bloklash sababini kiriting. Mijozning barcha buyurtmalari va tarixi tizimda saqlanib qoladi."
                  : "Profil yana faol holatga qaytariladi."
              }
            </p>
            <textarea id="crmBlockReasonInput" class="prd-textarea" placeholder="${
              isBlocking ? "Bloklash sababi (majburiy)..." : "Izoh (ixtiyoriy)..."
            }"></textarea>
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
              <button id="crmBlockCancelBtn" type="button" class="prd-btn">Bekor qilish</button>
              <button id="crmBlockConfirmBtn" type="button" class="prd-btn ${isBlocking ? "prd-btn-danger" : "prd-btn-primary"}">
                ${isBlocking ? "Tasdiqlash va bloklash" : "Blokdan chiqarish"}
              </button>
            </div>
          </div>
        </div>
      `;
    }

    render() {
      if (!this.container) return;
      const { items, filters, pagination, loading, regions } = this.state;

      this.container.innerHTML = `
        <div class="prd-wrap">
          ${this._renderStatCards()}

          <section class="prd-card">
            <div class="prd-header">
              <div>
                <div class="prd-title-row">
                  <h2 class="prd-title">Mijozlar va fermerlar boshqaruvi (CRM)</h2>
                  <span class="prd-count-pill">Topildi: ${pagination.totalItems} ta</span>
                </div>
                <p class="prd-subtitle">Oddiy xaridorlar va fermer xo‘jaliklari bazasi, xaridlar tarixi va profil nazorati</p>
              </div>
            </div>

            <div class="bg-filter-row" style="display:grid;grid-template-columns:2fr 1fr 1fr 1fr auto;gap:8px;margin-top:14px;">
              <input
                id="crmSearchInput"
                type="search"
                value="${escapeHtml(filters.q)}"
                placeholder="Ism, familiya, telefon yoki Mijoz ID (MJS-...)..."
                class="prd-input"
              />

              <select id="crmTypeFilter" class="prd-select">
                <option value="all" ${filters.type === "all" ? "selected" : ""}>Mijoz turi: Barchasi</option>
                <option value="customer" ${filters.type === "customer" ? "selected" : ""}>Oddiy xaridorlar</option>
                <option value="farmer" ${filters.type === "farmer" ? "selected" : ""}>Fermerlar</option>
              </select>

              <select id="crmStatusFilter" class="prd-select">
                <option value="all" ${filters.status === "all" ? "selected" : ""}>Holat: Barchasi</option>
                <option value="active" ${filters.status === "active" ? "selected" : ""}>Faol mijozlar</option>
                <option value="blocked" ${filters.status === "blocked" ? "selected" : ""}>Bloklangan mijozlar</option>
              </select>

              <select id="crmRegionFilter" class="prd-select">
                <option value="all" ${filters.region === "all" ? "selected" : ""}>Hudud: Barchasi</option>
                ${regions
                  .map(
                    (r) =>
                      `<option value="${escapeHtml(r)}" ${filters.region === r ? "selected" : ""}>${escapeHtml(r)}</option>`
                  )
                  .join("")}
              </select>

              <button id="crmResetBtn" type="button" class="prd-btn" title="Filtrlarni tozalash">
                <i data-lucide="rotate-ccw" style="width:15px;height:15px;"></i>
              </button>
            </div>
          </section>

          ${
            this.state.error
              ? `<div class="prd-alert prd-alert-error" style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
                   <span>${escapeHtml(this.state.error)}</span>
                   <button id="crmAuthBtn" type="button" class="prd-btn prd-btn-primary">Administrator kirishi</button>
                 </div>`
              : ""
          }
          ${this.state.notice ? `<div class="prd-alert prd-alert-success">${escapeHtml(this.state.notice)}</div>` : ""}

          <section class="prd-card">
            ${
              loading
                ? `<div style="padding:36px;text-align:center;color:#746767;font-weight:700;">Mijozlar ma'lumotlari yuklanmoqda...</div>`
                : items.length === 0
                ? `<div style="padding:36px;text-align:center;color:#746767;">
                     <strong style="display:block;color:#402022;margin-bottom:4px;">Mijozlar topilmadi</strong>
                     Tanlangan qidiruv yoki filtr bo‘yicha yozuv mavjud emas.
                   </div>`
                : `
              <div class="prd-table-wrap">
                <table class="prd-table">
                  <thead>
                    <tr>
                      <th>Mijoz ID</th>
                      <th>Rasm</th>
                      <th>Ism va familiya</th>
                      <th>Telefon raqami</th>
                      <th>Mijoz turi</th>
                      <th>Viloyat</th>
                      <th>Tuman</th>
                      <th>Buyurtmalar</th>
                      <th>Jami xarid summasi</th>
                      <th>Ro‘yxatdan o‘tgan</th>
                      <th>Holati</th>
                      <th>Amallar</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${items
                      .map(
                        (c) => `
                        <tr>
                          <td><strong>${escapeHtml(c.customer_code)}</strong></td>
                          <td>${renderAvatar(c)}</td>
                          <td>
                            <div class="prd-name-title">${escapeHtml(c.full_name)}</div>
                            ${c.farm_name ? `<div class="prd-name-sub">Xo‘jalik: ${escapeHtml(c.farm_name)}</div>` : ""}
                          </td>
                          <td>${escapeHtml(c.phone || "—")}</td>
                          <td>${renderTypeBadges(c.is_customer, c.is_farmer)}</td>
                          <td>${escapeHtml(c.region || "—")}</td>
                          <td>${escapeHtml(c.district || "—")}</td>
                          <td><strong>${c.orders_count} ta</strong></td>
                          <td><strong style="color:#00774A;">${formatMoney(c.total_spent)}</strong></td>
                          <td>${formatDate(c.created_at)}</td>
                          <td>${renderStatusBadge(c.status)}</td>
                          <td>
                            <button type="button" data-open-customer="${escapeHtml(c.id)}" class="prd-btn">
                              <i data-lucide="user-check" style="width:14px;height:14px;"></i>
                              <span>Profil</span>
                            </button>
                          </td>
                        </tr>
                      `
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>

              <div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px;padding-top:12px;border-top:1px solid #F6EFE3;font-size:13px;color:#746767;">
                <span>Sahifa ${pagination.page} / ${pagination.totalPages} (Jami: ${pagination.totalItems} ta)</span>
                <div style="display:flex;gap:8px;">
                  <button id="crmPrevPageBtn" type="button" class="prd-btn" ${pagination.page <= 1 ? "disabled" : ""}>Oldingi</button>
                  <button id="crmNextPageBtn" type="button" class="prd-btn" ${pagination.page >= pagination.totalPages ? "disabled" : ""}>Keyingi</button>
                </div>
              </div>
              `
            }
          </section>
        </div>
        ${this._renderProfileDrawer()}
        ${this._renderBlockModal()}
      `;

      this._bindEvents();

      if (global.lucide && typeof global.lucide.createIcons === "function") {
        global.lucide.createIcons({ root: this.container });
      }
    }

    _bindEvents() {
      const root = this.container;

      root.querySelector("#crmAuthBtn")?.addEventListener("click", () => {
        global.BogbonAdmin.auth?.openLoginModal(() => this.loadCustomers());
      });

      root.querySelectorAll("[data-crm-kpi]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const kpi = btn.getAttribute("data-crm-kpi");
          if (kpi === "all") {
            this.state.filters.type = "all";
            this.state.filters.status = "all";
          } else if (kpi === "customer" || kpi === "farmer") {
            this.state.filters.type = kpi;
            this.state.filters.status = "all";
          } else if (kpi === "active") {
            this.state.filters.type = "all";
            this.state.filters.status = "active";
          }
          this.state.filters.page = 1;
          this.loadCustomers();
        });
      });

      root.querySelector("#crmSearchInput")?.addEventListener("input", (e) => {
        this.state.filters.q = e.target.value;
        this.state.filters.page = 1;
        clearTimeout(this._searchTimer);
        this._searchTimer = setTimeout(() => this.loadCustomers(), 300);
      });

      root.querySelector("#crmTypeFilter")?.addEventListener("change", (e) => {
        this.state.filters.type = e.target.value;
        this.state.filters.page = 1;
        this.loadCustomers();
      });

      root.querySelector("#crmStatusFilter")?.addEventListener("change", (e) => {
        this.state.filters.status = e.target.value;
        this.state.filters.page = 1;
        this.loadCustomers();
      });

      root.querySelector("#crmRegionFilter")?.addEventListener("change", (e) => {
        this.state.filters.region = e.target.value;
        this.state.filters.page = 1;
        this.loadCustomers();
      });

      root.querySelector("#crmResetBtn")?.addEventListener("click", () => {
        this.state.filters = {
          q: "",
          type: "all",
          status: "all",
          region: "all",
          page: 1,
          pageSize: 12,
        };
        this.loadCustomers();
      });

      root.querySelector("#crmPrevPageBtn")?.addEventListener("click", () => {
        if (this.state.filters.page > 1) {
          this.state.filters.page -= 1;
          this.loadCustomers();
        }
      });

      root.querySelector("#crmNextPageBtn")?.addEventListener("click", () => {
        if (this.state.filters.page < this.state.pagination.totalPages) {
          this.state.filters.page += 1;
          this.loadCustomers();
        }
      });

      root.querySelectorAll("[data-open-customer]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.openProfileDrawer(btn.getAttribute("data-open-customer"));
        });
      });

      root.querySelector("#crmCloseDrawerBtn")?.addEventListener("click", () => this.closeProfileDrawer());
      root.querySelector("#crmDrawerBackdrop")?.addEventListener("click", (e) => {
        if (e.target.id === "crmDrawerBackdrop") this.closeProfileDrawer();
      });

      const currentCust = this.state.selectedDetail?.customer;
      if (currentCust?.id) {
        root.querySelector("#crmSavePersonalBtn")?.addEventListener("click", () =>
          this.handleSavePersonalInfo(currentCust.id)
        );
        root.querySelector("#crmSaveFarmerBtn")?.addEventListener("click", () =>
          this.handleSaveFarmerInfo(currentCust.id)
        );
        root.querySelector("#crmAddFieldBtn")?.addEventListener("click", () =>
          this.handleAddField(currentCust.id)
        );
        root.querySelector("#crmAddAddrBtn")?.addEventListener("click", () =>
          this.handleAddAddress(currentCust.id)
        );
        root.querySelector("#crmAddNoteBtn")?.addEventListener("click", () =>
          this.handleAddNote(currentCust.id)
        );
        root.querySelector("#crmOpenBlockModalBtn")?.addEventListener("click", () => {
          this.state.blockModal = {
            customerId: currentCust.id,
            fullName: currentCust.full_name || "Mijoz",
            targetStatus: currentCust.status === "blocked" ? "active" : "blocked",
          };
          this.render();
        });
      }

      root.querySelector("#crmBlockCancelBtn")?.addEventListener("click", () => {
        this.state.blockModal = null;
        this.render();
      });
      root.querySelector("#crmBlockConfirmBtn")?.addEventListener("click", () =>
        this.handleConfirmBlockToggle()
      );
    }
  }

  global.BogbonAdmin.pages.CustomersPage = CustomersPage;
})(window);
