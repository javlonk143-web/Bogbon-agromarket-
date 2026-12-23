// js/favorites.js — Yagona BogbonFavorites moduli (localStorage + Supabase user_profiles.favorites)
(function () {
  const FAVORITES_KEY = 'bogbon_favorites_v1';
  const LEGACY_KEYS = ['bogbon_favorites', 'favorites'];
  const CART_KEY = 'bogbon_cart_v2';
  const FALLBACK_IMAGE = '/images/hero-4.webp';

  let saveChain = Promise.resolve();
  let syncPromise = null;
  let lastSyncAt = 0;
  let syncedUserId = null;
  let remoteMode = null; // 'objects' | 'ids' | null
  let authSubBound = false;

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeImgUrl(url) {
    const s = String(url || '').trim();
    if (/^(https?:\/\/|\/)/i.test(s)) return s;
    return FALLBACK_IMAGE;
  }

  function parseSmartPrice(val) {
    if (val === null || val === undefined || val === '') return 0;
    if (typeof val === 'number') return Number.isFinite(val) && val > 0 ? val : 0;
    let s = String(val).replace(/[^\d.,]/g, '');
    if (!s) return 0;
    const lastDot = s.lastIndexOf('.');
    const lastComma = s.lastIndexOf(',');
    if (lastDot !== -1 && lastComma !== -1) {
      s = lastComma > lastDot
        ? s.replace(/\./g, '').replace(',', '.')
        : s.replace(/,/g, '');
    } else if (lastComma !== -1) {
      const parts = s.split(',');
      s = parts.length > 2 || (parts[1].length === 3 && parts[0] !== '0')
        ? s.replace(/,/g, '')
        : s.replace(',', '.');
    } else if (lastDot !== -1) {
      const parts = s.split('.');
      s = parts.length > 2 || (parts[1].length === 3 && parts[0] !== '0')
        ? s.replace(/\./g, '')
        : s;
    }
    const num = parseFloat(s);
    return Number.isFinite(num) && num > 0 ? num : 0;
  }

  function extractPrice(item) {
    if (!item || typeof item !== 'object') return 0;
    const candidates = [
      item.discount_price, item.priceNum, item.price,
      item.price_uzs, item.narxi, item.narx,
      item.retail_price, item.price_retail, item.cost, item.amount, item.summa
    ];
    for (const c of candidates) {
      const n = parseSmartPrice(c);
      if (n > 0) return n;
    }
    return 0;
  }

  function findGlobalProductById(targetId) {
    const idStr = String(targetId || '').trim();
    if (!idStr) return null;
    const pools = [
      window.allProducts,
      window.catalogProducts,
      window.productsData,
      window.FERTILIZERS_DATA, window.fertilizersData,
      window.CHEMICALS_DATA, window.chemicalsData,
      window.SEEDS_DATA, window.seedsData,
      window.IRRIGATION_DATA, window.irrigationData,
      window.FLOWERS_DATA, window.flowersData,
      window.AGROGOODS_DATA, window.agrogoodsData
    ];
    for (const arr of pools) {
      if (!Array.isArray(arr)) continue;
      const found = arr.find((p) => p && String(p.product_id ?? p.id ?? '') === idStr);
      if (found) return found;
    }
    return null;
  }

  function normalizeItem(raw) {
    if (raw === null || raw === undefined) return null;

    if (typeof raw === 'string' || typeof raw === 'number') {
      const id = String(raw).trim();
      if (!id) return null;
      const known = findGlobalProductById(id);
      if (known) return normalizeItem(known);
      return {
        id,
        name: `Mahsulot #${id.slice(0, 8)}`,
        category: 'Katalog',
        catKey: 'fertilizers',
        price: 0,
        priceNum: 0,
        unit: 'dona',
        image: FALLBACK_IMAGE,
        image_url: FALLBACK_IMAGE
      };
    }

    if (typeof raw !== 'object') return null;
    const id = String(raw.product_id ?? raw.id ?? '').trim();
    if (!id) return null;

    const price = extractPrice(raw);
    const img = safeImgUrl(raw.image || raw.image_url || raw.img || raw.photo || FALLBACK_IMAGE);
    const unit = String(raw.unit || raw.weight || raw.unit_uz || raw.birlik || raw.package || 'dona').trim() || 'dona';
    const name = String(raw.name || raw.name_uz || raw.title || raw.product_name || `Mahsulot #${id.slice(0, 8)}`).trim();
    const category = String(raw.category || raw._catLabel || raw.group || 'Katalog').trim();
    const catKey = String(raw.catKey || raw._catKey || '').trim() || 'fertilizers';

    return {
      id,
      name,
      category,
      catKey,
      price,
      priceNum: price,
      unit,
      image: img,
      image_url: img
    };
  }

  function dedupeItems(list) {
    const map = new Map();
    (Array.isArray(list) ? list : []).forEach((raw) => {
      const item = normalizeItem(raw);
      if (!item) return;
      const prev = map.get(item.id);
      if (!prev) {
        map.set(item.id, item);
        return;
      }
      // Ma'lumoti boyroq obyektni saqlaymiz
      const prevPlaceholder = prev.name.startsWith('Mahsulot #') && prev.price === 0;
      const currPlaceholder = item.name.startsWith('Mahsulot #') && item.price === 0;
      if (prevPlaceholder && !currPlaceholder) {
        map.set(item.id, item);
      }
    });
    return Array.from(map.values());
  }

  function readLocal() {
    try {
      const primary = localStorage.getItem(FAVORITES_KEY);
      if (primary !== null) {
        const parsed = JSON.parse(primary);
        return Array.isArray(parsed) ? dedupeItems(parsed) : [];
      }
      for (const key of LEGACY_KEYS) {
        const raw = localStorage.getItem(key);
        if (raw === null) continue;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const cleaned = dedupeItems(parsed);
          localStorage.setItem(FAVORITES_KEY, JSON.stringify(cleaned));
          return cleaned;
        }
      }
    } catch (_) {}
    return [];
  }

  function emitChanged(items) {
    try {
      window.dispatchEvent(new CustomEvent('bogbon:favorites-changed', { detail: items }));
    } catch (_) {}
    updateHeartButtons(items);
  }

  function writeLocal(items, emit = true) {
    const cleaned = dedupeItems(items);
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(cleaned));
    } catch (_) {}
    if (emit) emitChanged(cleaned);
    return cleaned;
  }

  function getClient() {
    if (window.BogbonAuth?.getClient) return window.BogbonAuth.getClient();
    return window.supabaseClient || window.sb || window._supabase || null;
  }

  async function getUser() {
    try {
      if (window.BogbonAuth?.getSessionUser) {
        return await window.BogbonAuth.getSessionUser();
      }
      const sb = getClient();
      if (!sb?.auth?.getSession) return null;
      const { data: { session } } = await sb.auth.getSession();
      return session?.user || null;
    } catch (_) {
      return null;
    }
  }

  async function fetchRemoteFavorites(userId) {
    try {
      if (window.BogbonAuth?.getProfile) {
        const prof = await window.BogbonAuth.getProfile(userId);
        return Array.isArray(prof?.favorites) ? prof.favorites : null;
      }
      const sb = getClient();
      if (!sb) return null;
      const { data, error } = await sb
        .from('user_profiles')
        .select('favorites')
        .eq('id', userId)
        .maybeSingle();
      if (error) return null;
      return Array.isArray(data?.favorites) ? data.favorites : null;
    } catch (_) {
      return null;
    }
  }

  function isPgTypeError(err) {
    const msg = String(err?.message || err || '').toLowerCase();
    return (
      msg.includes('invalid input syntax') ||
      msg.includes('malformed array literal') ||
      msg.includes('cannot cast') ||
      msg.includes('expected array') ||
      msg.includes('type bigint') ||
      msg.includes('type integer')
    );
  }

  async function pushToSupabase(userId, items) {
    if (!userId) return;
    const payload = remoteMode === 'ids'
      ? items.map((x) => x.id)
      : items.map((x) => ({
          id: x.id,
          name: x.name,
          category: x.category,
          catKey: x.catKey,
          price: x.price,
          unit: x.unit,
          image: x.image
        }));

    async function doSave(arr) {
      if (window.BogbonAuth?.updateProfile) {
        await window.BogbonAuth.updateProfile(userId, { favorites: arr });
        return;
      }
      const sb = getClient();
      if (!sb) return;
      const { error } = await sb
        .from('user_profiles')
        .update({ favorites: arr })
        .eq('id', userId);
      if (error) throw error;
    }

    try {
      await doSave(payload);
    } catch (err) {
      if (remoteMode !== 'ids' && isPgTypeError(err)) {
        remoteMode = 'ids';
        try {
          await doSave(items.map((x) => x.id));
        } catch (retryErr) {
          console.warn('[BogbonFavorites] Supabase sync retry xatosi:', retryErr?.message || retryErr);
        }
      } else {
        console.warn('[BogbonFavorites] Supabase sync xatosi:', err?.message || err);
      }
    }
  }

  function enqueueRemoteSave(items) {
    const snapshot = dedupeItems(items);
    saveChain = saveChain
      .then(async () => {
        const user = await getUser();
        if (user?.id) await pushToSupabase(user.id, snapshot);
      })
      .catch(() => {});
    return saveChain;
  }

  function bindAuthListener() {
    if (authSubBound) return;
    const sb = getClient();
    if (!sb?.auth?.onAuthStateChange) return;
    authSubBound = true;
    sb.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        syncedUserId = null;
        lastSyncAt = 0;
        remoteMode = null;
      } else if (event === 'SIGNED_IN' && session?.user?.id) {
        if (syncedUserId !== session.user.id) {
          BogbonFavorites.sync(true).catch(() => {});
        }
      }
    });
  }

  function getCartTotalQty() {
    let total = 0;
    try {
      const saved = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
      if (Array.isArray(saved)) {
        total = Math.max(total, saved.reduce((s, c) => s + (Number(c?.qty ?? c?.quantity ?? 1) || 0), 0));
      }
    } catch (_) {}
    if (Array.isArray(window.cart)) {
      total = Math.max(total, window.cart.reduce((s, c) => s + (Number(c?.qty ?? c?.quantity ?? 1) || 0), 0));
    }
    return total;
  }

  function addItemToCart(rawItem) {
    const item = normalizeItem(rawItem);
    if (!item) return;

    const payload = {
      id: item.id,
      name: item.name,
      category: item.category,
      price: item.price,
      priceNum: item.price,
      unit: item.unit,
      image_url: item.image,
      qty: 1
    };

    const beforeQty = getCartTotalQty();
    if (typeof window.addItemToCart === 'function' && payload.id) {
      try {
        window.addItemToCart(payload.id, item.catKey);
      } catch (_) {}
      if (getCartTotalQty() > beforeQty) return;
    }

    try {
      const cart = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
      const list = Array.isArray(cart) ? cart : [];
      const idx = list.findIndex((c) => String(c.product_id ?? c.id ?? '') === payload.id);
      if (idx >= 0) {
        list[idx].qty = (Number(list[idx].qty ?? list[idx].quantity) || 1) + 1;
      } else {
        list.push(payload);
      }
      localStorage.setItem(CART_KEY, JSON.stringify(list));
      if (Array.isArray(window.cart)) window.cart = list;
      if (typeof window.syncCartBadges === 'function') window.syncCartBadges();
      if (typeof window.renderCartDrawer === 'function') window.renderCartDrawer();
      window.dispatchEvent(new CustomEvent('bogbon:cart-changed', { detail: list }));
    } catch (_) {}

    if (typeof window.showToast === 'function') {
      window.showToast(`"${payload.name}" savatga qo‘shildi`);
    }
  }

  function updateHeartButtons(listArg) {
    const items = Array.isArray(listArg) ? listArg : readLocal();
    const idSet = new Set(items.map((x) => x.id));

    document.querySelectorAll('[data-fav-btn]').forEach((btn) => {
      const id = String(btn.getAttribute('data-fav-btn') || '').trim();
      const active = id && idSet.has(id);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.classList.toggle('text-rose-500', active);
      btn.classList.toggle('bg-rose-50', active);
      btn.classList.toggle('border-rose-300', active);
      btn.classList.toggle('text-slate-600', !active);
      btn.classList.toggle('bg-[#FBF7F0]', !active);
      btn.classList.toggle('border-[#EADFCD]', !active);
      const icon = btn.querySelector('i');
      if (icon) {
        icon.classList.toggle('fa-solid', active);
        icon.classList.toggle('fa-regular', !active);
        icon.classList.toggle('text-rose-500', active);
      }
    });

    document.querySelectorAll('[data-fav-badge]').forEach((el) => {
      const count = items.length;
      el.textContent = String(count);
      el.classList.toggle('hidden', count === 0);
    });
  }

  function renderFavoritesInto(container) {
    if (!container) return;
    const items = readLocal();

    if (!items.length) {
      container.innerHTML = `
        <div class="rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/40 p-8 text-center space-y-2">
          <div class="w-11 h-11 mx-auto rounded-2xl bg-white text-rose-500 flex items-center justify-center shadow-xs">
            <i class="fa-regular fa-heart text-lg"></i>
          </div>
          <p class="text-sm font-extrabold text-slate-800">Sevimlilar ro‘yxati hozircha bo‘sh</p>
          <p class="text-xs text-slate-500">Katalog yoki mahsulot oynasidagi yurakchani bosib saqlang.</p>
        </div>`;
      return;
    }

    container.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        ${items.map((item) => {
          const priceText = item.price > 0
            ? `${item.price.toLocaleString('uz-UZ')} so‘m / ${escapeHtml(item.unit || 'dona')}`
            : 'Narxi kelishiladi';
          const imgSrc = escapeHtml(safeImgUrl(item.image));
          const safeId = escapeHtml(item.id);
          return `
            <div class="flex items-center justify-between gap-3 rounded-2xl border border-[#EADFCD] bg-white p-3.5 shadow-2xs">
              <div class="flex items-center gap-3 min-w-0">
                <img src="${imgSrc}"
                     alt="${escapeHtml(item.name)}"
                     onerror="this.onerror=null;this.src='${FALLBACK_IMAGE}';"
                     class="w-14 h-14 rounded-xl object-contain bg-[#FBF7F0] border border-[#EADFCD]/70 p-1 shrink-0">
                <div class="min-w-0">
                  <h3 class="text-sm font-extrabold text-slate-900 truncate">${escapeHtml(item.name)}</h3>
                  <p class="text-xs font-bold text-[#FF6800] mt-0.5">${priceText}</p>
                </div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <button type="button" data-fav-cart="${safeId}"
                        class="px-3 py-2 rounded-xl bg-[#FF6800] hover:bg-[#FF8F29] text-white text-xs font-bold transition cursor-pointer">
                  Savatga
                </button>
                <button type="button" data-fav-remove="${safeId}" title="O‘chirish"
                        class="w-9 h-9 rounded-xl border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 flex items-center justify-center transition cursor-pointer">
                  <i class="fa-solid fa-trash-can text-xs"></i>
                </button>
              </div>
            </div>`;
        }).join('')}
      </div>`;

    container.querySelectorAll('[data-fav-cart]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.dataset.favCart;
        const found = readLocal().find((x) => x.id === targetId);
        if (found) addItemToCart(found);
      });
    });

    container.querySelectorAll('[data-fav-remove]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await BogbonFavorites.remove(btn.dataset.favRemove);
      });
    });
  }

  function ensureModalElement() {
    let modal = document.getElementById('bogbonFavoritesModal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'bogbonFavoritesModal';
    modal.className = 'fixed inset-0 z-[120] hidden items-center justify-center bg-slate-900/45 backdrop-blur-xs p-3 sm:p-6';
    modal.innerHTML = `
      <div class="w-full max-w-3xl max-h-[85vh] rounded-[28px] bg-[#FBF7F0] border border-[#EADFCD] shadow-2xl flex flex-col overflow-hidden">
        <div class="flex items-center justify-between gap-3 px-5 py-4 bg-white border-b border-[#EADFCD]">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 text-rose-500 flex items-center justify-center shrink-0">
              <i class="fa-solid fa-heart"></i>
            </span>
            <div>
              <h2 class="text-base font-black text-[#402022] leading-tight">Sevimlilar (Istaklar)</h2>
              <p class="text-[11px] font-semibold text-slate-500">Saqlangan mahsulotlar ro‘yxati</p>
            </div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <a href="/account/dashboard.html#favorites"
               class="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFF1E3] hover:bg-[#FFF1E3] border border-[#FF8F29]/70 text-[#402022] text-xs font-extrabold transition">
              <span>Kabinetda ochish</span>
              <i class="fa-solid fa-arrow-right text-[10px]"></i>
            </a>
            <button type="button" data-fav-modal-close aria-label="Yopish"
                    class="w-9 h-9 rounded-full bg-[#FBF7F0] hover:bg-slate-100 border border-[#EADFCD] text-slate-600 flex items-center justify-center cursor-pointer">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>
        <div id="bogbonFavoritesModalBody" class="flex-1 overflow-y-auto p-4 sm:p-5 custom-scroll"></div>
      </div>
    `;

    modal.addEventListener('click', (e) => {
      if (e.target === modal || e.target.closest('[data-fav-modal-close]')) {
        closeFavoritesModal();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
        closeFavoritesModal();
      }
    });

    document.body.appendChild(modal);
    return modal;
  }

  function openFavoritesModal() {
    const modal = ensureModalElement();
    const body = document.getElementById('bogbonFavoritesModalBody');
    renderFavoritesInto(body);
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    BogbonFavorites.sync(false).catch(() => {});
  }

  function closeFavoritesModal() {
    const modal = document.getElementById('bogbonFavoritesModal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  const BogbonFavorites = {
    getAll() {
      return readLocal();
    },

    count() {
      return readLocal().length;
    },

    has(id) {
      const target = String(id ?? '').trim();
      if (!target) return false;
      return readLocal().some((x) => x.id === target);
    },

    async add(rawItem) {
      const item = normalizeItem(rawItem);
      if (!item) return { added: false, items: readLocal() };
      const current = readLocal();
      if (current.some((x) => x.id === item.id)) {
        return { added: false, items: current };
      }
      const next = writeLocal([...current, item], true);
      await enqueueRemoteSave(next);
      return { added: true, items: next };
    },

    async remove(id) {
      const target = String(id ?? '').trim();
      if (!target) return readLocal();
      const current = readLocal();
      const next = current.filter((x) => x.id !== target);
      if (next.length === current.length) return current;
      const saved = writeLocal(next, true);
      await enqueueRemoteSave(saved);
      return saved;
    },

    async toggle(rawItem) {
      const item = normalizeItem(rawItem);
      if (!item) return { added: false, items: readLocal() };
      if (this.has(item.id)) {
        const items = await this.remove(item.id);
        return { added: false, items };
      }
      return this.add(item);
    },

    async sync(force = false) {
      bindAuthListener();
      if (syncPromise) return syncPromise;
      if (!force && Date.now() - lastSyncAt < 4000) return readLocal();

      syncPromise = (async () => {
        try {
          const user = await getUser();
          if (!user?.id) return readLocal();

          const prevLocal = readLocal();
          const remoteRaw = await fetchRemoteFavorites(user.id);
          lastSyncAt = Date.now();

          if (!Array.isArray(remoteRaw)) {
            syncedUserId = user.id;
            return prevLocal;
          }

          if (remoteRaw.length > 0) {
            remoteMode = typeof remoteRaw[0] === 'object' && remoteRaw[0] !== null ? 'objects' : 'ids';
          }

          const remoteItems = dedupeItems(remoteRaw);
          const latestLocal = dedupeItems(readLocal());
          const isFirstSyncForUser = syncedUserId !== user.id;
          syncedUserId = user.id;

          let merged = remoteItems;
          let shouldPushBack = false;

          if (isFirstSyncForUser && prevLocal.length > 0) {
            merged = dedupeItems([...remoteItems, ...latestLocal]);
            const locallyRemoved = new Set(prevLocal.map((x) => x.id).filter((id) => !latestLocal.some((x) => x.id === id)));
            if (locallyRemoved.size) merged = merged.filter((x) => !locallyRemoved.has(x.id));
            const remoteIdSet = new Set(remoteItems.map((x) => x.id));
            shouldPushBack = latestLocal.some((x) => !remoteIdSet.has(x.id)) || [...locallyRemoved].some((id) => remoteIdSet.has(id));
          } else if (JSON.stringify(latestLocal) !== JSON.stringify(prevLocal)) {
            merged = latestLocal;
            shouldPushBack = true;
          }

          const changed = JSON.stringify(latestLocal) !== JSON.stringify(merged);
          if (changed) writeLocal(merged, true);
          if (shouldPushBack) await pushToSupabase(user.id, merged);
          return merged;
        } finally {
          syncPromise = null;
        }
      })();

      return syncPromise;
    },

    clearLocal() {
      syncedUserId = null;
      lastSyncAt = 0;
      remoteMode = null;
      try {
        localStorage.removeItem(FAVORITES_KEY);
        LEGACY_KEYS.forEach((k) => localStorage.removeItem(k));
      } catch (_) {}
      emitChanged([]);
    },

    updateHeartButtons,
    openModal: openFavoritesModal,
    closeModal: closeFavoritesModal
  };

  window.BogbonFavorites = BogbonFavorites;

  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-fav-btn]');
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();

    const id = String(button.getAttribute('data-fav-btn') || '').trim();
    const product = findGlobalProductById(id);
    if (!product) {
      if (typeof window.showToast === 'function') window.showToast('Mahsulot topilmadi. Katalogni yangilang.');
      return;
    }

    BogbonFavorites.toggle(product).then((result) => {
      updateHeartButtons(result.items);
      if (typeof window.showToast === 'function') {
        window.showToast(result.added ? 'Mahsulot sevimlilarga qo‘shildi' : 'Sevimlilardan olib tashlandi');
      }
    }).catch((error) => {
      console.error('[BogbonFavorites] toggle xatosi:', error);
      if (typeof window.showToast === 'function') window.showToast('Sevimlilarni saqlashda xatolik yuz berdi.');
    });
  }, true);

  function renderAllFavoritesContainers() {
    const dashEl = document.getElementById('dashFavoritesList');
    if (dashEl) renderFavoritesInto(dashEl);

    const modalEl = document.getElementById('bogbonFavoritesModal');
    const modalBody = document.getElementById('bogbonFavoritesModalBody');
    if (modalEl && !modalEl.classList.contains('hidden') && modalBody) {
      renderFavoritesInto(modalBody);
    }

    updateHeartButtons();
  }

  window.renderDashFavorites = async function (opts = {}) {
    if (!opts.skipSync) {
      await BogbonFavorites.sync(false).catch(() => {});
    }
    renderAllFavoritesContainers();
  };

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-tab="favorites"], [href="#favorites"], #navFavorites');
    if (trigger) setTimeout(() => window.renderDashFavorites(), 50);
  });

  window.addEventListener('storage', (e) => {
    if (e.key === FAVORITES_KEY || LEGACY_KEYS.includes(e.key)) {
      renderAllFavoritesContainers();
    }
  });

  window.addEventListener('bogbon:favorites-changed', renderAllFavoritesContainers);

  document.addEventListener('DOMContentLoaded', () => {
    bindAuthListener();
    renderAllFavoritesContainers();
    BogbonFavorites.sync(false).catch(() => {});
  });
})();
