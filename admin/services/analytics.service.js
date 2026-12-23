// admin/js/analytics.service.js
// Bogbon Admin — Tahlil va hisobotlar API hamda Excel eksport servisi (1–8-bosqichlar)

(function (global) {
  "use strict";

  global.BogbonAdmin = global.BogbonAdmin || {};

  let activeController = null;
  let xlsxLoaderPromise = null;

  async function resolveToken() {
    try {
      const auth = global.BogbonAdmin.auth;
      if (auth) {
        for (const fn of ["getAccessToken", "getToken", "getSessionToken"]) {
          if (typeof auth[fn] === "function") {
            const val = await auth[fn]();
            if (typeof val === "string" && val.trim()) return val.trim();
            if (val && typeof val === "object") {
              const t = val.access_token || val.token || val.session?.access_token;
              if (t) return String(t).trim();
            }
          }
        }
        if (typeof auth.getSession === "function") {
          const s = await auth.getSession();
          const t = s?.access_token || s?.data?.session?.access_token || s?.session?.access_token;
          if (t) return String(t).trim();
        }
        if (auth.session?.access_token) return String(auth.session.access_token).trim();
        if (auth.token) return String(auth.token).trim();
      }

      const sb = global.supabaseClient || global.sb || global.BogbonAdmin.supabase;
      if (sb?.auth?.getSession) {
        const { data } = await sb.auth.getSession();
        if (data?.session?.access_token) return String(data.session.access_token).trim();
      }

      for (const store of [global.sessionStorage, global.localStorage]) {
        if (!store) continue;
        for (let i = 0; i < store.length; i += 1) {
          const k = store.key(i) || "";
          if (k.includes("auth-token") || k.includes("bogbon_admin_token") || k.includes("supabase")) {
            const raw = store.getItem(k);
            if (!raw) continue;
            if (raw.startsWith("eyJ")) return raw.trim();
            try {
              const obj = JSON.parse(raw);
              const t =
                obj?.access_token ||
                obj?.currentSession?.access_token ||
                obj?.session?.access_token;
              if (t) return String(t).trim();
            } catch (_) {}
          }
        }
      }
    } catch (_) {}
    return "";
  }

  async function fetchAnalytics(params = {}, { cancelPrevious = true } = {}) {
    if (cancelPrevious && activeController) {
      try {
        activeController.abort();
      } catch (_) {}
    }
    const controller = new AbortController();
    if (cancelPrevious) {
      activeController = controller;
    }

    const token = await resolveToken();
    if (!token) {
      return {
        ok: false,
        code: "AUTH_REQUIRED",
        error: "Administrator sessiyasi topilmadi. Tizimga qayta kiring.",
      };
    }

    const qs = new URLSearchParams({ resource: "analytics" });
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") {
        qs.set(k, String(v));
      }
    });

    try {
      const res = await fetch(`/api/admin/dashboard?${qs.toString()}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        signal: controller.signal,
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        return {
          ok: false,
          code: json.code || null,
          error: json.error || `Server xatoligi (${res.status})`,
        };
      }
      return { ok: true, data: json.data };
    } catch (err) {
      if (err && err.name === "AbortError") {
        return { ok: false, aborted: true };
      }
      return {
        ok: false,
        error: "Server bilan bog‘lanishda tarmoq xatoligi yuz berdi.",
      };
    }
  }

  async function logExport(meta = {}) {
    const token = await resolveToken();
    if (!token) return null;
    const section = meta.section || meta.reportType || "overview";
    try {
      const res = await fetch("/api/admin/dashboard?resource=analytics", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          resource: "analytics",
          action: "log_export",
          section,
          reportType: section,
          format: String(meta.format || "XLSX").toUpperCase(),
          preset: meta.preset || "30d",
          granularity: meta.granularity || "daily",
          dateFrom: meta.dateFrom || "",
          dateTo: meta.dateTo || "",
          fileName: meta.fileName || "",
          rowsCount: Number(meta.rowsCount || 0),
        }),
      });
      return await res.json().catch(() => null);
    } catch (_) {
      return null;
    }
  }

  function ensureXlsxLibrary() {
    if (global.XLSX) return Promise.resolve(global.XLSX);
    if (xlsxLoaderPromise) return xlsxLoaderPromise;

    xlsxLoaderPromise = new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js";
      script.async = true;
      script.onload = () => resolve(global.XLSX || null);
      script.onerror = () => resolve(null);
      document.head.appendChild(script);
    });

    return xlsxLoaderPromise;
  }

  function escapeXml(v) {
    return String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function downloadSpreadsheetXmlFallback(sheets, baseFilename) {
    const xmlSheets = sheets
      .map((sh) => {
        const safeName = String(sh.name || "Hisobot")
          .replace(/[\\/?*[\]:]/g, "_")
          .slice(0, 31);
        const rowsXml = (sh.rows || [])
          .map((row, rIdx) => {
            const cellsXml = row
              .map((cell) => {
                const isNum = typeof cell === "number" && Number.isFinite(cell);
                const typeAttr = isNum ? "Number" : "String";
                const styleAttr = rIdx === 0 ? ' ss:StyleID="Header"' : "";
                return `<Cell${styleAttr}><Data ss:Type="${typeAttr}">${escapeXml(cell)}</Data></Cell>`;
              })
              .join("");
            return `<Row>${cellsXml}</Row>`;
          })
          .join("");
        return `<Worksheet ss:Name="${escapeXml(safeName)}"><Table>${rowsXml}</Table></Worksheet>`;
      })
      .join("");

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Header">
   <Font ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#00774A" ss:Pattern="Solid"/>
  </Style>
 </Styles>
 ${xmlSheets}
</Workbook>`;

    const blob = new Blob(["\uFEFF", xml], {
      type: "application/vnd.ms-excel;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${baseFilename}.xls`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  async function downloadExcelWorkbook(sheets, baseFilename) {
    const XLSX = await ensureXlsxLibrary();
    if (!XLSX) {
      downloadSpreadsheetXmlFallback(sheets, baseFilename);
      return `${baseFilename}.xls`;
    }

    const wb = XLSX.utils.book_new();
    const usedNames = new Set();

    for (const sh of sheets) {
      let safeName = String(sh.name || "Hisobot")
        .replace(/[\\/?*[\]:]/g, "_")
        .slice(0, 31);
      if (usedNames.has(safeName)) {
        safeName = `${safeName.slice(0, 28)}_${usedNames.size + 1}`;
      }
      usedNames.add(safeName);

      const rows = Array.isArray(sh.rows) && sh.rows.length > 0 ? sh.rows : [["Ma'lumot topilmadi"]];
      const ws = XLSX.utils.aoa_to_sheet(rows);

      const colWidths = [];
      for (const r of rows) {
        r.forEach((val, idx) => {
          const len = String(val ?? "").length + 4;
          colWidths[idx] = Math.min(Math.max(colWidths[idx] || 12, len), 46);
        });
      }
      ws["!cols"] = colWidths.map((wch) => ({ wch }));

      XLSX.utils.book_append_sheet(wb, ws, safeName);
    }

    const filename = `${baseFilename}.xlsx`;
    XLSX.writeFile(wb, filename);
    return filename;
  }

  function buildOverviewSheets(meta, payload) {
    const periodStr = meta?.period ? `${meta.period.from} — ${meta.period.to}` : "";
    const k = payload?.kpis || {};
    const f = payload?.financials || {};

    const summaryRows = [
      ["BOGBON AGROMARKET — UMUMIY TAHLIL HISOBOTI"],
      ["Hisobot davri:", periodStr, "Vaqt zonasi:", "Asia/Tashkent (UTC+5)"],
      [],
      ["Ko‘rsatkich nomi", "Joriy davr", "Oldingi davr", "O‘sish (%)"],
      [
        "Jami tushum (Haqiqiy, so‘m)",
        Number(k.totalRevenue?.value || 0),
        Number(k.totalRevenue?.previousValue || 0),
        k.totalRevenue?.growth?.percent ?? "Yangi",
      ],
      [
        "Tasdiqlangan buyurtmalar soni (ta)",
        Number(k.ordersCount?.value || 0),
        Number(k.ordersCount?.previousValue || 0),
        k.ordersCount?.growth?.percent ?? "Yangi",
      ],
      [
        "O‘rtacha chek (so‘m)",
        Number(k.averageOrderValue?.value || 0),
        Number(k.averageOrderValue?.previousValue || 0),
        k.averageOrderValue?.growth?.percent ?? "Yangi",
      ],
      [
        "Yangi mijozlar soni (nafar)",
        Number(k.newCustomersCount?.value || 0),
        Number(k.newCustomersCount?.previousValue || 0),
        k.newCustomersCount?.growth?.percent ?? "Yangi",
      ],
      [],
      ["MOLIYAVIY TASNIF", "Soni (ta)", "Summa (so‘m)", "Izoh"],
      ["Buyurtmalar jami summasi", Number(f.activeOrdersCount || 0), Number(f.grossOrdersAmount || 0), "Bekor qilinmagan faol buyurtmalar"],
      ["Haqiqiy tushum", Number(k.ordersCount?.value || 0), Number(f.realRevenue || 0), "To‘langan yoki yetkazib berilgan"],
      ["To‘langan, bajarilmagan", Number(f.paidUnfulfilledCount || 0), Number(f.paidUnfulfilledAmount || 0), "Yetkazish jarayonida"],
      ["To‘lanmagan kutilayotgan", Number(f.unpaidPendingCount || 0), Number(f.unpaidPendingAmount || 0), "Haqiqiy tushumga kirmaydi"],
      ["Bekor qilingan / Qaytarilgan", Number((f.cancelledCount || 0) + (f.returnedCount || 0)), Number((f.cancelledAmount || 0) + (f.returnedAmount || 0)), "Tushumdan chiqarilgan"],
      ["Yalpi foyda (Tannarx asosida)", "", f.profit?.hasCostData ? Number(f.profit.grossProfit || 0) : "Tannarx kiritilmagan", ""],
    ];

    const dailyRows = [
      ["Sana", "Haqiqiy tushum (so‘m)", "Buyurtmalar soni (ta)", "Jami buyurtmalar summasi (so‘m)", "O‘rtacha chek (so‘m)"],
      ...(payload?.trendSeries || []).map((d) => [
        d.date,
        Number(d.revenue || 0),
        Number(d.orders || 0),
        Number(d.grossAmount || 0),
        Number(d.averageOrderValue || 0),
      ]),
    ];

    const catRows = [
      ["Kategoriya", "Sotuv miqdori", "Haqiqiy tushum (so‘m)", "Ulush (%)"],
      ...(payload?.categoryBreakdown || []).map((c) => [
        c.category,
        Number(c.quantity || 0),
        Number(c.revenue || 0),
        Number(c.sharePercent || 0),
      ]),
    ];

    return [
      { name: "Umumiy_tahlil", rows: summaryRows },
      { name: "Kunlik_dinamika", rows: dailyRows },
      { name: "Kategoriyalar", rows: catRows },
    ];
  }

  function buildSalesSheets(meta, payload) {
    const periodStr = meta?.period ? `${meta.period.from} — ${meta.period.to}` : "";
    const k = payload?.kpis || {};
    const b = payload?.breakdown || {};

    const seriesRows = [
      ["BOGBON AGROMARKET — SAVDO HISOBOTI", periodStr],
      [],
      ["Davr", "Faol buyurtmalar (ta)", "Tasdiqlangan sotuvlar (ta)", "Buyurtmalar summasi (so‘m)", "Haqiqiy tushum (so‘m)", "O‘rtacha chek (so‘m)", "Bekor/Qaytarilgan (ta)"],
      ...(payload?.series || []).map((r) => [
        r.label,
        Number(r.activeOrders || 0),
        Number(r.orders || 0),
        Number(r.grossAmount || 0),
        Number(r.revenue || 0),
        Number(r.averageOrderValue || 0),
        Number((r.cancelledOrders || 0) + (r.returnedOrders || 0)),
      ]),
      [],
      ["JAMI KO‘RSATKICHLAR", "", Number(k.ordersCount?.value || 0), Number(k.grossOrdersAmount?.value || 0), Number(k.realRevenue?.value || 0), Number(k.averageOrderValue?.value || 0), Number((b.cancelledCount || 0) + (b.returnedCount || 0))],
    ];

    const statusRows = [
      ["Buyurtma holati", "Buyurtmalar soni (ta)", "Ulush (%)", "Jami summa (so‘m)", "Tushumga kiradimi"],
      ...(payload?.statusBreakdown || []).map((s) => [
        s.statusLabel,
        Number(s.ordersCount || 0),
        Number(s.sharePercent || 0),
        Number(s.totalAmount || 0),
        s.isExcludedFromRevenue ? "Yo‘q" : "Ha",
      ]),
    ];

    const paymentRows = [
      ["To‘lov usuli", "Buyurtmalar soni (ta)", "Ulush (%)", "To‘langan summa (so‘m)", "Kutilayotgan summa (so‘m)", "Jami summa (so‘m)"],
      ...(payload?.paymentBreakdown || []).map((p) => [
        p.paymentMethod,
        Number(p.ordersCount || 0),
        Number(p.sharePercent || 0),
        Number(p.paidAmount || 0),
        Number(p.unpaidAmount || 0),
        Number(p.totalAmount || 0),
      ]),
    ];

    return [
      { name: "Savdo_dinamikasi", rows: seriesRows },
      { name: "Buyurtma_holatlari", rows: statusRows },
      { name: "Tolov_usullari", rows: paymentRows },
    ];
  }

  function buildProductsSheets(meta, payload) {
    const periodStr = meta?.period ? `${meta.period.from} — ${meta.period.to}` : "";

    const allRows = [
      ["BOGBON AGROMARKET — MAHSULOTLAR TAHLILI", periodStr],
      [],
      [
        "#",
        "Mahsulot nomi",
        "SKU",
        "Kategoriya",
        "Birlik",
        "Katalog narxi (so‘m)",
        "Sotuv miqdori",
        "Buyurtmalar (ta)",
        "Haqiqiy tushum (so‘m)",
        "Ulush (%)",
        "Yalpi foyda (so‘m)",
        "Qaytarilgan miqdor",
        "Joriy qoldiq",
        "Holat",
      ],
      ...(payload?.allProducts || []).map((p, idx) => [
        idx + 1,
        p.name,
        p.sku,
        p.category,
        p.unit,
        Number(p.catalogPrice || 0),
        Number(p.soldQuantity || 0),
        Number(p.ordersCount || 0),
        Number(p.revenue || 0),
        Number(p.sharePercent || 0),
        p.hasCostData ? Number(p.grossProfit || 0) : "Tannarx yo‘q",
        Number(p.returnedQuantity || 0),
        Number(p.stockQuantity || 0),
        p.neverSoldEver ? "Umuman sotilmagan" : p.soldQuantity > 0 ? "Sotilgan" : "Davrda sotilmagan",
      ]),
    ];

    const catRows = [
      ["Kategoriya", "Sotilgan turlar", "Katalogdagi turlar", "Sotuv miqdori", "Haqiqiy tushum (so‘m)", "Ulush (%)", "Yalpi foyda (so‘m)"],
      ...(payload?.categoriesSummary || []).map((c) => [
        c.category,
        Number(c.soldProductsCount || 0),
        Number(c.catalogProductsCount || 0),
        c.unitSummary || "0",
        Number(c.revenue || 0),
        Number(c.sharePercent || 0),
        c.hasCostData ? Number(c.grossProfit || 0) : "Tannarx yo‘q",
      ]),
    ];

    const unsoldRows = [
      ["#", "Mahsulot nomi", "SKU", "Kategoriya", "Narxi (so‘m)", "Joriy qoldiq", "Birlik", "Izoh"],
      ...(payload?.unsoldProducts || []).map((p, idx) => [
        idx + 1,
        p.name,
        p.sku,
        p.category,
        Number(p.catalogPrice || 0),
        Number(p.stockQuantity || 0),
        p.unit,
        p.neverSoldEver ? "Umuman sotilmagan" : "Tanlangan davrda sotilmagan",
      ]),
    ];

    return [
      { name: "Mahsulotlar_tahlili", rows: allRows },
      { name: "Kategoriyalar", rows: catRows },
      { name: "Sotilmaganlar", rows: unsoldRows },
    ];
  }

  function buildCustomersSheets(meta, payload) {
    const periodStr = meta?.period ? `${meta.period.from} — ${meta.period.to}` : "";

    const custRows = [
      ["BOGBON AGROMARKET — MIJOZLAR TAHLILI", periodStr],
      [],
      [
        "#",
        "Mijoz F.I.O",
        "Telefon raqami",
        "Hudud / Manzil",
        "Segment",
        "Davrdagi buyurtmalar (ta)",
        "Davrdagi tushum (so‘m)",
        "Jami buyurtmalar (ta)",
        "Jami tushum LTV (so‘m)",
        "O‘rtacha chek (so‘m)",
        "Oxirgi xarid sanasi",
        "Asosiy mahsuloti",
      ],
      ...(payload?.allCustomers || []).map((c, idx) => [
        idx + 1,
        c.name,
        c.phone,
        c.region,
        c.segmentLabel,
        Number(c.periodOrdersCount || 0),
        Number(c.periodRevenue || 0),
        Number(c.totalOrdersCount || 0),
        Number(c.totalLifetimeRevenue || 0),
        Number(c.averageOrderValue || 0),
        c.lastOrderDate,
        c.topProductName,
      ]),
    ];

    const segRegionRows = [
      ["MIJOZ SEGMENTLARI", "Mijozlar soni (nafar)", "Ulush (%)", "Davrdagi tushum (so‘m)", "Mezon"],
      ...(payload?.segmentsSummary || []).map((s) => [
        s.label,
        Number(s.count || 0),
        Number(s.sharePercent || 0),
        Number(s.revenue || 0),
        s.desc,
      ]),
      [],
      ["HUDUDLAR BO‘YICHA TAHLIL", "Jami mijozlar (nafar)", "Faol xaridorlar", "Buyurtmalar (ta)", "Haqiqiy tushum (so‘m)", "Ulush (%)"],
      ...(payload?.regionBreakdown || []).map((r) => [
        r.region,
        Number(r.customersCount || 0),
        Number(r.activeBuyersCount || 0),
        Number(r.ordersCount || 0),
        Number(r.revenue || 0),
        Number(r.sharePercent || 0),
      ]),
    ];

    return [
      { name: "Mijozlar_tahlili", rows: custRows },
      { name: "Segmentlar_hududlar", rows: segRegionRows },
    ];
  }

  // =========================================================================
  // 7-BOSQICH: OMBOR HISOBOTLARI (INVENTORY) EXCEL VARAQLARI
  // =========================================================================

  function buildInventorySheets(meta, payload) {
    const periodStr = meta?.period ? `${meta.period.from} — ${meta.period.to}` : "";
    const k = payload?.kpis || {};
    const hs = payload?.healthSummary || {};

    const stockRows = [
      ["BOGBON AGROMARKET — OMBOR QOLDIQLARI VA ZAXIRALAR HISOBOTI", periodStr],
      [
        "Sotuv qiymati (so‘m):",
        Number(k.retailStockValue?.value || 0),
        "Tannarx qiymati (so‘m):",
        Number(k.costStockValue?.value || 0),
        "Kutilayotgan yalpi foyda (so‘m):",
        Number(k.costStockValue?.potentialGrossProfit || 0),
      ],
      [
        "Yetarli qoldiq (xil):",
        Number(hs.healthyCount || 0),
        "Kam qoldiq (xil):",
        Number(hs.lowStockCount || 0),
        "Tugagan (xil):",
        Number(hs.outOfStockCount || 0),
        "Harakatsiz 60+ kun (xil):",
        Number(hs.deadStockCount || 0),
      ],
      [],
      [
        "#",
        "Mahsulot nomi",
        "SKU",
        "Kategoriya",
        "Birlik",
        "Jami qoldiq",
        "Band qilingan",
        "Mavjud qoldiq",
        "Min. chegara",
        "Kunlik sotuv tezligi",
        "Yetarlilik (kun)",
        "Sotuv qiymati (so‘m)",
        "Tannarx qiymati (so‘m)",
        "Oxirgi sotuv sanasi",
        "Holat",
      ],
      ...(payload?.allInventoryItems || []).map((item, idx) => [
        idx + 1,
        item.name,
        item.sku,
        item.category,
        item.unit,
        Number(item.stockQuantity || 0),
        Number(item.reservedQuantity || 0),
        Number(item.availableQuantity || 0),
        Number(item.minStock || 0),
        Number(item.dailyVelocity || 0),
        item.daysOfSupply !== null && item.daysOfSupply !== undefined ? Number(item.daysOfSupply) : "Aniqlanmagan",
        Number(item.retailValue || 0),
        item.costValue !== null && item.costValue !== undefined ? Number(item.costValue) : "Tannarx yo‘q",
        item.lastSoldDate || "—",
        item.stockStatusLabel || "",
      ]),
    ];

    const attentionRows = [
      ["DIQQAT TALAB TOVARLAR (KAM QOLDIQ VA TUGAGANLAR)", periodStr],
      [],
      ["#", "Mahsulot nomi", "SKU", "Kategoriya", "Mavjud qoldiq", "Min. chegara", "Birlik", "Yetarlilik (kun)", "Holat"],
      ...(payload?.lowStockItems || []).map((item, idx) => [
        idx + 1,
        item.name,
        item.sku,
        item.category,
        Number(item.availableQuantity || 0),
        Number(item.minStock || 0),
        item.unit,
        item.daysOfSupply !== null && item.daysOfSupply !== undefined ? Number(item.daysOfSupply) : 0,
        item.stockStatusLabel || "",
      ]),
      [],
      ["HARAKATSIZ ZAXIRA (60+ KUN SOTILMAGANLAR)", ""],
      ["#", "Mahsulot nomi", "SKU", "Kategoriya", "Joriy qoldiq", "Birlik", "Muzlatilgan qiymat (so‘m)", "Oxirgi sotuv sanasi", "Holat"],
      ...(payload?.deadStockItems || []).map((item, idx) => [
        idx + 1,
        item.name,
        item.sku,
        item.category,
        Number(item.stockQuantity || 0),
        item.unit,
        Number(item.retailValue || 0),
        item.lastSoldDate || "Umuman sotilmagan",
        item.stockStatusLabel || "Harakatsiz zaxira",
      ]),
    ];

    const catRows = [
      ["Kategoriya", "Mavjud turlar", "Jami turlar", "Jami qoldiq", "Band qilingan", "Kam qoldiq (xil)", "Tugagan (xil)", "Sotuv qiymati (so‘m)", "Tannarx qiymati (so‘m)", "Ulush (%)"],
      ...(payload?.categoryBreakdown || []).map((c) => [
        c.category,
        Number(c.inStockCount || 0),
        Number(c.productsCount || 0),
        Number(c.totalStockQty || 0),
        Number(c.reservedQty || 0),
        Number(c.lowStockCount || 0),
        Number(c.outOfStockCount || 0),
        Number(c.retailValue || 0),
        Number(c.costValue || 0),
        Number(c.sharePercent || 0),
      ]),
    ];

    const movementRows = [
      ["OMBOR KIRIM-CHIQIM HARAKATLARI JURNALI", periodStr],
      [],
      ["#", "Sana va vaqt", "Mahsulot nomi", "SKU", "Harakat turi", "Miqdor", "Birlik", "Oldingi qoldiq", "Yangi qoldiq", "Taxminiy qiymat (so‘m)", "Sabab / Izoh"],
      ...(payload?.recentMovements || []).map((m, idx) => [
        idx + 1,
        m.createdAtFormatted,
        m.productName,
        m.sku,
        m.typeLabel,
        m.kind === "outflow" ? -Math.abs(Number(m.absQuantity || 0)) : Number(m.absQuantity || 0),
        m.unit,
        m.previousStock !== null && m.previousStock !== undefined ? Number(m.previousStock) : "—",
        m.newStock !== null && m.newStock !== undefined ? Number(m.newStock) : "—",
        Number(m.estimatedValue || 0),
        m.reason || "",
      ]),
    ];

    return [
      { name: "Ombor_qoldiqlari", rows: stockRows },
      { name: "Diqqat_talab_zaxira", rows: attentionRows },
      { name: "Ombor_kategoriyalari", rows: catRows },
      { name: "Kirim_chiqim_jurnali", rows: movementRows },
    ];
  }

  // =========================================================================
  // 8-BOSQICH: HISOBOTLAR ARXIVI (ARCHIVE) EXCEL VARAQLARI
  // =========================================================================

  function buildArchiveSheets(meta, payload) {
    const periodStr = meta?.period ? `${meta.period.from} — ${meta.period.to}` : "";
    const k = payload?.kpis || {};

    const archiveRows = [
      ["BOGBON AGROMARKET — EKSPORT QILINGAN HISOBOTLAR ARXIVI", periodStr],
      [
        "Jami eksportlar (ta):",
        Number(k.totalExports || 0),
        "Tanlangan davrda (ta):",
        Number(k.periodExports || 0),
        "Faol administratorlar:",
        Number(k.activeAdminsCount || 0),
      ],
      [],
      [
        "#",
        "Eksport vaqti",
        "Bo‘lim",
        "Tanlangan davr",
        "Davr turi",
        "Fayl nomi",
        "Format",
        "Qatorlar soni",
        "Administrator",
        "Email",
      ],
      ...(payload?.entries || []).map((e, idx) => [
        idx + 1,
        e.createdAtFormatted,
        e.sectionLabel,
        e.periodLabel,
        e.presetLabel,
        e.fileName,
        e.format,
        Number(e.rowsCount || 0),
        e.actorName,
        e.actorEmail || "—",
      ]),
    ];

    const breakdownRows = [
      ["Bo‘lim nomi", "Eksportlar soni (ta)", "Ulush (%)", "Oxirgi eksport vaqti"],
      ...(payload?.sectionBreakdown || []).map((b) => [
        b.sectionLabel,
        Number(b.count || 0),
        Number(b.sharePercent || 0),
        b.lastExportedAt || "—",
      ]),
    ];

    return [
      { name: "Hisobotlar_arxivi", rows: archiveRows },
      { name: "Bolimlar_statistikasi", rows: breakdownRows },
    ];
  }

  // =========================================================================
  // BARCHA BO‘LIMLARNI BITTA YIG‘MA JADVALGA BIRLASHTIRISH (1–7-BOSQICHLAR)
  // =========================================================================

  function buildConsolidatedFullReportSheets(meta, fullData) {
    const periodStr = meta?.period ? `${meta.period.from} — ${meta.period.to}` : "";
    const ov = fullData?.overview || {};
    const sl = fullData?.sales || {};
    const pr = fullData?.products || {};
    const cu = fullData?.customers || {};
    const inv = fullData?.inventory || {};

    const unifiedRows = [
      ["BOGBON AGROMARKET — YIG‘MA TAHLIL VA HISOBOT (BITTA JADVAL)"],
      ["Hisobot davri:", periodStr, "Vaqt zonasi:", "Asia/Tashkent (UTC+5)", "Yaratilgan vaqt:", meta?.generatedAt || ""],
      [],
      ["BO‘LIM", "KO‘RSATKICH / NOMI", "MIQDOR / SONI", "SUMMA / TUSHUM (SO‘M)", "ULUSH / O‘SISH", "QO‘SHIMCHA MA'LUMOT"],
      [
        "1. Umumiy tahlil",
        "Haqiqiy tushum (To‘langan / Yetkazilgan)",
        `${Number(ov.kpis?.ordersCount?.value || 0)} ta buyurtma`,
        Number(ov.kpis?.totalRevenue?.value || 0),
        ov.kpis?.totalRevenue?.growth?.percent !== null && ov.kpis?.totalRevenue?.growth?.percent !== undefined
          ? `${ov.kpis.totalRevenue.growth.percent}%`
          : "Yangi",
        `Oldingi davr: ${Number(ov.kpis?.totalRevenue?.previousValue || 0).toLocaleString("ru-RU")} so‘m`,
      ],
      [
        "1. Umumiy tahlil",
        "O‘rtacha chek",
        `${Number(ov.kpis?.ordersCount?.value || 0)} ta`,
        Number(ov.kpis?.averageOrderValue?.value || 0),
        ov.kpis?.averageOrderValue?.growth?.percent !== null && ov.kpis?.averageOrderValue?.growth?.percent !== undefined
          ? `${ov.kpis.averageOrderValue.growth.percent}%`
          : "0%",
        "1 ta tasdiqlangan buyurtmaga",
      ],
      [
        "1. Umumiy tahlil",
        "Faol xaridorlar / Yangi mijozlar",
        `${Number(cu.kpis?.activeBuyers?.value || 0)} faol / ${Number(ov.kpis?.newCustomersCount?.value || 0)} yangi`,
        Number(cu.kpis?.avgRevenuePerBuyer?.value || 0),
        `Retention: ${cu.kpis?.repeatRate?.value || 0}%`,
        "O‘ng ustunda 1 mijozga o‘rtacha tushum (ARPU)",
      ],
      [
        "1. Umumiy tahlil",
        "Yalpi foyda (Tannarx asosida)",
        ov.financials?.profit?.hasCostData ? `${ov.financials.profit.coveragePercent}% qamrov` : "0%",
        ov.financials?.profit?.hasCostData ? Number(ov.financials.profit.grossProfit || 0) : 0,
        "",
        ov.financials?.profit?.hasCostData ? "Tannarx asosida hisoblangan" : "Tannarx ma'lumoti kiritilmagan",
      ],
      [
        "2. Moliyaviy tasnif",
        "To‘langan, ammo bajarilmagan buyurtmalar",
        `${Number(ov.financials?.paidUnfulfilledCount || 0)} ta`,
        Number(ov.financials?.paidUnfulfilledAmount || 0),
        "",
        "Yetkazib berish jarayonida",
      ],
      [
        "2. Moliyaviy tasnif",
        "To‘lanmagan kutilayotgan buyurtmalar",
        `${Number(ov.financials?.unpaidPendingCount || 0)} ta`,
        Number(ov.financials?.unpaidPendingAmount || 0),
        "",
        "Haqiqiy tushumga qo‘shilmaydi",
      ],
      [
        "2. Moliyaviy tasnif",
        "Bekor qilingan va qaytarilgan buyurtmalar",
        `${Number((ov.financials?.cancelledCount || 0) + (ov.financials?.returnedCount || 0))} ta`,
        Number((ov.financials?.cancelledAmount || 0) + (ov.financials?.returnedAmount || 0)),
        "",
        "Tushumdan chiqarilgan",
      ],
      [
        "3. Ombor holati",
        "Joriy ombor qiymati (Sotuv / Tannarx)",
        `${Number(inv.kpis?.retailStockValue?.totalProductsCount || 0)} xil tovar`,
        Number(inv.kpis?.retailStockValue?.value || 0),
        `Tannarx: ${Number(inv.kpis?.costStockValue?.value || 0).toLocaleString("ru-RU")} so‘m`,
        `Kutilayotgan yalpi foyda: ${Number(inv.kpis?.costStockValue?.potentialGrossProfit || 0).toLocaleString("ru-RU")} so‘m`,
      ],
      [
        "3. Ombor holati",
        "Diqqat talab tovarlar (Kam / Tugagan / Harakatsiz)",
        `${Number(inv.kpis?.attentionItemsCount?.value || 0)} xil`,
        Number(inv.kpis?.periodOutflowValue?.value || 0),
        `Tugagan: ${Number(inv.healthSummary?.outOfStockCount || 0)} • Kam: ${Number(inv.healthSummary?.lowStockCount || 0)}`,
        `O‘ng ustunda davr ichidagi ombor chiqimi qiymati`,
      ],
      [],
      ["4. KATEGORIYALAR BO‘YICHA SOTUV", "Kategoriya nomi", "Sotuv miqdori", "Haqiqiy tushum (so‘m)", "Ulush (%)", "Yalpi foyda (so‘m)"],
      ...(pr.categoriesSummary || []).map((c) => [
        "4. Kategoriyalar",
        c.category,
        c.unitSummary || "0",
        Number(c.revenue || 0),
        `${c.sharePercent}%`,
        c.hasCostData ? Number(c.grossProfit || 0) : "Tannarx yo‘q",
      ]),
      [],
      ["5. TO‘LOV USULLARI BO‘YICHA", "To‘lov usuli", "Buyurtmalar soni", "To‘langan summa (so‘m)", "Ulush (%)", "Kutilayotgan summa (so‘m)"],
      ...(sl.paymentBreakdown || []).map((p) => [
        "5. To‘lov usullari",
        p.paymentMethod,
        `${p.ordersCount} ta`,
        Number(p.paidAmount || 0),
        `${p.sharePercent}%`,
        Number(p.unpaidAmount || 0),
      ]),
      [],
      ["6. BARCHA MAHSULOTLAR KESIMI", "Mahsulot nomi (SKU)", "Sotuv miqdori", "Haqiqiy tushum (so‘m)", "Ulush (%)", "Joriy qoldiq / Holat"],
      ...(pr.allProducts || []).map((p) => [
        "6. Mahsulotlar",
        `${p.name} (${p.sku}) — [${p.category}]`,
        `${p.soldQuantity} ${p.unit}`,
        Number(p.revenue || 0),
        `${p.sharePercent}%`,
        `Qoldiq: ${p.stockQuantity} ${p.unit} (${p.neverSoldEver ? "Umuman sotilmagan" : p.soldQuantity > 0 ? "Sotilgan" : "Davrda sotilmagan"})`,
      ]),
      [],
      ["7. MIJOZLAR TAHLILI", "Mijoz F.I.O (Telefon)", "Davrdagi / Jami buyurtma", "Davrdagi tushum (so‘m)", "Jami LTV (so‘m)", "Segment / Hudud / Oxirgi xarid"],
      ...(cu.allCustomers || []).map((c) => [
        "7. Mijozlar",
        `${c.name} (${c.phone})`,
        `${c.periodOrdersCount} ta / ${c.totalOrdersCount} ta`,
        Number(c.periodRevenue || 0),
        Number(c.totalLifetimeRevenue || 0),
        `${c.segmentLabel} • ${c.region} • Oxirgi: ${c.lastOrderDate}`,
      ]),
    ];

    const salesSheets = buildSalesSheets(meta, sl);
    const prodSheets = buildProductsSheets(meta, pr);
    const custSheets = buildCustomersSheets(meta, cu);
    const invSheets = buildInventorySheets(meta, inv);

    return [
      { name: "Yigma_hisobot", rows: unifiedRows },
      ...salesSheets,
      ...prodSheets,
      ...custSheets,
      ...invSheets,
    ];
  }

  function countPayloadRows(section, payload) {
    if (!payload) return 0;
    if (section === "inventory") {
      return Array.isArray(payload.allInventoryItems) ? payload.allInventoryItems.length : 0;
    }
    if (section === "archive") {
      return Array.isArray(payload.entries) ? payload.entries.length : 0;
    }
    if (section === "products") {
      return Array.isArray(payload.allProducts) ? payload.allProducts.length : 0;
    }
    if (section === "customers") {
      return Array.isArray(payload.allCustomers) ? payload.allCustomers.length : 0;
    }
    if (section === "sales") {
      return Array.isArray(payload.series) ? payload.series.length : 0;
    }
    return Array.isArray(payload.trendSeries) ? payload.trendSeries.length : 0;
  }

  async function exportSectionExcel({ section, meta, payload }) {
    const from = meta?.period?.from || "hisobot";
    const to = meta?.period?.to || "";
    const suffix = to ? `${from}_${to}` : from;

    let sheets = [];
    let baseFilename = `Bogbon_Hisobot_${suffix}`;

    if (section === "sales") {
      sheets = buildSalesSheets(meta, payload);
      baseFilename = `Bogbon_Savdo_Hisoboti_${suffix}`;
    } else if (section === "products") {
      sheets = buildProductsSheets(meta, payload);
      baseFilename = `Bogbon_Mahsulotlar_Tahlili_${suffix}`;
    } else if (section === "customers") {
      sheets = buildCustomersSheets(meta, payload);
      baseFilename = `Bogbon_Mijozlar_Tahlili_${suffix}`;
    } else if (section === "inventory") {
      sheets = buildInventorySheets(meta, payload);
      baseFilename = `Bogbon_Ombor_Hisoboti_${suffix}`;
    } else if (section === "archive") {
      sheets = buildArchiveSheets(meta, payload);
      baseFilename = `Bogbon_Hisobotlar_Arxivi_${suffix}`;
    } else {
      sheets = buildOverviewSheets(meta, payload);
      baseFilename = `Bogbon_Umumiy_Tahlil_${suffix}`;
    }

    const savedFile = await downloadExcelWorkbook(sheets, baseFilename);
    await logExport({
      section: section || "overview",
      preset: meta?.period?.preset || "30d",
      granularity: payload?.granularity || "daily",
      dateFrom: from,
      dateTo: to,
      fileName: savedFile,
      rowsCount: countPayloadRows(section, payload),
      format: savedFile.endsWith(".xls") ? "XLS" : "XLSX",
    });
    return savedFile;
  }

  async function exportFullConsolidatedExcel(filters = {}) {
    let fullRes = await fetchAnalytics(
      { section: "full_report", ...filters },
      { cancelPrevious: false }
    );

    if (!fullRes.ok || !fullRes.data?.overview || !fullRes.data?.inventory) {
      const [ovRes, slRes, prRes, cuRes, invRes] = await Promise.all([
        fetchAnalytics({ section: "overview", ...filters }, { cancelPrevious: false }),
        fetchAnalytics({ section: "sales", ...filters }, { cancelPrevious: false }),
        fetchAnalytics({ section: "products", ...filters }, { cancelPrevious: false }),
        fetchAnalytics({ section: "customers", ...filters }, { cancelPrevious: false }),
        fetchAnalytics({ section: "inventory", ...filters }, { cancelPrevious: false }),
      ]);
      if (!ovRes.ok && !slRes.ok && !prRes.ok && !cuRes.ok && !invRes.ok) {
        return {
          ok: false,
          error:
            ovRes.error ||
            slRes.error ||
            prRes.error ||
            cuRes.error ||
            invRes.error ||
            "Hisobot ma'lumotlarini yuklab bo‘lmadi.",
        };
      }
      fullRes = {
        ok: true,
        data: {
          meta:
            ovRes.data?.meta ||
            slRes.data?.meta ||
            prRes.data?.meta ||
            cuRes.data?.meta ||
            invRes.data?.meta ||
            {},
          overview: ovRes.data?.payload || {},
          sales: slRes.data?.payload || {},
          products: prRes.data?.payload || {},
          customers: cuRes.data?.payload || {},
          inventory: invRes.data?.payload || {},
        },
      };
    }

    const meta = fullRes.data.meta || {};
    const from = meta?.period?.from || "hisobot";
    const to = meta?.period?.to || "";
    const suffix = to ? `${from}_${to}` : from;
    const sheets = buildConsolidatedFullReportSheets(meta, fullRes.data);
    const savedFile = await downloadExcelWorkbook(
      sheets,
      `Bogbon_Yigma_Hisobot_${suffix}`
    );

    const totalRows =
      countPayloadRows("products", fullRes.data.products) +
      countPayloadRows("customers", fullRes.data.customers) +
      countPayloadRows("inventory", fullRes.data.inventory);

    await logExport({
      section: "full_report",
      preset: filters.preset || meta?.period?.preset || "30d",
      granularity: filters.granularity || "daily",
      dateFrom: from,
      dateTo: to,
      fileName: savedFile,
      rowsCount: totalRows,
      format: savedFile.endsWith(".xls") ? "XLS" : "XLSX",
    });

    return { ok: true, filename: savedFile, rowsCount: totalRows };
  }

  global.BogbonAdmin.analyticsService = {
    _autoLogsExports: true,
    getOverview(filters = {}) {
      return fetchAnalytics({ section: "overview", ...filters });
    },
    getSales(filters = {}) {
      return fetchAnalytics({ section: "sales", ...filters });
    },
    getProducts(filters = {}) {
      return fetchAnalytics({ section: "products", ...filters });
    },
    getCustomers(filters = {}) {
      return fetchAnalytics({ section: "customers", ...filters });
    },
    getInventory(filters = {}) {
      return fetchAnalytics({ section: "inventory", ...filters });
    },
    getArchive(filters = {}) {
      return fetchAnalytics({ section: "archive", ...filters });
    },
    getFullReport(filters = {}) {
      return fetchAnalytics({ section: "full_report", ...filters }, { cancelPrevious: false });
    },
    exportSectionExcel,
    exportFullConsolidatedExcel,
    logExport,
  };
})(window);
