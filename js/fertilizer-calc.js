/**
- BOG'BON AGROMARKET - ILMIY AGROKIMYOVIY O'G'IT KALKULYATORI (js/fertilizer-calc.js)
- Kitobdagi 58 xil o'g'it bazasi (N, P, K, Kompleks, Mikro) + Sof va Fizik o'g'it nisbatlari
- + 5 darajali tuproq ta'minlanganlik koeffitsiyentlari (N, P, K alohida) + O'g'itlash jadvali
 */
(function () {
  function injectModalAndHeroStyles() {
    if (document.getElementById("bogbon-fert-modal-css")) return;
    const style = document.createElement("style");
    style.id = "bogbon-fert-modal-css";
    style.textContent = `
      .fc-modal-backdrop {
        position: fixed;
        inset: 0;
        z-index: 9999;
        background: rgba(64, 32, 34, 0.62);
        backdrop-filter: blur(6px);
        display: none;
        align-items: center;
        justify-content: center;
        padding: 14px;
        overflow-y: auto;
      }
      .fc-modal-backdrop.open { display: flex; }

      .fc-modal-window {
        width: 100%;
        max-width: 1360px;
        max-height: 94vh;
        overflow-y: auto;
        background: #ffffff;
        border-radius: 24px;
        box-shadow: 0 25px 60px -15px rgba(0, 0, 0, 0.38);
        border: 1px solid #EADFCD;
        font-family: 'Montserrat', system-ui, -apple-system, sans-serif;
        color: #402022;
        animation: fcModalPop 0.22s ease-out;
      }
      @keyframes fcModalPop {
        from { opacity: 0; transform: scale(0.96) translateY(10px); }
        to   { opacity: 1; transform: scale(1) translateY(0); }
      }

      .fc-modal-topbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 13px 22px;
        background: #fffaf5;
        border-bottom: 1px solid #EADFCD;
        position: sticky;
        top: 0;
        z-index: 20;
      }
      .fc-topbar-left { display: flex; align-items: center; gap: 12px; }
      .fc-topbar-icon {
        width: 40px; height: 40px; border-radius: 12px;
        background: #FF6800;
        color: #ffffff; display: flex; align-items: center; justify-content: center; font-size: 18px;
      }
      .fc-topbar-kicker { font-size: 10.5px; font-weight: 800; letter-spacing: 0.06em; color: #C24E00; text-transform: uppercase; }
      .fc-topbar-title { font-size: 17px; font-weight: 800; color: #402022; margin: 0; }
      .fc-topbar-actions { display: flex; align-items: center; gap: 8px; }
      .fc-close-pill {
        background: #ffffff; border: 1px solid #EADFCD; color: #5A3E3F;
        padding: 7px 14px; border-radius: 10px; font-size: 12.5px; font-weight: 700;
        cursor: pointer; display: flex; align-items: center; gap: 6px;
      }
      .fc-close-pill:hover { background: #F6EFE3; }
      .fc-close-x {
        width: 34px; height: 34px; border-radius: 10px; border: 1px solid #EADFCD;
        background: #ffffff; color: #5A3E3F; font-size: 15px; font-weight: 700;
        cursor: pointer; display: flex; align-items: center; justify-content: center;
      }
      .fc-close-x:hover { background: #fee2e2; color: #b91c1c; border-color: #fecaca; }
      .fc-back-to-input {
        display: inline-flex; align-items: center; gap: 7px; margin-bottom: 10px;
        padding: 8px 12px; border: 1px solid #EADFCD; border-radius: 999px;
        background: #FBF7F0; color: #402022; font-size: 12px; font-weight: 800;
        cursor: pointer; touch-action: manipulation;
      }
      .fc-back-to-input:hover { background: #F2E9DB; }

      .fc-hero-stage {
        position: relative;
        background-image:
          linear-gradient(90deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.93) 47%, rgba(255,255,255,0.35) 73%, rgba(255,255,255,0.05) 100%),
          url('/images/fertilizer-hero.webp');
        background-color: #FFF1DE;
        background-size: cover;
        background-position: right center;
        padding: 20px 24px;
      }
      @media (max-width: 980px) {
        .fc-hero-stage {
          background-image:
            linear-gradient(180deg, rgba(255,255,255,0.96) 0%, rgba(255,255,255,0.92) 100%),
            url('/images/fertilizer-hero.webp');
        }
      }

      .fc-stage-grid {
        display: grid;
        grid-template-columns: 46% 54%;
        gap: 18px;
        align-items: start;
      }
      @media (max-width: 1040px) {
        .fc-stage-grid { grid-template-columns: 1fr; }
      }

      .fc-badge-chip {
        display: inline-flex; align-items: center; gap: 6px;
        background: #FBF7F0; color: #C24E00; border: 1px solid #EADFCD;
        padding: 4px 12px; border-radius: 999px; font-size: 11.5px; font-weight: 800; margin-bottom: 6px;
      }
      .fc-main-heading { font-size: 25px; line-height: 1.15; font-weight: 900; color: #402022; margin: 0 0 6px 0; }
      .fc-main-desc { font-size: 13px; color: #5A3E3F; margin: 0 0 14px 0; max-width: 540px; }

      .fc-form-card {
        background: rgba(255, 255, 255, 0.94);
        backdrop-filter: blur(10px);
        border: 1px solid #EADFCD;
        border-radius: 18px;
        padding: 16px;
        box-shadow: 0 12px 30px -8px rgba(64, 32, 34, 0.12);
      }
      .fc-f-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 10px; }
      .fc-f-grid-3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; margin-bottom: 10px; }
      @media (max-width: 600px) {
        .fc-f-grid-2, .fc-f-grid-3 { grid-template-columns: 1fr; }
      }
      .fc-field { display: flex; flex-direction: column; gap: 4px; }
      .fc-label { font-size: 11.5px; font-weight: 700; color: #402022; display: flex; align-items: center; gap: 5px; }
      .fc-label i { color: #C24E00; width: 14px; text-align: center; }

      .fc-supply-box {
        background: #FBF7F0;
        border: 1px dashed #EADFCD;
        border-radius: 12px;
        padding: 10px 10px 4px 10px;
        margin-bottom: 10px;
      }
      .fc-supply-title {
        font-size: 11px;
        font-weight: 800;
        color: #746767;
        margin-bottom: 7px;
        display: flex;
        align-items: center;
        gap: 6px;
        text-transform: uppercase;
      }

      .fc-input, .fc-select {
        width: 100%; padding: 8.5px 10px; border: 1.5px solid #EADFCD; border-radius: 10px;
        font-size: 12.5px; font-weight: 600; color: #402022; background: #ffffff;
        outline: none; box-sizing: border-box;
      }
      .fc-input:focus, .fc-select:focus { border-color: #FF6800; box-shadow: 0 0 0 3px rgba(255, 104, 0, 0.14); }

      .fc-btn-row { display: grid; grid-template-columns: 2fr 1fr; gap: 10px; margin-top: 6px; }
      .fc-btn-calc {
        background: #FF6800;
        color: #ffffff; border: none; border-radius: 11px; padding: 11px 16px;
        font-size: 14px; font-weight: 800; cursor: pointer;
        box-shadow: 0 6px 16px rgba(255, 104, 0, 0.28);
        display: flex; align-items: center; justify-content: center; gap: 8px;
      }
      .fc-btn-calc:hover { filter: brightness(1.05); }
      .fc-btn-clear {
        background: #ffffff; color: #5A3E3F; border: 1.5px solid #EADFCD; border-radius: 11px;
        padding: 11px 14px; font-size: 13px; font-weight: 700; cursor: pointer;
        display: flex; align-items: center; justify-content: center; gap: 6px;
      }

      .fc-result-card {
        background: rgba(255, 255, 255, 0.97);
        backdrop-filter: blur(12px);
        border: 1px solid #EADFCD;
        border-radius: 18px;
        padding: 16px;
        box-shadow: 0 15px 35px -10px rgba(64, 32, 34, 0.18);
      }
      .fc-tabs { display: flex; gap: 6px; background: #F6EFE3; padding: 4px; border-radius: 11px; margin-bottom: 12px; }
      .fc-tab {
        flex: 1; padding: 8px 10px; border: none; border-radius: 8px;
        background: transparent; color: #746767; font-size: 12px; font-weight: 700; cursor: pointer;
      }
      .fc-tab.active { background: #ffffff; color: #C24E00; box-shadow: 0 2px 6px rgba(64, 32, 34, 0.08); }

      .fc-npk-cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 12px; }
      .fc-npk-item { padding: 9px 11px; border-radius: 12px; border: 1px solid #EADFCD; }
      .fc-npk-item.n { background: #E3F4F6; border-top: 3px solid #004762; }
      .fc-npk-item.p { background: #FFF1E3; border-top: 3px solid #FF6800; }
      .fc-npk-item.k { background: #f5f3ff; border-top: 3px solid #50037F; }
      .fc-npk-lbl { font-size: 11px; font-weight: 700; color: #746767; }
      .fc-npk-val { font-size: 16px; font-weight: 900; margin-top: 2px; }
      .fc-npk-sub { font-size: 11px; color: #746767; font-weight: 600; }

      .fc-table {
        width: 100%; border-collapse: collapse; font-size: 11.8px; margin-bottom: 12px;
        border: 1px solid #EADFCD; border-radius: 10px; overflow: hidden;
      }
      .fc-table th {
        background: #FBF7F0; color: #5A3E3F; font-weight: 700; text-align: left;
        padding: 7px 8px; border-bottom: 1px solid #EADFCD;
      }
      .fc-table td { padding: 7px 8px; border-bottom: 1px solid #F6EFE3; vertical-align: middle; }
      .fc-bag-tag { background: #FBF7F0; color: #C24E00; padding: 3px 7px; border-radius: 6px; font-weight: 800; font-size: 11px; white-space: nowrap; }
      .fc-phys-pill {
        display: inline-block; background: #F6EFE3; color: #402022; border: 1px solid #EADFCD;
        padding: 1px 6px; border-radius: 5px; font-size: 10.5px; font-weight: 700; margin-top: 2px;
      }
      .fc-stage-pill {
        display: inline-block; background: #E3F4F6; color: #1d4ed8; border: 1px solid #B6E4E5;
        padding: 2px 7px; border-radius: 6px; font-size: 10.5px; font-weight: 700;
      }
      .fc-agro-note {
        background: #FBF7F0; border: 1px solid #EADFCD; color: #402022;
        padding: 8px 11px; border-radius: 10px; font-size: 12px; margin-bottom: 10px;
      }
      .fc-warn-note {
        background: #fef2f2; border: 1px solid #fecaca; color: #b91c1c;
        padding: 8px 11px; border-radius: 10px; font-size: 12px; margin-bottom: 10px;
      }
      .fc-actions { display: grid; grid-template-columns: 1.3fr 1fr; gap: 8px; }
      .fc-btn-cart {
        background: #FF6800; color: #ffffff; border: none; border-radius: 10px;
        padding: 10px 14px; font-size: 13px; font-weight: 800; cursor: pointer;
        display: flex; align-items: center; justify-content: center; gap: 6px;
      }
      .fc-btn-tg {
        background: #004762; color: #ffffff; border: none; border-radius: 10px;
        padding: 10px 14px; font-size: 13px; font-weight: 700; cursor: pointer;
        display: flex; align-items: center; justify-content: center; gap: 6px;
      }

      .fc-bottom-trust {
        display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px;
        padding: 11px 24px; background: #ffffff; border-top: 1px solid #EADFCD;
        font-size: 12px; font-weight: 700; color: #C24E00;
      }
      @media (max-width: 768px) { .fc-bottom-trust { grid-template-columns: 1fr 1fr; } }
      .fc-trust-cell { display: flex; align-items: center; gap: 7px; }
    `;
    document.head.appendChild(style);
  }

  const CATEGORY_NAMES = {
    donli: "Donli ekinlar",
    dukkakli: "Dukkakli-don ekinlari",
    texnik: "Tolali va texnik ekinlar",
    ozuqa: "Ozuqabop ekinlar",
    sabzavot: "Kartoshka va sabzavotlar",
    poliz: "Poliz ekinlari",
    mevali: "Mevali bog'lar, tok va tut",
    rezavor: "Rezavor mevalar",
    yongoq: "Yong'oq mevalilar",
    subtropik: "Subtropik ekinlar",
    sitrus: "Sitrus mevalar"
  };

  // 5 darajali tuproq ta'minlanganlik koeffitsiyentlari (VMQ 510 tamoyili asosida)
  const SOIL_SUPPLY_LEVELS = {
    n: [
      { value: "1.20", label: "Juda kam (+20%)" },
      { value: "1.10", label: "Kam (+10%)" },
      { value: "1.00", label: "O‘rtacha (bazaviy)", default: true },
      { value: "0.85", label: "Yuqori (-15%)" },
      { value: "0.70", label: "Juda yuqori (-30%)" }
    ],
    p: [
      { value: "1.30", label: "Juda kam (+30%)" },
      { value: "1.15", label: "Kam (+15%)" },
      { value: "1.00", label: "O‘rtacha (bazaviy)", default: true },
      { value: "0.75", label: "Yuqori (-25%)" },
      { value: "0.40", label: "Juda yuqori (-60%)" }
    ],
    k: [
      { value: "1.30", label: "Juda kam (+30%)" },
      { value: "1.15", label: "Kam (+15%)" },
      { value: "1.00", label: "O‘rtacha (bazaviy)", default: true },
      { value: "0.70", label: "Yuqori (-30%)" },
      { value: "0.40", label: "Juda yuqori (-60%)" }
    ]
  };

  let state = {
    crops: [],
    factors: [],
    fertilizers: [],
    deficiencies: [],
    catalogProducts: [],
    lastResult: null,
    selectedFerts: { n: null, p: null, k: null, micro: null },
    supplyCoefs: { n: 1, p: 1, k: 1, nLabel: "O‘rtacha (bazaviy)", pLabel: "O‘rtacha (bazaviy)", kLabel: "O‘rtacha (bazaviy)" },
    selectedCropName: "",
    activeTab: "smeta",
    isLoaded: false
  };

  function round1(val) {
    return Math.round(Number(val || 0) * 10) / 10;
  }

  function getSupabase() {
    if (window.supabaseClient) return window.supabaseClient;
    if (window.sb) return window.sb;
    if (window.supabase && window.SUPABASE_URL && window.SUPABASE_ANON_KEY) {
      window.supabaseClient = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
      return window.supabaseClient;
    }
    return null;
  }

  function matchCatalogProduct(fertName) {
    const clean = fertName.split("(")[0].trim().toLowerCase();
    return state.catalogProducts.find(p => {
      const pName = (p.name || p.title || "").toLowerCase();
      return pName.includes(clean) || clean.includes(pName);
    }) || null;
  }

  // O'g'it tarkibidan sof va fizik nisbatni aniqlovchi yordamchi funksiya
  function resolveFertilizerMeta(fertObj, fallbackName) {
    let f = fertObj;
    if (!f && fallbackName) {
      const base = fallbackName.split("(")[0].trim().toLowerCase();
      f = state.fertilizers.find(x => (x.name_uz || "").toLowerCase().includes(base));
    }
    if (!f) return { pctLabel: "-", nPct: 0, pPct: 0, kPct: 0, shortName: fallbackName || "" };

    const shortName = f.name_uz;
    if (f.category === "micro") {
      return {
        pctLabel: `${f.micro_element || "Mikro"} ${f.micro_pct || 0}%`,
        nPct: 0, pPct: 0, kPct: 0,
        shortName
      };
    }
    if (f.category === "complex") {
      return {
        pctLabel: `NPK ${f.n_pct}-${f.p_pct}-${f.k_pct}%`,
        nPct: Number(f.n_pct || 0),
        pPct: Number(f.p_pct || 0),
        kPct: Number(f.k_pct || 0),
        shortName
      };
    }
    const maxPct = Math.max(Number(f.n_pct || 0), Number(f.p_pct || 0), Number(f.k_pct || 0));
    const elTag = f.n_pct > 0 ? "N" : (f.p_pct > 0 ? "P₂O₅" : "K₂O");
    return {
      pctLabel: `${maxPct}% ${elTag}`,
      nPct: Number(f.n_pct || 0),
      pPct: Number(f.p_pct || 0),
      kPct: Number(f.k_pct || 0),
      shortName
    };
  }

  function calcPhysicalFromPure(pureKg, pct) {
    if (!pureKg || pureKg <= 0 || !pct || pct <= 0) return 0;
    return Math.round(((pureKg * 100) / pct) * 10) / 10;
  }

  // Tuproq ta'minlanganlik koeffitsiyentlari va to'g'rilangan o'g'it foizlari asosida natijani qayta hisoblash
  function applySupplyAndPurityAdjustments(data, areaHa, nCoef, pCoef, kCoef) {
    if (!data || !data.pure_nutrients_kg_ha) return data;

    const adjN = round1(Number(data.pure_nutrients_kg_ha.N || 0) * nCoef);
    const adjP = round1(Number(data.pure_nutrients_kg_ha.P2O5 || 0) * pCoef);
    const adjK = round1(Number(data.pure_nutrients_kg_ha.K2O || 0) * kCoef);

    data.pure_nutrients_kg_ha = { N: adjN, P2O5: adjP, K2O: adjK };
    data.pure_nutrients_total_kg = {
      N: round1(adjN * areaHa),
      P2O5: round1(adjP * areaHa),
      K2O: round1(adjK * areaHa)
    };

    if (Array.isArray(data.application_schedule)) {
      data.application_schedule = data.application_schedule.map(st => ({
        ...st,
        pure_n_kg_ha: round1(Number(st.pure_n_kg_ha || 0) * nCoef),
        pure_p_kg_ha: round1(Number(st.pure_p_kg_ha || 0) * pCoef),
        pure_k_kg_ha: round1(Number(st.pure_k_kg_ha || 0) * kCoef)
      }));
    }

    const nMeta = resolveFertilizerMeta(state.selectedFerts.n);
    const pMeta = resolveFertilizerMeta(state.selectedFerts.p);
    const kMeta = resolveFertilizerMeta(state.selectedFerts.k);

    const pKgHa = pMeta.pPct > 0 ? calcPhysicalFromPure(adjP, pMeta.pPct) : 0;
    const bonusNFromP = pMeta.nPct > 0 ? round1((pKgHa * pMeta.nPct) / 100) : 0;
    const bonusKFromP = pMeta.kPct > 0 ? round1((pKgHa * pMeta.kPct) / 100) : 0;

    const remK = Math.max(0, round1(adjK - bonusKFromP));
    const kKgHa = kMeta.kPct > 0 ? calcPhysicalFromPure(remK, kMeta.kPct) : 0;
    const bonusNFromK = kMeta.nPct > 0 ? round1((kKgHa * kMeta.nPct) / 100) : 0;

    const totalDeductedN = round1(bonusNFromP + bonusNFromK);
    const remN = Math.max(0, round1(adjN - totalDeductedN));
    const nKgHa = nMeta.nPct > 0 ? calcPhysicalFromPure(remN, nMeta.nPct) : 0;

    if (Array.isArray(data.physical_fertilizers)) {
      const pId = state.selectedFerts.p ? String(state.selectedFerts.p.id) : null;
      const nId = state.selectedFerts.n ? String(state.selectedFerts.n.id) : null;
      const kId = state.selectedFerts.k ? String(state.selectedFerts.k.id) : null;

      data.physical_fertilizers = data.physical_fertilizers.map(item => {
        if (item.is_micro) return item;
        const fid = String(item.fert_id || item.id || "");
        const itemName = (item.name || "").toLowerCase();
        const pkg = Number(item.package_weight_kg || 50);

        const isP = (pId && fid === pId) || (pMeta.shortName && itemName.includes(pMeta.shortName.toLowerCase()));
        const isN = (nId && fid === nId) || (nMeta.shortName && itemName.includes(nMeta.shortName.toLowerCase()));
        const isK = (kId && fid === kId) || (kMeta.shortName && itemName.includes(kMeta.shortName.toLowerCase()));

        let newKgHa = item.kg_per_ha;
        let deductedN = Number(item.deducted_n_from_complex_kg_ha || 0);

        if (isP) {
          newKgHa = pKgHa;
        } else if (isN) {
          newKgHa = nKgHa;
          deductedN = totalDeductedN;
        } else if (isK) {
          newKgHa = kKgHa;
        }

        const totalKg = round1(newKgHa * areaHa);
        const bags = totalKg > 0 ? Math.max(1, Math.ceil(totalKg / pkg)) : 0;

        return {
          ...item,
          kg_per_ha: newKgHa,
          total_kg_for_area: totalKg,
          bags_needed: bags,
          deducted_n_from_complex_kg_ha: deductedN
        };
      });
    }

    return data;
  }

  function ensureModalContainer() {
    let modal = document.getElementById("fc-modal-backdrop");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "fc-modal-backdrop";
      modal.className = "fc-modal-backdrop";
      modal.innerHTML = `<div class="fc-modal-window" id="fc-modal-window"></div>`;
      document.body.appendChild(modal);

      modal.addEventListener("click", (e) => {
        if (e.target === modal) window.closeCalculatorSection();
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && modal.classList.contains("open")) {
          window.closeCalculatorSection();
        }
      });
    }
    return document.getElementById("fc-modal-window");
  }

  async function loadCalculatorData() {
    const win = ensureModalContainer();
    win.innerHTML = `<div style="padding:50px;text-align:center;font-weight:700;color:#C24E00;">⏳ Agrokimyoviy baza va o‘g‘itlar katalogi yuklanmoqda...</div>`;

    const sb = getSupabase();
    if (!sb) {
      win.innerHTML = `<div style="padding:30px;color:#b91c1c;">Supabase ulanishi topilmadi. Sahifani yangilang.</div>`;
      return;
    }

    try {
      const [cropsRes, factorsRes, fertsRes, defRes, prodRes] = await Promise.all([
        sb.from("crops").select("*").order("category").order("name_uz"),
        sb.from("soil_correction_factors").select("*"),
        sb.from("fertilizers").select("*").order("id"),
        sb.from("nutrient_deficiency_guide").select("*").order("id"),
        sb.from("products").select("*")
      ]);

      state.crops = cropsRes.data || [];
      state.factors = factorsRes.data || [];
      // Ammiakli selitra GOST standarti 34.4% N (bazada 36.4% bo'lsa tuzatib olamiz)
      state.fertilizers = (fertsRes.data || []).map(f => {
        if ((f.name_uz || "").toLowerCase().includes("ammiakli selitra") && Number(f.n_pct) === 36.4) {
          return { ...f, n_pct: 34.4 };
        }
        return f;
      });
      state.deficiencies = defRes.data || [];
      state.catalogProducts = prodRes.data || [];
      state.isLoaded = true;

      renderModalContent(win);
      bindEvents();
    } catch (err) {
      win.innerHTML = `<div style="padding:30px;color:#b91c1c;">Xatolik: ${err.message}</div>`;
    }
  }

  function renderModalContent(win) {
    const grouped = {};
    state.crops.forEach(c => {
      const label = CATEGORY_NAMES[c.category] || c.category;
      if (!grouped[label]) grouped[label] = [];
      grouped[label].push(c);
    });

    const cropOpts = Object.entries(grouped).map(([label, items]) =>
      `<optgroup label="${label}">${items.map(c => `<option value="${c.id}">${c.name_uz}</option>`).join("")}</optgroup>`
    ).join("");

    const factorOpts = (type, defCode) =>
      state.factors.filter(f => f.factor_type === type)
        .map(f => `<option value="${f.code}" ${f.code === defCode ? "selected" : ""}>${f.name_uz}</option>`).join("");

    const supplyOpts = (elKey) =>
      SOIL_SUPPLY_LEVELS[elKey]
        .map(o => `<option value="${o.value}" ${o.default ? "selected" : ""}>${o.label}</option>`)
        .join("");

    const nMineral = state.fertilizers.filter(f => f.category === "mineral_n");
    const nComplex = state.fertilizers.filter(f => f.category === "complex" && f.n_pct >= 13);

    const pMineral = state.fertilizers.filter(f => f.category === "mineral_p");
    const pComplex = state.fertilizers.filter(f => f.category === "complex" && f.p_pct > 0);

    const kMineral = state.fertilizers.filter(f => f.category === "mineral_k");
    const kComplex = state.fertilizers.filter(f => f.category === "complex" && f.k_pct > 0);

    const microFerts = state.fertilizers.filter(f => f.category === "micro");

    const formatOpt = (f, defPrefix) => {
      const formulaStr = f.chemical_formula ? ` [${f.chemical_formula}]` : "";
      const pctStr = f.category === "micro"
        ? `${f.micro_element}: ${f.micro_pct}%`
        : (f.category === "complex" ? `NPK ${f.n_pct}-${f.p_pct}-${f.k_pct}%` : `${Math.max(f.n_pct, f.p_pct, f.k_pct)}%`);
      return `<option value="${f.id}" ${f.name_uz.startsWith(defPrefix) ? "selected" : ""}>${f.name_uz}${formulaStr} (${pctStr})</option>`;
    };

    const nOptsHtml = `
      <optgroup label="Sof azotli o‘g‘itlar">${nMineral.map(f => formatOpt(f, "Karbamid")).join("")}</optgroup>
      <optgroup label="Murakkab (azot saqlovchi) o‘g‘itlar">${nComplex.map(f => formatOpt(f, "___")).join("")}</optgroup>
    `;

    const pOptsHtml = `
      <optgroup label="Murakkab fosfor-azotli o‘g‘itlar">${pComplex.map(f => formatOpt(f, "Ammofos")).join("")}</optgroup>
      <optgroup label="Sof fosforli o‘g‘itlar">${pMineral.map(f => formatOpt(f, "___")).join("")}</optgroup>
    `;

    const kOptsHtml = `
      <optgroup label="Sof kaliyli o‘g‘itlar">${kMineral.map(f => formatOpt(f, "Kaliy sulfat")).join("")}</optgroup>
      <optgroup label="Murakkab (kaliy saqlovchi) o‘g‘itlar">${kComplex.map(f => formatOpt(f, "___")).join("")}</optgroup>
    `;

    const microOptsHtml = `<option value="">— Mikro o‘g‘it tanlanmagan —</option>` +
      microFerts.map(f => formatOpt(f, "___")).join("");

    win.innerHTML = `
      <div class="fc-modal-topbar">
        <div class="fc-topbar-left">
          <div class="fc-topbar-icon"><i class="fa-solid fa-flask"></i></div>
          <div>
            <div class="fc-topbar-kicker">BOG‘BON AGROMARKET • ILMIY ZONAL NORMATIV</div>
            <h2 class="fc-topbar-title">Ilmiy Agrokimyoviy O‘g‘it Kalkulyatori</h2>
          </div>
        </div>
        <div class="fc-topbar-actions">
          <button type="button" class="fc-close-pill" onclick="closeCalculatorSection()">
            <i class="fa-solid fa-house"></i> Bosh menyu
          </button>
          <button type="button" class="fc-close-x" onclick="closeCalculatorSection()" title="Yopish">✕</button>
        </div>
      </div>

      <div class="fc-hero-stage">
        <div class="fc-stage-grid">
          <!-- CHAP TARAF: PARAMETRLAR VA O'G'IT MARKALARI -->
          <div>
            <div class="fc-badge-chip"><i class="fa-solid fa-seedling"></i> ${state.crops.length} ta ekin • ${state.fertilizers.length} xil o‘g‘it bazasi</div>
            <h3 class="fc-main-heading">Ilmiy AgroKimyoviy O‘g‘it Kalkulyatori</h3>
            <p class="fc-main-desc">Ekin, dala sharoiti va o‘g‘it markalarini tanlang — sof NPK me'yori, fizik vazn (kg), qop soni hamda o‘g‘itlash muddatlari va berish usullarini oling.</p>

            <div class="fc-form-card">
              <div class="fc-f-grid-2">
                <div class="fc-field">
                  <label class="fc-label"><i class="fa-solid fa-wheat-awn"></i> Ekin turini tanlang</label>
                  <select id="fc-crop" class="fc-select">${cropOpts}</select>
                </div>
                <div class="fc-field">
                  <label class="fc-label"><i class="fa-solid fa-ruler-combined"></i> Maydon o‘lchami</label>
                  <div style="display:flex;gap:6px;">
                    <input type="number" id="fc-area" class="fc-input" value="1" min="0.01" step="0.1">
                    <select id="fc-area-unit" class="fc-select" style="width:98px;">
                      <option value="ha" selected>Gektar</option>
                      <option value="sotix">Sotix</option>
                    </select>
                  </div>
                </div>
              </div>

              <div class="fc-f-grid-3">
                <div class="fc-field">
                  <label class="fc-label"><i class="fa-solid fa-mound"></i> Tuproq tipi</label>
                  <select id="fc-soil" class="fc-select">${factorOpts("soil_type", "typical_serozem")}</select>
                </div>
                <div class="fc-field">
                  <label class="fc-label"><i class="fa-solid fa-faucet-drip"></i> Sug‘orish usuli</label>
                  <select id="fc-irrigation" class="fc-select">${factorOpts("irrigation", "furrow")}</select>
                </div>
                <div class="fc-field">
                  <label class="fc-label"><i class="fa-solid fa-rotate-left"></i> O‘tmishdosh ekin</label>
                  <select id="fc-predecessor" class="fc-select">${factorOpts("predecessor", "cotton_grain")}</select>
                </div>
              </div>

              <!-- 5 DARAJALI TUPROQ TA'MINLANGANLIK DARAJASI (N, P, K ALOHIDA) -->
              <div class="fc-supply-box">
                <div class="fc-supply-title">
                  <i class="fa-solid fa-vial-circle-check" style="color:#FF6800;"></i>
                  Tuproq tahlili: oziqa moddalar bilan ta’minlanganlik (ixtiyoriy)
                </div>
                <div class="fc-f-grid-3" style="margin-bottom:4px;">
                  <div class="fc-field">
                    <label class="fc-label" style="color:#004762;">Azot (N) holati</label>
                    <select id="fc-n-supply" class="fc-select">${supplyOpts("n")}</select>
                  </div>
                  <div class="fc-field">
                    <label class="fc-label" style="color:#FF6800;">Fosfor (P₂O₅) holati</label>
                    <select id="fc-p-supply" class="fc-select">${supplyOpts("p")}</select>
                  </div>
                  <div class="fc-field">
                    <label class="fc-label" style="color:#50037F;">Kaliy (K₂O) holati</label>
                    <select id="fc-k-supply" class="fc-select">${supplyOpts("k")}</select>
                  </div>
                </div>
              </div>

              <div class="fc-f-grid-2">
                <div class="fc-field">
                  <label class="fc-label"><i class="fa-solid fa-atom" style="color:#004762;"></i> Azotli o‘g‘it (N)</label>
                  <select id="fc-n-fert" class="fc-select">${nOptsHtml}</select>
                </div>
                <div class="fc-field">
                  <label class="fc-label"><i class="fa-solid fa-fire-flame-simple" style="color:#FF6800;"></i> Fosforli o‘g‘it (P₂O₅)</label>
                  <select id="fc-p-fert" class="fc-select">${pOptsHtml}</select>
                </div>
              </div>

              <div class="fc-f-grid-2">
                <div class="fc-field">
                  <label class="fc-label"><i class="fa-solid fa-gem" style="color:#50037F;"></i> Kaliyli o‘g‘it (K₂O)</label>
                  <select id="fc-k-fert" class="fc-select">${kOptsHtml}</select>
                </div>
                <div class="fc-field">
                  <label class="fc-label"><i class="fa-solid fa-sparkles" style="color:#0d9488;"></i> Mikro o‘g‘it (B, Mn, Cu, Mo)</label>
                  <select id="fc-micro-fert" class="fc-select">${microOptsHtml}</select>
                </div>
              </div>

              <div class="fc-btn-row">
                <button type="button" id="fc-submit-btn" class="fc-btn-calc">
                  <i class="fa-solid fa-calculator"></i> Hisoblash
                </button>
                <button type="button" id="fc-reset-btn" class="fc-btn-clear">
                  <i class="fa-solid fa-arrows-rotate"></i> Tozalash
                </button>
              </div>
            </div>
          </div>

          <!-- O'NG TARAF: SOF + FIZIK O'G'ITLAR JADVALI VA MUDDATLAR -->
          <div id="fc-right-result-slot" style="display:none;">
            <div class="fc-result-card">
              <button type="button" id="fc-back-to-input" class="fc-back-to-input"><i class="fa-solid fa-arrow-left"></i> Parametrlarni o‘zgartirish</button>
              <div class="fc-tabs">
                <button type="button" class="fc-tab active" data-tab="smeta">📦 Smeta (Sof va Fizik)</button>
                <button type="button" class="fc-tab" data-tab="schedule">📅 Muddatlar (Sof / Fizik)</button>
                <button type="button" class="fc-tab" data-tab="diagnosis">🍃 Barg tashxisi</button>
              </div>
              <div id="fc-tab-content"></div>
            </div>
          </div>
        </div>
      </div>

      <div class="fc-bottom-trust">
        <div class="fc-trust-cell"><i class="fa-solid fa-circle-check"></i> Aniq zonal hisob-kitob</div>
        <div class="fc-trust-cell"><i class="fa-solid fa-seedling"></i> Hosildorlikni oshirish</div>
        <div class="fc-trust-cell"><i class="fa-solid fa-shield-halved"></i> Sifatli mahsulotlar</div>
        <div class="fc-trust-cell"><i class="fa-solid fa-handshake"></i> Bog‘Bon ishonchi</div>
      </div>
    `;
  }

  function bindEvents() {
    document.getElementById("fc-submit-btn")?.addEventListener("click", runCalculation);
    document.getElementById("fc-back-to-input")?.addEventListener("click", () => {
      const slot = document.getElementById("fc-right-result-slot");
      if (slot) slot.style.display = "none";
      const formCard = document.querySelector("#fc-modal-window .fc-form-card");
      formCard?.scrollIntoView({ behavior: "smooth", block: "start" });
      document.getElementById("fc-crop")?.focus({ preventScroll: true });
    });
    document.getElementById("fc-reset-btn")?.addEventListener("click", () => {
      document.getElementById("fc-area").value = "1";
      document.getElementById("fc-n-supply").value = "1.00";
      document.getElementById("fc-p-supply").value = "1.00";
      document.getElementById("fc-k-supply").value = "1.00";
      state.lastResult = null;
      const slot = document.getElementById("fc-right-result-slot");
      if (slot) slot.style.display = "none";
    });

    document.querySelectorAll(".fc-tab").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".fc-tab").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        state.activeTab = btn.dataset.tab;
        renderTabContent();
      });
    });
  }

  async function runCalculation() {
    const sb = getSupabase();
    const btn = document.getElementById("fc-submit-btn");
    const rawArea = parseFloat(document.getElementById("fc-area").value);

    if (!rawArea || rawArea <= 0) {
      alert("Iltimos, maydon o‘lchamini to‘g‘ri kiriting!");
      return;
    }

    const areaHa = document.getElementById("fc-area-unit").value === "sotix" ? rawArea * 0.01 : rawArea;
    const cropSelect = document.getElementById("fc-crop");
    const nFertId = document.getElementById("fc-n-fert").value;
    const pFertId = document.getElementById("fc-p-fert").value;
    const kFertId = document.getElementById("fc-k-fert").value;
    const microId = document.getElementById("fc-micro-fert")?.value;

    const nSupplySel = document.getElementById("fc-n-supply");
    const pSupplySel = document.getElementById("fc-p-supply");
    const kSupplySel = document.getElementById("fc-k-supply");
    const nCoef = parseFloat(nSupplySel?.value || "1.00");
    const pCoef = parseFloat(pSupplySel?.value || "1.00");
    const kCoef = parseFloat(kSupplySel?.value || "1.00");

    state.supplyCoefs = {
      n: nCoef,
      p: pCoef,
      k: kCoef,
      nLabel: nSupplySel?.options[nSupplySel.selectedIndex]?.text || "O‘rtacha (bazaviy)",
      pLabel: pSupplySel?.options[pSupplySel.selectedIndex]?.text || "O‘rtacha (bazaviy)",
      kLabel: kSupplySel?.options[kSupplySel.selectedIndex]?.text || "O‘rtacha (bazaviy)"
    };

    state.selectedCropName = cropSelect.options[cropSelect.selectedIndex]?.text || "";
    state.selectedFerts = {
      n: state.fertilizers.find(x => String(x.id) === String(nFertId)) || null,
      p: state.fertilizers.find(x => String(x.id) === String(pFertId)) || null,
      k: state.fertilizers.find(x => String(x.id) === String(kFertId)) || null,
      micro: microId ? (state.fertilizers.find(x => String(x.id) === String(microId)) || null) : null
    };

    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Hisoblanmoqda...`;

    try {
      const { data, error } = await sb.rpc("calculate_fertilizer_plan", {
        p_crop_id: cropSelect.value,
        p_area_ha: areaHa,
        p_soil_type_code: document.getElementById("fc-soil").value,
        p_predecessor_code: document.getElementById("fc-predecessor").value,
        p_irrigation_code: document.getElementById("fc-irrigation").value,
        p_n_fert_id: nFertId,
        p_p_fert_id: pFertId,
        p_k_fert_id: kFertId
      });

      if (error) throw error;

      // Tuproq ta'minlanganligi (N, P, K) va tuzatilgan foizlar bo'yicha qayta hisoblash
      applySupplyAndPurityAdjustments(data, areaHa, nCoef, pCoef, kCoef);

      // Mikro o'g'it tanlangan bo'lsa ro'yxatga qo'shamiz
      if (state.selectedFerts.micro) {
        const mf = state.selectedFerts.micro;
        const doseKgHa = mf.micro_pct >= 15 ? 2.5 : (mf.micro_pct >= 1 ? 15 : 50);
        const totalKg = Math.round(doseKgHa * areaHa * 10) / 10;
        const pkg = mf.package_weight_kg || 25;
        data.physical_fertilizers.push({
          fert_id: mf.id,
          name: `${mf.name_uz} (${mf.chemical_formula || ""})`,
          kg_per_ha: doseKgHa,
          total_kg_for_area: totalKg,
          package_weight_kg: pkg,
          bags_needed: Math.max(1, Math.ceil(totalKg / pkg)),
          deducted_n_from_complex_kg_ha: 0,
          chlorine_warning: false,
          is_micro: true
        });
      }

      state.lastResult = data;
      const slot = document.getElementById("fc-right-result-slot");
      if (slot) slot.style.display = "block";
      renderTabContent();
    } catch (err) {
      alert("Hisoblashda xatolik: " + err.message);
    } finally {
      btn.disabled = false;
      btn.innerHTML = `<i class="fa-solid fa-calculator"></i> Hisoblash`;
    }
  }

  function renderTabContent() {
    const box = document.getElementById("fc-tab-content");
    if (!box || !state.lastResult) return;

    if (state.activeTab === "diagnosis") {
      box.innerHTML = `
        <div style="max-height:420px;overflow-y:auto;">
          <table class="fc-table">
            <thead><tr><th>Element</th><th>Bargdagi belgilar</th><th>Me'yor</th><th>Tavsiya</th></tr></thead>
            <tbody>
              ${state.deficiencies.map(d => `
                <tr>
                  <td><b>${d.element_name_uz} (${d.element_symbol})</b></td>
                  <td>${d.visual_symptoms_uz}</td>
                  <td>${d.leaf_optimal_pct || "-"}</td>
                  <td style="color:#C24E00;font-weight:600;">${d.remedy_uz}</td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>`;
      return;
    }

    const res = state.lastResult;
    const displayCropName = state.selectedCropName || res.crop_name;
    const pureHa = res.pure_nutrients_kg_ha;
    const pureTot = res.pure_nutrients_total_kg || {
      N: Math.round(pureHa.N * res.area_ha * 10) / 10,
      P2O5: Math.round(pureHa.P2O5 * res.area_ha * 10) / 10,
      K2O: Math.round(pureHa.K2O * res.area_ha * 10) / 10
    };

    const nMeta = resolveFertilizerMeta(state.selectedFerts.n);
    const pMeta = resolveFertilizerMeta(state.selectedFerts.p);
    const kMeta = resolveFertilizerMeta(state.selectedFerts.k);

    const scheduleHtml = `
      <div style="font-size:11px;font-weight:800;color:#402022;margin:12px 0 6px 0;text-transform:uppercase;">
        📅 O‘g‘itlash vaqtlari, berish usullari va chuqurligi (Sof modda / Fizik o‘g‘it)
      </div>
      <table class="fc-table">
        <thead>
          <tr>
            <th>O‘g‘itlash vaqti (Faza)</th>
            <th>Berish usuli</th>
            <th>Azot (N)<br><span style="font-weight:500;font-size:10px;color:#004762;">${nMeta.shortName} (${nMeta.nPct}%)</span></th>
            <th>Fosfor (P₂O₅)<br><span style="font-weight:500;font-size:10px;color:#FF6800;">${pMeta.shortName} (${pMeta.pPct}%)</span></th>
            <th>Kaliy (K₂O)<br><span style="font-weight:500;font-size:10px;color:#50037F;">${kMeta.shortName} (${kMeta.kPct}%)</span></th>
          </tr>
        </thead>
        <tbody>
          ${(res.application_schedule || []).map(st => {
            const pureN = Number(st.pure_n_kg_ha || 0);
            const pureP = Number(st.pure_p_kg_ha || 0);
            const pureK = Number(st.pure_k_kg_ha || 0);

            const physP = calcPhysicalFromPure(pureP, pMeta.pPct);
            const bonusNFromP = pMeta.nPct > 0 ? Math.round(((physP * pMeta.nPct) / 100) * 10) / 10 : 0;
            const netPureNForNFert = Math.max(0, Math.round((pureN - bonusNFromP) * 10) / 10);
            const physN = calcPhysicalFromPure(netPureNForNFert, nMeta.nPct);
            const physK = calcPhysicalFromPure(pureK, kMeta.kPct);

            return `
            <tr>
              <td>
                <b>${st.stage_name}</b>
                ${st.notes ? `<br><span style="font-size:10.5px;color:#746767;">${st.notes}</span>` : ""}
              </td>
              <td>
                <span class="fc-stage-pill">${st.method}</span>
                ${st.depth ? `<div style="font-size:10.5px;color:#746767;margin-top:2px;">Chuqurlik: <b>${st.depth}</b></div>` : ""}
              </td>
              <td>
                ${pureN > 0 ? `
                  <div style="color:#004762;font-weight:800;">Sof: ${pureN} kg/ga</div>
                  <span class="fc-phys-pill">Fizik: ${physN} kg/ga</span>
                  ${bonusNFromP > 0 ? `<div style="font-size:9.8px;color:#C24E00;margin-top:2px;">+${bonusNFromP} kg N (${pMeta.shortName}dan)</div>` : ""}
                ` : `<span style="color:#A39A97;">0</span>`}
              </td>
              <td>
                ${pureP > 0 ? `
                  <div style="color:#FF6800;font-weight:800;">Sof: ${pureP} kg/ga</div>
                  <span class="fc-phys-pill">Fizik: ${physP} kg/ga</span>
                ` : `<span style="color:#A39A97;">0</span>`}
              </td>
              <td>
                ${pureK > 0 ? `
                  <div style="color:#50037F;font-weight:800;">Sof: ${pureK} kg/ga</div>
                  <span class="fc-phys-pill">Fizik: ${physK} kg/ga</span>
                ` : `<span style="color:#A39A97;">0</span>`}
              </td>
            </tr>`;
          }).join("")}
        </tbody>
      </table>
    `;

    if (state.activeTab === "schedule") {
      box.innerHTML = `
        ${res.special_agrotech ? `<div class="fc-agro-note"><b>💡 Agrotexnik tavsiya:</b> ${res.special_agrotech}</div>` : ""}
        <div style="max-height:420px;overflow-y:auto;">${scheduleHtml}</div>`;
      return;
    }

    let grandTotalUzs = 0;
    const enrichedItems = (res.physical_fertilizers || []).map((f, idx) => {
      const matched = matchCatalogProduct(f.name);
      const unitPrice = matched ? Number(matched.price || 0) : 0;
      const lineTotal = unitPrice * f.bags_needed;
      grandTotalUzs += lineTotal;

      let matchedFertObj = f.is_micro ? state.selectedFerts.micro : null;
      if (!matchedFertObj) {
        const candidates = [state.selectedFerts.p, state.selectedFerts.n, state.selectedFerts.k].filter(Boolean);
        matchedFertObj = candidates.find(c => f.name.toLowerCase().includes((c.name_uz || "").toLowerCase())) || candidates[idx] || null;
      }
      const meta = resolveFertilizerMeta(matchedFertObj, f.name);

      const pureDeliveredParts = [];
      if (meta.nPct > 0) pureDeliveredParts.push(`${Math.round((f.kg_per_ha * meta.nPct) / 10) / 10} kg N`);
      if (meta.pPct > 0) pureDeliveredParts.push(`${Math.round((f.kg_per_ha * meta.pPct) / 10) / 10} kg P₂O₅`);
      if (meta.kPct > 0) pureDeliveredParts.push(`${Math.round((f.kg_per_ha * meta.kPct) / 10) / 10} kg K₂O`);
      if (matchedFertObj && matchedFertObj.category === "micro") {
        pureDeliveredParts.push(`${Math.round((f.kg_per_ha * (matchedFertObj.micro_pct || 0)) / 10) / 10} kg ${matchedFertObj.micro_element}`);
      }

      return {
        ...f,
        matchedProduct: matched,
        unitPrice,
        lineTotal,
        pctLabel: meta.pctLabel,
        pureDeliveredText: pureDeliveredParts.join(" + ") || "-"
      };
    });

    state.enrichedItems = enrichedItems;
    state.grandTotalUzs = grandTotalUzs;

    const chlorineWarning = enrichedItems.find(f => f.chlorine_warning);
    const hasCustomSupply = state.supplyCoefs.n !== 1 || state.supplyCoefs.p !== 1 || state.supplyCoefs.k !== 1;

    box.innerHTML = `
      <div style="max-height:445px;overflow-y:auto;padding-right:4px;">
        <div style="font-size:11px;font-weight:800;color:#746767;margin-bottom:6px;text-transform:uppercase;">
1. Sof oziqa moddalar talabi (${displayCropName} — ${res.area_ha} ga)
        </div>
        ${hasCustomSupply ? `
          <div class="fc-agro-note" style="font-size:11px;padding:6px 10px;">
            <b>Tuproq ta’minlanganligi bo‘yicha tuzatish:</b>
            N: ${state.supplyCoefs.nLabel} • P₂O₅: ${state.supplyCoefs.pLabel} • K₂O: ${state.supplyCoefs.kLabel}
          </div>
        ` : ""}
        <div class="fc-npk-cards">
          <div class="fc-npk-item n">
            <div class="fc-npk-lbl">Sof Azot (N)</div>
            <div class="fc-npk-val" style="color:#004762;">${pureHa.N} kg/ga</div>
            <div class="fc-npk-sub">Jami: ${pureTot.N} kg</div>
          </div>
          <div class="fc-npk-item p">
            <div class="fc-npk-lbl">Sof Fosfor (P₂O₅)</div>
            <div class="fc-npk-val" style="color:#FF6800;">${pureHa.P2O5} kg/ga</div>
            <div class="fc-npk-sub">Jami: ${pureTot.P2O5} kg</div>
          </div>
          <div class="fc-npk-item k">
            <div class="fc-npk-lbl">Sof Kaliy (K₂O)</div>
            <div class="fc-npk-val" style="color:#50037F;">${pureHa.K2O} kg/ga</div>
            <div class="fc-npk-sub">Jami: ${pureTot.K2O} kg</div>
          </div>
        </div>

        ${chlorineWarning ? `<div class="fc-warn-note">⚠️ <b>Diqqat (Xlorofob ekin):</b> ${displayCropName} uchun xlorli o‘g‘it tavsiya etilmaydi. <b>Kaliy sulfat</b> tanlang!</div>` : ""}

        <div style="font-size:11px;font-weight:800;color:#746767;margin-bottom:6px;text-transform:uppercase;">
2. Sof va Fizik o‘g‘it massasi (Tovar og‘irligi va qoplar)
        </div>
        <table class="fc-table">
          <thead>
            <tr>
              <th>O‘g‘it markasi (Tarkibi)</th>
              <th>Sof modda (1 ga)</th>
              <th>Fizik vazn (1 ga)</th>
              <th>Jami (${res.area_ha} ga)</th>
              <th>Qop</th>
              <th>Summa</th>
            </tr>
          </thead>
          <tbody>
            ${enrichedItems.map(f => `
              <tr>
                <td>
                  <b>${f.name}</b>
                  <span style="display:inline-block;background:#E3F4F6;color:#004762;font-size:10px;font-weight:700;padding:1px 5px;border-radius:4px;margin-left:3px;">${f.pctLabel}</span>
                  ${f.deducted_n_from_complex_kg_ha > 0 ? `<br><span style="font-size:10.5px;color:#C24E00;">*Murakkab o‘g‘itdan ${f.deducted_n_from_complex_kg_ha} kg/ga sof N chegirildi</span>` : ""}
                </td>
                <td style="color:#C24E00;font-weight:700;">${f.pureDeliveredText}</td>
                <td><b>${f.kg_per_ha} kg</b></td>
                <td><b>${f.total_kg_for_area} kg</b></td>
                <td><span class="fc-bag-tag">${f.bags_needed} qop</span></td>
                <td style="font-weight:700;">${f.lineTotal > 0 ? f.lineTotal.toLocaleString("uz-UZ") + " so'm" : "<span style='color:#746767;font-size:11px;'>Kelishilgan</span>"}</td>
              </tr>`).join("")}
          </tbody>
        </table>

        ${(() => {
          const unpriced = enrichedItems.filter(f => f.lineTotal <= 0).map(f => f.name);
          if (grandTotalUzs <= 0) return "";
          return `<div style="text-align:right;font-weight:800;font-size:14px;margin-bottom:8px;color:#402022;">
            Taxminiy jami: <span style="color:#C24E00;">${grandTotalUzs.toLocaleString("uz-UZ")} so'm</span>
            ${unpriced.length > 0 ? `<div style="font-size:11px;font-weight:600;color:#746767;">(${unpriced.join(", ")} narxisiz)</div>` : ""}
          </div>`;
        })()}

        ${scheduleHtml}

        ${res.special_agrotech ? `<div class="fc-agro-note"><b>Agronom eslatmasi:</b> ${res.special_agrotech}</div>` : ""}
      </div>

      <div class="fc-actions" style="margin-top:10px;">
        <button type="button" id="fc-add-cart-btn" class="fc-btn-cart"><i class="fa-solid fa-cart-plus"></i> Savatchaga qo‘shish</button>
        <button type="button" id="fc-send-tg-btn" class="fc-btn-tg"><i class="fa-brands fa-telegram"></i> Telegramga smeta</button>
      </div>
    `;

    document.getElementById("fc-add-cart-btn")?.addEventListener("click", addItemsToMainCart);
    document.getElementById("fc-send-tg-btn")?.addEventListener("click", sendSmetaToTelegram);
  }

  function addItemsToMainCart() {
    if (!state.enrichedItems || state.enrichedItems.length === 0) return;
    let addedCount = 0;

    const CART_KEY = "bogbon_cart_v2";
    let currentCart = [];
    try {
      currentCart = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
      if (!Array.isArray(currentCart)) currentCart = [];
    } catch (e) {
      currentCart = [];
    }

    state.enrichedItems.forEach(item => {
      if (item.bags_needed <= 0) return;
      const prod = item.matchedProduct;
      const pid = prod ? String(prod.id) : ("calc_" + item.name.replace(/\s+/g, "_").toLowerCase());
      const displayName = prod
        ? `${prod.name || prod.title} (${item.package_weight_kg} kg qop)`
        : `${item.name} (${item.package_weight_kg} kg qop)`;
      const unitPrice = Number(item.unitPrice || (prod ? (prod.priceNum || prod.price || 0) : 0));

      const existing = currentCart.find(c => String(c.id) === pid || c.name === displayName);
      if (existing) {
        existing.qty = (Number(existing.qty) || 1) + item.bags_needed;
      } else {
        currentCart.push({
          id: pid,
          category: "Mineral o‘g‘itlar",
          name: displayName,
          priceNum: unitPrice,
          qty: item.bags_needed
        });
      }
      addedCount++;
    });

    localStorage.setItem(CART_KEY, JSON.stringify(currentCart));
    try {
      localStorage.setItem("bogbon_cart", JSON.stringify(currentCart));
      localStorage.setItem("cart", JSON.stringify(currentCart));
    } catch (_) {}

    if (typeof cart !== "undefined" && Array.isArray(cart)) {
      cart.length = 0;
      currentCart.forEach(x => cart.push(x));
    }
    if (Array.isArray(window.cart) && (typeof cart === "undefined" || window.cart !== cart)) {
      window.cart.length = 0;
      currentCart.forEach(x => window.cart.push(x));
    }
    if (typeof syncCartBadges === "function") syncCartBadges();
    if (typeof window.updateCartBadge === "function") window.updateCartBadge();
    if (typeof renderCartDrawer === "function") renderCartDrawer();

    window.closeCalculatorSection();
    if (typeof openCartModal === "function") {
      openCartModal();
    }
    if (typeof showToast === "function") {
      showToast(`${addedCount} xil o‘g‘it Buyurtmalar Savatiga qo‘shildi!`);
    } else if (typeof openCartModal !== "function") {
      alert(`${addedCount} xil o‘g‘it savatchaga qo‘shildi!`);
    }
  }

  async function sendSmetaToTelegram() {
    if (!state.lastResult) return;
    const customerName = prompt("Ismingizni kiriting:");
    if (!customerName) return;
    const customerPhone = prompt("Telefon raqamingiz (+998...):");
    if (!customerPhone) return;

    const r = state.lastResult;
    const displayCropName = state.selectedCropName || r.crop_name;
    const itemsList = (state.enrichedItems || []).map(f => ({
      name: `${f.name} [${f.pctLabel}] (${f.package_weight_kg} kg)`,
      pureDose: f.pureDeliveredText,
      qty: f.bags_needed,
      totalKg: f.total_kg_for_area,
      price: f.lineTotal
    }));

    try {
      const resp = await fetch("/api/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "smeta_order",
          source: "O'g'it Kalkulyatori",
          customerName,
          customerPhone,
          cropName: displayCropName,
          areaHa: r.area_ha,
          pureNPK: r.pure_nutrients_kg_ha,
          items: itemsList,
          totalAmount: state.grandTotalUzs || 0
        })
      });
      if (!resp.ok) throw new Error("Server xatosi");
      alert("✅ Smeta Bog‘Bon Agromarket agronomiga yuborildi!");
    } catch (e) {
      alert("Telegramga yuborishda xatolik: " + e.message);
    }
  }

  window.openCalculatorSection = function () {
    injectModalAndHeroStyles();
    ensureModalContainer();
    const modal = document.getElementById("fc-modal-backdrop");
    if (modal) {
      modal.classList.add("open");
      modal.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
    }
    if (!state.isLoaded) {
      loadCalculatorData();
    }
  };

  window.closeCalculatorSection = function () {
    const modal = document.getElementById("fc-modal-backdrop");
    if (modal) {
      modal.classList.remove("open");
      modal.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
    }
    if (document.getElementById("homeStageView") && typeof window.switchMainView === "function") {
      window.switchMainView("home");
    }
  };
})();
