// =========================================================================
// 3. SUPABASE-ONLY KATALOG VA SAVAT (js/catalog.js)
// =========================================================================
let catalogTab = 'fertilizers';
let savedCatalogTab = 'fertilizers';
let catalogSearchAll = false;
let DB_CATEGORIES = [];
let DB_PRODUCTS = [];
let catalogCategory = 'Barchasi';
let catalogSearch = '';
let sortMode = 'default';
let catalogFeedFilter = 'all';
let visibleLimit = typeof PAGE_SIZE !== 'undefined' ? PAGE_SIZE : 24;
let cart = JSON.parse(localStorage.getItem('bogbon_cart_v2') || '[]');
let _supabaseSyncInFlight = null;

// Boshqa modullar mosligini saqlash uchun bo'sh/sinxron havolalar
const CATALOG_BUCKETS = {
    fertilizers: [],
    chem: [],
    seeds: [],
    irrigation: [],
    flowers: [],
    agrogoods: []
};

window.DB_CATEGORIES = DB_CATEGORIES;
window.DB_PRODUCTS = DB_PRODUCTS;
window.FERTILIZERS_DATA = CATALOG_BUCKETS.fertilizers;
window.CHEMICALS_DATA   = CATALOG_BUCKETS.chem;
window.SEEDS_DATA       = CATALOG_BUCKETS.seeds;
window.IRRIGATION_DATA  = CATALOG_BUCKETS.irrigation;
window.FLOWERS_DATA     = CATALOG_BUCKETS.flowers;
window.AGROGOODS_DATA   = CATALOG_BUCKETS.agrogoods;

function normalizeName(str) {
    return (str || '').toLowerCase().replace(/[^a-z0-9а-яёўқғҳ]+/gi, '');
}

function safeEscapeHTML(str) {
    if (typeof escapeHTML === 'function') return escapeHTML(str);
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatPriceLabel(item) {
    if (typeof getLocalizedPriceLabel === 'function') return getLocalizedPriceLabel(item);
    const num = Number(item?.priceNum ?? item?.price ?? 0);
    return num > 0 ? `${num.toLocaleString('uz-UZ')} so'm` : 'Kelishiladi';
}

function parseNumericPrice(val) {
    if (val === null || val === undefined || val === '') return 0;
    if (typeof val === 'number' && val > 0) return val;
    const cleaned = String(val).replace(/\s+/g, '').replace(/[^\d.]/g, '');
    const num = parseFloat(cleaned);
    return !isNaN(num) && num > 0 ? num : 0;
}

function parseSupabaseRowPrice(row) {
    const candidates = [row.price, row.priceNum, row.price_uzs, row.narxi, row.retail_price, row.cost];
    for (const val of candidates) {
        const num = parseNumericPrice(val);
        if (num > 0) return num;
    }
    return 0;
}

function parseSupabaseOldPrice(row, currentPrice) {
    const candidates = [row.old_price, row.oldPrice, row.compare_at_price, row.eski_narx, row.original_price];
    for (const val of candidates) {
        const num = parseNumericPrice(val);
        if (num > currentPrice && num > 0) return num;
    }
    return 0;
}

function mapCategoryToTab(catOrText) {
    const raw = typeof catOrText === 'string'
        ? catOrText
        : [catOrText?.name, catOrText?.slug, catOrText?.description].filter(Boolean).join(' ');
    const text = normalizeName(raw);
    if (text.includes('sugor') || text.includes('irrig') || text.includes('pvc') || text.includes('quvur') || text.includes('lenta') || text.includes('mandal')) return 'irrigation';
    if (text.includes('urug') || text.includes('seed') || text.includes('bugdoy') || text.includes('sabzavot')) return 'seeds';
    if (text.includes('gerb') || text.includes('fung') || text.includes('insek') || text.includes('himoya') || text.includes('dori')) return 'chem';
    if (text.includes('gul') || text.includes('kochat') || text.includes('flow')) return 'flowers';
    if (text.includes('jihoz') || text.includes('asbob') || text.includes('purkagich') || text.includes('agro')) return 'agrogoods';
    return 'fertilizers';
}

function resolveProductTab(row, categoryMapById) {
    const section = String(row.section || '').toLowerCase();
    if (section.includes('seed')) return 'seeds';
    if (section.includes('chem')) return 'chem';
    if (section.includes('irr') || section.includes('sug')) return 'irrigation';
    if (section.includes('flow') || section.includes('gul')) return 'flowers';
    if (section.includes('agro') || section.includes('jihoz')) return 'agrogoods';
    if (section.includes('fert') || section.includes('og')) return 'fertilizers';

    if (row.category_id && categoryMapById.has(String(row.category_id))) {
        const cat = categoryMapById.get(String(row.category_id));
        const parent = cat.parent_id ? categoryMapById.get(String(cat.parent_id)) : null;
        return mapCategoryToTab(parent || cat);
    }

    return mapCategoryToTab([row.category, row.sub_category].filter(Boolean).join(' '));
}

function rebuildBucketsFromSupabase(products, categories) {
    Object.keys(CATALOG_BUCKETS).forEach(k => { CATALOG_BUCKETS[k] = []; });

    const catById = new Map((categories || []).map(c => [String(c.id), c]));
    const normalizedProducts = [];

    (products || []).forEach((row, idx) => {
        if (row.is_active === false || ['inactive', 'archived', 'hidden'].includes(String(row.status || '').toLowerCase())) return;
        const name = String(row.name || row.title || '').trim();
        if (!name) return;

        const catObj = row.category_id ? catById.get(String(row.category_id)) : null;
        const categoryName = String(row.category || catObj?.name || 'Boshqa').trim();
        const tab = resolveProductTab(row, catById);
        const basePriceNum = parseSupabaseRowPrice(row);
        const discountPriceNum = parseNumericPrice(row.discount_price);
        const hasDiscount = discountPriceNum > 0 && basePriceNum > discountPriceNum;
        const priceNum = hasDiscount ? discountPriceNum : basePriceNum;
        const oldPriceNum = hasDiscount ? basePriceNum : parseSupabaseOldPrice(row, priceNum);
        const unitLabel = String(row.unit || row.weight || 'dona').trim();

        const item = {
            id: String(row.id ?? `sb_${idx}`),
            _tab: tab,
            category: categoryName,
            category_id: row.category_id ?? null,
            sub_category: row.sub_category || '',
            name,
            name_ru: String(row.name_ru || '').trim(),
            name_en: String(row.name_en || '').trim(),
            brand: String(row.brand || row.origin || '').trim(),
            composition: String(row.composition || row.active_ingredient || '').trim(),
            weight: unitLabel,
            unit: unitLabel,
            priceNum,
            price: priceNum,
            oldPriceNum,
            discountPriceNum: hasDiscount ? discountPriceNum : 0,
            isFeatured: Boolean(row.is_featured),
            isSale: hasDiscount,
            isNew: Boolean(row.is_new),
            desc: row.description || row.desc || '',
            desc_ru: row.description_ru || '',
            desc_en: row.description_en || '',
            image_url: String(row.image_url || row.image || '').trim()
        };

        CATALOG_BUCKETS[tab].push(item);
        normalizedProducts.push(item);
    });

    DB_PRODUCTS = normalizedProducts;
    window.DB_PRODUCTS = DB_PRODUCTS;
    window.FERTILIZERS_DATA = CATALOG_BUCKETS.fertilizers;
    window.CHEMICALS_DATA   = CATALOG_BUCKETS.chem;
    window.SEEDS_DATA       = CATALOG_BUCKETS.seeds;
    window.IRRIGATION_DATA  = CATALOG_BUCKETS.irrigation;
    window.FLOWERS_DATA     = CATALOG_BUCKETS.flowers;
    window.AGROGOODS_DATA   = CATALOG_BUCKETS.agrogoods;

    const dict = (typeof I18N !== 'undefined' && typeof currentLang !== 'undefined' && I18N[currentLang])
        ? I18N[currentLang]
        : { types_word: "xil" };
    const fertEl = document.getElementById('metricFertCount');
    const chemEl = document.getElementById('metricChemCount');
    const seedsEl = document.getElementById('metricSeedsCount');
    if (fertEl) fertEl.textContent = `${CATALOG_BUCKETS.fertilizers.length} ${dict.types_word}`;
    if (chemEl) chemEl.textContent = `${CATALOG_BUCKETS.chem.length} ${dict.types_word}`;
    if (seedsEl) seedsEl.textContent = `${CATALOG_BUCKETS.seeds.length} ${dict.types_word}`;
}

async function waitForSupabaseClient(maxWaitMs = 2500) {
    if (window.supabaseClient) return window.supabaseClient;
    const start = Date.now();
    while (!window.supabaseClient && Date.now() - start < maxWaitMs) {
        await new Promise(r => setTimeout(r, 100));
    }
    return window.supabaseClient || null;
}

async function syncProductsFromSupabase(notify = false) {
    if (_supabaseSyncInFlight) return _supabaseSyncInFlight;

    _supabaseSyncInFlight = (async () => {
        const badge = document.getElementById('dbSyncBadge');
        try {
            const client = await waitForSupabaseClient();
            if (!client) {
                throw new Error("Supabase ulanishi topilmadi (window.supabaseClient yo'q)");
            }
            bindProductRealtime(client);

            const [{ data: prodRows, error: prodError }, { data: catRows, error: catError }] = await Promise.all([
                client.from('products').select('*'),
                client.from('categories').select('*').order('sort_order', { ascending: true })
            ]);

            if (prodError) throw prodError;

            DB_CATEGORIES = (!catError && Array.isArray(catRows))
                ? catRows.filter(c => c.is_active !== false)
                : [];
            window.DB_CATEGORIES = DB_CATEGORIES;

            rebuildBucketsFromSupabase(Array.isArray(prodRows) ? prodRows : [], DB_CATEGORIES);

            if (typeof window.injectCatalogProductSchema === 'function') {
                window.injectCatalogProductSchema(DB_PRODUCTS);
            }

            renderCatalogCategories();
            renderCatalogGrid();

            if (typeof window.renderSupabaseRootGrid === 'function') {
                window.renderSupabaseRootGrid();
            }
            if (typeof window.renderSupabaseSectionsAndCategories === 'function') {
                window.renderSupabaseSectionsAndCategories();
            }
            if (typeof window.refreshSpatialCatalogFromSupabase === 'function') {
                window.refreshSpatialCatalogFromSupabase();
            }

            if (badge) {
                badge.innerHTML = `<i class="fa-solid fa-circle-check text-emerald-400"></i> Supabase (${DB_PRODUCTS.length})`;
            }
            if (notify && typeof showToast === 'function') {
                showToast("Ma'lumotlar Supabase bazasidan yangilandi!");
            }
        } catch (err) {
            console.error("Supabase sync xatosi:", err);
            rebuildBucketsFromSupabase([], []);
            if (badge) {
                badge.innerHTML = `<i class="fa-solid fa-triangle-exclamation text-amber-400"></i> Baza ulanmadi`;
            }
            renderCatalogCategories();
            renderCatalogGrid();
        } finally {
            _supabaseSyncInFlight = null;
        }
    })();

    return _supabaseSyncInFlight;
}

let productRealtimeRefreshTimer = null;
function bindProductRealtime(client) {
    if (!client?.channel || window._bogbonProductsRealtimeBound) return;
    window._bogbonProductsRealtimeBound = true;
    client.channel('public:products-live')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, () => {
            clearTimeout(productRealtimeRefreshTimer);
            productRealtimeRefreshTimer = setTimeout(() => syncProductsFromSupabase(false), 180);
        })
        .subscribe((status) => {
            if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
                window._bogbonProductsRealtimeBound = false;
            }
        });
}

function getActiveDataSource(tab = catalogTab) {
    if (tab === 'all') return DB_PRODUCTS;
    return CATALOG_BUCKETS[tab] || [];
}

function findProductByIdAndTab(id, type) {
    const strId = String(id);
    const list = getActiveDataSource(type);
    return list.find(x => String(x.id) === strId)
        || DB_PRODUCTS.find(x => String(x.id) === strId)
        || null;
}

function getLocalizedItemName(item) {
    if (typeof currentLang !== 'undefined') {
        if (currentLang === 'ru' && item.name_ru) return item.name_ru;
        if (currentLang === 'en' && item.name_en) return item.name_en;
    }
    return item.name;
}

function getLocalizedItemDesc(item) {
    if (typeof currentLang !== 'undefined') {
        if (currentLang === 'ru' && item.desc_ru) return item.desc_ru;
        if (currentLang === 'en' && item.desc_en) return item.desc_en;
    }
    return item.desc;
}

// =========================================================================
// KARTOCHKA ICHIDAGI MIQDOR (- [ 1 ] +) VA KLAVIATURA BOSHQARUVI
// =========================================================================
window.adjustCardQty = function (inputId, delta) {
    const el = document.getElementById(inputId);
    if (!el) return;
    let val = parseFloat(el.value);
    if (isNaN(val) || val < 1) val = 1;
    val = Math.max(1, Math.round((val + delta) * 100) / 100);
    el.value = val;
};

window.sanitizeCardQty = function (el) {
    if (!el) return;
    let val = parseFloat(String(el.value).replace(',', '.'));
    if (isNaN(val) || val <= 0) {
        el.value = '1';
    }
};

window.addCardQtyToCart = function (id, type, inputId) {
    const el = document.getElementById(inputId);
    let qty = el ? parseFloat(String(el.value).replace(',', '.')) : 1;
    if (isNaN(qty) || qty <= 0) qty = 1;
    addItemToCart(id, type, qty);
    if (el) el.value = '1';
};

function switchCatalogTab(tab, subCategory = 'Barchasi') {
    catalogSearchAll = false;
    catalogSearch = '';
    catalogTab = tab;
    savedCatalogTab = tab;
    catalogCategory = subCategory;
    visibleLimit = typeof PAGE_SIZE !== 'undefined' ? PAGE_SIZE : 24;

    const topInput = document.getElementById('topNavbarSearchInput');
    const mobileInput = document.getElementById('mobileNavbarSearchInput');
    const catInput = document.getElementById('catalogSearchInput');
    const clearBtn = document.getElementById('clearSearchBtn');
    if (topInput) topInput.value = '';
    if (mobileInput) mobileInput.value = '';
    if (catInput) catInput.value = '';
    if (clearBtn) clearBtn.classList.add('hidden');

    const dict = (typeof I18N !== 'undefined' && typeof currentLang !== 'undefined' && I18N[currentLang])
        ? I18N[currentLang]
        : {};
    const titleEl = document.getElementById('catalogViewTitle');
    if (titleEl) titleEl.textContent = dict[`title_${tab}`] || "Tavsiya etilgan mahsulotlar";

    const tabBtns = {
        fertilizers: 'tabBtnFert', chem: 'tabBtnChem', seeds: 'tabBtnSeeds',
        irrigation: 'tabBtnIrr', flowers: 'tabBtnFlow', agrogoods: 'tabBtnGoods'
    };
    Object.entries(tabBtns).forEach(([key, btnId]) => {
        const btn = document.getElementById(btnId);
        if (!btn) return;
        btn.className = key === tab
            ? "px-3.5 py-2 rounded-full text-xs font-extrabold bg-[#FF6800] text-white shadow-sm transition shrink-0"
            : "px-3.5 py-2 rounded-full text-xs font-extrabold bg-white text-slate-700 border border-slate-200 hover:border-[#FF6800] transition shrink-0";
    });

    renderCatalogCategories();
    renderCatalogGrid();
}

window.setBogbonCatalogSearch = function (query, { searchAllCategories = true } = {}) {
    const trimmed = String(query ?? '').trim();
    catalogSearch = trimmed;

    if (trimmed) {
        if (!catalogSearchAll) savedCatalogTab = catalogTab;
        catalogSearchAll = searchAllCategories !== false;
        catalogCategory = 'Barchasi';
    } else {
        catalogSearchAll = false;
        catalogTab = savedCatalogTab || 'fertilizers';
        catalogCategory = 'Barchasi';
    }

    visibleLimit = typeof PAGE_SIZE !== 'undefined' ? PAGE_SIZE : 24;
    renderCatalogCategories();
    renderCatalogGrid();
};

function renderCatalogCategories() {
    const bar = document.getElementById('catalogCategoryBar');
    if (!bar) return;
    bar.className = "flex flex-wrap items-center gap-1.5 pt-1";

    const source = (catalogSearch && catalogSearchAll) ? DB_PRODUCTS : getActiveDataSource();
    const counts = {};
    const labelsByNorm = new Map();

    source.forEach(item => {
        const catName = item.category || 'Boshqa';
        const norm = normalizeName(catName);
        if (!norm) return;
        if (!labelsByNorm.has(norm)) labelsByNorm.set(norm, catName);
        const canonical = labelsByNorm.get(norm);
        counts[canonical] = (counts[canonical] || 0) + 1;
    });

    const cats = ['Barchasi', ...Object.keys(counts).filter(k => counts[k] > 0)];

    if (catalogCategory !== 'Barchasi' && !cats.some(c => normalizeName(c) === normalizeName(catalogCategory))) {
        catalogCategory = 'Barchasi';
    }

    bar.innerHTML = cats.map(cat => {
        const count = cat === 'Barchasi' ? source.length : (counts[cat] || 0);
        const active = normalizeName(catalogCategory) === normalizeName(cat);
        const label = typeof translateCategory === 'function' ? translateCategory(cat) : cat;
        return `
            <button type="button" data-cat="${safeEscapeHTML(cat)}" onclick="selectCatalogCategory(this.dataset.cat)"
                    class="px-2.5 py-1 rounded-xl text-[11px] font-extrabold border transition inline-flex items-center gap-1.5 ${
                        active ? 'bg-[#FF6800] text-white border-[#FF6800]' : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#FF6800]'
                    }">
                <span>${safeEscapeHTML(label)}</span>
                <span class="px-1.5 py-0.5 rounded-md text-[10px] ${active ? 'bg-white/20 text-white' : 'bg-white text-slate-600'}">${count}</span>
            </button>
        `;
    }).join('');
}

function selectCatalogCategory(cat) {
    catalogCategory = cat;
    catalogFeedFilter = 'all';
    visibleLimit = typeof PAGE_SIZE !== 'undefined' ? PAGE_SIZE : 24;
    renderCatalogCategories();
    renderCatalogGrid();
}

function selectCatalogFeed(feed) {
    const allowed = ['all', 'featured', 'new'];
    catalogFeedFilter = allowed.includes(feed) ? feed : 'all';
    visibleLimit = typeof PAGE_SIZE !== 'undefined' ? PAGE_SIZE : 24;
    renderCatalogGrid();
}

function getDailySeasonalRecommendations(products) {
    const month = new Date().getMonth() + 1;
    const seasonTerms = month >= 3 && month <= 5
        ? ['urug', 'fert', 'ogit', 'ekin', 'seed']
        : month >= 6 && month <= 8
            ? ['sugor', 'irrig', 'himoya', 'fung', 'insekt', 'o\'simlik']
            : month >= 9 && month <= 11
                ? ['urug', 'bugdoy', 'fert', 'ogit', 'bog']
                : ['fert', 'ogit', 'asbob', 'jihoz', 'gul', 'issiqxona'];
    const score = (item) => {
        const text = normalizeName([item.category, item.sub_category, item.name, item._tab].join(' '));
        return seasonTerms.some(term => text.includes(normalizeName(term)));
    };
    let eligible = products.filter(score);
    if (!eligible.length) eligible = [...products];
    const adminFeatured = eligible.filter(item => item.isFeatured);
    if (adminFeatured.length) eligible = adminFeatured;

    const day = Math.floor(Date.now() / 86400000);
    const ordered = [...eligible].sort((a, b) => String(a.id).localeCompare(String(b.id)));
    if (!ordered.length) return new Set();
    const offset = day % ordered.length;
    const rotated = [...ordered.slice(offset), ...ordered.slice(0, offset)];
    const dailyCount = Math.min(16, rotated.length);
    return new Set(rotated.slice(0, dailyCount).map(item => String(item.id)));
}

function clearSearch() {
    catalogSearch = '';
    catalogSearchAll = false;
    catalogTab = savedCatalogTab || 'fertilizers';
    catalogCategory = 'Barchasi';

    const input = document.getElementById('catalogSearchInput');
    const topInput = document.getElementById('topNavbarSearchInput');
    const mobileInput = document.getElementById('mobileNavbarSearchInput');
    const clearBtn = document.getElementById('clearSearchBtn');
    const titleEl = document.getElementById('catalogViewTitle');

    if (input) input.value = '';
    if (topInput) topInput.value = '';
    if (mobileInput) mobileInput.value = '';
    if (clearBtn) clearBtn.classList.add('hidden');
    if (titleEl) titleEl.textContent = 'Tavsiya etilgan mahsulotlar';

    renderCatalogCategories();
    renderCatalogGrid();
}

function applySortFilter() {
    const sel = document.getElementById('priceFilterSelect');
    sortMode = sel ? sel.value : 'default';
    renderCatalogGrid();
}

function resetCatalogFilters() {
    catalogCategory = 'Barchasi';
    catalogSearch = '';
    catalogSearchAll = false;
    catalogTab = 'fertilizers';
    savedCatalogTab = 'fertilizers';
    sortMode = 'default';
    catalogFeedFilter = 'all';

    const input = document.getElementById('catalogSearchInput');
    const topInput = document.getElementById('topNavbarSearchInput');
    const mobileInput = document.getElementById('mobileNavbarSearchInput');
    const priceSel = document.getElementById('priceFilterSelect');
    const clearBtn = document.getElementById('clearSearchBtn');
    const titleEl = document.getElementById('catalogViewTitle');

    if (input) input.value = '';
    if (topInput) topInput.value = '';
    if (mobileInput) mobileInput.value = '';
    if (priceSel) priceSel.value = 'default';
    if (clearBtn) clearBtn.classList.add('hidden');
    if (titleEl) titleEl.textContent = 'Tavsiya etilgan mahsulotlar';

    renderCatalogCategories();
    renderCatalogGrid();
}

function loadMoreProducts() {
    visibleLimit += (typeof PAGE_SIZE !== 'undefined' ? PAGE_SIZE : 24);
    renderCatalogGrid();
}

function renderCatalogGrid() {
    const grid = document.getElementById('catalogProductGrid');
    const empty = document.getElementById('catalogEmptyState');
    const counter = document.getElementById('resultCounterText');
    const resetLink = document.getElementById('resetFilterLink');
    const loadMoreWrap = document.getElementById('loadMoreWrapper');
    if (!grid) return;

    const dict = (typeof I18N !== 'undefined' && typeof currentLang !== 'undefined' && I18N[currentLang])
        ? I18N[currentLang]
        : { showing_text: "Ko‘rsatilmoqda", items_word: "ta" };

    const titleEl = document.getElementById('catalogViewTitle');
    const titleKey = catalogFeedFilter === 'all' ? 'title_' + catalogTab : 'feed_' + catalogFeedFilter;
    const titleText = dict[titleKey] || dict.feed_all;
    if (titleEl && titleText) titleEl.textContent = titleText;

    const isGlobalSearch = Boolean(catalogSearch && catalogSearchAll);
    const useGlobalSource = isGlobalSearch || catalogFeedFilter !== 'all';
    const source = useGlobalSource ? DB_PRODUCTS : getActiveDataSource();
    const catNorm = normalizeName(catalogCategory);

    const seasonalFeedIds = catalogFeedFilter === 'featured' ? getDailySeasonalRecommendations(source) : null;

    let filtered = source.filter(item => {
        const okCat = useGlobalSource || catalogCategory === 'Barchasi' || normalizeName(item.category) === catNorm;
        const okSearch = !catalogSearch || (typeof window.smartMatchProduct === 'function' ? window.smartMatchProduct(item, catalogSearch) : true);
        const okPrice = sortMode !== 'priced_only' || Number(item.priceNum || 0) > 0;
        const okFeed = catalogFeedFilter === 'all'
            || (catalogFeedFilter === 'featured' && seasonalFeedIds.has(String(item.id)))
            || (catalogFeedFilter === 'new' && item.isNew);
        return okCat && okSearch && okPrice && okFeed;
    });

    if (sortMode === 'price_asc') filtered = [...filtered].sort((a, b) => (Number(a.priceNum) || 999999999) - (Number(b.priceNum) || 999999999));
    else if (sortMode === 'price_desc') filtered = [...filtered].sort((a, b) => (Number(b.priceNum) || 0) - (Number(a.priceNum) || 0));

    if (resetLink) resetLink.classList.toggle('hidden', catalogCategory === 'Barchasi' && !catalogSearch && sortMode === 'default' && catalogFeedFilter === 'all');
    document.querySelectorAll('[data-catalog-feed]').forEach((btn) => {
        const active = btn.getAttribute('data-catalog-feed') === catalogFeedFilter;
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        btn.className = active
            ? 'catalog-feed-btn shrink-0 px-3.5 py-2 rounded-xl bg-[#198754] text-white text-xs font-extrabold shadow-sm transition'
            : 'catalog-feed-btn shrink-0 px-3.5 py-2 rounded-xl bg-white border border-[#E2E8E2] text-[#202820] text-xs font-extrabold hover:border-[#198754] transition';
    });

    const visibleItems = filtered.slice(0, visibleLimit);
    const remaining = filtered.length - visibleItems.length;
    if (counter) counter.textContent = `${dict.showing_text}: ${visibleItems.length} / ${filtered.length} ${dict.items_word}`;

    if (loadMoreWrap) {
        if (remaining > 0) {
            loadMoreWrap.classList.remove('hidden');
            const remText = document.getElementById('remainingCountText');
            if (remText) remText.textContent = remaining;
        } else {
            loadMoreWrap.classList.add('hidden');
        }
    }

    if (filtered.length === 0) {
        grid.innerHTML = '';
        if (empty) empty.classList.remove('hidden');
        return;
    }
    if (empty) empty.classList.add('hidden');

    const fallbackImg = "";

    grid.innerHTML = visibleItems.map((item, idx) => {
        const displayName = getLocalizedItemName(item);
        const displayCat = typeof translateCategory === 'function' ? translateCategory(item.category) : item.category;
        const priceNum = Number(item.priceNum || 0);
        const oldPriceNum = Number(item.oldPriceNum || 0);
        const isSale = Boolean(item.isSale) || oldPriceNum > priceNum;
        const salePercent = isSale && oldPriceNum > priceNum
            ? Math.round((1 - priceNum / oldPriceNum) * 100)
            : 0;
        const badgeLabel = item.isNew
            ? (dict.badge_new || 'Yangi')
            : isSale
                ? '-' + salePercent + '%'
                : item.isFeatured
                    ? (dict.badge_featured || 'Tavsiya')
                    : '';
        const unitText = item.unit || item.weight || 'dona';
        const displayPrice = priceNum > 0 ? `${priceNum.toLocaleString('uz-UZ')} so‘m` : 'Kelishiladi';
        const imgSrc = item.image_url ? safeEscapeHTML(item.image_url) : '';
        const itemTab = item._tab || catalogTab;
        const qtyInputId = `qty_card_${safeEscapeHTML(item.id).replace(/[^a-zA-Z0-9_-]/g, '_')}_${idx}`;

        return `
            <article class="bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:shadow-lg hover:border-[#FF6800]/50 transition-all duration-200 overflow-hidden flex flex-col justify-between group">
                <div onclick="openProductDetail('${safeEscapeHTML(item.id)}', '${itemTab}')" class="cursor-pointer">
                    <div class="relative h-44 sm:h-48 w-full bg-slate-50 border-b border-slate-100 flex items-center justify-center p-2.5 overflow-hidden">
                        ${badgeLabel ? '<span class="absolute top-2.5 left-2.5 z-10 px-2.5 py-0.5 rounded-full ' + (isSale ? 'bg-[#E11D48]' : 'bg-[#FF6800]') + ' text-white text-[10px] font-extrabold shadow-xs">' + safeEscapeHTML(badgeLabel) + '</span>' : ''}
                        <button type="button" data-fav-btn="${safeEscapeHTML(item.id)}" aria-pressed="false" onclick="event.stopPropagation()" aria-label="Istaklarga"
                                class="absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full bg-white/95 hover:bg-rose-50 text-slate-500 hover:text-rose-500 border border-slate-200/80 flex items-center justify-center shadow-xs transition">
                            <i class="fa-regular fa-heart text-xs"></i>
                        </button>
                        ${imgSrc ? `<img src="${imgSrc}"
                             alt="${safeEscapeHTML(displayName)}"
                             loading="lazy"
                             onerror="this.remove()"
                             class="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300">` : '<span class="text-slate-300 text-4xl" aria-label="Rasm mavjud emas"><i class="fa-regular fa-image"></i></span>'}
                    </div>

                    <div class="p-3.5 pb-2 space-y-1">
                        <p class="text-[10px] font-extrabold uppercase tracking-wide text-[#FF6800] truncate">
                            ${safeEscapeHTML(displayCat)}
                        </p>
                        <h3 class="font-extrabold text-slate-900 text-xs sm:text-sm leading-snug line-clamp-2 min-h-[2.4rem] group-hover:text-[#FF8F29] transition">
                            ${safeEscapeHTML(displayName)}
                        </h3>
                        <div class="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 pt-0.5">
                            <span class="text-sm sm:text-base font-black text-[#402022]">
                                ${safeEscapeHTML(displayPrice)}
                            </span>
                            ${priceNum > 0 ? `<span class="text-[11px] font-bold text-slate-500">/ ${safeEscapeHTML(unitText)}</span>` : ''}
                            ${oldPriceNum > priceNum ? `<span class="text-[11px] font-semibold text-slate-400 line-through">${oldPriceNum.toLocaleString('uz-UZ')} so‘m</span>` : ''}
                        </div>
                    </div>
                </div>

                <div class="px-3.5 pb-3.5 pt-1.5 space-y-2" onclick="event.stopPropagation()">
                    <div class="flex items-center gap-1.5">
                        <div class="flex items-center border border-slate-200 rounded-xl bg-slate-50 overflow-hidden shrink-0 h-9">
                            <button type="button" onclick="adjustCardQty('${qtyInputId}', -1)"
                                    class="w-7 h-full text-slate-700 hover:bg-slate-200 font-black text-sm flex items-center justify-center transition">-</button>
                            <input type="number"
                                   id="${qtyInputId}"
                                   value="1"
                                   min="0.1"
                                   step="any"
                                   inputmode="decimal"
                                   aria-label="Miqdor"
                                   onblur="sanitizeCardQty(this)"
                                   onkeydown="if(event.key==='Enter'){event.preventDefault(); addCardQtyToCart('${safeEscapeHTML(item.id)}', '${itemTab}', '${qtyInputId}');}"
                                   class="w-11 h-full bg-white text-center text-xs font-extrabold text-slate-900 border-x border-slate-200 outline-none focus:bg-emerald-50 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none">
                            <button type="button" onclick="adjustCardQty('${qtyInputId}', 1)"
                                    class="w-7 h-full text-slate-700 hover:bg-slate-200 font-black text-sm flex items-center justify-center transition">+</button>
                        </div>
                        <span class="text-[11px] font-bold text-slate-500 truncate">${safeEscapeHTML(unitText)}</span>
                    </div>

                    <button type="button" onclick="addCardQtyToCart('${safeEscapeHTML(item.id)}', '${itemTab}', '${qtyInputId}')"
                            class="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-[#FF6800] hover:text-white hover:border-[#FF6800] text-[#402022] text-xs font-extrabold transition flex items-center justify-center gap-1.5">
                        <i class="fa-solid fa-cart-shopping text-[11px]"></i>
                        <span>Savatga qo‘shish</span>
                    </button>
                </div>
            </article>
        `;
    }).join('');
    window.BogbonFavorites?.updateHeartButtons();
}

function openProductDetail(id, type) {
    const item = findProductByIdAndTab(id, type);
    if (!item) return;
    const resolvedTab = item._tab || type || catalogTab;
    const dict = (typeof I18N !== 'undefined' && typeof currentLang !== 'undefined' && I18N[currentLang])
        ? I18N[currentLang]
        : { comp_label: "Tarkibi:", price_label: "Narxi:", add_to_cart: "Savatga", ask_agronom: "Agronomdan so‘rash" };
    const displayName = getLocalizedItemName(item);
    const displayDesc = getLocalizedItemDesc(item);
    const displayCat = typeof translateCategory === 'function' ? translateCategory(item.category) : item.category;
    const displayPrice = formatPriceLabel(item);
    const unitText = item.unit || item.weight || 'dona';
    const detailQtyId = `detail_qty_${safeEscapeHTML(item.id).replace(/[^a-zA-Z0-9_-]/g, '_')}`;

    const detailImage = item.image_url ? `
        <div class="w-full h-56 bg-white border-b border-slate-100 flex items-center justify-center p-2 overflow-hidden">
            <img src="${safeEscapeHTML(item.image_url)}"
                 alt="${safeEscapeHTML(displayName)}"
                 onerror="this.parentElement.style.display='none'"
                 class="max-h-full max-w-full object-contain scale-125">
        </div>
    ` : '';

    const modal = document.getElementById('productDetailModal');
    const box = document.getElementById('productDetailContent');
    if (!modal || !box) return;
    box.innerHTML = `
        <div class="h-20 bg-[#FFF1DE] flex items-center justify-between px-6 text-[#402022]">
            <div>
                <span class="text-xs uppercase font-bold text-[#FF6800]">${safeEscapeHTML(item.brand || item.origin || 'Bog‘bon')}</span>
                <h4 class="font-extrabold text-base">${safeEscapeHTML(displayCat)}</h4>
            </div>
            <button type="button" onclick="closeProductDetail()" class="w-8 h-8 rounded-xl bg-white hover:bg-[#F2E9DB] text-[#402022] flex items-center justify-center"><i class="fa-solid fa-xmark"></i></button>
        </div>
        ${detailImage}
        <div class="p-6 space-y-4">
            <h3 class="text-xl font-extrabold text-slate-900">${safeEscapeHTML(displayName)}</h3>
            ${item.composition ? `<p class="p-3 rounded-xl bg-[#FBF7F0] text-xs font-bold text-[#402022]">${safeEscapeHTML(dict.comp_label)} ${safeEscapeHTML(item.composition)}</p>` : ''}
            <p class="text-xs sm:text-sm text-slate-600 leading-relaxed">${safeEscapeHTML(displayDesc)}</p>
            <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span class="text-xs font-bold text-slate-500">${safeEscapeHTML(dict.price_label)}</span>
                <div class="text-right">
                    <span class="text-base font-extrabold text-[#C24E00]">${safeEscapeHTML(displayPrice)}</span>
                    ${item.priceNum > 0 ? `<span class="text-xs font-bold text-slate-500"> / ${safeEscapeHTML(unitText)}</span>` : ''}
                    ${item.oldPriceNum > item.priceNum ? `<span class="block text-xs text-slate-400 line-through">${item.oldPriceNum.toLocaleString('uz-UZ')} so‘m</span>` : ''}
                </div>
            </div>
            <div class="flex items-center gap-2">
                <div class="flex items-center border border-slate-300 rounded-xl bg-slate-50 overflow-hidden h-11">
                    <button type="button" onclick="adjustCardQty('${detailQtyId}', -1)" class="w-9 h-full font-black text-base hover:bg-slate-200">-</button>
                    <input type="number" id="${detailQtyId}" value="1" min="0.1" step="any" inputmode="decimal"
                           onblur="sanitizeCardQty(this)"
                           class="w-14 h-full bg-white text-center text-sm font-extrabold border-x border-slate-300 outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none">
                    <button type="button" onclick="adjustCardQty('${detailQtyId}', 1)" class="w-9 h-full font-black text-base hover:bg-slate-200">+</button>
                </div>
                <span class="text-xs font-bold text-slate-600">${safeEscapeHTML(unitText)}</span>
            </div>
            <div class="grid grid-cols-2 gap-2.5">
                <button type="button" onclick="addCardQtyToCart('${safeEscapeHTML(item.id)}', '${resolvedTab}', '${detailQtyId}'); closeProductDetail();" class="py-3 rounded-xl bg-[#FF6800] hover:bg-[#FF8F29] text-white font-extrabold text-xs flex items-center justify-center gap-1.5">
                    <i class="fa-solid fa-cart-plus"></i> ${safeEscapeHTML(dict.add_to_cart)}
                </button>
                <a href="https://t.me/Mr_kamolov_571?text=${encodeURIComponent(`Assalomu alaykum, Javlon Kamolov! "${item.name}" mahsuloti bo‘yicha ma'lumot olmoqchi edim.`)}" target="_blank" rel="noopener" class="py-3 rounded-xl bg-[#402022] hover:bg-[#5A3E3F] text-white font-extrabold text-xs flex items-center justify-center gap-1.5">
                    <i class="fa-brands fa-telegram"></i> ${safeEscapeHTML(dict.ask_agronom)}
                </a>
            </div>
        </div>
    `;
    modal.classList.remove('hidden');
}
function closeProductDetail() { document.getElementById('productDetailModal')?.classList.add('hidden'); }

function saveCart() { localStorage.setItem('bogbon_cart_v2', JSON.stringify(cart)); }
function addItemToCart(id, type, qtyToAdd = 1) {
    const item = findProductByIdAndTab(id, type);
    if (!item) return;
    const addQty = Math.max(0.1, Number(qtyToAdd) || 1);
    const resolvedTab = item._tab || type || '';
    const existing = cart.find(c => String(c.id) === String(id) && (c._tab || '') === resolvedTab);
    if (existing) existing.qty = Math.round((Number(existing.qty || 0) + addQty) * 100) / 100;
    else cart.push({ ...item, _tab: resolvedTab, priceNum: Number(item.priceNum || item.price || 0), qty: addQty });
    saveCart();
    syncCartBadges();
    if (typeof showToast === 'function') showToast(`"${getLocalizedItemName(item)}" +${addQty} ${item.unit || 'dona'}`);
}
function syncCartBadges() {
    const totalCount = cart.length;
    const countBadge = document.getElementById('cartCountBadge');
    if (countBadge) countBadge.textContent = totalCount;
}
function clearCart() { cart = []; saveCart(); syncCartBadges(); renderCartDrawer(); }
function removeCartItem(idx) { cart.splice(idx, 1); saveCart(); syncCartBadges(); renderCartDrawer(); }
function updateCartQty(idx, delta) {
    if (!cart[idx]) return;
    cart[idx].qty = Math.round((Number(cart[idx].qty || 0) + delta) * 100) / 100;
    if (cart[idx].qty <= 0) cart.splice(idx, 1);
    saveCart(); syncCartBadges(); renderCartDrawer();
}
function renderCartDrawer() {
    const container = document.getElementById('cartItemsContainer');
    const dict = (typeof I18N !== 'undefined' && typeof currentLang !== 'undefined' && I18N[currentLang])
        ? I18N[currentLang]
        : { cart_empty: "Savat bo‘sh" };
    let totalSum = 0, negCount = 0;
    cart.forEach(item => {
        const p = Number(item.priceNum || item.price || 0);
        if (p > 0) totalSum += p * Number(item.qty || 1);
        else negCount += 1;
    });

    const pricedTotalEl = document.getElementById('cartPricedTotal');
    const negCountEl = document.getElementById('cartNegotiableCount');
    if (pricedTotalEl) pricedTotalEl.textContent = `${totalSum.toLocaleString('uz-UZ')} so'm`;
    if (negCountEl) negCountEl.textContent = `${negCount} xil`;

    if (!container) return;
    if (cart.length === 0) {
        container.innerHTML = `<div class="text-center py-16 text-slate-400 text-xs font-semibold">${safeEscapeHTML(dict.cart_empty)}</div>`;
        return;
    }
    container.innerHTML = cart.map((item, idx) => `
        <div class="flex items-center justify-between gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-200">
            <div class="min-w-0 flex-1">
                <p class="font-extrabold text-slate-900 text-xs truncate">${safeEscapeHTML(getLocalizedItemName(item))}</p>
                <p class="text-[11px] text-slate-500">${safeEscapeHTML(typeof translateCategory === 'function' ? translateCategory(item.category) : item.category)} • <strong class="text-emerald-700">${safeEscapeHTML(formatPriceLabel(item))}</strong> / ${safeEscapeHTML(item.unit || item.weight || 'dona')}</p>
            </div>
            <div class="flex items-center gap-1">
                <button type="button" onclick="updateCartQty(${idx}, -1)" class="w-7 h-7 rounded-lg bg-white border border-slate-300 font-bold text-xs">-</button>
                <span class="min-w-[2rem] text-center text-xs font-extrabold">${item.qty}</span>
                <button type="button" onclick="updateCartQty(${idx}, 1)" class="w-7 h-7 rounded-lg bg-white border border-slate-300 font-bold text-xs">+</button>
                <button type="button" onclick="removeCartItem(${idx})" class="ml-1 w-7 h-7 rounded-lg bg-rose-50 text-rose-600 text-xs flex items-center justify-center"><i class="fa-solid fa-trash-can"></i></button>
            </div>
        </div>
    `).join('');
}
function checkoutTelegram() {
    if (cart.length === 0) return typeof showToast === 'function' ? showToast("Avval savatga mahsulot qo‘shing") : null;
    const name = document.getElementById('custName')?.value.trim() || "Mijoz";
    const phone = document.getElementById('custPhone')?.value.trim() || "Ko‘rsatilmagan";
    const itemsText = cart.map((x, i) => `${i + 1}. ${x.name} (${x.category}) — ${x.qty} ${x.unit || x.weight || 'dona'}`).join('\n');
    const msg = `Assalomu alaykum, Javlon Kamolov!\nBog‘Bon Agromarket saytidan yangi buyurtma:\nMijoz: ${name}\nTelefon: ${phone}\n\nMahsulotlar:\n${itemsText}`;
    window.open(`https://t.me/Mr_kamolov_571?text=${encodeURIComponent(msg)}`, '_blank');
}
function openCartModal() {
    if (document.getElementById('dashCartModal') && typeof window.openAccountCartDrawer === 'function') {
        window.openAccountCartDrawer();
        return;
    }
    try { localStorage.setItem('bogbon_open_cart', '1'); } catch (_) {}
    window.location.href = '/account/dashboard.html#cart';
}
function closeCartModal() { document.getElementById('cartModal')?.classList.add('hidden'); }

// ==========================================================================
// AQLLI QIDIRUV (KASALLIK, EKIN, KIRILL/LOTIN)
// ==========================================================================
function normalizeSearchQuery(str) {
    if (!str) return '';
    const cyrToLat = {
        'а':'a','б':'b','в':'v','г':'g','д':'d','е':'e','ё':'yo','ж':'j','з':'z',
        'и':'i','й':'y','к':'k','л':'l','м':'m','н':'n','о':'o','п':'p','р':'r',
        'с':'s','т':'t','у':'u','ф':'f','х':'x','ц':'ts','ч':'ch','ш':'sh','щ':'sh',
        'ъ':'','ы':'i','ь':'','э':'e','ю':'yu','я':'ya','ў':'o','қ':'q','ғ':'g','ҳ':'h'
    };
    return String(str)
        .toLowerCase()
        .replace(/[‘’`']/g, '')
        .split('')
        .map(ch => cyrToLat[ch] || ch)
        .join('')
        .trim();
}

const AGRO_PROBLEM_SYNONYMS = {
    'zang': ['fungitsid', 'tebukonazol', 'propikonazol', 'azoksistrobin', 'triadimefon', 'granat', 'bugdoy', 'kasallik', 'zamburug'],
    'un shudring': ['fungitsid', 'oltingugurt', 'sera', 'topaz', 'tebukonazol', 'difenokonazol', 'zamburug'],
    'shira': ['insektitsid', 'imidakloprid', 'asetamiprid', 'tiametoksam', 'lambda', 'karate', 'konfidor', 'fego', 'hasharot'],
    'oqqanot': ['insektitsid', 'asetamiprid', 'piriproksifen', 'spiromesifen', 'tiametoksam', 'teppeki', 'fego', 'hasharot'],
    'kana': ['akaritsid', 'abamektin', 'vertimek', 'propargit', 'oltingugurt', 'gexsitiazoks'],
    'qurt': ['insektitsid', 'emamektin', 'benzoat', 'indoksakarb', 'xlorpirifos', 'prokleym', 'fego', 'hasharot'],
    'begona ot': ['gerbitsid', 'glifosat', '2,4-d', 'tribenuron', 'granstar', 'uragan', 'granat'],
    'ildiz': ['fosfor', 'ammofos', 'map', 'monokaliy', 'gumat', 'izabion', 'aminomass', 'radifarm'],
    'sargayish': ['azot', 'karbamid', 'selitra', 'temir', 'xelat', 'magniy', 'mikroelement'],
    'meva': ['kaliy', 'kalsiy', 'bor', 'sulfat', 'monokaliy', 'star extra'],
    'lenta': ['tomchilatib', 'shlang', 'layflat', 'kran', 'fiting', 'sugorish']
};

window.smartMatchProduct = function(product, rawQuery) {
    const q = normalizeSearchQuery(rawQuery);
    if (!q) return true;

    const haystack = normalizeSearchQuery([
        product.name,
        product.name_ru,
        product.name_en,
        product.category,
        product.sub_category,
        product.composition,
        product.active_ingredient,
        product.desc,
        product.desc_ru,
        product.description,
        product.brand,
        product.origin
    ].filter(Boolean).join(' '));

    if (haystack.includes(q)) return true;

    for (const [problemKey, relatedTerms] of Object.entries(AGRO_PROBLEM_SYNONYMS)) {
        if (q.includes(problemKey) || problemKey.includes(q)) {
            if (relatedTerms.some(term => haystack.includes(term))) return true;
        }
    }

    const words = q.split(/\s+/).filter(w => w.length > 2);
    if (words.length > 1) {
        return words.some(w => {
            if (haystack.includes(w)) return true;
            for (const [pKey, terms] of Object.entries(AGRO_PROBLEM_SYNONYMS)) {
                if (w.includes(pKey) && terms.some(t => haystack.includes(t))) return true;
            }
            return false;
        });
    }

    return false;
};

// ==========================================================================
// GOOGLE PRODUCT STRUCTURED DATA (JSON-LD) GENERATOR
// ==========================================================================
window.injectCatalogProductSchema = function(products) {
    if (!Array.isArray(products) || products.length === 0) return;

    document.getElementById('dynamicProductSchema')?.remove();

    const itemList = products.slice(0, 30).map((p, index) => ({
        "@type": "ListItem",
        "position": index + 1,
        "item": {
            "@type": "Product",
            "name": p.name || "Agro mahsulot",
            "description": p.description || p.desc || `${p.name} — Bog‘Bon Agromarketi (Samarqand, Jomboy)`,
            "category": p.category || "Qishloq xo‘jaligi mahsuloti",
            "offers": {
                "@type": "Offer",
                "priceCurrency": "UZS",
                "price": Number(p.price) > 0 ? Number(p.price) : 0,
                "availability": "https://schema.org/InStock",
                "seller": { "@type": "Organization", "name": "Bog‘Bon Agromarketi" }
            }
        }
    }));

    const schemaScript = document.createElement('script');
    schemaScript.id = 'dynamicProductSchema';
    schemaScript.type = 'application/ld+json';
    schemaScript.textContent = JSON.stringify({
        "@context": "https://schema.org",
        "@type": "ItemList",
        "name": "Bog‘Bon Agromarketi Katalogi",
        "itemListElement": itemList
    });

    document.head.appendChild(schemaScript);
};

// =========================================================================
// O'G'IT KALKULYATORINI BOGBON_CART_V2 SAVATIGA ULASH
// =========================================================================
function mergeExternalItemsToCart(items) {
    if (!Array.isArray(items) || items.length === 0) return;

    items.forEach(item => {
        const cleanName = String(item.name || item.title || item.fertilizer_name || "Mineral o‘g‘it").trim();
        const bagsQty = Math.max(1, Math.round(Number(item.qty || item.bags || item.count || 1)));
        const unitPrice = Number(item.priceNum || item.price || 0);
        const itemId = item.id || ('fert_' + normalizeName(cleanName));

        const catalogMatch = CATALOG_BUCKETS.fertilizers.find(f => normalizeName(f.name) === normalizeName(cleanName));
        const finalPrice = unitPrice > 0 ? unitPrice : (catalogMatch ? Number(catalogMatch.priceNum || 0) : 0);

        const labelName = item.kg ? `${cleanName} (${bagsQty} qop / ${item.kg} kg)` : cleanName;
        const existing = cart.find(c => String(c.id) === String(itemId) || normalizeName(c.name) === normalizeName(labelName));
        if (existing) {
            existing.qty += bagsQty;
        } else {
            cart.push({
                id: itemId,
                _tab: 'fertilizers',
                category: "Mineral o‘g‘itlar",
                name: labelName,
                unit: item.unit || 'qop',
                priceNum: finalPrice,
                qty: bagsQty
            });
        }
    });

    saveCart();
    syncCartBadges();
    renderCartDrawer();
}

window.addFertilizerPlanToCart = mergeExternalItemsToCart;

(function interceptLegacyCartWrites() {
    const origSetItem = localStorage.setItem.bind(localStorage);
    localStorage.setItem = function(key, value) {
        origSetItem(key, value);
        if (key === 'bogbon_cart' || key === 'cart' || key === 'fertilizer_cart') {
            try {
                const parsed = JSON.parse(value);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    mergeExternalItemsToCart(parsed);
                    localStorage.removeItem(key);
                }
            } catch (_) {}
        }
    };
})();

document.addEventListener('DOMContentLoaded', () => {
    syncCartBadges();
    syncProductsFromSupabase(false);
});
