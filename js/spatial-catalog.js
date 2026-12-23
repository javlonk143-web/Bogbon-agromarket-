// Bog'Bon Agromarket — 50/50 Split Katalog (Desktop + Mobil Modal & Live Qidiruv — js/spatial-catalog.js)
(function () {
    let spatialCurrentCat = 'fertilizers';
    let spatialSearchQuery = '';
    let spatialSubCategory = 'all';
    let spatialSelectedId = null;
    let spatialQty = 1;
    let spatialInitialized = false;
    let cachedSupabaseItems = [];
    let isFetchingFromDb = false;

    const CAT_META = {
        fertilizers: { label: "Mineral o‘g‘itlar", icon: "fa-cubes-stacked" },
        chem:        { label: "Himoya vositalari", icon: "fa-shield-virus" },
        seeds:       { label: "Elita urug‘lar", icon: "fa-wheat-awn" },
        irrigation:  { label: "Sug‘orish", icon: "fa-droplet" },
        flowers:     { label: "Bog‘bon gullari", icon: "fa-spa" },
        agrogoods:   { label: "Q/X tovarlari", icon: "fa-tractor" }
    };

    const FALLBACK_IMG = "/images/hero-4.webp";

    function isMobileView() {
        return window.matchMedia && window.matchMedia('(max-width: 768px)').matches;
    }

    function escapeStr(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function extractNumericPrice(item) {
        if (!item || typeof item !== 'object') return 0;
        const candidates = [
            item.priceNum, item.price, item.price_uzs, item.narxi, item.narx,
            item.retail_price, item.price_retail, item.cost, item.amount, item.summa
        ];
        for (const val of candidates) {
            if (val === null || val === undefined || val === '') continue;
            if (typeof val === 'number' && val > 0) return val;
            const cleaned = String(val).replace(/\s+/g, '').replace(/[^\d.]/g, '');
            const num = parseFloat(cleaned);
            if (!isNaN(num) && num > 0) return num;
        }
        return 0;
    }

    function pickField(item, keys, fallback) {
        if (!item || typeof item !== 'object') return fallback;
        for (const k of keys) {
            if (item[k] !== null && item[k] !== undefined && String(item[k]).trim() !== '') {
                return String(item[k]).trim();
            }
        }
        return fallback;
    }

    function normalizeCatKey(raw) {
        const s = String(raw || '').toLowerCase();
        if (s.includes('fert') || s.includes('o‘g‘it') || s.includes('ugit') || s.includes('mineral') || s.includes('mikro')) return 'fertilizers';
        if (s.includes('chem') || s.includes('himoya') || s.includes('fung') || s.includes('insek') || s.includes('gerb')) return 'chem';
        if (s.includes('seed') || s.includes('urug') || s.includes('bug‘doy') || s.includes('bugdoy')) return 'seeds';
        if (s.includes('irr') || s.includes('sug') || s.includes('tomchi') || s.includes('shlang') || s.includes('fiting') || s.includes('layflet')) return 'irrigation';
        if (s.includes('flow') || s.includes('gul') || s.includes('torf') || s.includes('grunt')) return 'flowers';
        if (s.includes('agro') || s.includes('jihoz') || s.includes('tovar') || s.includes('asbob')) return 'agrogoods';
        return CAT_META[s] ? s : null;
    }

    async function ensureSupabaseProductsLoaded() {
        if (isFetchingFromDb || cachedSupabaseItems.length > 0) return;
        isFetchingFromDb = true;
        try {
            const client = window.supabaseClient || window._supabase || window.sb;
            if (client && typeof client.from === 'function') {
                const { data, error } = await client.from('products').select('*').order('id', { ascending: true });
                if (!error && Array.isArray(data) && data.length) {
                    cachedSupabaseItems = data;
                    renderSpatialCatalog();
                    isFetchingFromDb = false;
                    return;
                }
            }
            const url = window.SUPABASE_URL || (window.CONFIG && window.CONFIG.SUPABASE_URL);
            const key = window.SUPABASE_ANON_KEY || window.SUPABASE_KEY || (window.CONFIG && window.CONFIG.SUPABASE_ANON_KEY);
            if (url && key) {
                const res = await fetch(`${url}/rest/v1/products?select=*&order=id.asc`, {
                    headers: { apikey: key, Authorization: `Bearer ${key}` }
                });
                if (res.ok) {
                    const data = await res.json();
                    if (Array.isArray(data) && data.length) {
                        cachedSupabaseItems = data;
                        renderSpatialCatalog();
                    }
                }
            }
        } catch (err) {
            console.warn('Supabase fallback fetch xatosi:', err);
        } finally {
            isFetchingFromDb = false;
        }
    }

    function getAllItemsByCategory(catKey) {
        const map = {
            fertilizers: window.FERTILIZERS_DATA || window.fertilizersData || [],
            chem:        window.CHEMICALS_DATA || window.chemicalsData || [],
            seeds:       window.SEEDS_DATA || window.seedsData || [],
            irrigation:  window.IRRIGATION_DATA || window.irrigationData || [],
            flowers:     window.FLOWERS_DATA || window.flowersData || [],
            agrogoods:   window.AGROGOODS_DATA || window.agrogoodsData || []
        };

        if (catKey === 'all') {
            const merged = [];
            Object.entries(map).forEach(([k, arr]) => {
                if (Array.isArray(arr)) {
                    arr.forEach(item => merged.push({ ...item, _catKey: k }));
                }
            });
            if (merged.length) return merged;
        }

        let items = Array.isArray(map[catKey]) && map[catKey].length ? map[catKey] : [];

        if (!items.length) {
            const unified = (window.allProducts && window.allProducts.length ? window.allProducts : null)
                || (window.catalogProducts && window.catalogProducts.length ? window.catalogProducts : null)
                || (window.productsData && window.productsData.length ? window.productsData : null)
                || cachedSupabaseItems;

            if (catKey === 'all') return unified;

            items = unified.filter(p => {
                const detected = normalizeCatKey(p.category || p.section || p.type || p.group);
                return detected === catKey || (!detected && catKey === 'fertilizers');
            });
        }

        if (!items.length && !cachedSupabaseItems.length) {
            ensureSupabaseProductsLoaded();
        }
        return items;
    }

    function getAllProductsFlat() {
        const all = [];
        Object.entries(CAT_META).forEach(([k, meta]) => {
            const list = getAllItemsByCategory(k);
            list.forEach(item => all.push({ ...item, _catKey: k, _catLabel: meta.label }));
        });
        return all;
    }

    function getOrCreateStage() {
        let stage = document.getElementById('catalogStageView');
        if (!stage) {
            stage = document.createElement('section');
            stage.id = 'catalogStageView';
            const mainEl = document.querySelector('main') || document.body;
            mainEl.appendChild(stage);
        }
        return stage;
    }

    function buildSpatialShell() {
        const stage = getOrCreateStage();
        if (spatialInitialized && document.getElementById('spatialLeftDetailStage')) return;
        spatialInitialized = true;

        stage.className = 'page-panel is-visible pt-4 pb-10 px-3 sm:px-6';
        stage.style.setProperty('display', 'block', 'important');
        stage.innerHTML = `
            <div class="max-w-[1520px] mx-auto space-y-4">
                <!-- 4-rasmdagidek yuqori kategoriya va qidiruv paneli -->
                <div id="spatialTopToolbar" class="bg-white/95 backdrop-blur-md border border-[#EADFCD] rounded-full px-3 py-2 shadow-sm flex flex-wrap xl:flex-nowrap items-center justify-between gap-2">
                    <div class="flex items-center gap-1.5 flex-wrap">
                        <button type="button" id="spatialBackHomeBtn" onclick="window.closeSpatialCatalogToHome()"
                                class="px-3.5 py-2 rounded-full bg-[#402022] hover:bg-[#FF6800] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer">
                            <i class="fa-solid fa-arrow-left text-[#FF8F29]"></i>
                            <span>Bosh sahifa</span>
                        </button>
                        <div id="spatialCatPills" class="flex items-center gap-1.5 flex-wrap"></div>
                    </div>

                    <div class="relative w-full xl:w-64 shrink-0">
                        <i class="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                        <input type="text" id="spatialSearchInput" placeholder="Mahsulotni qidiring..."
                               class="w-full pl-9 pr-3.5 py-2 rounded-full bg-[#FBF7F0] border border-[#EADFCD] text-xs font-semibold text-[#402022] outline-none focus:border-[#FF6800] focus:bg-white transition">
                    </div>
                </div>

                <!-- 3-rasmdagidek 50/50 split vitrina -->
                <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                    <section id="spatialLeftDetailStage" class="lg:col-span-6 bg-white rounded-[28px] border border-[#EADFCD] p-5 flex flex-col justify-between shadow-sm"></section>

                    <aside class="lg:col-span-6 bg-white/90 rounded-[28px] border border-[#EADFCD] p-5 flex flex-col shadow-sm">
                        <div class="space-y-2.5 pb-3 border-b border-[#EADFCD]/80 shrink-0">
                            <div class="flex items-center justify-between">
                                <span id="spatialListHeading" class="text-sm font-black uppercase tracking-wider text-[#402022]">Katalog</span>
                                <span id="spatialListCount" class="px-3 py-0.5 rounded-full bg-[#FFF1E3] text-[#FF6800] text-xs font-black">0 ta</span>
                            </div>
                            <div id="spatialSubFilterRow" class="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5"></div>
                        </div>

                        <div id="spatialRightGrid" class="flex-1 pt-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[540px] overflow-y-auto custom-scroll pr-1 content-start"></div>
                    </aside>
                </div>
            </div>
        `;

        const searchInput = document.getElementById('spatialSearchInput');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                spatialSearchQuery = e.target.value.trim().toLowerCase();
                spatialSelectedId = null;
                renderSpatialCatalog();
            });
        }
    }

    function openSpatialView(catKey, productId) {
        const stage = getOrCreateStage();
        stage.classList.remove('hidden');
        stage.classList.add('is-visible');
        stage.style.setProperty('display', 'block', 'important');

        if (catKey === 'all' || (catKey && CAT_META[catKey])) {
            spatialCurrentCat = catKey;
        }
        spatialSubCategory = 'all';
        if (productId !== undefined && productId !== null) {
            spatialSelectedId = productId;
        } else {
            spatialSelectedId = null;
        }

        renderSpatialCatalog();
        const rightGrid = document.getElementById('spatialRightGrid');
        if (rightGrid && productId === null) rightGrid.scrollTop = 0;
    }

    window.closeSpatialCatalogToHome = function () {
        spatialCurrentCat = 'fertilizers';
        spatialSubCategory = 'all';
        spatialSearchQuery = '';
        const sInput = document.getElementById('spatialSearchInput');
        if (sInput) sInput.value = '';
        renderSpatialCatalog();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    function renderSpatialCatalog() {
        buildSpatialShell();

        // 4-rasmdagidek "Barchasi" (yashil) + 6 ta bo'lim tugmalari
        const pillsBox = document.getElementById('spatialCatPills');
        if (pillsBox) {
            const allActive = spatialCurrentCat === 'all';
            const allBtnHtml = `
                <button type="button" onclick="window.setSpatialCategory('all')"
                        class="px-3.5 py-2 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer ${allActive ? 'bg-emerald-600 text-white shadow-sm' : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'}">
                    <i class="fa-solid fa-leaf ${allActive ? 'text-white' : 'text-emerald-600'}"></i>
                    <span>Barchasi</span>
                </button>
            `;

            const catBtnsHtml = Object.entries(CAT_META).map(([key, meta]) => {
                const active = key === spatialCurrentCat;
                return `
                    <button type="button" onclick="window.setSpatialCategory('${key}')"
                            class="px-3.5 py-2 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer ${active ? 'bg-[#FF6800] text-white shadow-sm' : 'bg-[#FBF7F0] hover:bg-[#FFF1E3] text-[#402022] border border-[#EADFCD]'}">
                        <i class="fa-solid ${meta.icon} ${active ? 'text-white' : 'text-[#FF6800]'}"></i>
                        <span>${meta.label}</span>
                    </button>
                `;
            }).join('');

            pillsBox.innerHTML = allBtnHtml + catBtnsHtml;
        }

        const rawItems = getAllItemsByCategory(spatialCurrentCat);

        // Ichki kichik guruhlar (Barchasi, Gerbitsid, Insektitsid, ...)
        const subGroups = ['all', ...new Set(rawItems.map(i => pickField(i, ['category', 'group', 'subcategory', 'category_uz', 'sub_category'], '')).filter(Boolean))];
        const subRow = document.getElementById('spatialSubFilterRow');
        if (subRow) {
            if (subGroups.length > 1) {
                subRow.classList.remove('hidden');
                subRow.innerHTML = subGroups.map(grp => {
                    const active = spatialSubCategory === grp;
                    const label = grp === 'all' ? 'Barchasi' : grp;
                    return `
                        <button type="button" onclick="window.setSpatialSubCategory('${String(grp).replace(/'/g, "\\'")}')"
                                class="shrink-0 px-3 py-1 rounded-full text-[11px] font-extrabold transition cursor-pointer ${active ? 'bg-emerald-700 text-white' : 'bg-[#FBF7F0] text-slate-700 hover:bg-[#FFF1E3] border border-[#EADFCD]'}">
                            ${escapeStr(label)}
                        </button>
                    `;
                }).join('');
            } else {
                subRow.classList.add('hidden');
            }
        }

        const filtered = rawItems.filter(item => {
            const grp = pickField(item, ['category', 'group', 'subcategory', 'category_uz', 'sub_category'], '');
            const matchGrp = spatialSubCategory === 'all' || grp === spatialSubCategory;
            const pName = pickField(item, ['name', 'name_uz', 'title', 'product_name'], '');
            const pDesc = pickField(item, ['desc', 'description', 'description_uz', 'tavsif', 'info', 'composition', 'composition_uz'], '');
            const text = `${pName} ${pDesc} ${grp}`.toLowerCase();
            const matchQuery = !spatialSearchQuery || text.includes(spatialSearchQuery);
            return matchGrp && matchQuery;
        });

        const listHeading = document.getElementById('spatialListHeading');
        const listCount = document.getElementById('spatialListCount');
        if (listHeading) {
            listHeading.textContent = spatialCurrentCat === 'all'
                ? 'BARCHA MAHSULOTLAR'
                : (CAT_META[spatialCurrentCat]?.label || 'KATALOG');
        }
        if (listCount) listCount.textContent = `Jami: ${filtered.length} ta`;

        const leftDetailEl = document.getElementById('spatialLeftDetailStage');
        const rightGridEl = document.getElementById('spatialRightGrid');

        if (!filtered.length) {
            if (rightGridEl) {
                rightGridEl.innerHTML = `<p class="col-span-2 text-xs text-slate-500 font-bold py-12 text-center">Mahsulotlar topilmadi...</p>`;
            }
            if (leftDetailEl) {
                leftDetailEl.innerHTML = `
                    <div class="m-auto text-center space-y-3 py-12">
                        <i class="fa-solid fa-box-open text-4xl text-[#FF6800]/60"></i>
                        <h3 class="text-base font-black text-[#402022]">Ushbu bo‘limda mos mahsulot topilmadi</h3>
                        <button type="button" onclick="window.setSpatialCategory('fertilizers')" class="px-4 py-2 rounded-full bg-[#FF6800] text-white text-xs font-extrabold">Barchasini ko‘rish</button>
                    </div>
                `;
            }
            return;
        }

        let selectedItem = filtered.find(i => String(i.id) === String(spatialSelectedId)) || filtered[0];
        spatialSelectedId = selectedItem.id;

        const activeCatForItem = selectedItem._catKey || (spatialCurrentCat === 'all' ? 'fertilizers' : spatialCurrentCat);
        const defaultUnit = activeCatForItem === 'irrigation' ? 'metr' : 'dona / qadoq';

        // 3-rasmdagidek chap tarafdagi yaxlit mahsulot kartochkasi
        if (leftDetailEl) {
            const mainName = pickField(selectedItem, ['name', 'name_uz', 'title', 'product_name'], 'Mahsulot');
            const mainImg = pickField(selectedItem, ['image_url', 'image', 'img', 'photo'], FALLBACK_IMG);
            const mainNumPrice = extractNumericPrice(selectedItem);
            const unitLabel = pickField(selectedItem, ['weight', 'unit', 'unit_uz', 'birlik', 'package', 'qadoq', 'volume'], defaultUnit);

            const mainPrice = mainNumPrice > 0
                ? `${mainNumPrice.toLocaleString('uz-UZ')} <span class="text-xs font-bold text-slate-500">so‘m / ${escapeStr(unitLabel)}</span>`
                : `<span class="text-lg font-black text-[#FF6800]">Narxi kelishiladi</span>`;

            const desc = pickField(selectedItem, [
                'desc', 'description', 'description_uz', 'tavsif', 'info', 'info_uz', 'details', 'note'
            ], "Sertifikatlangan yuqori sifatli agro-mahsulot. Qo‘llash tartibi bo‘yicha agronomga murojaat qiling.");

            const specValue = pickField(selectedItem, [
                'composition', 'composition_uz', 'tarkibi', 'active_ingredient', 'formula', 'material', 'brand', 'origin'
            ], CAT_META[activeCatForItem]?.label || "Original");

            const skuCode = pickField(selectedItem, ['code', 'sku', 'artikul'], `BG-${String(selectedItem.id).slice(0, 7).toUpperCase()}`);
            const badgeLabel = pickField(selectedItem, ['category', 'group', 'subcategory'], CAT_META[activeCatForItem]?.label || '');

            leftDetailEl.innerHTML = `
                <div class="flex flex-col justify-between h-full gap-4">
                    <!-- Rasm bloki -->
                    <div class="relative w-full h-[280px] sm:h-[310px] rounded-2xl bg-[#FBF7F0] border border-[#EADFCD]/80 p-4 flex items-center justify-center overflow-hidden">
                        <span class="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#FF6800] text-white text-[11px] font-extrabold inline-flex items-center gap-1.5 shadow-xs">
                            <i class="fa-solid fa-leaf text-[10px]"></i>
                            ${escapeStr(badgeLabel)}
                        </span>
                        <span class="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-white/95 border border-slate-200 text-[10px] font-extrabold text-slate-600">
                            ${escapeStr(skuCode)}
                        </span>

                        <img src="${escapeStr(mainImg)}" onerror="this.onerror=null;this.src='${FALLBACK_IMG}'" alt="${escapeStr(mainName)}"
                             class="w-full h-full max-h-[260px] object-contain">
                    </div>

                    <!-- Nomi, narxi va xususiyatlari -->
                    <div class="space-y-2.5">
                        <div class="flex flex-wrap items-baseline justify-between gap-2">
                            <h2 class="text-lg sm:text-xl font-black text-slate-900 leading-snug">${escapeStr(mainName)}</h2>
                            <div class="text-xl sm:text-2xl font-black text-[#FF6800]">${mainPrice}</div>
                        </div>

                        <p class="text-xs text-slate-600 leading-relaxed line-clamp-2">${escapeStr(desc)}</p>

                        <div class="flex flex-wrap items-center gap-2 pt-0.5">
                            <span class="px-3 py-1 rounded-full bg-[#FFF1E3] border border-[#FF8F29]/70 text-[11px] font-bold text-[#402022] inline-flex items-center gap-1.5">
                                <i class="fa-solid fa-certificate text-[#FF6800]"></i>
                                <span>Xususiyati: <strong>${escapeStr(specValue)}</strong></span>
                            </span>
                            <span class="px-3 py-1 rounded-full bg-[#FFF1E3] border border-[#FF8F29]/70 text-[11px] font-bold text-[#402022] inline-flex items-center gap-1.5">
                                <i class="fa-solid fa-box text-[#FF6800]"></i>
                                <span>Birlik: <strong>${escapeStr(unitLabel)}</strong></span>
                            </span>
                        </div>
                    </div>

                    <!-- Miqdor, To'q sariq Savatga qo'shish va Yurakcha -->
                    <div class="space-y-3 pt-1">
                        <div class="flex items-center gap-2.5">
                            <div class="flex items-center bg-[#FBF7F0] rounded-full border border-[#EADFCD] px-1.5 py-1">
                                <button type="button" onclick="window.changeSpatialQty(-1)" class="w-8 h-8 rounded-full hover:bg-white text-slate-700 font-black text-sm cursor-pointer">−</button>
                                <span id="spatialQtyVal" class="px-3.5 text-sm font-black text-slate-900">${spatialQty}</span>
                                <button type="button" onclick="window.changeSpatialQty(1)" class="w-8 h-8 rounded-full hover:bg-white text-slate-700 font-black text-sm cursor-pointer">+</button>
                            </div>

                            <button type="button" onclick="window.addSpatialSelectedToCart()"
                                    class="flex-1 py-3 px-5 rounded-full bg-[#FF6800] hover:bg-[#FF6800] text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-md transition cursor-pointer">
                                <i class="fa-solid fa-cart-shopping"></i>
                                <span>Savatga qo‘shish</span>
                            </button>

                            <button type="button" onclick="if(typeof showToast==='function') showToast('Istaklarga qo‘shildi')" aria-label="Istaklarga"
                                    class="w-11 h-11 rounded-full bg-[#FBF7F0] hover:bg-rose-50 border border-[#EADFCD] text-slate-600 hover:text-rose-500 flex items-center justify-center transition cursor-pointer shrink-0">
                                <i class="fa-regular fa-heart text-sm"></i>
                            </button>
                        </div>

                        <!-- 3-rasm ostidagi 3 ta kafolat nishoni -->
                        <div class="grid grid-cols-3 gap-2 pt-2.5 border-t border-[#EADFCD]/80 text-[11px] font-bold text-slate-600">
                            <div class="flex items-center gap-1.5">
                                <i class="fa-solid fa-shield-halved text-emerald-600"></i>
                                <span class="truncate">Sifat kafolati</span>
                            </div>
                            <div class="flex items-center gap-1.5">
                                <i class="fa-solid fa-truck-fast text-emerald-600"></i>
                                <span class="truncate">Tez yetkazib berish</span>
                            </div>
                            <div class="flex items-center gap-1.5">
                                <i class="fa-solid fa-headset text-emerald-600"></i>
                                <span class="truncate">Biz bilan bog‘lanish</span>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }

        // O'ng tarafdagi 2 ustunli mahsulot kartochkalari
        if (rightGridEl) {
            const prevScroll = rightGridEl.scrollTop;
            rightGridEl.innerHTML = filtered.map(item => {
                const isSel = String(item.id) === String(selectedItem.id);
                const img = pickField(item, ['image_url', 'image', 'img', 'photo'], FALLBACK_IMG);
                const pName = pickField(item, ['name', 'name_uz', 'title', 'product_name'], 'Mahsulot');
                const numPrice = extractNumericPrice(item);
                const unitTxt = pickField(item, ['weight', 'unit', 'unit_uz', 'birlik'], '');
                const priceTxt = numPrice > 0
                    ? `${numPrice.toLocaleString('uz-UZ')} so‘m${unitTxt ? ' / ' + unitTxt : ''}`
                    : 'Kelishiladi';
                const subTxt = pickField(item, ['category', 'group', 'subcategory'], CAT_META[spatialCurrentCat]?.label || '');

                return `
                    <button type="button" onclick="window.selectSpatialProduct('${String(item.id).replace(/'/g, "\\'")}')"
                            class="text-left p-3 rounded-2xl border-2 transition flex items-center gap-3 bg-white hover:bg-[#FFF1E3]/70 min-h-[112px] cursor-pointer ${isSel ? 'border-[#FF6800] bg-[#FFF1E3]/60 shadow-sm' : 'border-[#EADFCD]/80'}">
                        <div class="w-20 h-20 rounded-xl bg-[#FBF7F0] border border-[#EADFCD]/60 p-1.5 flex items-center justify-center shrink-0">
                            <img src="${escapeStr(img)}" onerror="this.onerror=null;this.src='${FALLBACK_IMG}'" alt="${escapeStr(pName)}"
                                 class="w-full h-full object-contain">
                        </div>
                        <div class="min-w-0 flex-1 space-y-1">
                            <span class="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400 truncate">${escapeStr(subTxt)}</span>
                            <p class="text-xs sm:text-sm font-black text-slate-900 leading-snug line-clamp-2">${escapeStr(pName)}</p>
                            <span class="inline-block text-xs sm:text-sm font-extrabold text-[#FF6800]">${escapeStr(priceTxt)}</span>
                        </div>
                    </button>
                `;
            }).join('');
            rightGridEl.scrollTop = prevScroll;
        }
    }

    window.setSpatialCategory = function (catKey) {
        spatialCurrentCat = catKey;
        spatialSubCategory = 'all';
        spatialSelectedId = null;
        spatialQty = 1;
        renderSpatialCatalog();
        const rightGrid = document.getElementById('spatialRightGrid');
        if (rightGrid) rightGrid.scrollTop = 0;
    };

    window.setSpatialSubCategory = function (grp) {
        spatialSubCategory = grp;
        spatialSelectedId = null;
        spatialQty = 1;
        renderSpatialCatalog();
        const rightGrid = document.getElementById('spatialRightGrid');
        if (rightGrid) rightGrid.scrollTop = 0;
    };

    window.selectSpatialProduct = function (id) {
        spatialSelectedId = id;
        spatialQty = 1;
        renderSpatialCatalog();
        if (isMobileView()) {
            const leftEl = document.getElementById('spatialLeftDetailStage');
            if (leftEl) leftEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    };

    window.changeSpatialQty = function (delta) {
        spatialQty = Math.max(1, (Number(spatialQty) || 1) + (Number(delta) || 0));
        const el = document.getElementById('spatialQtyVal');
        if (el) el.textContent = String(spatialQty);
    };

    window.addSpatialSelectedToCart = function () {
        const items = getAllItemsByCategory(spatialCurrentCat);
        const item = items.find(i => String(i.id) === String(spatialSelectedId));
        if (!item) return;

        const targetCat = item._catKey || (spatialCurrentCat === 'all' ? 'fertilizers' : spatialCurrentCat);
        const pName = pickField(item, ['name', 'name_uz', 'title'], 'Mahsulot');
        const pPrice = extractNumericPrice(item);

        for (let n = 0; n < spatialQty; n++) {
            if (typeof window.addItemToCart === 'function') {
                window.addItemToCart(item.id, targetCat);
            } else if (typeof window.addToCart === 'function') {
                window.addToCart(item.id);
            } else if (Array.isArray(window.cart)) {
                const ex = window.cart.find(c => String(c.id) === String(item.id));
                if (ex) ex.qty = (ex.qty || 1) + 1;
                else window.cart.push({ id: item.id, name: pName, price: pPrice, priceNum: pPrice, qty: 1, unit: item.weight || item.unit || 'dona' });
                if (typeof window.saveCart === 'function') window.saveCart();
                if (typeof window.syncCartBadges === 'function') window.syncCartBadges();
            }
        }
        if (typeof window.showToast === 'function') {
            window.showToast(`"${pName}" (${spatialQty} ta) savatga qo‘shildi`);
        }
    };

    window.openSpatialCatalogModal = function (catKey) {
        const cat = normalizeCatKey(catKey) || 'fertilizers';
        openSpatialView(cat, null);
        const stage = document.getElementById('catalogStageView');
        if (stage) stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    // =========================================================================
    // TEPA QIDIRUV UCHUN QALQIB CHIQUVCHI (LIVE DROPDOWN) OYNA (1-HARFDAN)
    // =========================================================================
    function initHeaderLiveSearchPopup() {
        const inputs = document.querySelectorAll('#mainHeader input[type="text"], #mainHeader input[type="search"], #globalHeaderSearch');
        if (!inputs.length) return;

        let dropdown = document.getElementById('headerLiveSearchDropdown');
        if (!dropdown) {
            dropdown = document.createElement('div');
            dropdown.id = 'headerLiveSearchDropdown';
            dropdown.className = 'hidden custom-scroll';
            document.body.appendChild(dropdown);
        }

        function renderPopupResults(rawQuery, anchorInput) {
            const q = (rawQuery || '').trim().toLowerCase();
            if (!q) {
                dropdown.classList.add('hidden');
                return;
            }

            const rect = anchorInput.getBoundingClientRect();
            if (rect.width > 120) {
                dropdown.style.top = `${rect.bottom + 8}px`;
                dropdown.style.left = `${rect.left + rect.width / 2}px`;
                dropdown.style.width = `${Math.max(rect.width, 360)}px`;
            }

            const all = getAllProductsFlat();
            const matches = all.filter(it => {
                const text = `${it.name || ''} ${it.name_ru || ''} ${it.category || ''} ${it.composition || ''} ${it.brand || ''} ${it.desc || ''}`.toLowerCase();
                return text.includes(q);
            }).slice(0, 14);

            if (matches.length === 0) {
                dropdown.innerHTML = `<div class="py-6 text-center text-xs font-bold text-slate-500">“${escapeStr(rawQuery)}” bo‘yicha mahsulot topilmadi</div>`;
                dropdown.classList.remove('hidden');
                return;
            }

            dropdown.innerHTML = matches.map(it => {
                const numP = extractNumericPrice(it);
                const priceText = numP > 0 ? `${numP.toLocaleString('uz-UZ')} so‘m` : 'Kelishiladi';
                const img = it.image_url || FALLBACK_IMG;
                return `
                    <div class="live-search-row" data-cat="${it._catKey}" data-id="${escapeStr(it.id)}">
                        <img src="${escapeStr(img)}" onerror="this.src='${FALLBACK_IMG}'" class="w-11 h-11 rounded-xl object-contain bg-[#FBF7F0] border border-[#EADFCD] p-1 shrink-0">
                        <div class="min-w-0 flex-1">
                            <div class="text-xs font-extrabold text-slate-900 truncate">${escapeStr(it.name)}</div>
                            <div class="text-[11px] font-semibold text-slate-500 truncate">${escapeStr(it._catLabel)} • ${escapeStr(it.category || '')}</div>
                        </div>
                        <div class="text-xs font-black text-[#FF6800] whitespace-nowrap">${priceText}</div>
                    </div>
                `;
            }).join('');

            dropdown.classList.remove('hidden');

            dropdown.querySelectorAll('.live-search-row').forEach(row => {
                row.addEventListener('click', () => {
                    const catKey = row.dataset.cat;
                    const prodId = row.dataset.id;
                    dropdown.classList.add('hidden');
                    openSpatialView(catKey, prodId);
                    const stage = document.getElementById('catalogStageView');
                    if (stage) stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
                });
            });
        }

        inputs.forEach(inp => {
            if (inp.dataset.livePopupBound) return;
            inp.dataset.livePopupBound = '1';

            inp.addEventListener('input', function () {
                renderPopupResults(this.value, this);
            });

            inp.addEventListener('focus', function () {
                if (this.value.trim().length > 0) {
                    renderPopupResults(this.value, this);
                }
            });
        });

        document.addEventListener('click', (e) => {
            if (!dropdown.contains(e.target) && !e.target.closest('#mainHeader')) {
                dropdown.classList.add('hidden');
            }
        });
    }

    function bootSpatialCatalog() {
        renderSpatialCatalog();
        initHeaderLiveSearchPopup();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootSpatialCatalog);
    } else {
        bootSpatialCatalog();
    }
    setInterval(initHeaderLiveSearchPopup, 1000);
})();
