// =========================================================================
// O'ZBEKISTON QISHLOQ XO'JALIGI YANGILIKLARI (AGRO-FILTR BILAN — js/news.js)
// =========================================================================
let cachedAgroNews = [];
let isNewsLoading = false;

// Faqat qishloq xo'jaligiga oid kalit so'zlar (kirill va lotin alifbosida)
const AGRO_KEYWORDS = [
    'qishloq xo‘jaligi', 'qishloq xo\'jaligi', 'қишлоқ хўжалиги',
    'fermer', 'фермер', 'dehqon', 'деҳқон', 'agrar', 'аграр',
    'agrosanoat', 'агросаноат', 'hosil', 'ҳосил', 'g‘alla', 'ғалла',
    'bug‘doy', 'буғдой', 'paxta', 'пахта', 'chigit', 'чигит',
    'sug‘orish', 'суғориш', 'tomchilatib', 'томчилатиб', 'suv tejovchi',
    'o‘g‘it', 'ўғит', 'mineral', 'минерал', 'urug‘', 'уруғ',
    'bog‘dorchilik', 'боғдорчилик', 'issiqxona', 'иссиқхона',
    'chorvachilik', 'чорвачилик', 'sabzavot', 'сабзавот', 'meva', 'мева',
    'uzum', 'узум', 'kartoshka', 'картошка', 'klaster', 'кластер',
    'tuproq', 'тупроқ', 'melioratsiya', 'мелиорация', 'zararkunanda'
];

// Mavzuga mos 6 ta turli xil agro-rasmlar (bir xil rasm takrorlanmasligi uchun)
const AGRO_IMAGES_POOL = [
    "https://images.pexels.com/photos/2132250/pexels-photo-2132250.jpeg?auto=compress&cs=tinysrgb&w=600",
    "https://images.pexels.com/photos/326082/pexels-photo-326082.jpeg?auto=compress&cs=tinysrgb&w=600",
    "https://images.pexels.com/photos/2886937/pexels-photo-2886937.jpeg?auto=compress&cs=tinysrgb&w=600",
    "https://images.pexels.com/photos/1483880/pexels-photo-1483880.jpeg?auto=compress&cs=tinysrgb&w=600",
    "https://images.pexels.com/photos/2255935/pexels-photo-2255935.jpeg?auto=compress&cs=tinysrgb&w=600",
    "https://images.pexels.com/photos/1112080/pexels-photo-1112080.jpeg?auto=compress&cs=tinysrgb&w=600"
];

const FALLBACK_AGRO_NEWS = [
    {
        title: "Suv tejovchi texnologiyalarni joriy etgan fermerlarga subsidiya va imtiyozli kreditlar ajratilmoqda",
        link: "https://www.agro.uz",
        pubDate: "2026-12-11",
        description: "Tomchilatib va yomg‘irlatib sug‘orish tizimlarini o‘rnatgan xo‘jaliklarga har bir gektar uchun davlat byudjetidan subsidiyalar beriladi.",
        image: AGRO_IMAGES_POOL[0],
        source: "Agro.uz"
    },
    {
        title: "Kuzgi elita bug‘doy navlarini mineral o‘g‘itlar bilan oziqlantirish bo‘yicha agrotexnik tavsiyalar",
        link: "https://t.me/bogbon_agromarket",
        pubDate: "2026-12-10",
        description: "Timiryazevka 150, Alekseyvich va Graf navlarida ildiz tizimini mustahkamlash uchun fosforli va mikroelementli o‘g‘itlash me'yorlari.",
        image: AGRO_IMAGES_POOL[1],
        source: "Bog‘Bon Agromarket"
    },
    {
        title: "Issiqxona ekinlarini zamburug‘li kasalliklar va zararkunandalardan himoya qilish sxemasi",
        link: "https://t.me/bogbon_agromarket",
        pubDate: "2026-12-09",
        description: "Pomidor va bodring yetishtirishda oqqanot, shira hamda un-shudringga qarshi zamonaviy preparatlarni qo‘llash tartibi.",
        image: AGRO_IMAGES_POOL[2],
        source: "Agro-Ilm"
    },
    {
        title: "Bog‘dorchilik va uzumchilik xo‘jaliklarida qishki agrotexnik tadbirlarni o‘tkazish tartibi",
        link: "https://www.agro.uz",
        pubDate: "2026-12-08",
        description: "Mevali daraxtlar va tokzorlarni shakl berib kesish, zararkunandalarga qarshi qishki ishlov berish va tuproq namligini saqlash.",
        image: AGRO_IMAGES_POOL[3],
        source: "Agro.uz"
    },
    {
        title: "Elita sabzavot urug‘larini tanlash va ko‘chat yetishtirishda torf substratlarining ahamiyati",
        link: "https://t.me/bogbon_agromarket",
        pubDate: "2026-12-07",
        description: "Ertagi karam, pomidor va bulg‘or qalampiri ko‘chatlarini sog‘lom o‘stirish uchun professional substrat va biostimulyatorlar.",
        image: AGRO_IMAGES_POOL[4],
        source: "Bog‘Bon Agromarket"
    },
    {
        title: "O‘zbekistonda mineral o‘g‘itlar zaxirasini shakllantirish va fermerlarga yetkazib berish tizimi",
        link: "https://www.agro.uz",
        pubDate: "2026-12-06",
        description: "Azotli, fosforli va kaliyli mineral o‘g‘itlarni agroklaster va fermer xo‘jaliklariga o‘z vaqtida yetkazib berish choralari.",
        image: AGRO_IMAGES_POOL[5],
        source: "Agrosanoat"
    }
];

function isStrictlyAgroNews(title, desc) {
    const text = `${title || ''} ${desc || ''}`.toLowerCase();
    return AGRO_KEYWORDS.some(kw => text.includes(kw));
}

async function fetchRssViaJson(rssUrl, sourceName) {
    try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        const res = await fetch(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(rssUrl)}`, {
            signal: controller.signal
        });
        clearTimeout(timer);
        if (!res.ok) return [];
        const data = await res.json();
        if (data.status !== 'ok' || !Array.isArray(data.items)) return [];

        return data.items
            .map((item, idx) => {
                const cleanDesc = (item.description || '').replace(/<[^>]*>?/gm, '').trim();
                const rawImg = item.thumbnail || (item.enclosure && item.enclosure.link) || '';
                return {
                    title: item.title || '',
                    link: item.link || '#',
                    pubDate: (item.pubDate || '').split(' ')[0],
                    description: cleanDesc.slice(0, 160),
                    image: rawImg || AGRO_IMAGES_POOL[idx % AGRO_IMAGES_POOL.length],
                    source: sourceName
                };
            })
            .filter(item => item.title && isStrictlyAgroNews(item.title, item.description));
    } catch (_) {
        return [];
    }
}

function renderAgroNewsGrid(list) {
    const grid = document.getElementById('agroNewsGrid');
    if (!grid) return;

    grid.innerHTML = list.map((item, idx) => `
        <article class="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm hover:shadow-md transition flex flex-col justify-between">
            <div>
                <div class="relative h-40 bg-slate-100 overflow-hidden">
                    <img src="${item.image}" alt="${item.title}" loading="lazy"
                         onerror="this.src='${AGRO_IMAGES_POOL[idx % AGRO_IMAGES_POOL.length]}'"
                         class="w-full h-full object-cover">
                    <span class="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-[#FF6800] text-white text-[10px] font-extrabold">${item.source}</span>
                </div>
                <div class="p-4 space-y-2">
                    <span class="text-[11px] font-bold text-slate-400">${item.pubDate}</span>
                    <h4 class="font-extrabold text-sm text-slate-900 leading-snug line-clamp-2">${item.title}</h4>
                    <p class="text-xs text-slate-600 line-clamp-3">${item.description}</p>
                </div>
            </div>
            <div class="px-4 pb-4 pt-2 flex items-center justify-between border-t border-slate-100">
                <button type="button" onclick="openNewsDetailByIndex(${idx})" class="text-xs font-extrabold text-[#FF6800] hover:underline">Batafsil o‘qish →</button>
                <a href="${item.link}" target="_blank" rel="noopener" class="text-[11px] font-bold text-slate-400 hover:text-slate-700"><i class="fa-solid fa-arrow-up-right-from-square"></i></a>
            </div>
        </article>
    `).join('');
}

async function loadAgroNews(force = false) {
    if (isNewsLoading) return;
    if (!force && cachedAgroNews.length > 0) {
        renderAgroNewsGrid(cachedAgroNews);
        return;
    }

    isNewsLoading = true;
    const badge = document.getElementById('newsUpdatedBadge');
    if (badge) badge.innerHTML = `<i class="fa-solid fa-spinner fa-spin text-[#FF6800]"></i> Yuklanmoqda...`;

    const feeds = [
        { url: 'https://kun.uz/news/rss', name: 'Kun.uz • Agro' },
        { url: 'https://daryo.uz/feed/', name: 'Daryo.uz • Agro' },
        { url: 'https://www.gazeta.uz/oz/rss/', name: 'Gazeta.uz • Agro' }
    ];

    const results = await Promise.all(feeds.map(f => fetchRssViaJson(f.url, f.name)));
    const filteredLive = results.flat();

    // Jonli agro-xabarlar kam chiqsa, pastidan dolzarb agro-tavsiyalarni to'ldirib qo'yamiz
    const merged = [...filteredLive];
    for (const fb of FALLBACK_AGRO_NEWS) {
        if (merged.length >= 6) break;
        if (!merged.some(m => m.title === fb.title)) {
            merged.push(fb);
        }
    }

    cachedAgroNews = merged.slice(0, 9);
    renderAgroNewsGrid(cachedAgroNews);

    if (badge) {
        badge.innerHTML = `<i class="fa-solid fa-circle text-[7px] text-emerald-500"></i> ${filteredLive.length > 0 ? 'Jonli Agro' : 'Yangilandi'}`;
    }
    isNewsLoading = false;
}

function openNewsListModal(e) {
    if (e) e.preventDefault();
    const modal = document.getElementById('newsListModal');
    if (modal) modal.classList.remove('hidden');
    loadAgroNews(false);
}

function closeNewsListModal() {
    const modal = document.getElementById('newsListModal');
    if (modal) modal.classList.add('hidden');
}

function openNewsDetailByIndex(idx) {
    const item = cachedAgroNews[idx] || FALLBACK_AGRO_NEWS[0];
    const modal = document.getElementById('newsDetailModal');
    const box = document.getElementById('newsDetailContent');
    if (!modal || !box) return;

    box.innerHTML = `
        <div class="relative h-52 bg-slate-900">
            <img src="${item.image}" class="w-full h-full object-cover opacity-85" alt="${item.title}">
            <button type="button" onclick="closeNewsModal()" class="absolute top-3 right-3 w-9 h-9 rounded-xl bg-black/60 text-white flex items-center justify-center"><i class="fa-solid fa-xmark"></i></button>
            <span class="absolute bottom-3 left-4 px-3 py-1 rounded-lg bg-[#FF6800] text-white text-xs font-extrabold">${item.source} • ${item.pubDate}</span>
        </div>
        <div class="p-6 space-y-4">
            <h3 class="text-lg font-extrabold text-slate-900 leading-snug">${item.title}</h3>
            <p class="text-xs sm:text-sm text-slate-600 leading-relaxed">${item.description}</p>
            <div class="flex justify-end gap-2 pt-2">
                <button type="button" onclick="closeNewsModal()" class="px-4 py-2 rounded-xl bg-slate-100 text-xs font-extrabold text-slate-700">Yopish</button>
                <a href="${item.link}" target="_blank" rel="noopener" class="px-4 py-2 rounded-xl bg-[#FF6800] text-white text-xs font-extrabold">Asl manbada o‘qish</a>
            </div>
        </div>
    `;
    modal.classList.remove('hidden');
}

function closeNewsModal() {
    const modal = document.getElementById('newsDetailModal');
    if (modal) modal.classList.add('hidden');
}
