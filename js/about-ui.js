// Bog'Bon Agromarket — "Biz haqimizda", Video va UI animatsiyalari (js/about-ui.js)

window.playAboutYoutubeVideo = function () {
    const box = document.getElementById('aboutVideoContainer');
    if (!box || box.dataset.playing === '1') return;
    box.dataset.playing = '1';
    box.classList.remove('cursor-pointer');
    box.innerHTML = `
        <iframe
            class="w-full h-full border-0"
            src="https://www.youtube.com/embed/Jy9BrseE8y0?autoplay=1&rel=0&modestbranding=1"
            title="Bog‘Bon Agromarket video"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowfullscreen>
        </iframe>
    `;
};

const ABOUT_SCHEME_STEPS = [
    {
        badge: "1-bosqich • Diagnostika va reja",
        text: "Tuproq va o‘simlik holati AI Agronom hamda mutaxassislarimiz tomonidan tahlil qilinadi.",
        num: "01 / 03"
    },
    {
        badge: "2-bosqich • Sertifikatlangan ta'minot",
        text: "Ekin turiga mos elita urug‘, xelatli o‘g‘it, original himoya vositasi va tomchilatib sug‘orish tanlanadi.",
        num: "02 / 03"
    },
    {
        badge: "3-bosqich • Barqaror va tejamkor natija",
        text: "Suv va o‘g‘it sarfi optimallashadi, hosildorlik va mahsulot sifati sezilarli oshadi.",
        num: "03 / 03"
    }
];

let currentSchemeStep = 0;

window.selectAboutStep = function (idx) {
    currentSchemeStep = idx;
    const detailBox = document.getElementById('schemeStepDetail');
    const stepData = ABOUT_SCHEME_STEPS[idx];

    for (let i = 0; i < 3; i++) {
        const node = document.getElementById('schemeNode' + i);
        if (!node) continue;
        const iconBox = node.querySelector('div');
        const titleSpan = node.querySelectorAll('span')[0];

        if (i === idx) {
            iconBox.className = 'w-12 h-12 rounded-2xl bg-[#FF6800] text-white flex items-center justify-center text-lg shadow-md scheme-node-active transition-transform group-hover:scale-105';
            titleSpan.className = 'mt-2 text-[11px] sm:text-xs font-extrabold text-[#402022]';
        } else {
            iconBox.className = 'w-12 h-12 rounded-2xl bg-white text-[#FF6800] border-2 border-[#FF8F29] flex items-center justify-center text-lg shadow-sm transition-transform group-hover:scale-105';
            titleSpan.className = 'mt-2 text-[11px] sm:text-xs font-extrabold text-slate-700';
        }
    }

    if (detailBox && stepData) {
        detailBox.classList.remove('about-tab-animate');
        void detailBox.offsetWidth;
        detailBox.classList.add('about-tab-animate');
        detailBox.innerHTML = `
            <div class="space-y-0.5">
                <span class="text-[10px] font-extrabold uppercase tracking-wider text-[#FF6800]">${stepData.badge}</span>
                <p class="text-xs sm:text-sm font-bold text-[#402022]">${stepData.text}</p>
            </div>
            <span class="shrink-0 px-2.5 py-1 rounded-full bg-[#FFF1E3] text-[#FF6800] text-[11px] font-black">${stepData.num}</span>
        `;
    }
};

const ABOUT_DIRECTIONS = {
    fertilizers: {
        title: "Mineral va suspenziyali o‘g‘itlar",
        desc: "O‘simliklarni barcha kerakli mikro va makroelementlar bilan ta’minlaydigan, ildiz tizimini mustahkamlaydigan va har bir o‘sish fazasida hosildorlikni oshiradigan mineral o‘g‘itlar hamda xelatli ozuqaviy suspenziyalar.",
        image: "images/mineral-ugitlar.jpg",
        fallback: "https://images.pexels.com/photos/4503273/pexels-photo-4503273.jpeg?auto=compress&cs=tinysrgb&w=900",
        catalogKey: "fertilizers",
        advantages: ["Tuproq unumdorligini oshirish", "Elementlarning tez o‘zlashtirilishi", "O‘simlik immunitetini mustahkamlash", "Issiqxona, tomorqa va katta maydonlar uchun mos"]
    },
    chemicals: {
        title: "Kimyoviy himoya vositalari",
        desc: "Zamonaviy o‘simliklarni himoya qilish vositalari — insektitsidlar, fungitsidlar va gerbitsidlar kasalliklarning oldini oladi, zararkunandalarga qarshi samarali kurashadi va ekinlarni barcha bosqichlarda himoya qiladi.",
        image: "images/kimyoviy-vositalar.jpg",
        fallback: "https://images.pexels.com/photos/2132250/pexels-photo-2132250.jpeg?auto=compress&cs=tinysrgb&w=900",
        catalogKey: "chem",
        advantages: ["Uzoq muddatli ishonchli himoya", "Tezkor va aniq ta’sir kuchi", "Zararlanish xavfini minimallashtirish", "Sertifikatlangan original preparatlar"]
    },
    irrigation: {
        title: "Tomchilatib sug‘orish tizimlari",
        desc: "Har qanday iqlim sharoitida tejamkor suv sarfini, namlikning bir tekis taqsimlanishini va barqaror hosil o‘sishini ta’minlaydigan tomchilatib va purkagichli sug‘orish tizimlari, layflat shlanglar hamda butlovchi qismlar.",
        image: "images/tomchilatib-sugorish.png",
        fallback: "https://images.pexels.com/photos/7728082/pexels-photo-7728082.jpeg?auto=compress&cs=tinysrgb&w=900",
        catalogKey: "irrigation",
        advantages: ["Tejamkor suv va o‘g‘it taqsimoti", "Teng taqsimlangan namlik va fertigasya", "Hosil sifati va hajmini oshirish", "Issiqxona va ochiq dalalar uchun mos"]
    },
    seeds: {
        title: "Yuqori hosildor elita urug‘lar",
        desc: "Sabzavot, poliz va dala ekinlari, jumladan iqlimga chidamli sara bug‘doy (Timiryazevka 150, Graf, Alekseyvich, Yelanchik) navlarining sinovdan o‘tgan, yuqori unuvchanlikka ega sertifikatlangan urug‘lari.",
        image: "https://images.pexels.com/photos/265216/pexels-photo-265216.jpeg?auto=compress&cs=tinysrgb&w=900",
        fallback: "https://images.pexels.com/photos/265216/pexels-photo-265216.jpeg?auto=compress&cs=tinysrgb&w=900",
        catalogKey: "seeds",
        advantages: ["Niholning yuqori unib chiqish darajasi", "Navning tozaligi va kafolatlangan sifat", "Kasallik va stressga chidamlilik", "Mahalliy iqlimda barqaror yuqori hosil"]
    },
    flowers: {
        title: "Bog‘bon gullari va ko‘chatlar",
        desc: "Manzarali xona gullari, ko‘chatlar hamda ularning sog‘lom rivojlanishi uchun maxsus tayyorlangan torf substratlari (Agrobalt, Mikskaar, BioMaster) va ozuqaviy gul o‘g‘itlari assortimenti.",
        image: "https://images.pexels.com/photos/4505161/pexels-photo-4505161.jpeg?auto=compress&cs=tinysrgb&w=900",
        fallback: "https://images.pexels.com/photos/4505161/pexels-photo-4505161.jpeg?auto=compress&cs=tinysrgb&w=900",
        catalogKey: "flowers",
        advantages: ["Har bir gul turi uchun maxsus tuproq", "Ildiz nafas olishini yaxshilovchi tarkib", "Sog‘lom ko‘chat va uzoq gullash", "Ulgurji va chakana qulay qadoqlar"]
    },
    tools: {
        title: "Bog‘dorchilik asbob-uskunalari",
        desc: "Bog‘ va dala ishlari hamda professional agronom va ustalar uchun qulay, mustahkam va kundalik foydalanishga mo‘ljallangan sekatorlar, payvandlash pichoqlari, purkagichlar va issiqxona jihozlari.",
        image: "https://images.pexels.com/photos/1301856/pexels-photo-1301856.jpeg?auto=compress&cs=tinysrgb&w=900",
        fallback: "https://images.pexels.com/photos/1301856/pexels-photo-1301856.jpeg?auto=compress&cs=tinysrgb&w=900",
        catalogKey: "agrogoods",
        advantages: ["Mustahkam va bardoshli materiallar", "Ustalar, bog‘bonlar va fermerlar uchun mos", "Ishlatishga qulay va yengil ergonomika", "Uzoq muddat xizmat qiladigan sifat"]
    }
};

window.renderAboutDirection = function (key) {
    const display = document.getElementById('aboutDirectionDisplay');
    const item = ABOUT_DIRECTIONS[key];
    if (!display || !item) return;

    display.classList.remove('about-tab-animate');
    void display.offsetWidth;
    display.classList.add('about-tab-animate');

    display.innerHTML = `
        <div class="lg:col-span-5">
            <div class="h-56 sm:h-64 rounded-2xl overflow-hidden border border-[#EADFCD] shadow-sm bg-[#FBF7F0]">
                <img src="${item.image}" loading="lazy" onerror="this.onerror=null;this.src='${item.fallback}'" alt="${item.title}" class="w-full h-full object-cover ken-burns-img">
            </div>
        </div>
        <div class="lg:col-span-7 space-y-3.5">
            <h4 class="text-xl sm:text-2xl font-extrabold text-[#402022]">${item.title}</h4>
            <p class="text-xs sm:text-sm text-slate-600 leading-relaxed">${item.desc}</p>
            <div>
                <span class="block text-[11px] font-extrabold uppercase tracking-wider text-[#FF6800] mb-2">Afzalliklari:</span>
                <ul class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    ${item.advantages.map(adv => `
                        <li class="flex items-start gap-2 text-xs font-bold text-slate-800 bg-[#FBF7F0] px-3 py-2 rounded-xl border border-[#EADFCD]/70">
                            <i class="fa-solid fa-check text-[#FF6800] mt-0.5"></i>
                            <span>${adv}</span>
                        </li>
                    `).join('')}
                </ul>
            </div>
            <div class="pt-1">
                <button type="button" onclick="switchMainView('${item.catalogKey}')" class="spring-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FF6800] hover:bg-[#FF8F29] text-white text-xs font-extrabold shadow-sm transition">
                    <span>Katalogda ko‘rish</span>
                    <i class="fa-solid fa-arrow-right"></i>
                </button>
            </div>
        </div>
    `;
};

document.addEventListener('DOMContentLoaded', () => {
    let lastScrollY = window.scrollY;
    const mainHeader = document.getElementById('mainHeader');
    if (mainHeader) {
        window.addEventListener('scroll', () => {
            const currentScrollY = window.scrollY;
            if (currentScrollY > lastScrollY && currentScrollY > 90) {
                mainHeader.classList.add('header-hidden');
            } else if (currentScrollY < lastScrollY) {
                mainHeader.classList.remove('header-hidden');
            }
            lastScrollY = currentScrollY <= 0 ? 0 : currentScrollY;
        }, { passive: true });
    }

    setInterval(() => {
        selectAboutStep((currentSchemeStep + 1) % 3);
    }, 4200);

    const dirButtons = document.querySelectorAll('.about-dir-btn');
    dirButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            dirButtons.forEach(b => {
                b.className = 'about-dir-btn spring-btn px-4 py-2.5 rounded-full text-xs font-extrabold flex items-center gap-2 transition bg-[#FBF7F0] hover:bg-[#FFF1E3] text-[#402022] border border-[#EADFCD]';
                const icon = b.querySelector('i');
                if (icon) icon.classList.add('text-[#FF6800]');
            });
            btn.className = 'about-dir-btn spring-btn px-4 py-2.5 rounded-full text-xs font-extrabold flex items-center gap-2 transition bg-[#FF6800] text-white shadow-sm';
            const activeIcon = btn.querySelector('i');
            if (activeIcon) activeIcon.classList.remove('text-[#FF6800]');
            renderAboutDirection(btn.dataset.dir);
        });
    });
    renderAboutDirection('fertilizers');

    const heroWrapper = document.getElementById('heroSlidesWrapper');
    if (heroWrapper) {
        const applyHeroZoom = () => {
            heroWrapper.querySelectorAll('img, div[style*="background-image"]').forEach(el => {
                el.classList.add('ken-burns-img');
            });
        };
        applyHeroZoom();
        new MutationObserver(applyHeroZoom).observe(heroWrapper, { childList: true, subtree: true });
    }

    if (typeof window.switchMainView === 'function') {
        const origSwitch = window.switchMainView;
        window.switchMainView = function (view) {
            origSwitch(view);
            const homeEl = document.getElementById('homeStageView');
            const catEl = document.getElementById('catalogStageView');
            if (homeEl && catEl) {
                if (view === 'home') {
                    homeEl.classList.add('is-visible');
                    homeEl.classList.remove('hidden');
                    catEl.classList.remove('is-visible');
                    catEl.classList.add('hidden');
                } else {
                    homeEl.classList.remove('is-visible');
                    homeEl.classList.add('hidden');
                    catEl.classList.add('is-visible');
                    catEl.classList.remove('hidden');
                }
            }
            window.scrollTo({ top: 0, behavior: 'instant' });
        };
    }

    document.body.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        const txt = btn.textContent.toLowerCase();
        if ((txt.includes('savatga') || txt.includes('в корзину') || txt.includes('add to cart')) && !btn.onclick?.toString().includes('addAiRecommendedToCart')) {
            const origHTML = btn.innerHTML;
            btn.classList.add('btn-morphed-ok');
            btn.innerHTML = '<i class="fa-solid fa-check"></i> Qo‘shildi';
            setTimeout(() => {
                btn.classList.remove('btn-morphed-ok');
                btn.innerHTML = origHTML;
            }, 1200);
        }
    });
});
