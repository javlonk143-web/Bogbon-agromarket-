(function (global) {
  "use strict";

  global.BogbonAdmin = global.BogbonAdmin || {};
  global.BogbonAdmin.pages = global.BogbonAdmin.pages || {};

  const ORDER_STATUSES = [
    "Yangi",
    "Tasdiqlangan",
    "Tayyorlanmoqda",
    "Yetkazilmoqda",
    "Yakunlangan",
    "Bekor qilingan",
  ];

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatMoney(amount) {
    if (amount === null || amount === undefined || Number.isNaN(Number(amount))) {
      return "Ma'lumot ulanmagan";
    }
    return `${Number(amount).toLocaleString("uz-UZ")} so‘m`;
  }

  function formatDate(iso) {
    if (!iso) return "—";
    try {
      return new Date(iso).toLocaleDateString("uz-UZ", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    } catch (_) {
      return String(iso).slice(0, 10);
    }
  }

  class DashboardPage {
    constructor(options = {}) {
      this.container = options.container;
      this.navigate =
        typeof options.navigate === "function"
          ? options.navigate
          : (route) => {
              window.location.href = route;
            };

      const service = global.BogbonAdmin.dashboardService;
      this.state = {
        preset: "last30",
        customStart: "",
        customEnd: "",
        range: service.resolveDatePreset("last30"),
        chartPeriod: "daily",
        orderSearch: "",
        orderStatus: "all",
        orderDate: "",
        loading: true,
        error: null,
        errorCode: null,
        data: null,
        notifOpen: false,
      };
    }

    async mount() {
      this.render();
      await this.loadData();
    }

    async loadData() {
      this.state.loading = true;
      this.state.error = null;
      this.render();

      const res = await global.BogbonAdmin.dashboardService.fetchDashboardData(
        this.state.range
      );

      this.state.loading = false;
      if (!res.ok) {
        this.state.error = res.error;
        this.state.errorCode = res.code;
        this.state.data = null;
      } else {
        this.state.data = res.data;
      }
      this.render();
    }

    _groupSalesData(orders, period) {
      if (!Array.isArray(orders) || orders.length === 0) return [];
      const buckets = new Map();

      orders.forEach((order) => {
        const dt = new Date(order.created_at || Date.now());
        let key = "";
        if (period === "daily") {
          key = dt.toISOString().slice(0, 10);
        } else if (period === "weekly") {
          const firstDay = new Date(dt);
          firstDay.setDate(dt.getDate() - dt.getDay());
          key = `Hafta ${firstDay.toISOString().slice(5, 10)}`;
        } else if (period === "monthly") {
          key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
        } else {
          key = String(dt.getFullYear());
        }

        const prev = buckets.get(key) || { label: key, sales: 0, count: 0 };
        prev.count += 1;
        if (order.status !== "Bekor qilingan" && order.status !== "cancelled") {
          prev.sales += Number(order.total_amount) || 0;
        }
        buckets.set(key, prev);
      });

      return Array.from(buckets.values()).sort((a, b) =>
        a.label.localeCompare(b.label)
      );
    }

    _renderHeader() {
      const { preset, range, customStart, customEnd, data, notifOpen } = this.state;
      const alerts = (data && data.alerts) || [];

      return `
        <section class="db-header-card">
          <div>
            <h2 class="db-title">Dashboard</h2>
            <p class="db-subtitle">Bogbon Agromarket boshqaruv markazi.</p>
          </div>

          <div class="db-header-actions">
            <div class="db-filter-group">
              <select id="dbDatePresetSelect" aria-label="Sana filtri" class="db-select">
                <option value="today" ${preset === "today" ? "selected" : ""}>Bugun</option>
                <option value="yesterday" ${preset === "yesterday" ? "selected" : ""}>Kecha</option>
                <option value="last7" ${preset === "last7" ? "selected" : ""}>Oxirgi 7 kun</option>
                <option value="last30" ${preset === "last30" ? "selected" : ""}>Oxirgi 30 kun</option>
                <option value="thisMonth" ${preset === "thisMonth" ? "selected" : ""}>Shu oy</option>
                <option value="lastMonth" ${preset === "lastMonth" ? "selected" : ""}>O‘tgan oy</option>
                <option value="custom" ${preset === "custom" ? "selected" : ""}>Maxsus sanani tanlash</option>
              </select>

              <div id="dbCustomDateWrap" class="db-custom-dates ${
                preset === "custom" ? "is-visible" : ""
              }">
                <input id="dbCustomStartInput" type="date" value="${escapeHtml(
                  customStart || range.startDate
                )}" class="db-input" aria-label="Boshlanish sanasi" />
                <input id="dbCustomEndInput" type="date" value="${escapeHtml(
                  customEnd || range.endDate
                )}" class="db-input" aria-label="Tugash sanasi" />
                <button id="dbApplyCustomDateBtn" type="button" class="db-primary-btn">Qo‘llash</button>
              </div>
            </div>

            <div class="db-notif-wrap">
              <button id="dbNotifBtn" type="button" aria-label="Bildirishnomalar" class="db-action-icon-btn">
                <i data-lucide="bell"></i>
                ${alerts.length > 0 ? `<span class="db-notif-dot"></span>` : ""}
              </button>
              <div id="dbNotifPopover" class="db-notif-popover ${notifOpen ? "is-open" : ""}">
                <div style="font-size:13px;font-weight:800;margin-bottom:8px;color:#402022;">
                  Tizim bildirishnomalari (${alerts.length})
                </div>
                ${
                  alerts.length > 0
                    ? alerts
                        .map(
                          (a) => `
                        <div class="db-notif-item">
                          <div style="font-weight:700;color:#402022;">${escapeHtml(a.title)}</div>
                          <div style="color:#746767;margin-top:2px;">${escapeHtml(a.message)}</div>
                        </div>
                      `
                        )
                        .join("")
                    : `<div class="db-notif-item">Yangi ogohlantirishlar mavjud emas.</div>`
                }
              </div>
            </div>

            <a href="/admin/security" data-db-route="/admin/security" class="db-profile-pill">
              <i data-lucide="user-check" style="width:16px;height:16px;color:#FF6800;"></i>
              <span>Profil</span>
            </a>
          </div>
        </section>
      `;
    }

    _renderSecurityBanner() {
      const { error, errorCode } = this.state;
      if (errorCode === "AUTH_REQUIRED" || errorCode === "INVALID_TOKEN" || errorCode === "FORBIDDEN") {
        return `
          <div class="db-security-notice">
            <i data-lucide="shield-alert" style="width:18px;height:18px;flex-shrink:0;margin-top:2px;"></i>
            <div>
              <strong>Autentifikatsiya va server ruxsati talab etiladi:</strong> ${escapeHtml(error)}
              <div style="margin-top:3px;font-size:12px;">
                Xavfsizlik qoidasiga ko‘ra ma’lumotlar faqat tasdiqlangan Supabase Auth sessiyasi va <code>admin_users</code> roli orqali serverdan yuklanadi.
              </div>
            </div>
          </div>
        `;
      }
      if (error) {
        return `
          <div class="db-security-notice">
            <i data-lucide="alert-triangle" style="width:18px;height:18px;flex-shrink:0;margin-top:2px;"></i>
            <div><strong>Ulanish holati:</strong> ${escapeHtml(error)}</div>
          </div>
        `;
      }
      return "";
    }

    _renderKpis() {
      const kpis = (this.state.data && this.state.data.kpis) || {};
      const cards = [
        {
          label: "Jami savdo",
          icon: "banknote",
          connected: kpis.totalSales && kpis.totalSales.connected,
          value:
            kpis.totalSales && kpis.totalSales.connected
              ? formatMoney(kpis.totalSales.value)
              : "Ma'lumot ulanmagan",
          compare:
            kpis.totalSales && kpis.totalSales.comparison
              ? kpis.totalSales.comparison
              : "orders jadvali kutilmoqda",
          route: "/admin/orders",
          linkText: "Buyurtmalar",
        },
        {
          label: "Buyurtmalar soni",
          icon: "shopping-bag",
          connected: kpis.ordersCount && kpis.ordersCount.connected,
          value:
            kpis.ordersCount && kpis.ordersCount.connected
              ? `${kpis.ordersCount.value} ta`
              : "Ma'lumot ulanmagan",
          compare:
            kpis.ordersCount && kpis.ordersCount.comparison
              ? kpis.ordersCount.comparison
              : "orders jadvali kutilmoqda",
          route: "/admin/orders",
          linkText: "Ro‘yxatga o‘tish",
        },
        {
          label: "Faol mahsulotlar",
          icon: "package",
          connected: kpis.activeProducts && kpis.activeProducts.connected,
          value:
            kpis.activeProducts && kpis.activeProducts.connected
              ? `${kpis.activeProducts.value} ta`
              : "Ma'lumot mavjud emas",
          compare:
            kpis.activeProducts && kpis.activeProducts.connected
              ? `Jami katalog: ${kpis.activeProducts.totalCount} ta`
              : "products jadvali ulanmagan",
          route: "/admin/products",
          linkText: "Mahsulotlar",
        },
        {
          label: "Mijozlar soni",
          icon: "users",
          connected: kpis.customersCount && kpis.customersCount.connected,
          value:
            kpis.customersCount && kpis.customersCount.connected
              ? `${kpis.customersCount.value} nafar`
              : "Ma'lumot ulanmagan",
          compare:
            kpis.customersCount && kpis.customersCount.comparison
              ? kpis.customersCount.comparison
              : "profiles jadvali kutilmoqda",
          route: "/admin/customers",
          linkText: "Mijozlar",
        },
      ];

      return `
        <section class="db-kpi-grid" aria-label="Asosiy statistika kartalari">
          ${cards
            .map(
              (c) => `
              <article class="db-kpi-card">
                <div class="db-kpi-top">
                  <span class="db-kpi-label">${escapeHtml(c.label)}</span>
                  <span class="db-kpi-icon"><i data-lucide="${c.icon}"></i></span>
                </div>
                <div class="db-kpi-value ${c.connected ? "" : "is-unconnected"}">
                  ${escapeHtml(c.value)}
                </div>
                <div class="db-kpi-footer">
                  <span class="db-kpi-compare">${escapeHtml(c.compare)}</span>
                  <a href="${c.route}" data-db-route="${c.route}" class="db-link-btn">
                    <span>${escapeHtml(c.linkText)}</span>
                    <i data-lucide="arrow-up-right" style="width:14px;height:14px;"></i>
                  </a>
                </div>
              </article>
            `
            )
            .join("")}
        </section>
      `;
    }

    _renderSalesChart() {
      const { chartPeriod, data } = this.state;
      const salesSeries = data && data.salesSeries;
      const series =
        salesSeries && salesSeries.connected
          ? this._groupSalesData(salesSeries.orders, chartPeriod)
          : [];

      const periods = [
        { id: "daily", label: "Kunlik" },
        { id: "weekly", label: "Haftalik" },
        { id: "monthly", label: "Oylik" },
        { id: "yearly", label: "Yillik" },
      ];

      let chartInner = "";
      if (!salesSeries || !salesSeries.connected) {
        chartInner = `
          <div class="db-empty-state">
            <span class="db-empty-icon"><i data-lucide="bar-chart-3"></i></span>
            <h4 class="db-empty-title">Savdo ma’lumotlari hali ulanmagan</h4>
            <p class="db-empty-text">
              Supabase bazasida <code>orders</code> jadvali mavjud emasligi sababli soxta grafik chizilmadi.
              Haqiqiy buyurtmalar bazaga yozila boshlagach, kunlik, haftalik, oylik va yillik savdo dinamikasi avtomatik aks etadi.
            </p>
          </div>
        `;
      } else if (series.length === 0) {
        chartInner = `
          <div class="db-empty-state">
            <span class="db-empty-icon"><i data-lucide="calendar-off"></i></span>
            <h4 class="db-empty-title">Tanlangan davrda buyurtmalar topilmadi</h4>
            <p class="db-empty-text">
              Ushbu sana oralig‘ida tasdiqlangan buyurtmalar qayd etilmagan. Yuqoridagi sana filtridan boshqa davrni tanlab ko‘ring.
            </p>
          </div>
        `;
      } else {
        const maxSales = Math.max(...series.map((d) => d.sales), 1);
        const svgW = 760;
        const svgH = 220;
        const padX = 36;
        const padY = 24;
        const plotW = svgW - padX * 2;
        const plotH = svgH - padY * 2;
        const barW = Math.min(38, Math.max(14, plotW / series.length - 12));

        const bars = series
          .map((item, idx) => {
            const step = plotW / series.length;
            const x = padX + idx * step + (step - barW) / 2;
            const h = Math.max(4, (item.sales / maxSales) * plotH);
            const y = padY + plotH - h;
            return `
              <g class="db-chart-col" data-label="${escapeHtml(item.label)}" data-sales="${item.sales}" data-count="${item.count}">
                <rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="6" fill="#FF6800" style="cursor:pointer;" />
                <text x="${x + barW / 2}" y="${svgH - 6}" text-anchor="middle" font-size="10" fill="#746767">${escapeHtml(
              item.label.slice(-5)
            )}</text>
              </g>
            `;
          })
          .join("");

        chartInner = `
          <div class="db-chart-box" id="dbSalesChartBox">
            <div id="dbChartTooltip" class="db-chart-tooltip"></div>
            <svg viewBox="0 0 ${svgW} ${svgH}" width="100%" height="230" role="img" aria-label="Savdo statistikasi grafigi">
              <line x1="${padX}" y1="${padY + plotH}" x2="${svgW - padX}" y2="${padY + plotH}" stroke="#EADFCD" />
              ${bars}
            </svg>
          </div>
        `;
      }

      return `
        <section class="db-card">
          <div class="db-card-head">
            <div>
              <h3 class="db-card-title">Savdo statistikasi</h3>
              <p class="db-card-desc">Savdo summasi, buyurtmalar soni va vaqt bo‘yicha o‘zgarish</p>
            </div>
            <div class="db-period-tabs" role="tablist" aria-label="Grafik davri">
              ${periods
                .map(
                  (p) => `
                  <button
                    type="button"
                    data-chart-period="${p.id}"
                    class="db-period-tab ${chartPeriod === p.id ? "is-active" : ""}"
                  >${p.label}</button>
                `
                )
                .join("")}
            </div>
          </div>
          ${chartInner}
        </section>
      `;
    }

    _renderRecentOrders() {
      const { orderSearch, orderStatus, orderDate, data } = this.state;
      const ordersState = data && data.recentOrders;

      let bodyHtml = "";
      if (!ordersState || !ordersState.connected) {
        bodyHtml = `
          <div class="db-empty-state">
            <span class="db-empty-icon"><i data-lucide="shopping-bag"></i></span>
            <h4 class="db-empty-title">Buyurtmalar jadvali (orders) mavjud emas</h4>
            <p class="db-empty-text">
              Ma'lumotlar bazasida haqiqiy buyurtmalar jadvali hali yaratilmagan. Mavjud CRM murojaatlari buyurtma sifatida ko‘rsatilmaydi.
            </p>
          </div>
        `;
      } else {
        const q = orderSearch.toLowerCase().trim();
        const filtered = ordersState.items.filter((ord) => {
          const matchesQuery =
            !q ||
            String(ord.order_number || ord.id || "")
              .toLowerCase()
              .includes(q) ||
            String(ord.customer_name || "")
              .toLowerCase()
              .includes(q);
          const matchesStatus =
            orderStatus === "all" || ord.status === orderStatus;
          const matchesDate =
            !orderDate || String(ord.created_at || "").startsWith(orderDate);
          return matchesQuery && matchesStatus && matchesDate;
        });

        if (filtered.length === 0) {
          bodyHtml = `
            <div class="db-empty-state">
              <span class="db-empty-icon"><i data-lucide="inbox"></i></span>
              <h4 class="db-empty-title">Buyurtmalar topilmadi</h4>
              <p class="db-empty-text">Tanlangan filter bo‘yicha buyurtmalar mavjud emas.</p>
            </div>
          `;
        } else {
          bodyHtml = `
            <div class="db-table-wrap">
              <table class="db-table">
                <thead>
                  <tr>
                    <th>Buyurtma raqami</th>
                    <th>Mijoz</th>
                    <th>Sana</th>
                    <th>Mahsulotlar soni</th>
                    <th>Buyurtma summasi</th>
                    <th>To‘lov holati</th>
                    <th>Buyurtma holati</th>
                    <th>Amal</th>
                  </tr>
                </thead>
                <tbody>
                  ${filtered
                    .map(
                      (o) => `
                      <tr>
                        <td><strong>#${escapeHtml(o.order_number || o.id)}</strong></td>
                        <td>${escapeHtml(o.customer_name || "Ko‘rsatilmagan")}</td>
                        <td>${escapeHtml(formatDate(o.created_at))}</td>
                        <td>${escapeHtml(o.items_count ?? "—")}</td>
                        <td><strong>${escapeHtml(formatMoney(o.total_amount))}</strong></td>
                        <td><span class="db-badge db-badge-slate">${escapeHtml(
                          o.payment_status || "Kutilmoqda"
                        )}</span></td>
                        <td><span class="db-badge db-badge-green">${escapeHtml(
                          o.status || "Yangi"
                        )}</span></td>
                        <td>
                          <a href="/admin/orders" data-db-route="/admin/orders" class="db-link-btn">Ko‘rish</a>
                        </td>
                      </tr>
                    `
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          `;
        }
      }

      return `
        <section class="db-card">
          <div class="db-card-head">
            <div>
              <h3 class="db-card-title">Oxirgi buyurtmalar</h3>
              <p class="db-card-desc">Sayt orqali rasmiylashtirilgan buyurtmalar nazorati</p>
            </div>
            <div class="db-table-controls">
              <input
                id="dbOrderSearchInput"
                type="search"
                value="${escapeHtml(orderSearch)}"
                placeholder="Raqam yoki mijoz..."
                class="db-input"
              />
              <select id="dbOrderStatusSelect" aria-label="Buyurtma holati" class="db-select">
                <option value="all" ${orderStatus === "all" ? "selected" : ""}>Barcha holatlar</option>
                ${ORDER_STATUSES.map(
                  (st) =>
                    `<option value="${st}" ${orderStatus === st ? "selected" : ""}>${st}</option>`
                ).join("")}
              </select>
              <input
                id="dbOrderDateInput"
                type="date"
                value="${escapeHtml(orderDate)}"
                aria-label="Buyurtma sanasi"
                class="db-input"
              />
              <a href="/admin/orders" data-db-route="/admin/orders" class="db-primary-btn" style="text-decoration:none;">
                Barcha buyurtmalar
              </a>
            </div>
          </div>
          ${bodyHtml}
        </section>
      `;
    }

    _renderInventoryAndInquiries() {
      const inv = this.state.data && this.state.data.inventory;
      const inq = this.state.data && this.state.data.inquiries;

      let invHtml = "";
      if (!inv || !inv.productsConnected) {
        invHtml = `
          <div class="db-empty-state">
            <span class="db-empty-icon"><i data-lucide="warehouse"></i></span>
            <h4 class="db-empty-title">Mahsulotlar jadvali ulanmagan</h4>
            <p class="db-empty-text">Ombor holatini ko‘rsatish uchun Supabase'dagi <code>products</code> jadvali bilan ulanish talab etiladi.</p>
          </div>
        `;
      } else if (!inv.hasNumericStock) {
        invHtml = `
          <div class="db-empty-state">
            <span class="db-empty-icon"><i data-lucide="database"></i></span>
            <h4 class="db-empty-title">Sonli ombor miqdori bazada mavjud emas</h4>
            <p class="db-empty-text">
              <code>products</code> jadvali tekshirildi: unda faqat <code>in_stock</code> (sotuvda bor/yo‘q) belgisi mavjud.
              Ombordagi miqdor va minimal zaxira ustunlari (<code>stock_quantity</code>, <code>min_stock</code>) yaratilmaguncha sun'iy raqam ko‘rsatilmaydi.
            </p>
          </div>
        `;
      } else if (inv.lowStockItems.length === 0) {
        invHtml = `
          <div class="db-empty-state">
            <span class="db-empty-icon"><i data-lucide="check-circle-2"></i></span>
            <h4 class="db-empty-title">Kam qolgan mahsulotlar yo‘q</h4>
            <p class="db-empty-text">Barcha mahsulotlar minimal zaxira me'yoridan yuqori.</p>
          </div>
        `;
      } else {
        invHtml = `
          <div class="db-table-wrap">
            <table class="db-table">
              <thead>
                <tr>
                  <th>Mahsulot</th>
                  <th>Omborda</th>
                  <th>Min. zaxira</th>
                  <th>Holati</th>
                </tr>
              </thead>
              <tbody>
                ${inv.lowStockItems
                  .map(
                    (p) => `
                    <tr>
                      <td>
                        <div style="display:flex;align-items:center;gap:8px;">
                          ${
                            p.image_url
                              ? `<img src="${escapeHtml(p.image_url)}" alt="" class="db-product-thumb" />`
                              : ""
                          }
                          <strong>${escapeHtml(p.name)}</strong>
                        </div>
                      </td>
                      <td>${escapeHtml(p.stock_quantity)}</td>
                      <td>${escapeHtml(p.min_stock)}</td>
                      <td><span class="db-badge db-badge-amber">Kam qolgan</span></td>
                    </tr>
                  `
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        `;
      }

      let inqHtml = "";
      if (!inq || !inq.connected) {
        inqHtml = `
          <div class="db-empty-state">
            <span class="db-empty-icon"><i data-lucide="message-square"></i></span>
            <h4 class="db-empty-title">Murojaatlar bazasi ulanmagan</h4>
            <p class="db-empty-text"><code>contact_messages</code> jadvali bilan aloqa o‘rnatilgach, mijoz xabarlari shu yerda ko‘rinadi.</p>
          </div>
        `;
      } else if (inq.items.length === 0) {
        inqHtml = `
          <div class="db-empty-state">
            <span class="db-empty-icon"><i data-lucide="mail-open"></i></span>
            <h4 class="db-empty-title">Yangi murojaatlar yo‘q</h4>
            <p class="db-empty-text">Hozircha mijozlardan yangi xabar kelib tushmagan.</p>
          </div>
        `;
      } else {
        inqHtml = `
          <div class="db-inquiry-list">
            ${inq.items
              .slice(0, 5)
              .map(
                (m) => `
                <div class="db-inquiry-item">
                  <div class="db-inquiry-meta">
                    <div style="display:flex;align-items:center;gap:8px;">
                      <span class="db-inquiry-name">${escapeHtml(
                        m.name || m.full_name || "Mijoz"
                      )}</span>
                      <span class="db-badge ${
                        m.is_read ? "db-badge-slate" : "db-badge-green"
                      }">${m.is_read ? "O‘qilgan" : "Yangi"}</span>
                    </div>
                    <div class="db-inquiry-subject">${escapeHtml(
                      m.subject || m.message || "Mavzusiz murojaat"
                    )}</div>
                    <div class="db-inquiry-sub">
                      ${m.phone ? `${escapeHtml(m.phone)} • ` : ""}${escapeHtml(
                  formatDate(m.created_at)
                )}
                    </div>
                  </div>
                  <a href="/admin/messages" data-db-route="/admin/messages" class="db-link-btn">
                    Ko‘rish
                  </a>
                </div>
              `
              )
              .join("")}
          </div>
        `;
      }

      return `
        <section class="db-bottom-grid">
          <div class="db-card">
            <div class="db-card-head">
              <div>
                <h3 class="db-card-title">Ombor nazorati</h3>
                <p class="db-card-desc">Kam qolgan mahsulotlar va zaxira ogohlantirishlari</p>
              </div>
              <a href="/admin/products" data-db-route="/admin/products" class="db-link-btn">Katalog</a>
            </div>
            ${invHtml}
          </div>

          <div class="db-card">
            <div class="db-card-head">
              <div>
                <h3 class="db-card-title">Mijozlar murojaatlari</h3>
                <p class="db-card-desc">So‘nggi kelib tushgan xabarlar va savollar</p>
              </div>
              <a href="/admin/messages" data-db-route="/admin/messages" class="db-link-btn">Barcha murojaatlar</a>
            </div>
            ${inqHtml}
          </div>
        </section>
      `;
    }

    _renderQuickActions() {
      const actions = [
        { label: "Yangi mahsulot qo‘shish", icon: "plus-circle", route: "/admin/products" },
        { label: "Buyurtmalarni ko‘rish", icon: "shopping-bag", route: "/admin/orders" },
        { label: "Kategoriyalarni boshqarish", icon: "folder-tree", route: "/admin/catalog" },
        { label: "Bosh sahifani tahrirlash", icon: "home", route: "/admin/homepage" },
        { label: "Yangi maqola qo‘shish", icon: "file-plus-2", route: "/admin/articles" },
      ];

      return `
        <section class="db-card">
          <div class="db-card-head">
            <div>
              <h3 class="db-card-title">Tezkor amallar</h3>
              <p class="db-card-desc">Eng ko‘p ishlatiladigan boshqaruv bo‘limlariga tezkor o‘tish</p>
            </div>
          </div>
          <div class="db-quick-grid">
            ${actions
              .map(
                (a) => `
                <button type="button" data-db-route="${a.route}" class="db-quick-btn">
                  <i data-lucide="${a.icon}"></i>
                  <span>${escapeHtml(a.label)}</span>
                </button>
              `
              )
              .join("")}
          </div>
        </section>
      `;
    }

    render() {
      if (!this.container) return;

      if (this.state.loading) {
        this.container.innerHTML = `
          <div class="db-wrapper">
            ${this._renderHeader()}
            <div class="db-empty-state" style="background:#ffffff;">
              <span class="db-empty-icon"><i data-lucide="loader-2"></i></span>
              <h4 class="db-empty-title">Dashboard ma’lumotlari tekshirilmoqda...</h4>
              <p class="db-empty-text">Supabase jadvallari va ruxsatlar server orqali tekshirilmoqda.</p>
            </div>
          </div>
        `;
      } else {
        this.container.innerHTML = `
          <div class="db-wrapper">
            ${this._renderHeader()}
            ${this._renderSecurityBanner()}
            ${this._renderKpis()}
            ${this._renderSalesChart()}
            ${this._renderRecentOrders()}
            ${this._renderInventoryAndInquiries()}
            ${this._renderQuickActions()}
          </div>
        `;
      }

      this._bindEvents();

      if (global.lucide && typeof global.lucide.createIcons === "function") {
        global.lucide.createIcons({ root: this.container });
      }
    }

    _bindEvents() {
      const presetSelect = this.container.querySelector("#dbDatePresetSelect");
      if (presetSelect) {
        presetSelect.addEventListener("change", async (e) => {
          const val = e.target.value;
          this.state.preset = val;
          if (val === "custom") {
            this.render();
            return;
          }
          this.state.range =
            global.BogbonAdmin.dashboardService.resolveDatePreset(val);
          await this.loadData();
        });
      }

      const applyCustomBtn = this.container.querySelector("#dbApplyCustomDateBtn");
      if (applyCustomBtn) {
        applyCustomBtn.addEventListener("click", async () => {
          const s = this.container.querySelector("#dbCustomStartInput")?.value;
          const e = this.container.querySelector("#dbCustomEndInput")?.value;
          this.state.customStart = s;
          this.state.customEnd = e;
          this.state.range =
            global.BogbonAdmin.dashboardService.resolveDatePreset("custom", s, e);
          await this.loadData();
        });
      }

      const notifBtn = this.container.querySelector("#dbNotifBtn");
      if (notifBtn) {
        notifBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          this.state.notifOpen = !this.state.notifOpen;
          const pop = this.container.querySelector("#dbNotifPopover");
          if (pop) pop.classList.toggle("is-open", this.state.notifOpen);
        });
      }

      this.container.querySelectorAll("[data-chart-period]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.state.chartPeriod = btn.getAttribute("data-chart-period");
          this.render();
        });
      });

      const orderSearchInput = this.container.querySelector("#dbOrderSearchInput");
      if (orderSearchInput) {
        orderSearchInput.addEventListener("input", (e) => {
          this.state.orderSearch = e.target.value;
          this.render();
          const nextInput = this.container.querySelector("#dbOrderSearchInput");
          if (nextInput) {
            nextInput.focus();
            nextInput.setSelectionRange(
              this.state.orderSearch.length,
              this.state.orderSearch.length
            );
          }
        });
      }

      const orderStatusSelect = this.container.querySelector("#dbOrderStatusSelect");
      if (orderStatusSelect) {
        orderStatusSelect.addEventListener("change", (e) => {
          this.state.orderStatus = e.target.value;
          this.render();
        });
      }

      const orderDateInput = this.container.querySelector("#dbOrderDateInput");
      if (orderDateInput) {
        orderDateInput.addEventListener("change", (e) => {
          this.state.orderDate = e.target.value;
          this.render();
        });
      }

      // Grafik ustiga olib borilganda aniq qiymat ko'rsatish
      const chartBox = this.container.querySelector("#dbSalesChartBox");
      const tooltip = this.container.querySelector("#dbChartTooltip");
      if (chartBox && tooltip) {
        this.container.querySelectorAll(".db-chart-col").forEach((col) => {
          col.addEventListener("mousemove", (e) => {
            const rect = chartBox.getBoundingClientRect();
            const label = col.getAttribute("data-label");
            const sales = Number(col.getAttribute("data-sales") || 0);
            const count = Number(col.getAttribute("data-count") || 0);
            tooltip.style.display = "block";
            tooltip.style.left = `${Math.min(e.clientX - rect.left + 12, rect.width - 170)}px`;
            tooltip.style.top = `${Math.max(e.clientY - rect.top - 48, 8)}px`;
            tooltip.innerHTML = `
              <div><strong>${escapeHtml(label)}</strong></div>
              <div>Savdo: ${sales.toLocaleString("uz-UZ")} so‘m</div>
              <div>Buyurtmalar: ${count} ta</div>
            `;
          });
          col.addEventListener("mouseleave", () => {
            tooltip.style.display = "none";
          });
        });
      }

      // Ichki sahifalarga o'tish havolalari
      this.container.querySelectorAll("[data-db-route]").forEach((el) => {
        el.addEventListener("click", (e) => {
          e.preventDefault();
          const route = el.getAttribute("data-db-route");
          if (route) this.navigate(route);
        });
      });
    }
  }

  global.BogbonAdmin.pages.DashboardPage = DashboardPage;
})(window);
