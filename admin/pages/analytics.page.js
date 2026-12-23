// admin/js/analytics.page.js
// Bogbon Admin — Tahlil va hisobotlar sahifasi moduli (1–8-bosqichlar)

(function (global) {
  "use strict";

  global.BogbonAdmin = global.BogbonAdmin || {};
  global.BogbonAdmin.pages = global.BogbonAdmin.pages || {};

  const TABS = [
    { id: "overview", label: "Umumiy tahlil", ready: true },
    { id: "sales", label: "Savdo hisobotlari", ready: true },
    { id: "products", label: "Mahsulotlar tahlili", ready: true },
    { id: "customers", label: "Mijozlar tahlili", ready: true },
    { id: "inventory", label: "Ombor hisobotlari", ready: true },
    { id: "archive", label: "Hisobotlar arxivi", ready: true },
  ];

  const PRESETS = [
    { id: "today", label: "Bugun" },
    { id: "7d", label: "Oxirgi 7 kun" },
    { id: "30d", label: "Oxirgi 30 kun" },
    { id: "90d", label: "Oxirgi 90 kun" },
    { id: "year", label: "Joriy yil" },
    { id: "custom", label: "Maxsus oraliq" },
  ];

  const GRANULARITIES = [
    { id: "daily", label: "Kunlik" },
    { id: "weekly", label: "Haftalik" },
    { id: "monthly", label: "Oylik" },
    { id: "yearly", label: "Yillik" },
  ];

  const PRODUCT_SUBVIEWS = [
    { id: "top_revenue", label: "Eng ko‘p sotilgan (Tushum)" },
    { id: "top_qty", label: "Eng ko‘p sotilgan (Miqdor)" },
    { id: "low_selling", label: "Eng kam sotilganlar" },
    { id: "unsold", label: "Umuman sotilmaganlar" },
    { id: "all", label: "Barcha mahsulotlar" },
  ];

  const CUSTOMER_SUBVIEWS = [
    { id: "top_revenue", label: "Top xaridorlar (Tushum)" },
    { id: "top_orders", label: "Eng faol (Buyurtmalar soni)" },
    { id: "loyal", label: "Doimiy mijozlar (2+)" },
    { id: "at_risk", label: "Xavf ostida (60+ kun)" },
    { id: "all", label: "Barcha mijozlar" },
  ];

  const INVENTORY_SUBVIEWS = [
    { id: "attention", label: "Diqqat talab (Kam va tugaganlar)" },
    { id: "all", label: "Barcha ombor qoldiqlari" },
    { id: "dead_stock", label: "Harakatsiz zaxira (60+ kun)" },
    { id: "movements", label: "Kirim-chiqim harakatlari jurnali" },
  ];

  const SECTION_LABELS_UZ = {
    overview: "Umumiy tahlil",
    sales: "Savdo hisobotlari",
    products: "Mahsulotlar tahlili",
    customers: "Mijozlar tahlili",
    inventory: "Ombor hisobotlari",
    full_report: "Yig‘ma hisobot (Barchasi)",
    archive: "Hisobotlar arxivi",
  };

  function esc(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatMoney(val) {
    return `${Math.round(Number(val || 0)).toLocaleString("ru-RU")} so‘m`;
  }

  function formatQty(val, unit = "") {
    const n = Number(val || 0);
    const s = Number.isInteger(n)
      ? n.toLocaleString("ru-RU")
      : n.toLocaleString("ru-RU", { maximumFractionDigits: 2 });
    return unit ? `${s} ${esc(unit)}` : s;
  }

  function renderGrowthBadge(growth) {
    if (!growth) return "";
    if (growth.isNew) {
      return `<span style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;font-size:11.5px;font-weight:700;background:#E6F4EA;color:#144835;">Yangi o‘sish</span>`;
    }
    const pct = Number(growth.percent || 0);
    if (pct > 0) {
      return `<span style="display:inline-flex;align-items:center;gap:3px;padding:2px 8px;border-radius:999px;font-size:11.5px;font-weight:700;background:#E6F4EA;color:#144835;">+${pct}%</span>`;
    }
    if (pct < 0) {
      return `<span style="display:inline-flex;align-items:center;gap:3px;padding:2px 8px;border-radius:999px;font-size:11.5px;font-weight:700;background:#fef2f2;color:#b91c1c;">${pct}%</span>`;
    }
    return `<span style="display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;font-size:11.5px;font-weight:700;background:#F6EFE3;color:#746767;">0%</span>`;
  }

  function renderSegmentBadge(segmentId, label) {
    const styles = {
      vip: "background:#fef3c7;color:#92400e;border:1px solid #fde68a;",
      loyal: "background:#E6F4EA;color:#144835;border:1px solid #B9E4C5;",
      one_time: "background:#E3F4F6;color:#075985;border:1px solid #B6E4E5;",
      at_risk: "background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;",
      no_purchase: "background:#F6EFE3;color:#746767;border:1px solid #EADFCD;",
    };
    const st = styles[segmentId] || styles.no_purchase;
    return `<span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:11.5px;font-weight:700;${st}">${esc(label)}</span>`;
  }

  function renderStockStatusBadge(statusId, label) {
    const styles = {
      healthy: "background:#E6F4EA;color:#144835;border:1px solid #B9E4C5;",
      low_stock: "background:#fffbeb;color:#b45309;border:1px solid #fde68a;",
      out_of_stock: "background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;",
      dead_stock: "background:#F6EFE3;color:#746767;border:1px solid #DCCFBA;",
    };
    const st = styles[statusId] || styles.healthy;
    return `<span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:11.5px;font-weight:700;${st}">${esc(label)}</span>`;
  }

  function renderMovementKindBadge(kind, label) {
    const styles = {
      inflow: "background:#E6F4EA;color:#144835;border:1px solid #B9E4C5;",
      outflow: "background:#ffedd5;color:#c2410c;border:1px solid #fed7aa;",
      adjust: "background:#E3F4F6;color:#075985;border:1px solid #B6E4E5;",
      reserve: "background:#f3e8ff;color:#6b21a8;border:1px solid #e9d5ff;",
      release: "background:#F6EFE3;color:#746767;border:1px solid #DCCFBA;",
      other: "background:#F6EFE3;color:#746767;border:1px solid #EADFCD;",
    };
    const st = styles[kind] || styles.other;
    return `<span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:11.5px;font-weight:700;${st}">${esc(label)}</span>`;
  }

  class AnalyticsPage {
    constructor(options = {}) {
      this.container = options.container;
      this.navigate = options.navigate;
      this.state = {
        activeTab: "overview",
        preset: "30d",
        dateFrom: "",
        dateTo: "",
        granularity: "daily",
        salesMetric: "revenue",
        productSubView: "top_revenue",
        productCategory: "all",
        productSearch: "",
        selectedProductId: "",
        productTrendMetric: "revenue",
        customerSubView: "top_revenue",
        customerSegment: "all",
        customerRegion: "all",
        customerSearch: "",
        customerTrendMetric: "revenue",
        inventorySubView: "attention",
        inventoryCategory: "all",
        inventoryStatusFilter: "all",
        inventorySearch: "",
        inventoryChartMode: "value",
        archiveSectionFilter: "all",
        archiveSearch: "",
        loading: true,
        exportingType: "",
        notice: null,
        error: null,
        meta: null,
        overviewPayload: null,
        salesPayload: null,
        productsPayload: null,
        customersPayload: null,
        inventoryPayload: null,
        archivePayload: null,
      };
    }

    async mount() {
      await this.loadActiveSection();
    }

    _getFilterParams() {
      const params = { preset: this.state.preset };
      if (this.state.preset === "custom") {
        params.dateFrom = this.state.dateFrom;
        params.dateTo = this.state.dateTo;
      }
      return params;
    }

    async _fallbackApiCall(method, queryParams = {}, body = null) {
      const qs = new URLSearchParams();
      Object.entries(queryParams).forEach(([k, v]) => {
        if (v !== undefined && v !== null && String(v) !== "") {
          qs.set(k, String(v));
        }
      });
      const url = qs.toString()
        ? `/api/admin/_analytics?${qs.toString()}`
        : "/api/admin/_analytics";

      let authHeaders = {};
      if (global.BogbonAdmin.auth && typeof global.BogbonAdmin.auth.getAuthHeaders === "function") {
        authHeaders = (await global.BogbonAdmin.auth.getAuthHeaders()) || {};
      } else {
        const token =
          localStorage.getItem("bogbon_admin_token") ||
          sessionStorage.getItem("bogbon_admin_token") ||
          "";
        if (token) {
          authHeaders.Authorization = `Bearer ${token}`;
        }
      }

      const fetchOpts = {
        method,
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders,
        },
      };
      if (body && method !== "GET") {
        fetchOpts.body = JSON.stringify(body);
      }

      const resp = await fetch(url, fetchOpts);
      const data = await resp.json().catch(() => ({
        ok: false,
        error: `Server xatosi (${resp.status})`,
      }));
      return data;
    }

    async _recordExportAudit(details) {
      const svc = global.BogbonAdmin.analyticsService;
      if (svc && typeof svc.logExport === "function") {
        return svc.logExport(details).catch(() => null);
      }
      return this._fallbackApiCall("POST", {}, {
        action: "log_export",
        ...details,
      }).catch(() => null);
    }

    async loadActiveSection() {
      const tabObj = TABS.find((t) => t.id === this.state.activeTab) || TABS[0];
      if (!tabObj.ready) {
        this.state.loading = false;
        this.state.error = null;
        this.render();
        return;
      }

      this.state.loading = true;
      this.state.error = null;
      this.render();

      const params = this._getFilterParams();
      let res;
      const svc = global.BogbonAdmin.analyticsService;

      try {
        if (this.state.activeTab === "sales") {
          params.granularity = this.state.granularity;
          res = await svc.getSales(params);
        } else if (this.state.activeTab === "products") {
          params.granularity = this.state.granularity;
          if (this.state.selectedProductId) {
            params.productId = this.state.selectedProductId;
          }
          res = await svc.getProducts(params);
        } else if (this.state.activeTab === "customers") {
          params.granularity = this.state.granularity;
          res = await svc.getCustomers(params);
        } else if (this.state.activeTab === "inventory") {
          params.granularity = this.state.granularity;
          if (svc && typeof svc.getInventory === "function") {
            res = await svc.getInventory(params);
          } else {
            res = await this._fallbackApiCall("GET", { section: "inventory", ...params });
          }
        } else if (this.state.activeTab === "archive") {
          if (svc && typeof svc.getArchive === "function") {
            res = await svc.getArchive(params);
          } else {
            res = await this._fallbackApiCall("GET", { section: "archive", ...params });
          }
        } else {
          res = await svc.getOverview(params);
        }
      } catch (err) {
        this.state.loading = false;
        this.state.error = err?.message || "Tahlil ma'lumotlarini yuklashda xatolik yuz berdi.";
        this.render();
        return;
      }

      if (res?.aborted) return;

      this.state.loading = false;
      if (!res || !res.ok) {
        this.state.error = res?.error || "Ma'lumotlarni yuklab bo‘lmadi.";
        this.render();
        return;
      }

      this.state.meta = res.data?.meta || null;
      if (this.state.meta?.period) {
        this.state.dateFrom = this.state.meta.period.from;
        this.state.dateTo = this.state.meta.period.to;
      }

      if (this.state.activeTab === "sales") {
        this.state.salesPayload = res.data?.payload || null;
        if (this.state.salesPayload?.granularity) {
          this.state.granularity = this.state.salesPayload.granularity;
        }
      } else if (this.state.activeTab === "products") {
        this.state.productsPayload = res.data?.payload || null;
        if (this.state.productsPayload?.granularity) {
          this.state.granularity = this.state.productsPayload.granularity;
        }
      } else if (this.state.activeTab === "customers") {
        this.state.customersPayload = res.data?.payload || null;
        if (this.state.customersPayload?.granularity) {
          this.state.granularity = this.state.customersPayload.granularity;
        }
      } else if (this.state.activeTab === "inventory") {
        this.state.inventoryPayload = res.data?.payload || null;
        if (this.state.inventoryPayload?.granularity) {
          this.state.granularity = this.state.inventoryPayload.granularity;
        }
      } else if (this.state.activeTab === "archive") {
        this.state.archivePayload = res.data?.payload || null;
      } else {
        this.state.overviewPayload = res.data?.payload || null;
      }

      this.render();
    }

    async handleExportCurrentSection() {
      const {
        activeTab,
        meta,
        overviewPayload,
        salesPayload,
        productsPayload,
        customersPayload,
        inventoryPayload,
        archivePayload,
      } = this.state;

      const payload =
        activeTab === "sales"
          ? salesPayload
          : activeTab === "products"
          ? productsPayload
          : activeTab === "customers"
          ? customersPayload
          : activeTab === "inventory"
          ? inventoryPayload
          : activeTab === "archive"
          ? archivePayload
          : overviewPayload;

      if (!payload) {
        this.state.error = "Avval hisobot ma'lumotlari yuklanishini kuting.";
        this.render();
        return;
      }

      this.state.exportingType = "section";
      this.state.notice = null;
      this.render();

      try {
        const svc = global.BogbonAdmin.analyticsService;
        const filename = await svc.exportSectionExcel({
          section: activeTab,
          meta,
          payload,
        });

        if (!svc || !svc._autoLogsExports) {
          const rowsCount = Array.isArray(payload.allInventoryItems)
            ? payload.allInventoryItems.length
            : Array.isArray(payload.allProducts)
            ? payload.allProducts.length
            : Array.isArray(payload.allCustomers)
            ? payload.allCustomers.length
            : Array.isArray(payload.series)
            ? payload.series.length
            : Array.isArray(payload.entries)
            ? payload.entries.length
            : 0;

          await this._recordExportAudit({
            section: activeTab,
            format: "XLSX",
            preset: this.state.preset,
            granularity: this.state.granularity,
            dateFrom: this.state.dateFrom,
            dateTo: this.state.dateTo,
            fileName: filename,
            rowsCount,
          });
        }

        this.state.exportingType = "";
        this.state.notice = `Excel hisobot yuklab olindi: ${filename}`;
        if (this.state.activeTab === "archive") {
          await this.loadActiveSection();
        } else {
          this.render();
        }
      } catch (err) {
        this.state.exportingType = "";
        this.state.error = err?.message || "Excel fayl yaratishda xatolik yuz berdi.";
        this.render();
      }
    }

    async handleExportAllConsolidated() {
      this.state.exportingType = "full";
      this.state.notice = null;
      this.state.error = null;
      this.render();

      try {
        const svc = global.BogbonAdmin.analyticsService;
        const params = this._getFilterParams();
        params.granularity = this.state.granularity;
        const res = await svc.exportFullConsolidatedExcel(params);
        this.state.exportingType = "";

        if (!res.ok) {
          this.state.error = res.error || "Yig‘ma Excel hisobotni yaratishda xatolik yuz berdi.";
          this.render();
          return;
        }

        if (!svc || !svc._autoLogsExports) {
          await this._recordExportAudit({
            section: "full_report",
            format: "XLSX",
            preset: this.state.preset,
            granularity: this.state.granularity,
            dateFrom: this.state.dateFrom,
            dateTo: this.state.dateTo,
            fileName: res.filename,
            rowsCount: Number(res.rowsCount || 0),
          });
        }

        this.state.notice = `Barcha bo‘limlar yig‘ilgan Excel fayl yuklab olindi: ${res.filename}`;
        if (this.state.activeTab === "archive") {
          await this.loadActiveSection();
        } else {
          this.render();
        }
      } catch (err) {
        this.state.exportingType = "";
        this.state.error = err?.message || "Yig‘ma Excel fayl yaratishda xatolik yuz berdi.";
        this.render();
      }
    }

    async handleReexportFromArchive(entry) {
      if (!entry) return;
      this.state.exportingType = "section";
      this.state.notice = null;
      this.state.error = null;
      this.render();

      try {
        const svc = global.BogbonAdmin.analyticsService;
        const params = {
          preset: entry.preset || "30d",
          granularity: entry.granularity || "daily",
        };
        if (entry.dateFrom && entry.dateTo) {
          params.preset = "custom";
          params.dateFrom = entry.dateFrom;
          params.dateTo = entry.dateTo;
        }

        if (entry.section === "full_report") {
          const fullRes = await svc.exportFullConsolidatedExcel(params);
          this.state.exportingType = "";
          if (!fullRes.ok) {
            this.state.error = fullRes.error || "Yig‘ma hisobotni qayta yuklab bo‘lmadi.";
            this.render();
            return;
          }
          await this._recordExportAudit({
            section: "full_report",
            format: "XLSX",
            preset: params.preset,
            granularity: params.granularity,
            dateFrom: entry.dateFrom || "",
            dateTo: entry.dateTo || "",
            fileName: fullRes.filename,
            rowsCount: Number(fullRes.rowsCount || 0),
          });
          this.state.notice = `Arxivdan qayta yuklab olindi: ${fullRes.filename}`;
          await this.loadActiveSection();
          return;
        }

        const sectionRes = await this._fallbackApiCall("GET", {
          section: entry.section || "overview",
          ...params,
        });
        if (!sectionRes || !sectionRes.ok) {
          this.state.exportingType = "";
          this.state.error =
            sectionRes?.error || "Arxivdagi hisobot ma'lumotlarini qayta o‘qishda xatolik.";
          this.render();
          return;
        }

        const filename = await svc.exportSectionExcel({
          section: entry.section || "overview",
          meta: sectionRes.data?.meta,
          payload: sectionRes.data?.payload,
        });

        await this._recordExportAudit({
          section: entry.section || "overview",
          format: "XLSX",
          preset: params.preset,
          granularity: params.granularity,
          dateFrom: entry.dateFrom || "",
          dateTo: entry.dateTo || "",
          fileName: filename,
          rowsCount: Number(entry.rowsCount || 0),
        });

        this.state.exportingType = "";
        this.state.notice = `Arxivdan yangilangan holda qayta yuklab olindi: ${filename}`;
        await this.loadActiveSection();
      } catch (err) {
        this.state.exportingType = "";
        this.state.error = err?.message || "Qayta yuklashda xatolik yuz berdi.";
        this.render();
      }
    }

    _renderSkeleton() {
      return `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-bottom:14px;">
          ${[1, 2, 3, 4]
            .map(
              () => `
              <div class="prd-card" style="padding:18px;">
                <div style="height:12px;width:45%;background:#EADFCD;border-radius:6px;margin-bottom:12px;"></div>
                <div style="height:26px;width:70%;background:#EADFCD;border-radius:8px;margin-bottom:10px;"></div>
                <div style="height:12px;width:55%;background:#F6EFE3;border-radius:6px;"></div>
              </div>
            `
            )
            .join("")}
        </div>
        <div class="prd-card" style="height:280px;display:flex;align-items:center;justify-content:center;color:#746767;font-weight:600;">
          Supabase ma'lumotlari tahlil qilinmoqda (Asia/Tashkent UTC+5)...
        </div>
      `;
    }

    _renderOverview() {
      const payload = this.state.overviewPayload;
      const meta = this.state.meta;
      if (!payload) {
        return `
          <div class="prd-card" style="padding:36px;text-align:center;color:#746767;">
            <strong style="display:block;color:#402022;margin-bottom:6px;">Tahlil ma'lumotlari topilmadi</strong>
            Tanlangan davr bo‘yicha ko‘rsatkichlar mavjud emas.
          </div>
        `;
      }

      const { kpis, financials, topProducts = [], categoryBreakdown = [] } = payload;
      const prevLabel = meta?.previousPeriod
        ? `${meta.previousPeriod.from} — ${meta.previousPeriod.to}`
        : "Oldingi davr";

      const cards = [
        {
          title: "Jami tushum (Haqiqiy)",
          value: formatMoney(kpis.totalRevenue?.value),
          prev: formatMoney(kpis.totalRevenue?.previousValue),
          growth: kpis.totalRevenue?.growth,
          accent: "#00774A",
        },
        {
          title: "Buyurtmalar soni",
          value: `${Number(kpis.ordersCount?.value || 0)} ta`,
          prev: `${Number(kpis.ordersCount?.previousValue || 0)} ta (Jami faol: ${Number(kpis.ordersCount?.activeOrdersCount || 0)} ta)`,
          growth: kpis.ordersCount?.growth,
          accent: "#402022",
        },
        {
          title: "O‘rtacha chek",
          value: formatMoney(kpis.averageOrderValue?.value),
          prev: formatMoney(kpis.averageOrderValue?.previousValue),
          growth: kpis.averageOrderValue?.growth,
          accent: "#004762",
        },
        {
          title: "Yangi mijozlar soni",
          value: `${Number(kpis.newCustomersCount?.value || 0)} nafar`,
          prev: `${Number(kpis.newCustomersCount?.previousValue || 0)} nafar`,
          growth: kpis.newCustomersCount?.growth,
          accent: "#402022",
        },
      ];

      const profitText = financials.profit?.hasCostData
        ? `${formatMoney(financials.profit.grossProfit)} (${financials.profit.coveragePercent}% mahsulot tannarxi asosida)`
        : "Tannarx ma'lumoti kiritilmagan";

      return `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(225px,1fr));gap:12px;margin-bottom:14px;">
          ${cards
            .map(
              (c) => `
              <div class="prd-card" style="padding:16px 18px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
                  <span style="font-size:12.5px;font-weight:600;color:#746767;">${esc(c.title)}</span>
                  ${renderGrowthBadge(c.growth)}
                </div>
                <div style="font-size:22px;font-weight:800;color:${c.accent};line-height:1.2;margin-bottom:8px;">
                  ${esc(c.value)}
                </div>
                <div style="font-size:11.5px;color:#746767;">
                  Oldingi davr: <strong style="color:#5A3E3F;">${esc(c.prev)}</strong>
                </div>
              </div>
            `
            )
            .join("")}
        </div>

        <section class="prd-card" style="margin-bottom:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
            <div>
              <h3 style="margin:0;font-size:15px;font-weight:800;color:#402022;">Moliyaviy aniqlik va buyurtmalar tasnifi</h3>
              <p style="margin:2px 0 0;font-size:12px;color:#746767;">
                Bekor qilingan va to‘lanmagan buyurtmalar haqiqiy tushumga qo‘shilmaydi (${esc(prevLabel)} bilan taqqoslangan)
              </p>
            </div>
            <span class="prd-count-pill">Vaqt zonasi: Asia/Tashkent (UTC+5)</span>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;">
            <div style="padding:12px;border-radius:12px;background:#FBF7F0;border:1px solid #EADFCD;">
              <div style="font-size:11.5px;color:#746767;">Buyurtmalar jami summasi</div>
              <div style="font-size:16px;font-weight:800;color:#402022;margin-top:3px;">${esc(formatMoney(financials.grossOrdersAmount))}</div>
            </div>
            <div style="padding:12px;border-radius:12px;background:#E6F4EA;border:1px solid #B9E4C5;">
              <div style="font-size:11.5px;color:#144835;">Haqiqiy tushum (To‘langan / Yetkazilgan)</div>
              <div style="font-size:16px;font-weight:800;color:#00774A;margin-top:3px;">${esc(formatMoney(financials.realRevenue))}</div>
            </div>
            <div style="padding:12px;border-radius:12px;background:#E3F4F6;border:1px solid #B6E4E5;">
              <div style="font-size:11.5px;color:#004762;">To‘langan, ammo bajarilmagan (${financials.paidUnfulfilledCount} ta)</div>
              <div style="font-size:16px;font-weight:800;color:#1e40af;margin-top:3px;">${esc(formatMoney(financials.paidUnfulfilledAmount))}</div>
            </div>
            <div style="padding:12px;border-radius:12px;background:#fffbeb;border:1px solid #fde68a;">
              <div style="font-size:11.5px;color:#b45309;">To‘lanmagan kutilayotgan (${financials.unpaidPendingCount} ta)</div>
              <div style="font-size:16px;font-weight:800;color:#92400e;margin-top:3px;">${esc(formatMoney(financials.unpaidPendingAmount))}</div>
            </div>
            <div style="padding:12px;border-radius:12px;background:#fef2f2;border:1px solid #fecaca;">
              <div style="font-size:11.5px;color:#b91c1c;">Bekor qilingan / Qaytarilgan (${financials.cancelledCount + financials.returnedCount} ta)</div>
              <div style="font-size:16px;font-weight:800;color:#991b1b;margin-top:3px;">${esc(formatMoney(financials.cancelledAmount + financials.returnedAmount))}</div>
            </div>
            <div style="padding:12px;border-radius:12px;background:#FBF7F0;border:1px solid #EADFCD;">
              <div style="font-size:11.5px;color:#746767;">Yalpi foyda (Tannarx asosida)</div>
              <div style="font-size:14px;font-weight:800;color:${financials.profit?.hasCostData ? "#00774A" : "#746767"};margin-top:4px;">
                ${esc(profitText)}
              </div>
            </div>
          </div>
        </section>

        <section class="prd-card" style="margin-bottom:14px;">
          <div style="margin-bottom:12px;">
            <h3 style="margin:0;font-size:15px;font-weight:800;color:#402022;">Savdo dinamikasi (Kunlik haqiqiy tushum)</h3>
            <p style="margin:2px 0 0;font-size:12px;color:#746767;">Ustun ustiga sichqonchani olib boring — aniq sana, tushum va buyurtmalar soni ko‘rinadi</p>
          </div>
          <div id="anOverviewChartHost"></div>
        </section>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:14px;">
          <section class="prd-card">
            <h3 style="margin:0 0 10px;font-size:15px;font-weight:800;color:#402022;">Top-5 eng ko‘p tushum keltirgan mahsulotlar</h3>
            ${
              topProducts.length === 0
                ? `<div style="padding:24px;text-align:center;color:#746767;font-size:13px;">Ushbu davrda yakunlangan mahsulot sotuvlari yo‘q.</div>`
                : `
              <div class="prd-table-wrap">
                <table class="prd-table">
                  <thead>
                    <tr>
                      <th>Mahsulot</th>
                      <th>Miqdor</th>
                      <th>Tushum</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${topProducts
                      .map(
                        (p) => `
                        <tr>
                          <td>
                            <div class="prd-name-title">${esc(p.name)}</div>
                            <div class="prd-name-sub">${esc(p.sku)}</div>
                          </td>
                          <td>${formatQty(p.quantity, p.unit)}</td>
                          <td><strong style="color:#00774A;">${esc(formatMoney(p.revenue))}</strong></td>
                        </tr>
                      `
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>
            `
            }
          </section>

          <section class="prd-card">
            <h3 style="margin:0 0 10px;font-size:15px;font-weight:800;color:#402022;">Kategoriyalar bo‘yicha sotuv ulushi</h3>
            ${
              categoryBreakdown.length === 0
                ? `<div style="padding:24px;text-align:center;color:#746767;font-size:13px;">Kategoriyalar bo‘yicha ma'lumot mavjud emas.</div>`
                : `
              <div style="display:flex;flex-direction:column;gap:12px;">
                ${categoryBreakdown
                  .map(
                    (c) => `
                    <div>
                      <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px;">
                        <strong style="color:#402022;">${esc(c.category)}</strong>
                        <span style="color:#746767;">${esc(formatMoney(c.revenue))} (<strong>${c.sharePercent}%</strong>)</span>
                      </div>
                      <div style="height:8px;border-radius:999px;background:#F6EFE3;overflow:hidden;">
                        <div style="height:100%;width:${Math.min(c.sharePercent, 100)}%;background:#FF6800;border-radius:999px;"></div>
                      </div>
                    </div>
                  `
                  )
                  .join("")}
              </div>
            `
            }
          </section>
        </div>
      `;
    }

    _renderSales() {
      const payload = this.state.salesPayload;
      const meta = this.state.meta;
      const { granularity, salesMetric } = this.state;

      if (!payload) {
        return `
          <div class="prd-card" style="padding:36px;text-align:center;color:#746767;">
            <strong style="display:block;color:#402022;margin-bottom:6px;">Savdo hisoboti ma'lumotlari topilmadi</strong>
            Tanlangan davr bo‘yicha buyurtmalar mavjud emas.
          </div>
        `;
      }

      const { kpis, breakdown, series = [], statusBreakdown = [], paymentBreakdown = [] } = payload;
      const prevLabel = meta?.previousPeriod
        ? `${meta.previousPeriod.from} — ${meta.previousPeriod.to}`
        : "Oldingi davr";

      const cards = [
        {
          title: "Haqiqiy tushum",
          value: formatMoney(kpis.realRevenue?.value),
          prev: formatMoney(kpis.realRevenue?.previousValue),
          growth: kpis.realRevenue?.growth,
          accent: "#00774A",
        },
        {
          title: "Tasdiqlangan sotuvlar soni",
          value: `${Number(kpis.ordersCount?.value || 0)} ta`,
          prev: `${Number(kpis.ordersCount?.previousValue || 0)} ta (Faol jami: ${Number(kpis.ordersCount?.activeOrdersCount || 0)} ta)`,
          growth: kpis.ordersCount?.growth,
          accent: "#402022",
        },
        {
          title: "O‘rtacha chek",
          value: formatMoney(kpis.averageOrderValue?.value),
          prev: formatMoney(kpis.averageOrderValue?.previousValue),
          growth: kpis.averageOrderValue?.growth,
          accent: "#004762",
        },
        {
          title: "Buyurtmalar jami summasi",
          value: formatMoney(kpis.grossOrdersAmount?.value),
          prev: formatMoney(kpis.grossOrdersAmount?.previousValue),
          growth: kpis.grossOrdersAmount?.growth,
          accent: "#746767",
        },
      ];

      const granTitleMap = {
        daily: "Kunlik",
        weekly: "Haftalik",
        monthly: "Oylik",
        yearly: "Yillik",
      };

      return `
        <section class="prd-card" style="margin-bottom:14px;padding:14px 18px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <span style="font-size:12.5px;font-weight:700;color:#746767;margin-right:4px;">Davr kesimi:</span>
              ${GRANULARITIES.map(
                (g) => `
                <button
                  type="button"
                  data-an-gran="${g.id}"
                  class="prd-btn ${granularity === g.id ? "prd-btn-primary" : ""}"
                >
                  ${esc(g.label)}
                </button>
              `
              ).join("")}
            </div>

            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <span style="font-size:12.5px;font-weight:700;color:#746767;margin-right:4px;">Grafik ko‘rsatkichi:</span>
              <button
                type="button"
                data-an-metric="revenue"
                class="prd-btn ${salesMetric === "revenue" ? "prd-btn-primary" : ""}"
              >
                Haqiqiy tushum
              </button>
              <button
                type="button"
                data-an-metric="orders"
                class="prd-btn ${salesMetric === "orders" ? "prd-btn-primary" : ""}"
              >
                Buyurtmalar soni
              </button>
            </div>
          </div>
        </section>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(225px,1fr));gap:12px;margin-bottom:14px;">
          ${cards
            .map(
              (c) => `
              <div class="prd-card" style="padding:16px 18px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
                  <span style="font-size:12.5px;font-weight:600;color:#746767;">${esc(c.title)}</span>
                  ${renderGrowthBadge(c.growth)}
                </div>
                <div style="font-size:22px;font-weight:800;color:${c.accent};line-height:1.2;margin-bottom:8px;">
                  ${esc(c.value)}
                </div>
                <div style="font-size:11.5px;color:#746767;">
                  Oldingi davr (${esc(prevLabel)}): <strong style="color:#5A3E3F;">${esc(c.prev)}</strong>
                </div>
              </div>
            `
            )
            .join("")}
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(185px,1fr));gap:10px;margin-bottom:14px;">
          <div class="prd-card" style="padding:12px 14px;background:#E3F4F6;border-color:#B6E4E5;">
            <div style="font-size:11.5px;color:#004762;">To‘langan, bajarilmagan (${breakdown.paidUnfulfilledCount} ta)</div>
            <div style="font-size:15px;font-weight:800;color:#1e40af;margin-top:3px;">${esc(formatMoney(breakdown.paidUnfulfilledAmount))}</div>
          </div>
          <div class="prd-card" style="padding:12px 14px;background:#fffbeb;border-color:#fde68a;">
            <div style="font-size:11.5px;color:#b45309;">To‘lanmagan kutilayotgan (${breakdown.unpaidPendingCount} ta)</div>
            <div style="font-size:15px;font-weight:800;color:#92400e;margin-top:3px;">${esc(formatMoney(breakdown.unpaidPendingAmount))}</div>
          </div>
          <div class="prd-card" style="padding:12px 14px;background:#fef2f2;border-color:#fecaca;">
            <div style="font-size:11.5px;color:#b91c1c;">Bekor qilingan (${breakdown.cancelledCount} ta)</div>
            <div style="font-size:15px;font-weight:800;color:#991b1b;margin-top:3px;">${esc(formatMoney(breakdown.cancelledAmount))}</div>
          </div>
          <div class="prd-card" style="padding:12px 14px;background:#fef2f2;border-color:#fecaca;">
            <div style="font-size:11.5px;color:#b91c1c;">Qaytarilgan (${breakdown.returnedCount} ta)</div>
            <div style="font-size:15px;font-weight:800;color:#991b1b;margin-top:3px;">${esc(formatMoney(breakdown.returnedAmount))}</div>
          </div>
          <div class="prd-card" style="padding:12px 14px;">
            <div style="font-size:11.5px;color:#746767;">Chegirmalar / Yetkazib berish</div>
            <div style="font-size:13px;font-weight:700;color:#402022;margin-top:3px;">
              -${esc(formatMoney(breakdown.discountTotal))} / +${esc(formatMoney(breakdown.deliveryTotal))}
            </div>
          </div>
        </div>

        <section class="prd-card" style="margin-bottom:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
            <div>
              <h3 style="margin:0;font-size:15px;font-weight:800;color:#402022;">
                ${esc(granTitleMap[granularity] || "Kunlik")} savdo dinamikasi — ${
        salesMetric === "orders" ? "Buyurtmalar soni" : "Haqiqiy tushum"
      }
              </h3>
              <p style="margin:2px 0 0;font-size:12px;color:#746767;">
                Ustun ustiga olib boring — davr, haqiqiy tushum, jami buyurtmalar summasi va o‘rtacha chek ko‘rinadi
              </p>
            </div>
            <span class="prd-count-pill">${series.length} ta davr nuqtasi</span>
          </div>
          <div id="anSalesChartHost"></div>
        </section>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:14px;margin-bottom:14px;">
          <section class="prd-card">
            <h3 style="margin:0 0 10px;font-size:15px;font-weight:800;color:#402022;">Buyurtmalar holati bo‘yicha tahlil</h3>
            ${
              statusBreakdown.length === 0
                ? `<div style="padding:24px;text-align:center;color:#746767;font-size:13px;">Ushbu davrda buyurtmalar mavjud emas.</div>`
                : `
              <div class="prd-table-wrap">
                <table class="prd-table">
                  <thead>
                    <tr>
                      <th>Holat</th>
                      <th>Soni</th>
                      <th>Ulush</th>
                      <th>Summa</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${statusBreakdown
                      .map(
                        (s) => `
                        <tr>
                          <td>
                            <strong style="color:${s.isExcludedFromRevenue ? "#b91c1c" : "#402022"};">${esc(s.statusLabel)}</strong>
                            ${
                              s.isExcludedFromRevenue
                                ? `<div style="font-size:11px;color:#b91c1c;">Tushumga kirmaydi</div>`
                                : ""
                            }
                          </td>
                          <td>${s.ordersCount} ta</td>
                          <td>${s.sharePercent}%</td>
                          <td><strong>${esc(formatMoney(s.totalAmount))}</strong></td>
                        </tr>
                      `
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>
            `
            }
          </section>

          <section class="prd-card">
            <h3 style="margin:0 0 10px;font-size:15px;font-weight:800;color:#402022;">To‘lov usullari bo‘yicha tahlil</h3>
            ${
              paymentBreakdown.length === 0
                ? `<div style="padding:24px;text-align:center;color:#746767;font-size:13px;">To‘lov usullari bo‘yicha ma'lumot mavjud emas.</div>`
                : `
              <div class="prd-table-wrap">
                <table class="prd-table">
                  <thead>
                    <tr>
                      <th>To‘lov usuli</th>
                      <th>Soni</th>
                      <th>To‘langan</th>
                      <th>Kutilayotgan</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${paymentBreakdown
                      .map(
                        (p) => `
                        <tr>
                          <td><strong>${esc(p.paymentMethod)}</strong></td>
                          <td>${p.ordersCount} ta (${p.sharePercent}%)</td>
                          <td style="color:#00774A;font-weight:700;">${esc(formatMoney(p.paidAmount))}</td>
                          <td style="color:#b45309;">${esc(formatMoney(p.unpaidAmount))}</td>
                        </tr>
                      `
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>
            `
            }
          </section>
        </div>

        <section class="prd-card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <h3 style="margin:0;font-size:15px;font-weight:800;color:#402022;">
              ${esc(granTitleMap[granularity] || "Kunlik")} savdo ko‘rsatkichlari jadvali
            </h3>
          </div>
          ${
            series.length === 0
              ? `<div style="padding:24px;text-align:center;color:#746767;font-size:13px;">Jadval uchun ma'lumot topilmadi.</div>`
              : `
            <div class="prd-table-wrap">
              <table class="prd-table">
                <thead>
                  <tr>
                    <th>Davr</th>
                    <th>Faol buyurtmalar</th>
                    <th>Tasdiqlangan sotuvlar</th>
                    <th>Buyurtmalar summasi</th>
                    <th>Haqiqiy tushum</th>
                    <th>O‘rtacha chek</th>
                    <th>Bekor / Qaytarilgan</th>
                  </tr>
                </thead>
                <tbody>
                  ${series
                    .slice()
                    .reverse()
                    .map(
                      (row) => `
                      <tr>
                        <td><strong>${esc(row.label)}</strong></td>
                        <td>${row.activeOrders} ta</td>
                        <td>${row.orders} ta</td>
                        <td>${esc(formatMoney(row.grossAmount))}</td>
                        <td><strong style="color:#00774A;">${esc(formatMoney(row.revenue))}</strong></td>
                        <td>${esc(formatMoney(row.averageOrderValue))}</td>
                        <td style="color:#746767;">${row.cancelledOrders + row.returnedOrders} ta</td>
                      </tr>
                    `
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          `
          }
        </section>
      `;
    }

    _renderProducts() {
      const payload = this.state.productsPayload;
      const meta = this.state.meta;
      const {
        granularity,
        productSubView,
        productCategory,
        productSearch,
        selectedProductId,
        productTrendMetric,
      } = this.state;

      if (!payload) {
        return `
          <div class="prd-card" style="padding:36px;text-align:center;color:#746767;">
            <strong style="display:block;color:#402022;margin-bottom:6px;">Mahsulotlar tahlili ma'lumotlari topilmadi</strong>
            Katalog yoki buyurtmalar ma'lumotlari yuklanmadi.
          </div>
        `;
      }

      const {
        kpis,
        selectedProduct,
        series = [],
        categoriesSummary = [],
        topByRevenue = [],
        topByQuantity = [],
        lowSelling = [],
        unsoldProducts = [],
        allProducts = [],
      } = payload;

      const prevLabel = meta?.previousPeriod
        ? `${meta.previousPeriod.from} — ${meta.previousPeriod.to}`
        : "Oldingi davr";

      const unitSummaryText =
        Array.isArray(kpis.soldLinesCount?.unitBreakdown) &&
        kpis.soldLinesCount.unitBreakdown.length > 0
          ? kpis.soldLinesCount.unitBreakdown
              .map((u) => `${Number(u.quantity || 0).toLocaleString("ru-RU")} ${u.unit}`)
              .join(" • ")
          : `${Number(kpis.soldLinesCount?.value || 0)} ta pozitsiya`;

      const cards = [
        {
          title: "Mahsulotlardan haqiqiy tushum",
          value: formatMoney(kpis.productRevenue?.value),
          prev: formatMoney(kpis.productRevenue?.previousValue),
          growth: kpis.productRevenue?.growth,
          accent: "#00774A",
        },
        {
          title: "Sotilgan mahsulot turlari",
          value: `${Number(kpis.soldProductsCount?.value || 0)} / ${Number(kpis.soldProductsCount?.totalCatalogCount || 0)} xil`,
          prev: `${Number(kpis.soldProductsCount?.previousValue || 0)} xil`,
          growth: kpis.soldProductsCount?.growth,
          accent: "#402022",
        },
        {
          title: "Sotuv miqdori (Birliklar kesimida)",
          value: unitSummaryText,
          prev: `${Number(kpis.soldLinesCount?.previousValue || 0)} ta savdo qatori`,
          growth: kpis.soldLinesCount?.growth,
          accent: "#402022",
        },
        {
          title: "Umuman sotilmagan mahsulotlar",
          value: `${Number(kpis.unsoldProductsCount?.value || 0)} ta`,
          prev: `${Number(kpis.unsoldProductsCount?.previousValue || 0)} ta (Tanlangan davrda 0 sotuv)`,
          growth: null,
          accent: Number(kpis.unsoldProductsCount?.value || 0) > 0 ? "#b45309" : "#00774A",
        },
      ];

      const categoryNamesSet = new Set();
      categoriesSummary.forEach((c) => {
        if (c.category) categoryNamesSet.add(c.category);
      });
      allProducts.forEach((p) => {
        if (p.category) categoryNamesSet.add(p.category);
      });
      const allCategoryOptions = Array.from(categoryNamesSet);

      let baseRows = topByRevenue;
      if (productSubView === "top_qty") baseRows = topByQuantity;
      else if (productSubView === "low_selling") baseRows = lowSelling;
      else if (productSubView === "unsold") baseRows = unsoldProducts;
      else if (productSubView === "all") baseRows = allProducts;

      const qNorm = productSearch.trim().toLowerCase();
      const filteredRows = baseRows.filter((r) => {
        if (productCategory !== "all" && r.category !== productCategory) return false;
        if (qNorm) {
          const hay = `${r.name} ${r.sku} ${r.category}`.toLowerCase();
          if (!hay.includes(qNorm)) return false;
        }
        return true;
      });

      const granTitleMap = {
        daily: "Kunlik",
        weekly: "Haftalik",
        monthly: "Oylik",
        yearly: "Yillik",
      };

      return `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(225px,1fr));gap:12px;margin-bottom:14px;">
          ${cards
            .map(
              (c) => `
              <div class="prd-card" style="padding:16px 18px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
                  <span style="font-size:12.5px;font-weight:600;color:#746767;">${esc(c.title)}</span>
                  ${renderGrowthBadge(c.growth)}
                </div>
                <div style="font-size:19px;font-weight:800;color:${c.accent};line-height:1.25;margin-bottom:8px;">
                  ${esc(c.value)}
                </div>
                <div style="font-size:11.5px;color:#746767;">
                  Oldingi davr (${esc(prevLabel)}): <strong style="color:#5A3E3F;">${esc(c.prev)}</strong>
                </div>
              </div>
            `
            )
            .join("")}
        </div>

        <section class="prd-card" style="margin-bottom:14px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
            <div>
              <h3 style="margin:0;font-size:15px;font-weight:800;color:#402022;">
                Mahsulotlar sotuv dinamikasi — ${
                  selectedProduct ? esc(selectedProduct.name) : "Barcha mahsulotlar"
                }
              </h3>
              <p style="margin:2px 0 0;font-size:12px;color:#746767;">
                Aniq mahsulotni tanlab, uning ${esc((granTitleMap[granularity] || "kunlik").toLowerCase())} sotuv miqdori va tushum o‘zgarishini kuzating
              </p>
            </div>

            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              <select id="anProductSelect" class="prd-select" style="min-width:210px;max-width:280px;">
                <option value="" ${!selectedProductId ? "selected" : ""}>Barcha mahsulotlar (Umumiy)</option>
                ${allProducts
                  .map(
                    (p) => `
                    <option value="${esc(p.product_id)}" ${
                      selectedProductId === p.product_id ? "selected" : ""
                    }>
                      ${esc(p.name)} (${formatQty(p.soldQuantity, p.unit)})
                    </option>
                  `
                  )
                  .join("")}
              </select>

              ${GRANULARITIES.map(
                (g) => `
                <button
                  type="button"
                  data-an-gran="${g.id}"
                  class="prd-btn ${granularity === g.id ? "prd-btn-primary" : ""}"
                >
                  ${esc(g.label)}
                </button>
              `
              ).join("")}

              <button
                type="button"
                data-an-prod-metric="revenue"
                class="prd-btn ${productTrendMetric === "revenue" ? "prd-btn-primary" : ""}"
              >
                Tushum
              </button>
              <button
                type="button"
                data-an-prod-metric="quantity"
                class="prd-btn ${productTrendMetric === "quantity" ? "prd-btn-primary" : ""}"
              >
                Sotuv miqdori
              </button>
            </div>
          </div>

          <div id="anProductTrendChartHost"></div>
        </section>

        <section class="prd-card" style="margin-bottom:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
            <div>
              <h3 style="margin:0;font-size:15px;font-weight:800;color:#402022;">Kategoriyalar bo‘yicha sotuv tahlili</h3>
              <p style="margin:2px 0 0;font-size:12px;color:#746767;">Har bir kategoriyaning tushum ulushi, sotilgan miqdori va yalpi foydasi</p>
            </div>
            <span class="prd-count-pill">${categoriesSummary.length} ta kategoriya</span>
          </div>

          ${
            categoriesSummary.length === 0
              ? `<div style="padding:24px;text-align:center;color:#746767;font-size:13px;">Kategoriyalar bo‘yicha ma'lumot mavjud emas.</div>`
              : `
            <div class="prd-table-wrap">
              <table class="prd-table">
                <thead>
                  <tr>
                    <th>Kategoriya</th>
                    <th>Sotilgan / Jami turlar</th>
                    <th>Sotuv miqdori</th>
                    <th>Haqiqiy tushum</th>
                    <th>Ulush</th>
                    <th>Yalpi foyda</th>
                  </tr>
                </thead>
                <tbody>
                  ${categoriesSummary
                    .map(
                      (c) => `
                      <tr>
                        <td><strong>${esc(c.category)}</strong></td>
                        <td>${c.soldProductsCount} / ${c.catalogProductsCount} xil</td>
                        <td>${esc(c.unitSummary || "0")}</td>
                        <td><strong style="color:#00774A;">${esc(formatMoney(c.revenue))}</strong></td>
                        <td style="min-width:130px;">
                          <div style="display:flex;align-items:center;gap:8px;">
                            <div style="flex:1;height:7px;background:#F6EFE3;border-radius:999px;overflow:hidden;">
                              <div style="height:100%;width:${Math.min(c.sharePercent, 100)}%;background:#FF6800;"></div>
                            </div>
                            <span style="font-size:12px;font-weight:700;color:#5A3E3F;">${c.sharePercent}%</span>
                          </div>
                        </td>
                        <td style="color:${c.hasCostData ? "#00774A" : "#746767"};font-weight:600;">
                          ${c.hasCostData ? esc(formatMoney(c.grossProfit)) : "Tannarx yo‘q"}
                        </td>
                      </tr>
                    `
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          `
          }
        </section>

        <section class="prd-card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${PRODUCT_SUBVIEWS.map(
                (sv) => `
                <button
                  type="button"
                  data-an-prod-sub="${sv.id}"
                  class="prd-btn ${productSubView === sv.id ? "prd-btn-primary" : ""}"
                >
                  ${esc(sv.label)}
                </button>
              `
              ).join("")}
            </div>

            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <select id="anProductCatFilter" class="prd-select" style="min-width:190px;">
                <option value="all" ${productCategory === "all" ? "selected" : ""}>Barcha kategoriyalar (${allCategoryOptions.length})</option>
                ${allCategoryOptions
                  .map(
                    (catName) => `
                    <option value="${esc(catName)}" ${
                      productCategory === catName ? "selected" : ""
                    }>
                      ${esc(catName)}
                    </option>
                  `
                  )
                  .join("")}
              </select>

              <input
                id="anProductSearchInput"
                type="search"
                value="${esc(productSearch)}"
                placeholder="Mahsulot nomi yoki SKU..."
                class="prd-input"
                style="width:210px;"
              />
            </div>
          </div>

          ${
            filteredRows.length === 0
              ? `<div style="padding:32px;text-align:center;color:#746767;font-size:13px;">
                   Tanlangan filtr bo‘yicha mahsulotlar topilmadi.
                 </div>`
              : `
            <div class="prd-table-wrap">
              <table class="prd-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Mahsulot va SKU</th>
                    <th>Kategoriya</th>
                    <th>Sotuv miqdori</th>
                    <th>Buyurtmalar</th>
                    <th>Haqiqiy tushum</th>
                    <th>Yalpi foyda</th>
                    <th>Joriy qoldiq</th>
                  </tr>
                </thead>
                <tbody>
                  ${filteredRows
                    .map(
                      (p, idx) => `
                      <tr>
                        <td style="color:#746767;font-weight:700;">${idx + 1}</td>
                        <td>
                          <div class="prd-name-title">${esc(p.name)}</div>
                          <div class="prd-name-sub">
                            ${esc(p.sku)} • Narx: ${esc(formatMoney(p.catalogPrice))}
                            ${
                              p.neverSoldEver
                                ? `<span style="margin-left:6px;padding:1px 6px;border-radius:6px;background:#fef2f2;color:#b91c1c;font-weight:700;">Umuman sotilmagan</span>`
                                : ""
                            }
                            ${
                              p.returnedQuantity > 0
                                ? `<span style="margin-left:6px;color:#b91c1c;">(Qaytarilgan: ${formatQty(p.returnedQuantity, p.unit)})</span>`
                                : ""
                            }
                          </div>
                        </td>
                        <td>${esc(p.category)}</td>
                        <td>
                          <strong style="color:${p.soldQuantity > 0 ? "#402022" : "#A39A97"};">
                            ${formatQty(p.soldQuantity, p.unit)}
                          </strong>
                        </td>
                        <td>${p.ordersCount} ta</td>
                        <td>
                          <strong style="color:${p.revenue > 0 ? "#00774A" : "#A39A97"};">
                            ${esc(formatMoney(p.revenue))}
                          </strong>
                          ${
                            p.sharePercent > 0
                              ? `<div style="font-size:11px;color:#746767;">Ulush: ${p.sharePercent}%</div>`
                              : ""
                          }
                        </td>
                        <td style="color:${p.hasCostData ? "#00774A" : "#746767"};font-weight:600;">
                          ${p.hasCostData ? esc(formatMoney(p.grossProfit)) : "Tannarx yo‘q"}
                        </td>
                        <td>
                          <span style="font-weight:700;color:${
                            p.stockQuantity <= 0
                              ? "#b91c1c"
                              : p.stockQuantity <= p.minStock
                              ? "#b45309"
                              : "#5A3E3F"
                          };">
                            ${formatQty(p.stockQuantity, p.unit)}
                          </span>
                        </td>
                      </tr>
                    `
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          `
          }
        </section>
      `;
    }

    _renderCustomers() {
      const payload = this.state.customersPayload;
      const meta = this.state.meta;
      const {
        granularity,
        customerSubView,
        customerSegment,
        customerRegion,
        customerSearch,
        customerTrendMetric,
      } = this.state;

      if (!payload) {
        return `
          <div class="prd-card" style="padding:36px;text-align:center;color:#746767;">
            <strong style="display:block;color:#402022;margin-bottom:6px;">Mijozlar tahlili ma'lumotlari topilmadi</strong>
            Tanlangan davr bo‘yicha mijozlar yoki buyurtmalar mavjud emas.
          </div>
        `;
      }

      const {
        kpis,
        segmentsSummary = [],
        regionBreakdown = [],
        series = [],
        topByRevenue = [],
        topByOrders = [],
        loyalCustomers = [],
        atRiskCustomers = [],
        allCustomers = [],
      } = payload;

      const prevLabel = meta?.previousPeriod
        ? `${meta.previousPeriod.from} — ${meta.previousPeriod.to}`
        : "Oldingi davr";

      const cards = [
        {
          title: "Faol xarid qilgan mijozlar",
          value: `${Number(kpis.activeBuyers?.value || 0)} nafar`,
          prev: `${Number(kpis.activeBuyers?.previousValue || 0)} nafar (Bazadagi jami: ${Number(kpis.activeBuyers?.totalRegistered || 0)})`,
          growth: kpis.activeBuyers?.growth,
          accent: "#0d9488",
        },
        {
          title: "Yangi mijozlar",
          value: `${Number(kpis.newCustomers?.value || 0)} nafar`,
          prev: `${Number(kpis.newCustomers?.previousValue || 0)} nafar`,
          growth: kpis.newCustomers?.growth,
          accent: "#402022",
        },
        {
          title: "Takroriy xarid (Retention)",
          value: `${Number(kpis.repeatRate?.value || 0)}%`,
          prev: `${Number(kpis.repeatRate?.previousValue || 0)}% (Doimiy: ${Number(kpis.repeatRate?.repeatBuyersCount || 0)} nafar)`,
          growth: kpis.repeatRate?.growth,
          accent: "#00774A",
        },
        {
          title: "Mijozdan o‘rtacha tushum (ARPU)",
          value: formatMoney(kpis.avgRevenuePerBuyer?.value),
          prev: formatMoney(kpis.avgRevenuePerBuyer?.previousValue),
          growth: kpis.avgRevenuePerBuyer?.growth,
          accent: "#004762",
        },
      ];

      let baseRows = topByRevenue;
      if (customerSubView === "top_orders") baseRows = topByOrders;
      else if (customerSubView === "loyal") baseRows = loyalCustomers;
      else if (customerSubView === "at_risk") baseRows = atRiskCustomers;
      else if (customerSubView === "all") baseRows = allCustomers;

      const qNorm = customerSearch.trim().toLowerCase();
      const filteredRows = baseRows.filter((c) => {
        if (customerSegment !== "all" && c.segmentId !== customerSegment) return false;
        if (customerRegion !== "all" && c.region !== customerRegion) return false;
        if (qNorm) {
          const hay = `${c.name} ${c.phone} ${c.region} ${c.topProductName}`.toLowerCase();
          if (!hay.includes(qNorm)) return false;
        }
        return true;
      });

      const granTitleMap = {
        daily: "Kunlik",
        weekly: "Haftalik",
        monthly: "Oylik",
        yearly: "Yillik",
      };

      return `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(225px,1fr));gap:12px;margin-bottom:14px;">
          ${cards
            .map(
              (c) => `
              <div class="prd-card" style="padding:16px 18px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
                  <span style="font-size:12.5px;font-weight:600;color:#746767;">${esc(c.title)}</span>
                  ${renderGrowthBadge(c.growth)}
                </div>
                <div style="font-size:21px;font-weight:800;color:${c.accent};line-height:1.2;margin-bottom:8px;">
                  ${esc(c.value)}
                </div>
                <div style="font-size:11.5px;color:#746767;">
                  Oldingi davr (${esc(prevLabel)}): <strong style="color:#5A3E3F;">${esc(c.prev)}</strong>
                </div>
              </div>
            `
            )
            .join("")}
        </div>

        <section class="prd-card" style="margin-bottom:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
            <div>
              <h3 style="margin:0;font-size:15px;font-weight:800;color:#402022;">Mijozlar segmentatsiyasi (Xarid faolligi bo‘yicha)</h3>
              <p style="margin:2px 0 0;font-size:12px;color:#746767;">Segment ustiga bosing — pastdagi mijozlar jadvali avtomatik filtrlanadi</p>
            </div>
            <span class="prd-count-pill">Jami baza: ${allCustomers.length} nafar mijoz</span>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(185px,1fr));gap:10px;">
            ${segmentsSummary
              .map((seg) => {
                const isSelected = customerSegment === seg.id;
                return `
                  <button
                    type="button"
                    data-an-cust-seg-card="${esc(seg.id)}"
                    style="text-align:left;padding:12px 14px;border-radius:12px;cursor:pointer;background:${
                      isSelected ? "#E6F4EA" : "#FBF7F0"
                    };border:1.5px solid ${isSelected ? "#00774A" : "#EADFCD"};transition:all 0.15s;"
                  >
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                      <span style="font-size:12px;font-weight:700;color:#402022;">${esc(seg.label)}</span>
                      <span style="font-size:11px;font-weight:700;color:#746767;">${seg.sharePercent}%</span>
                    </div>
                    <div style="font-size:18px;font-weight:800;color:#00774A;margin-bottom:2px;">
                      ${seg.count} nafar
                    </div>
                    <div style="font-size:11.5px;color:#5A3E3F;font-weight:600;">
                      Davr tushumi: ${esc(formatMoney(seg.revenue))}
                    </div>
                    <div style="font-size:11px;color:#746767;margin-top:2px;">${esc(seg.desc)}</div>
                  </button>
                `;
              })
              .join("")}
          </div>
        </section>

        <section class="prd-card" style="margin-bottom:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
            <div>
              <h3 style="margin:0;font-size:15px;font-weight:800;color:#402022;">
                ${esc(granTitleMap[granularity] || "Kunlik")} mijozlar xarid dinamikasi
              </h3>
              <p style="margin:2px 0 0;font-size:12px;color:#746767;">
                Ustun ustiga olib boring — faol xaridorlar soni, yangi mijozlar va tushum ko‘rinadi
              </p>
            </div>

            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              ${GRANULARITIES.map(
                (g) => `
                <button
                  type="button"
                  data-an-gran="${g.id}"
                  class="prd-btn ${granularity === g.id ? "prd-btn-primary" : ""}"
                >
                  ${esc(g.label)}
                </button>
              `
              ).join("")}

              <button
                type="button"
                data-an-cust-metric="revenue"
                class="prd-btn ${customerTrendMetric === "revenue" ? "prd-btn-primary" : ""}"
              >
                Tushum
              </button>
              <button
                type="button"
                data-an-cust-metric="customers"
                class="prd-btn ${customerTrendMetric === "customers" ? "prd-btn-primary" : ""}"
              >
                Faol xaridorlar
              </button>
            </div>
          </div>

          <div id="anCustomerTrendChartHost"></div>
        </section>

        <section class="prd-card" style="margin-bottom:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
            <div>
              <h3 style="margin:0;font-size:15px;font-weight:800;color:#402022;">Hududlar bo‘yicha mijozlar va savdo tahlili</h3>
              <p style="margin:2px 0 0;font-size:12px;color:#746767;">Mijozlar geografiyasi va hududiy tushum ulushi</p>
            </div>
            <span class="prd-count-pill">${regionBreakdown.length} ta hudud</span>
          </div>

          ${
            regionBreakdown.length === 0
              ? `<div style="padding:24px;text-align:center;color:#746767;font-size:13px;">Hududlar bo‘yicha ma'lumot mavjud emas.</div>`
              : `
            <div class="prd-table-wrap">
              <table class="prd-table">
                <thead>
                  <tr>
                    <th>Hudud / Manzil</th>
                    <th>Jami mijozlar</th>
                    <th>Faol xaridorlar</th>
                    <th>Buyurtmalar</th>
                    <th>Haqiqiy tushum</th>
                    <th>Ulush</th>
                  </tr>
                </thead>
                <tbody>
                  ${regionBreakdown
                    .map(
                      (r) => `
                      <tr>
                        <td><strong>${esc(r.region)}</strong></td>
                        <td>${r.customersCount} nafar</td>
                        <td>${r.activeBuyersCount} nafar</td>
                        <td>${r.ordersCount} ta</td>
                        <td><strong style="color:#00774A;">${esc(formatMoney(r.revenue))}</strong></td>
                        <td style="min-width:130px;">
                          <div style="display:flex;align-items:center;gap:8px;">
                            <div style="flex:1;height:7px;background:#F6EFE3;border-radius:999px;overflow:hidden;">
                              <div style="height:100%;width:${Math.min(r.sharePercent, 100)}%;background:#0d9488;"></div>
                            </div>
                            <span style="font-size:12px;font-weight:700;color:#5A3E3F;">${r.sharePercent}%</span>
                          </div>
                        </td>
                      </tr>
                    `
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          `
          }
        </section>

        <section class="prd-card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${CUSTOMER_SUBVIEWS.map(
                (sv) => `
                <button
                  type="button"
                  data-an-cust-sub="${sv.id}"
                  class="prd-btn ${customerSubView === sv.id ? "prd-btn-primary" : ""}"
                >
                  ${esc(sv.label)}
                </button>
              `
              ).join("")}
            </div>

            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <select id="anCustomerSegFilter" class="prd-select" style="min-width:175px;">
                <option value="all" ${customerSegment === "all" ? "selected" : ""}>Barcha segmentlar</option>
                ${segmentsSummary
                  .map(
                    (s) => `
                    <option value="${esc(s.id)}" ${customerSegment === s.id ? "selected" : ""}>
                      ${esc(s.label)} (${s.count})
                    </option>
                  `
                  )
                  .join("")}
              </select>

              <select id="anCustomerRegionFilter" class="prd-select" style="min-width:170px;">
                <option value="all" ${customerRegion === "all" ? "selected" : ""}>Barcha hududlar (${regionBreakdown.length})</option>
                ${regionBreakdown
                  .map(
                    (r) => `
                    <option value="${esc(r.region)}" ${customerRegion === r.region ? "selected" : ""}>
                      ${esc(r.region)}
                    </option>
                  `
                  )
                  .join("")}
              </select>

              <input
                id="anCustomerSearchInput"
                type="search"
                value="${esc(customerSearch)}"
                placeholder="Ism, telefon yoki mahsulot..."
                class="prd-input"
                style="width:210px;"
              />
            </div>
          </div>

          ${
            filteredRows.length === 0
              ? `<div style="padding:32px;text-align:center;color:#746767;font-size:13px;">
                   Tanlangan filtr bo‘yicha mijozlar topilmadi.
                 </div>`
              : `
            <div class="prd-table-wrap">
              <table class="prd-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Mijoz va telefon</th>
                    <th>Hudud</th>
                    <th>Segment</th>
                    <th>Davr / Jami xarid</th>
                    <th>Davrdagi tushum</th>
                    <th>Jami tushum (LTV)</th>
                    <th>Oxirgi xarid / Asosiy tovar</th>
                  </tr>
                </thead>
                <tbody>
                  ${filteredRows
                    .map(
                      (c, idx) => `
                      <tr>
                        <td style="color:#746767;font-weight:700;">${idx + 1}</td>
                        <td>
                          <div class="prd-name-title">${esc(c.name)}</div>
                          <div class="prd-name-sub">${esc(c.phone)}</div>
                        </td>
                        <td>${esc(c.region)}</td>
                        <td>${renderSegmentBadge(c.segmentId, c.segmentLabel)}</td>
                        <td>
                          <strong>${c.periodOrdersCount} ta</strong>
                          <span style="color:#746767;font-size:12px;"> / ${c.totalOrdersCount} ta</span>
                        </td>
                        <td>
                          <strong style="color:${c.periodRevenue > 0 ? "#00774A" : "#A39A97"};">
                            ${esc(formatMoney(c.periodRevenue))}
                          </strong>
                          ${
                            c.sharePercent > 0
                              ? `<div style="font-size:11px;color:#746767;">Ulush: ${c.sharePercent}%</div>`
                              : ""
                          }
                        </td>
                        <td>
                          <strong style="color:#402022;">${esc(formatMoney(c.totalLifetimeRevenue))}</strong>
                          <div style="font-size:11px;color:#746767;">O‘rtacha: ${esc(formatMoney(c.averageOrderValue))}</div>
                        </td>
                        <td>
                          <div style="font-size:12.5px;font-weight:600;color:#402022;">
                            ${esc(c.lastOrderDate)}
                            ${
                              c.daysSinceLastOrder !== null
                                ? `<span style="color:${
                                    c.daysSinceLastOrder > 60 ? "#b91c1c" : "#746767"
                                  };font-weight:500;"> (${c.daysSinceLastOrder} kun oldin)</span>`
                                : ""
                            }
                          </div>
                          <div class="prd-name-sub" title="${esc(c.topProductName)}">
                            ${esc(c.topProductName)}
                          </div>
                        </td>
                      </tr>
                    `
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          `
          }
        </section>
      `;
    }

    // =========================================================================
    // 7-BOSQICH: OMBOR HISOBOTLARI (INVENTORY)
    // =========================================================================

    _renderInventory() {
      const payload = this.state.inventoryPayload;
      const meta = this.state.meta;
      const {
        granularity,
        inventorySubView,
        inventoryCategory,
        inventoryStatusFilter,
        inventorySearch,
        inventoryChartMode,
      } = this.state;

      if (!payload) {
        return `
          <div class="prd-card" style="padding:36px;text-align:center;color:#746767;">
            <strong style="display:block;color:#402022;margin-bottom:6px;">Ombor hisoboti ma'lumotlari topilmadi</strong>
            Mahsulotlar yoki ombor harakatlari jurnali yuklanmadi.
          </div>
        `;
      }

      const {
        kpis,
        healthSummary = {},
        series = [],
        categoryBreakdown = [],
        lowStockItems = [],
        deadStockItems = [],
        recentMovements = [],
        allInventoryItems = [],
      } = payload;

      const prevLabel = meta?.previousPeriod
        ? `${meta.previousPeriod.from} — ${meta.previousPeriod.to}`
        : "Oldingi davr";

      const cards = [
        {
          title: "Ombor qiymati (Sotuv narxida)",
          value: formatMoney(kpis.retailStockValue?.value),
          sub: `Jami: ${Number(kpis.retailStockValue?.totalProductsCount || 0)} xil tovar (${formatQty(kpis.retailStockValue?.totalStockUnits || 0)} birlik)`,
          growth: null,
          accent: "#00774A",
        },
        {
          title: "Ombor qiymati (Tannarx bo‘yicha)",
          value: formatMoney(kpis.costStockValue?.value),
          sub: `Kutilayotgan yalpi foyda: ${formatMoney(kpis.costStockValue?.potentialGrossProfit)} (${Number(kpis.costStockValue?.coveredProductsCount || 0)}/${Number(kpis.costStockValue?.totalProductsCount || 0)} tovarda tannarx bor)`,
          growth: null,
          accent: "#004762",
        },
        {
          title: "Diqqat talab tovarlar (Kam / Tugagan)",
          value: `${Number(kpis.attentionItemsCount?.value || 0)} xil`,
          sub: `Tugagan: ${Number(kpis.attentionItemsCount?.outOfStockCount || 0)} • Kam qoldiq: ${Number(kpis.attentionItemsCount?.lowStockCount || 0)} • Harakatsiz: ${Number(kpis.attentionItemsCount?.deadStockCount || 0)}`,
          growth: null,
          accent: Number(kpis.attentionItemsCount?.value || 0) > 0 ? "#b91c1c" : "#00774A",
        },
        {
          title: "Davr ichidagi chiqim qiymati",
          value: formatMoney(kpis.periodOutflowValue?.value),
          sub: `Oldingi davr (${prevLabel}): ${formatMoney(kpis.periodOutflowValue?.previousValue)} • Kirim: ${formatMoney(kpis.periodOutflowValue?.inflowValue)}`,
          growth: kpis.periodOutflowValue?.growth,
          accent: "#c2410c",
        },
      ];

      const healthCards = [
        {
          id: "healthy",
          label: "Yetarli qoldiq",
          count: Number(healthSummary.healthyCount || 0),
          desc: "Minimal chegaradan yuqori faol tovarlar",
          accent: "#00774A",
        },
        {
          id: "low_stock",
          label: "Kam qoldiq (Re-order)",
          count: Number(healthSummary.lowStockCount || 0),
          desc: "Mavjud qoldiq min_stock ga yetgan",
          accent: "#b45309",
        },
        {
          id: "out_of_stock",
          label: "Tugagan (0 qoldiq)",
          count: Number(healthSummary.outOfStockCount || 0),
          desc: "Omborda umuman qolmagan mahsulotlar",
          accent: "#b91c1c",
        },
        {
          id: "dead_stock",
          label: "Harakatsiz zaxira (60+ kun)",
          count: Number(healthSummary.deadStockCount || 0),
          desc: "Oxirgi 60 kunda sotilmagan qoldiqlar",
          accent: "#746767",
        },
      ];

      const granTitleMap = {
        daily: "Kunlik",
        weekly: "Haftalik",
        monthly: "Oylik",
        yearly: "Yillik",
      };

      const categoryNamesSet = new Set();
      categoryBreakdown.forEach((c) => {
        if (c.category) categoryNamesSet.add(c.category);
      });
      allInventoryItems.forEach((i) => {
        if (i.category) categoryNamesSet.add(i.category);
      });
      const allCategoryOptions = Array.from(categoryNamesSet);

      const qNorm = inventorySearch.trim().toLowerCase();
      const isMovementsView = inventorySubView === "movements";

      let filteredItems = [];
      let filteredMovements = [];

      if (isMovementsView) {
        filteredMovements = recentMovements.filter((m) => {
          if (qNorm) {
            const hay = `${m.productName} ${m.sku} ${m.typeLabel} ${m.reason}`.toLowerCase();
            if (!hay.includes(qNorm)) return false;
          }
          return true;
        });
      } else {
        let baseItems = lowStockItems;
        if (inventorySubView === "all") baseItems = allInventoryItems;
        else if (inventorySubView === "dead_stock") baseItems = deadStockItems;

        filteredItems = baseItems.filter((item) => {
          if (inventoryCategory !== "all" && item.category !== inventoryCategory) return false;
          if (inventoryStatusFilter !== "all" && item.stockStatus !== inventoryStatusFilter) {
            return false;
          }
          if (qNorm) {
            const hay = `${item.name} ${item.sku} ${item.category}`.toLowerCase();
            if (!hay.includes(qNorm)) return false;
          }
          return true;
        });
      }

      return `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(225px,1fr));gap:12px;margin-bottom:14px;">
          ${cards
            .map(
              (c) => `
              <div class="prd-card" style="padding:16px 18px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
                  <span style="font-size:12.5px;font-weight:600;color:#746767;">${esc(c.title)}</span>
                  ${renderGrowthBadge(c.growth)}
                </div>
                <div style="font-size:21px;font-weight:800;color:${c.accent};line-height:1.2;margin-bottom:8px;">
                  ${esc(c.value)}
                </div>
                <div style="font-size:11.5px;color:#746767;">
                  ${esc(c.sub)}
                </div>
              </div>
            `
            )
            .join("")}
        </div>

        <section class="prd-card" style="margin-bottom:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
            <div>
              <h3 style="margin:0;font-size:15px;font-weight:800;color:#402022;">Ombor zaxirasi holati va band qilingan tovarlar</h3>
              <p style="margin:2px 0 0;font-size:12px;color:#746767;">Holat kartochkasini bosing — pastdagi ombor jadvali avtomatik filtrlanadi</p>
            </div>
            <span class="prd-count-pill">Band qilingan zaxira: ${formatQty(healthSummary.totalReservedUnits || 0)} birlik</span>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(195px,1fr));gap:10px;">
            ${healthCards
              .map((hc) => {
                const isSelected = inventoryStatusFilter === hc.id;
                return `
                  <button
                    type="button"
                    data-an-inv-status-card="${esc(hc.id)}"
                    style="text-align:left;padding:12px 14px;border-radius:12px;cursor:pointer;background:${
                      isSelected ? "#E6F4EA" : "#FBF7F0"
                    };border:1.5px solid ${isSelected ? "#00774A" : "#EADFCD"};transition:all 0.15s;"
                  >
                    <div style="font-size:12px;font-weight:700;color:#402022;margin-bottom:4px;">${esc(hc.label)}</div>
                    <div style="font-size:20px;font-weight:800;color:${hc.accent};margin-bottom:3px;">${hc.count} xil</div>
                    <div style="font-size:11px;color:#746767;">${esc(hc.desc)}</div>
                  </button>
                `;
              })
              .join("")}
          </div>
        </section>

        <section class="prd-card" style="margin-bottom:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
            <div>
              <h3 style="margin:0;font-size:15px;font-weight:800;color:#402022;">
                ${esc(granTitleMap[granularity] || "Kunlik")} ombor kirim va chiqim dinamikasi
              </h3>
              <p style="margin:2px 0 0;font-size:12px;color:#746767;">
                Yashil ustun — omborga kirim, to‘q sariq ustun — sotuv va hisobdan chiqarish chiqimi
              </p>
            </div>

            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              ${GRANULARITIES.map(
                (g) => `
                <button
                  type="button"
                  data-an-gran="${g.id}"
                  class="prd-btn ${granularity === g.id ? "prd-btn-primary" : ""}"
                >
                  ${esc(g.label)}
                </button>
              `
              ).join("")}

              <button
                type="button"
                data-an-inv-mode="value"
                class="prd-btn ${inventoryChartMode === "value" ? "prd-btn-primary" : ""}"
              >
                Qiymat (so‘m)
              </button>
              <button
                type="button"
                data-an-inv-mode="qty"
                class="prd-btn ${inventoryChartMode === "qty" ? "prd-btn-primary" : ""}"
              >
                Miqdor (birlik)
              </button>
            </div>
          </div>

          <div id="anInventoryChartHost"></div>
        </section>

        <section class="prd-card" style="margin-bottom:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
            <div>
              <h3 style="margin:0;font-size:15px;font-weight:800;color:#402022;">Kategoriyalar bo‘yicha ombor qoldig‘i va qiymati</h3>
              <p style="margin:2px 0 0;font-size:12px;color:#746767;">Har bir kategoriyadagi mavjud tovarlar, band zaxira va ombor kapitali</p>
            </div>
            <span class="prd-count-pill">${categoryBreakdown.length} ta kategoriya</span>
          </div>

          ${
            categoryBreakdown.length === 0
              ? `<div style="padding:24px;text-align:center;color:#746767;font-size:13px;">Kategoriyalar bo‘yicha ombor ma'lumoti topilmadi.</div>`
              : `
            <div class="prd-table-wrap">
              <table class="prd-table">
                <thead>
                  <tr>
                    <th>Kategoriya</th>
                    <th>Mavjud / Jami tovar</th>
                    <th>Jami qoldiq (Band)</th>
                    <th>Kam / Tugagan</th>
                    <th>Sotuv qiymati</th>
                    <th>Tannarx qiymati</th>
                    <th>Ulush</th>
                  </tr>
                </thead>
                <tbody>
                  ${categoryBreakdown
                    .map(
                      (c) => `
                      <tr>
                        <td><strong>${esc(c.category)}</strong></td>
                        <td>${c.inStockCount} / ${c.productsCount} xil</td>
                        <td>
                          <strong>${formatQty(c.totalStockQty)}</strong>
                          ${
                            c.reservedQty > 0
                              ? `<span style="font-size:11.5px;color:#402022;"> (Band: ${formatQty(c.reservedQty)})</span>`
                              : ""
                          }
                        </td>
                        <td>
                          <span style="color:#b45309;font-weight:700;">${c.lowStockCount}</span> /
                          <span style="color:#b91c1c;font-weight:700;">${c.outOfStockCount}</span>
                        </td>
                        <td><strong style="color:#00774A;">${esc(formatMoney(c.retailValue))}</strong></td>
                        <td style="color:#5A3E3F;">${esc(formatMoney(c.costValue))}</td>
                        <td style="min-width:120px;">
                          <div style="display:flex;align-items:center;gap:8px;">
                            <div style="flex:1;height:7px;background:#F6EFE3;border-radius:999px;overflow:hidden;">
                              <div style="height:100%;width:${Math.min(c.sharePercent, 100)}%;background:#FF6800;"></div>
                            </div>
                            <span style="font-size:12px;font-weight:700;color:#5A3E3F;">${c.sharePercent}%</span>
                          </div>
                        </td>
                      </tr>
                    `
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          `
          }
        </section>

        <section class="prd-card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${INVENTORY_SUBVIEWS.map(
                (sv) => `
                <button
                  type="button"
                  data-an-inv-sub="${sv.id}"
                  class="prd-btn ${inventorySubView === sv.id ? "prd-btn-primary" : ""}"
                >
                  ${esc(sv.label)}
                </button>
              `
              ).join("")}
            </div>

            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${
                !isMovementsView
                  ? `
                <select id="anInvCatFilter" class="prd-select" style="min-width:185px;">
                  <option value="all" ${inventoryCategory === "all" ? "selected" : ""}>Barcha kategoriyalar (${allCategoryOptions.length})</option>
                  ${allCategoryOptions
                    .map(
                      (catName) => `
                      <option value="${esc(catName)}" ${
                        inventoryCategory === catName ? "selected" : ""
                      }>
                        ${esc(catName)}
                      </option>
                    `
                    )
                    .join("")}
                </select>

                <select id="anInvStatusFilter" class="prd-select" style="min-width:165px;">
                  <option value="all" ${inventoryStatusFilter === "all" ? "selected" : ""}>Barcha holatlar</option>
                  <option value="out_of_stock" ${inventoryStatusFilter === "out_of_stock" ? "selected" : ""}>Tugagan (0)</option>
                  <option value="low_stock" ${inventoryStatusFilter === "low_stock" ? "selected" : ""}>Kam qoldiq</option>
                  <option value="dead_stock" ${inventoryStatusFilter === "dead_stock" ? "selected" : ""}>Harakatsiz zaxira</option>
                  <option value="healthy" ${inventoryStatusFilter === "healthy" ? "selected" : ""}>Yetarli qoldiq</option>
                </select>
              `
                  : ""
              }

              <input
                id="anInvSearchInput"
                type="search"
                value="${esc(inventorySearch)}"
                placeholder="${isMovementsView ? "Mahsulot, SKU yoki izoh..." : "Mahsulot nomi yoki SKU..."}"
                class="prd-input"
                style="width:215px;"
              />
            </div>
          </div>

          ${
            isMovementsView
              ? filteredMovements.length === 0
                ? `<div style="padding:32px;text-align:center;color:#746767;font-size:13px;">
                     Tanlangan davr va filtr bo‘yicha ombor harakatlari topilmadi.
                   </div>`
                : `
                <div class="prd-table-wrap">
                  <table class="prd-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Sana va vaqt</th>
                        <th>Mahsulot va SKU</th>
                        <th>Harakat turi</th>
                        <th>Miqdor</th>
                        <th>Qoldiq o‘zgarishi</th>
                        <th>Taxminiy qiymat</th>
                        <th>Sabab / Izoh</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${filteredMovements
                        .map(
                          (m, idx) => `
                          <tr>
                            <td style="color:#746767;font-weight:700;">${idx + 1}</td>
                            <td style="white-space:nowrap;font-size:12.5px;color:#5A3E3F;">${esc(m.createdAtFormatted)}</td>
                            <td>
                              <div class="prd-name-title">${esc(m.productName)}</div>
                              <div class="prd-name-sub">${esc(m.sku)}</div>
                            </td>
                            <td>${renderMovementKindBadge(m.kind, m.typeLabel)}</td>
                            <td>
                              <strong style="color:${
                                m.kind === "inflow"
                                  ? "#00774A"
                                  : m.kind === "outflow"
                                  ? "#c2410c"
                                  : "#402022"
                              };">
                                ${m.kind === "inflow" ? "+" : m.kind === "outflow" ? "-" : ""}${formatQty(m.absQuantity, m.unit)}
                              </strong>
                            </td>
                            <td style="font-size:12.5px;color:#746767;">
                              ${
                                m.previousStock !== null && m.newStock !== null
                                  ? `${formatQty(m.previousStock)} → <strong>${formatQty(m.newStock)}</strong>`
                                  : "—"
                              }
                            </td>
                            <td><strong>${esc(formatMoney(m.estimatedValue))}</strong></td>
                            <td style="font-size:12.5px;color:#746767;max-width:220px;">${esc(m.reason)}</td>
                          </tr>
                        `
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>
              `
              : filteredItems.length === 0
              ? `<div style="padding:32px;text-align:center;color:#746767;font-size:13px;">
                   Tanlangan filtr bo‘yicha ombor mahsulotlari topilmadi.
                 </div>`
              : `
              <div class="prd-table-wrap">
                <table class="prd-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Mahsulot va SKU</th>
                      <th>Kategoriya</th>
                      <th>Jami / Band / Mavjud</th>
                      <th>Min. chegara</th>
                      <th>Sotuv tezligi / Yetarlilik</th>
                      <th>Sotuv / Tannarx qiymati</th>
                      <th>Holat</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${filteredItems
                      .map(
                        (item, idx) => `
                        <tr>
                          <td style="color:#746767;font-weight:700;">${idx + 1}</td>
                          <td>
                            <div class="prd-name-title">${esc(item.name)}</div>
                            <div class="prd-name-sub">
                              ${esc(item.sku)} • Oxirgi sotuv: ${esc(item.lastSoldDate)}
                            </div>
                          </td>
                          <td>${esc(item.category)}</td>
                          <td>
                            <strong>${formatQty(item.stockQuantity, item.unit)}</strong>
                            <div class="prd-name-sub">
                              Band: ${formatQty(item.reservedQuantity)} • Mavjud: <strong style="color:#402022;">${formatQty(item.availableQuantity)}</strong>
                            </div>
                          </td>
                          <td>${item.minStock > 0 ? formatQty(item.minStock, item.unit) : "—"}</td>
                          <td>
                            <div style="font-size:12.5px;color:#402022;">
                              ${item.dailyVelocity > 0 ? `${item.dailyVelocity} ${esc(item.unit)}/kun` : "0 / kun"}
                            </div>
                            <div class="prd-name-sub">
                              ${
                                item.daysOfSupply !== null
                                  ? `Taxminan <strong>${item.daysOfSupply} kun</strong>ga yetadi`
                                  : "Tezlik aniqlanmagan"
                              }
                            </div>
                          </td>
                          <td>
                            <strong style="color:#00774A;">${esc(formatMoney(item.retailValue))}</strong>
                            <div class="prd-name-sub">
                              Tannarx: ${item.costValue !== null ? esc(formatMoney(item.costValue)) : "Yo‘q"}
                            </div>
                          </td>
                          <td>${renderStockStatusBadge(item.stockStatus, item.stockStatusLabel)}</td>
                        </tr>
                      `
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>
            `
          }
        </section>
      `;
    }

    // =========================================================================
    // 8-BOSQICH: HISOBOTLAR ARXIVI (ARCHIVE)
    // =========================================================================

    _renderArchive() {
      const payload = this.state.archivePayload;
      const { archiveSectionFilter, archiveSearch } = this.state;

      if (!payload) {
        return `
          <div class="prd-card" style="padding:36px;text-align:center;color:#746767;">
            <strong style="display:block;color:#402022;margin-bottom:6px;">Hisobotlar arxivi ma'lumotlari yuklanmadi</strong>
            Audit jurnali bilan bog‘lanishda xatolik yuz berdi.
          </div>
        `;
      }

      const { kpis = {}, sectionBreakdown = [], entries = [] } = payload;

      const cards = [
        {
          title: "Jami eksport qilingan hisobotlar",
          value: `${Number(kpis.totalExports || 0)} ta`,
          sub: `Tanlangan davrda yuklangan: ${Number(kpis.periodExports || 0)} ta`,
          accent: "#402022",
        },
        {
          title: "Oxirgi yuklab olingan hisobot",
          value: kpis.latestReport ? kpis.latestReport.sectionLabel : "Hali eksport yo‘q",
          sub: kpis.latestReport
            ? `${kpis.latestReport.createdAtFormatted} (${kpis.latestReport.format})`
            : "Yuqoridagi Excel tugmasi orqali hisobot yarating",
          accent: "#00774A",
        },
        {
          title: "Eng ko‘p yuklangan bo‘lim",
          value: kpis.mostPopularSection ? kpis.mostPopularSection.sectionLabel : "—",
          sub: kpis.mostPopularSection
            ? `${kpis.mostPopularSection.count} marta (${kpis.mostPopularSection.sharePercent}%)`
            : "Statistika shakllanmoqda",
          accent: "#004762",
        },
        {
          title: "Faol administratorlar",
          value: `${Number(kpis.activeAdminsCount || 0)} nafar`,
          sub: "Barcha eksportlar audit jurnalida qayd etiladi",
          accent: "#402022",
        },
      ];

      const qNorm = archiveSearch.trim().toLowerCase();
      const filteredEntries = entries.filter((item) => {
        if (archiveSectionFilter !== "all" && item.section !== archiveSectionFilter) {
          return false;
        }
        if (qNorm) {
          const hay = `${item.sectionLabel} ${item.fileName} ${item.actorName} ${item.actorEmail} ${item.periodLabel}`.toLowerCase();
          if (!hay.includes(qNorm)) return false;
        }
        return true;
      });

      return `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(225px,1fr));gap:12px;margin-bottom:14px;">
          ${cards
            .map(
              (c) => `
              <div class="prd-card" style="padding:16px 18px;">
                <div style="font-size:12.5px;font-weight:600;color:#746767;margin-bottom:8px;">${esc(c.title)}</div>
                <div style="font-size:19px;font-weight:800;color:${c.accent};line-height:1.25;margin-bottom:8px;">
                  ${esc(c.value)}
                </div>
                <div style="font-size:11.5px;color:#746767;">
                  ${esc(c.sub)}
                </div>
              </div>
            `
            )
            .join("")}
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:14px;margin-bottom:14px;">
          <section class="prd-card">
            <h3 style="margin:0 0 4px;font-size:15px;font-weight:800;color:#402022;">Bo‘limlar bo‘yicha yuklab olishlar grafigi</h3>
            <p style="margin:0 0 12px;font-size:12px;color:#746767;">Qaysi hisobot turlari eng ko‘p eksport qilinayotganini ko‘rsatadi</p>
            <div id="anArchiveChartHost"></div>
          </section>

          <section class="prd-card">
            <h3 style="margin:0 0 10px;font-size:15px;font-weight:800;color:#402022;">Bo‘limlar kesimida eksport ulushi</h3>
            ${
              sectionBreakdown.length === 0
                ? `<div style="padding:24px;text-align:center;color:#746767;font-size:13px;">Hali birorta ham hisobot eksport qilinmagan.</div>`
                : `
              <div style="display:flex;flex-direction:column;gap:12px;">
                ${sectionBreakdown
                  .map(
                    (s) => `
                    <div>
                      <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px;">
                        <strong style="color:#402022;">${esc(s.sectionLabel)}</strong>
                        <span style="color:#746767;">${s.count} ta (<strong>${s.sharePercent}%</strong>) • Oxirgi: ${esc(s.lastExportedAt)}</span>
                      </div>
                      <div style="height:8px;border-radius:999px;background:#F6EFE3;overflow:hidden;">
                        <div style="height:100%;width:${Math.min(s.sharePercent, 100)}%;background:#004762;border-radius:999px;"></div>
                      </div>
                    </div>
                  `
                  )
                  .join("")}
              </div>
            `
            }
          </section>
        </div>

        <section class="prd-card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
            <div>
              <h3 style="margin:0;font-size:15px;font-weight:800;color:#402022;">Eksport qilingan hisobotlar jurnali (Audit tarixi)</h3>
              <p style="margin:2px 0 0;font-size:12px;color:#746767;">
                Istalgan avvalgi hisobotni «Qayta yuklash» tugmasi orqali o‘sha davr parametrlari bilan qayta yuklab olishingiz mumkin
              </p>
            </div>

            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <select id="anArchiveSecFilter" class="prd-select" style="min-width:190px;">
                <option value="all" ${archiveSectionFilter === "all" ? "selected" : ""}>Barcha bo‘limlar (${entries.length})</option>
                ${Object.entries(SECTION_LABELS_UZ)
                  .filter(([k]) => k !== "archive")
                  .map(
                    ([k, lbl]) => `
                    <option value="${esc(k)}" ${archiveSectionFilter === k ? "selected" : ""}>
                      ${esc(lbl)}
                    </option>
                  `
                  )
                  .join("")}
              </select>

              <input
                id="anArchiveSearchInput"
                type="search"
                value="${esc(archiveSearch)}"
                placeholder="Fayl nomi, admin yoki davr..."
                class="prd-input"
                style="width:220px;"
              />
            </div>
          </div>

          ${
            filteredEntries.length === 0
              ? `<div style="padding:36px;text-align:center;color:#746767;font-size:13px;">
                   <strong style="display:block;color:#402022;margin-bottom:4px;">Arxiv yozuvlari topilmadi</strong>
                   Yuqoridagi «Excel (Joriy bo‘lim)» yoki «Yig‘ma Excel (Barchasi)» tugmasini bosganingizda har bir yuklab olish shu yerda saqlanadi.
                 </div>`
              : `
            <div class="prd-table-wrap">
              <table class="prd-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Eksport vaqti</th>
                    <th>Bo‘lim</th>
                    <th>Tanlangan davr</th>
                    <th>Fayl nomi va format</th>
                    <th>Administrator</th>
                    <th>Amal</th>
                  </tr>
                </thead>
                <tbody>
                  ${filteredEntries
                    .map(
                      (item, idx) => `
                      <tr>
                        <td style="color:#746767;font-weight:700;">${idx + 1}</td>
                        <td style="white-space:nowrap;font-size:12.5px;color:#5A3E3F;">
                          <strong>${esc(item.createdAtFormatted)}</strong>
                        </td>
                        <td>
                          <span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:11.5px;font-weight:700;background:#E3F4F6;color:#075985;">
                            ${esc(item.sectionLabel)}
                          </span>
                        </td>
                        <td>
                          <div style="font-size:12.5px;font-weight:600;color:#402022;">${esc(item.periodLabel)}</div>
                          <div class="prd-name-sub">${esc(item.presetLabel)}</div>
                        </td>
                        <td>
                          <div class="prd-name-title">${esc(item.fileName)}</div>
                          <div class="prd-name-sub">
                            Format: <strong>${esc(item.format)}</strong>
                            ${item.rowsCount > 0 ? ` • ${item.rowsCount} ta qator` : ""}
                          </div>
                        </td>
                        <td>
                          <div style="font-size:12.5px;font-weight:600;color:#402022;">${esc(item.actorName)}</div>
                          ${item.actorEmail ? `<div class="prd-name-sub">${esc(item.actorEmail)}</div>` : ""}
                        </td>
                        <td>
                          <button
                            type="button"
                            data-an-reexport-id="${esc(item.id)}"
                            class="prd-btn"
                            style="border-color:#FF6800;color:#00774A;font-weight:700;padding:5px 10px;font-size:12px;"
                            ${this.state.exportingType ? "disabled" : ""}
                          >
                            Qayta yuklash
                          </button>
                        </td>
                      </tr>
                    `
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          `
          }
        </section>
      `;
    }

    _renderPendingStageNotice(tabObj) {
      return `
        <section class="prd-card" style="padding:36px;text-align:center;">
          <span class="prd-count-pill" style="margin-bottom:10px;">${esc(tabObj.stage || "Rejada")}</span>
          <h3 style="margin:6px 0;font-size:17px;font-weight:800;color:#402022;">«${esc(tabObj.label)}» bo‘limi</h3>
          <p style="margin:0 auto;max-width:520px;font-size:13px;color:#746767;">
            Ushbu bo‘lim tez orada faollashtiriladi.
          </p>
        </section>
      `;
    }

    render() {
      if (!this.container) return;
      const { activeTab, preset, dateFrom, dateTo, loading, exportingType, notice, error } = this.state;
      const activeTabObj = TABS.find((t) => t.id === activeTab) || TABS[0];

      this.container.innerHTML = `
        <div class="prd-wrap">
          <section class="prd-card" style="margin-bottom:14px;">
            <div class="prd-header">
              <div>
                <div class="prd-title-row">
                  <h2 class="prd-title">Tahlil va hisobotlar</h2>
                  <span class="prd-count-pill">1–8-bosqichlar: To‘liq tahlil markazi</span>
                </div>
                <p class="prd-subtitle">Bogbon Agromarket savdo, mahsulotlar, mijozlar, ombor va hisobotlar arxivi markazi</p>
              </div>

              <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                <select id="anPresetSelect" class="prd-select" style="min-width:155px;">
                  ${PRESETS.map(
                    (p) =>
                      `<option value="${p.id}" ${preset === p.id ? "selected" : ""}>${esc(p.label)}</option>`
                  ).join("")}
                </select>

                <input
                  id="anDateFrom"
                  type="date"
                  value="${esc(dateFrom)}"
                  class="prd-input"
                  style="width:auto;"
                  title="Boshlanish sanasi"
                />
                <input
                  id="anDateTo"
                  type="date"
                  value="${esc(dateTo)}"
                  class="prd-input"
                  style="width:auto;"
                  title="Tugash sanasi"
                />
                <button id="anApplyRangeBtn" type="button" class="prd-btn prd-btn-primary">
                  Qo‘llash
                </button>

                <button
                  id="anExportSectionBtn"
                  type="button"
                  class="prd-btn"
                  style="border-color:#FF6800;color:#00774A;font-weight:700;"
                  ${!activeTabObj.ready || loading || exportingType ? "disabled" : ""}
                  title="Joriy ochiq bo‘limni alohida Excel faylga yuklash"
                >
                  <i data-lucide="file-spreadsheet" style="width:15px;height:15px;"></i>
                  ${exportingType === "section" ? "Tayyorlanmoqda..." : "Excel (Joriy bo‘lim)"}
                </button>

                <button
                  id="anExportFullBtn"
                  type="button"
                  class="prd-btn"
                  style="background:#402022;color:#ffffff;border-color:#402022;font-weight:700;"
                  ${loading || exportingType ? "disabled" : ""}
                  title="Barcha bo‘limlarni bitta yig‘ma jadval va Excel faylga yuklash"
                >
                  <i data-lucide="download" style="width:15px;height:15px;"></i>
                  ${exportingType === "full" ? "Yig‘ilmoqda..." : "Yig‘ma Excel (Barchasi)"}
                </button>
              </div>
            </div>

            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:14px;padding-top:12px;border-top:1px solid #F6EFE3;">
              ${TABS.map(
                (t) => `
                <button
                  type="button"
                  data-an-tab="${t.id}"
                  class="prd-btn ${activeTab === t.id ? "prd-btn-primary" : ""}"
                >
                  ${esc(t.label)}
                </button>
              `
              ).join("")}
            </div>
          </section>

          ${
            notice
              ? `<div style="margin-bottom:12px;padding:11px 14px;border-radius:12px;background:#E6F4EA;border:1px solid #B9E4C5;color:#144835;font-size:13px;font-weight:600;display:flex;justify-content:space-between;align-items:center;gap:10px;">
                   <span>${esc(notice)}</span>
                   <button id="anCloseNoticeBtn" type="button" class="prd-btn" style="padding:3px 9px;font-size:12px;">Yopish</button>
                 </div>`
              : ""
          }

          ${
            error
              ? `<div class="prd-alert prd-alert-error" style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
                   <span>${esc(error)}</span>
                   <div style="display:flex;gap:8px;">
                     <button id="anRetryBtn" type="button" class="prd-btn">Qayta urinish</button>
                     <button id="anLoginBtn" type="button" class="prd-btn prd-btn-primary">Administrator kirishi</button>
                   </div>
                 </div>`
              : ""
          }

          ${
            !activeTabObj.ready
              ? this._renderPendingStageNotice(activeTabObj)
              : loading
              ? this._renderSkeleton()
              : activeTab === "sales"
              ? this._renderSales()
              : activeTab === "products"
              ? this._renderProducts()
              : activeTab === "customers"
              ? this._renderCustomers()
              : activeTab === "inventory"
              ? this._renderInventory()
              : activeTab === "archive"
              ? this._renderArchive()
              : this._renderOverview()
          }
        </div>
      `;

      this._bindEvents();

      if (!loading) {
        const charts = global.BogbonAdmin.analyticsCharts;
        if (activeTab === "overview" && this.state.overviewPayload) {
          const chartHost = this.container.querySelector("#anOverviewChartHost");
          charts?.renderTrendChart(
            chartHost,
            this.state.overviewPayload.trendSeries || [],
            { metric: "revenue" }
          );
        } else if (activeTab === "sales" && this.state.salesPayload) {
          const salesHost = this.container.querySelector("#anSalesChartHost");
          charts?.renderTrendChart(
            salesHost,
            this.state.salesPayload.series || [],
            { metric: this.state.salesMetric }
          );
        } else if (activeTab === "products" && this.state.productsPayload) {
          const prodHost = this.container.querySelector("#anProductTrendChartHost");
          const selProd = this.state.productsPayload.selectedProduct;
          charts?.renderTrendChart(
            prodHost,
            this.state.productsPayload.series || [],
            {
              metric: this.state.productTrendMetric,
              unit: selProd ? selProd.unit : "",
            }
          );
        } else if (activeTab === "customers" && this.state.customersPayload) {
          const custHost = this.container.querySelector("#anCustomerTrendChartHost");
          charts?.renderTrendChart(
            custHost,
            this.state.customersPayload.series || [],
            { metric: this.state.customerTrendMetric }
          );
        } else if (activeTab === "inventory" && this.state.inventoryPayload) {
          const invHost = this.container.querySelector("#anInventoryChartHost");
          const invSeries = this.state.inventoryPayload.series || [];
          if (typeof charts?.renderInventoryMovementChart === "function") {
            charts.renderInventoryMovementChart(invHost, invSeries, {
              mode: this.state.inventoryChartMode,
            });
          } else {
            charts?.renderTrendChart(invHost, invSeries, { metric: "outflow" });
          }
        } else if (activeTab === "archive" && this.state.archivePayload) {
          const archHost = this.container.querySelector("#anArchiveChartHost");
          const breakdown = (this.state.archivePayload.sectionBreakdown || []).map((b) => ({
            ...b,
            label: b.sectionLabel,
            date: b.sectionLabel,
          }));
          charts?.renderTrendChart(archHost, breakdown, { metric: "exports" });
        }
      }

      if (global.lucide && typeof global.lucide.createIcons === "function") {
        global.lucide.createIcons({ root: this.container });
      }
    }

    _bindEvents() {
      const root = this.container;

      root.querySelectorAll("[data-an-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const nextTab = btn.getAttribute("data-an-tab");
          if (nextTab === this.state.activeTab) return;
          this.state.activeTab = nextTab;
          this.state.notice = null;
          this.loadActiveSection();
        });
      });

      root.querySelectorAll("[data-an-gran]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const g = btn.getAttribute("data-an-gran");
          if (!g || g === this.state.granularity) return;
          this.state.granularity = g;
          this.loadActiveSection();
        });
      });

      root.querySelectorAll("[data-an-metric]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const m = btn.getAttribute("data-an-metric");
          if (!m || m === this.state.salesMetric) return;
          this.state.salesMetric = m;
          this.render();
        });
      });

      root.querySelectorAll("[data-an-prod-metric]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const m = btn.getAttribute("data-an-prod-metric");
          if (!m || m === this.state.productTrendMetric) return;
          this.state.productTrendMetric = m;
          this.render();
        });
      });

      root.querySelectorAll("[data-an-prod-sub]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const sv = btn.getAttribute("data-an-prod-sub");
          if (!sv || sv === this.state.productSubView) return;
          this.state.productSubView = sv;
          this.render();
        });
      });

      root.querySelector("#anProductSelect")?.addEventListener("change", (e) => {
        this.state.selectedProductId = e.target.value;
        this.loadActiveSection();
      });

      root.querySelector("#anProductCatFilter")?.addEventListener("change", (e) => {
        this.state.productCategory = e.target.value;
        this.render();
      });

      root.querySelector("#anProductSearchInput")?.addEventListener("input", (e) => {
        this.state.productSearch = e.target.value;
        this.render();
      });

      // Mijozlar tahlili eventlari
      root.querySelectorAll("[data-an-cust-metric]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const m = btn.getAttribute("data-an-cust-metric");
          if (!m || m === this.state.customerTrendMetric) return;
          this.state.customerTrendMetric = m;
          this.render();
        });
      });

      root.querySelectorAll("[data-an-cust-sub]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const sv = btn.getAttribute("data-an-cust-sub");
          if (!sv || sv === this.state.customerSubView) return;
          this.state.customerSubView = sv;
          this.render();
        });
      });

      root.querySelectorAll("[data-an-cust-seg-card]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const segId = btn.getAttribute("data-an-cust-seg-card");
          if (!segId) return;
          this.state.customerSegment = this.state.customerSegment === segId ? "all" : segId;
          this.state.customerSubView = "all";
          this.render();
        });
      });

      root.querySelector("#anCustomerSegFilter")?.addEventListener("change", (e) => {
        this.state.customerSegment = e.target.value;
        this.state.customerSubView = "all";
        this.render();
      });

      root.querySelector("#anCustomerRegionFilter")?.addEventListener("change", (e) => {
        this.state.customerRegion = e.target.value;
        this.render();
      });

      root.querySelector("#anCustomerSearchInput")?.addEventListener("input", (e) => {
        this.state.customerSearch = e.target.value;
        this.render();
      });

      // 7-bosqich: Ombor hisobotlari eventlari
      root.querySelectorAll("[data-an-inv-mode]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const mode = btn.getAttribute("data-an-inv-mode");
          if (!mode || mode === this.state.inventoryChartMode) return;
          this.state.inventoryChartMode = mode;
          this.render();
        });
      });

      root.querySelectorAll("[data-an-inv-sub]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const sv = btn.getAttribute("data-an-inv-sub");
          if (!sv || sv === this.state.inventorySubView) return;
          this.state.inventorySubView = sv;
          this.render();
        });
      });

      root.querySelectorAll("[data-an-inv-status-card]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const stId = btn.getAttribute("data-an-inv-status-card");
          if (!stId) return;
          this.state.inventoryStatusFilter =
            this.state.inventoryStatusFilter === stId ? "all" : stId;
          this.state.inventorySubView = "all";
          this.render();
        });
      });

      root.querySelector("#anInvCatFilter")?.addEventListener("change", (e) => {
        this.state.inventoryCategory = e.target.value;
        this.render();
      });

      root.querySelector("#anInvStatusFilter")?.addEventListener("change", (e) => {
        this.state.inventoryStatusFilter = e.target.value;
        if (e.target.value !== "all" && this.state.inventorySubView === "movements") {
          this.state.inventorySubView = "all";
        }
        this.render();
      });

      root.querySelector("#anInvSearchInput")?.addEventListener("input", (e) => {
        this.state.inventorySearch = e.target.value;
        this.render();
      });

      // 8-bosqich: Hisobotlar arxivi eventlari
      root.querySelector("#anArchiveSecFilter")?.addEventListener("change", (e) => {
        this.state.archiveSectionFilter = e.target.value;
        this.render();
      });

      root.querySelector("#anArchiveSearchInput")?.addEventListener("input", (e) => {
        this.state.archiveSearch = e.target.value;
        this.render();
      });

      root.querySelectorAll("[data-an-reexport-id]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const entryId = btn.getAttribute("data-an-reexport-id");
          const entries = this.state.archivePayload?.entries || [];
          const found = entries.find((x) => String(x.id) === String(entryId));
          if (found) {
            this.handleReexportFromArchive(found);
          }
        });
      });

      // Umumiy sana va eksport tugmalari
      root.querySelector("#anPresetSelect")?.addEventListener("change", (e) => {
        this.state.preset = e.target.value;
        if (this.state.preset !== "custom") {
          this.loadActiveSection();
        } else {
          this.render();
        }
      });

      root.querySelector("#anApplyRangeBtn")?.addEventListener("click", () => {
        const fromVal = root.querySelector("#anDateFrom")?.value || "";
        const toVal = root.querySelector("#anDateTo")?.value || "";
        this.state.preset = "custom";
        this.state.dateFrom = fromVal;
        this.state.dateTo = toVal;
        this.loadActiveSection();
      });

      root.querySelector("#anExportSectionBtn")?.addEventListener("click", () => {
        this.handleExportCurrentSection();
      });

      root.querySelector("#anExportFullBtn")?.addEventListener("click", () => {
        this.handleExportAllConsolidated();
      });

      root.querySelector("#anCloseNoticeBtn")?.addEventListener("click", () => {
        this.state.notice = null;
        this.render();
      });

      root.querySelector("#anRetryBtn")?.addEventListener("click", () => this.loadActiveSection());
      root.querySelector("#anLoginBtn")?.addEventListener("click", () => {
        global.BogbonAdmin.auth?.openLoginModal(() => this.loadActiveSection());
      });
    }
  }

  global.BogbonAdmin.pages.AnalyticsPage = AnalyticsPage;
})(window);
