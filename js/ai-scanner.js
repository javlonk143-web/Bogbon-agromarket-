// js/ai-scanner.js — Bog'Bon Agromarket AI Agronom Skaner (Katalog va Savat Zayafka Oqimi Bilan)
let uploadedLeafImages = []; // { base64, mimeType, name } (maksimal 4 ta)
window.uploadedLeafImages = uploadedLeafImages;

let lastScannerContext = {
  plantName: '',
  conditionType: '',
  conditionLabel: '',
  areaValue: null,
  areaUnit: '',
  areaSqm: null,
  clientName: '',
  clientPhone: '',
  problem: '',
  crop: '',
};
window.lastScannerContext = lastScannerContext;

let smetaCartRows = []; // { id, matchedId, name, group, note, calculatedAmount, waterVolume, priceNum, unit, qty, image }

// =========================================================================
// 1. YANGI YASHIL DIZAYN USLUBLARI (Tiniq fon + Shaffof oq kartalar)
// =========================================================================
function injectAiScannerGreenThemeStyles() {
  const existing = document.getElementById('bogbonAiScannerTheme');
  if (existing) existing.remove();

  const style = document.createElement('style');
  style.id = 'bogbonAiScannerTheme';
  style.textContent = `
    #scannerModal .bogbon-ai-themed-shell {
      background: #FBF7F0 !important;
      border: 1.5px solid #EADFCD !important;
      box-shadow: 0 24px 60px rgba(64, 32, 34, 0.30) !important;
    }

    #scannerModal .bogbon-ai-glass-card {
      background: rgba(255, 255, 255, 0.93) !important;
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      border: 1px solid #EADFCD !important;
      box-shadow: 0 4px 16px rgba(255, 104, 0, 0.08);
    }

    #scannerModal .bogbon-ai-step-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 24px;
      height: 24px;
      padding: 0 6px;
      border-radius: 999px;
      background: #FF6800;
      color: #FFFFFF;
      font-size: 11px;
      font-weight: 900;
      box-shadow: 0 2px 6px rgba(255, 104, 0, 0.25);
      flex-shrink: 0;
    }

    #scannerModal .bogbon-ai-primary-btn {
      background: #FF6800 !important;
      color: #FFFFFF !important;
      border: 1px solid #EADFCD !important;
      box-shadow: 0 8px 22px rgba(255, 104, 0, 0.34) !important;
      transition: all 0.2s ease !important;
    }
    #scannerModal .bogbon-ai-primary-btn:hover {
      transform: translateY(-1px);
      box-shadow: 0 10px 26px rgba(255, 104, 0, 0.44) !important;
      filter: brightness(1.03);
    }

    #scannerModal .bogbon-ai-cam-btn {
      background: #FF6800 !important;
      color: #FFFFFF !important;
      border: 1px solid #FF6800 !important;
      border-radius: 999px !important;
      box-shadow: 0 4px 12px rgba(64, 32, 34, 0.24) !important;
    }
    #scannerModal .bogbon-ai-cam-btn:hover {
      filter: brightness(1.08);
      transform: translateY(-1px);
    }

    #scannerModal .bogbon-ai-file-btn {
      background: #FFFFFF !important;
      color: #402022 !important;
      border: 1.5px solid #EADFCD !important;
      border-radius: 999px !important;
      box-shadow: 0 3px 10px rgba(255, 104, 0, 0.10) !important;
    }
    #scannerModal .bogbon-ai-file-btn:hover {
      background: #FBF7F0 !important;
      transform: translateY(-1px);
    }

    #scannerModal .bogbon-ai-tab-active {
      background: #FF6800 !important;
      color: #FFFFFF !important;
      border-color: #FF6800 !important;
      box-shadow: 0 4px 12px rgba(255, 104, 0, 0.25) !important;
    }
    #scannerModal .bogbon-ai-tab-inactive {
      background: rgba(251, 247, 240, 0.94) !important;
      color: #402022 !important;
      border-color: #EADFCD !important;
    }

    #scannerModal input:focus,
    #scannerModal select:focus,
    #scannerModal textarea:focus {
      border-color: #FF6800 !important;
      box-shadow: 0 0 0 3px rgba(255, 104, 0, 0.16) !important;
    }

    #aiDiagnosisOutput > div,
    #aiDiagnosisOutput .bg-white,
    #aiDiagnosisOutput [class*="border-orange"],
    #aiDiagnosisOutput [class*="border-[#"] {
      background-color: rgba(255, 255, 255, 0.94) !important;
      border-color: #EADFCD !important;
    }
    #aiDiagnosisOutput [class*="bg-orange-50"],
    #aiDiagnosisOutput [class*="bg-[#FFF"],
    #aiDiagnosisOutput [class*="bg-[#FBF"] {
      background-color: #FBF7F0 !important;
      color: #402022 !important;
      border-color: #EADFCD !important;
    }
  `;
  document.head.appendChild(style);
}

function getHeaderBogbonLogoClone() {
  const headerEl = document.querySelector('header, nav');
  if (headerEl) {
    const logoImg = headerEl.querySelector('img[alt*="Bog" i], img[src*="logo" i], a[href="/"] img, a[href="#"] img');
    if (logoImg && logoImg.src) {
      return `
        <div class="inline-flex items-center gap-2.5 bg-white/95 px-3.5 py-1.5 rounded-full border border-[#EADFCD] shadow-xs">
          <img src="${logoImg.src}" alt="Bog'Bon Agromarket" style="height:28px;width:auto;object-fit:contain;">
        </div>
      `;
    }
  }
  return `
    <div class="inline-flex items-center gap-2 bg-white/95 px-3.5 py-1.5 rounded-full border border-[#EADFCD] shadow-xs">
      <span style="width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,#FF6800 0%,#C24E00 100%);color:#fff;display:inline-flex;align-items:center;justify-content:center;font-weight:900;font-size:13px;">B</span>
      <span style="line-height:1.05;">
        <span style="display:block;font-size:12px;font-weight:900;color:#402022;letter-spacing:0.3px;">BOG‘BON</span>
        <span style="display:block;font-size:8.5px;font-weight:800;color:#C24E00;letter-spacing:0.8px;">AGROMARKET</span>
      </span>
    </div>
  `;
}

function applyAiScannerVisualOverhaul() {
  injectAiScannerGreenThemeStyles();
  const modal = document.getElementById('scannerModal');
  if (!modal) return;

  const shell =
    modal.querySelector('.bg-white.rounded-3xl, .bg-white.rounded-2xl, [class*="max-w-"]') ||
    modal.firstElementChild;
  if (shell) {
    shell.classList.add('bogbon-ai-themed-shell');
  }

  const titleHeading = Array.from(modal.querySelectorAll('h1, h2, h3, div')).find(
    (el) => el.children.length === 0 && /AI Agronom Markazi/i.test(el.textContent || '')
  );
  if (titleHeading) {
    const headerRow = titleHeading.closest('.flex') || titleHeading.parentElement?.parentElement;
    if (headerRow) {
      headerRow.classList.add('bogbon-ai-glass-card', 'rounded-2xl', 'p-3', 'sm:p-3.5', 'mb-3');
      const oldRobotIcon = headerRow.querySelector('.fa-robot, [class*="text-[#FF6800]"]');
      if (oldRobotIcon) {
        const iconWrap = oldRobotIcon.closest('span, div') || oldRobotIcon;
        iconWrap.innerHTML = `
          <span style="width:42px;height:42px;border-radius:14px;background:#FFF1DE;border:1px solid #EADFCD;display:inline-flex;align-items:center;justify-content:center;color:#C24E00;font-size:20px;box-shadow:0 2px 8px rgba(255, 104, 0,0.14);">
            <i class="fa-solid fa-wheat-awn"></i>
          </span>
        `;
      }
    }
  }

  const nameInput = document.getElementById('aiClientName');
  const phoneInput = document.getElementById('aiClientPhone');
  if (nameInput || phoneInput) {
    const clientCard = (nameInput || phoneInput).closest('.rounded-2xl, .rounded-xl, .grid')?.parentElement ||
      (nameInput || phoneInput).closest('.rounded-2xl, .rounded-xl');
    if (clientCard && clientCard !== shell) {
      clientCard.classList.add('bogbon-ai-glass-card');
      clientCard.style.backgroundColor = 'rgba(251, 247, 240, 0.92)';
      clientCard.style.borderColor = '#EADFCD';
    }
    modal.querySelectorAll('label').forEach((lbl) => {
      const txt = lbl.textContent || '';
      if (txt.includes('Ismingiz') && !lbl.querySelector('.fa-user')) {
        lbl.innerHTML = `<i class="fa-solid fa-user text-[#FF6800] mr-1"></i> ${lbl.innerHTML}`;
      }
      if (txt.includes('Telefon raqamingiz') && !lbl.querySelector('.fa-phone')) {
        lbl.innerHTML = `<i class="fa-solid fa-phone text-[#FF6800] mr-1"></i> ${lbl.innerHTML}`;
      }
    });
  }

  modal.querySelectorAll('button').forEach((btn) => {
    const txt = (btn.textContent || '').trim();
    if (txt.includes('Rasm orqali tahlil')) {
      btn.classList.remove('bg-[#FF6800]', 'text-white');
      btn.classList.add('bogbon-ai-tab-active');
    } else if (txt.includes('AI Agronom Chat')) {
      btn.classList.add('bogbon-ai-tab-inactive');
    }
  });

  const dropZone =
    document.getElementById('leafDropZone') ||
    modal.querySelector('[class*="border-dashed"]');
  if (dropZone) {
    dropZone.style.borderColor = '#EADFCD';
    dropZone.style.backgroundColor = 'rgba(251, 247, 240, 0.72)';
    const outerUploadCard = dropZone.parentElement;
    if (outerUploadCard && outerUploadCard !== shell) {
      outerUploadCard.classList.add('bogbon-ai-glass-card', 'rounded-2xl', 'p-3.5', 'sm:p-4');
    }

    dropZone.querySelectorAll('p, div, span').forEach((el) => {
      if (el.children.length === 0 && /^1\.\s*O.?simlik rasmlarini kiriting/i.test((el.textContent || '').trim())) {
        el.innerHTML = `<span class="bogbon-ai-step-badge mr-1.5">1.1</span> ${el.textContent.replace(/^1\.\s*/, '')}`;
      }
    });

    const countBadge = document.getElementById('leafImageCount') || document.getElementById('leafCountBadge');
    if (countBadge) {
      countBadge.style.background = '#FBF7F0';
      countBadge.style.color = '#C24E00';
      countBadge.style.border = '1px solid #EADFCD';
    }
  }

  modal.querySelectorAll('label, p, div, span').forEach((el) => {
    if (el.children.length > 0) return;
    const raw = (el.textContent || '').trim();
    if (/^1\.\s*O.?simlik rasmini yuklang:?$/i.test(raw)) {
      el.innerHTML = `<span class="bogbon-ai-step-badge mr-1.5">1</span> O‘simlik rasmini yuklang:`;
      el.style.color = '#402022';
      el.style.fontWeight = '800';
    } else if (/^2\.\s*Ekin nomi, tuproq/i.test(raw)) {
      el.innerHTML = `<span class="bogbon-ai-step-badge mr-1.5">2</span> Ekin nomi, tuproq/sug‘orish holati va belgilarni yozing (ixtiyoriy):`;
      el.style.color = '#402022';
      el.style.fontWeight = '800';
      const notesWrap = el.parentElement;
      if (notesWrap && notesWrap !== shell) {
        notesWrap.classList.add('bogbon-ai-glass-card', 'rounded-2xl', 'p-3.5', 'sm:p-4', 'mt-3');
      }
    }
  });

  const analyzeBtn =
    document.getElementById('aiAnalyzeBtn') ||
    modal.querySelector('button[onclick*="analyzePlantAI"]');
  if (analyzeBtn) {
    analyzeBtn.classList.remove('bg-[#FF6800]', 'hover:bg-[#FF6800]');
    analyzeBtn.classList.add('bogbon-ai-primary-btn');
    analyzeBtn.innerHTML = `<i class="fa-solid fa-calculator"></i> <span>AI Kompleks Tahlil Qilish</span> <i class="fa-solid fa-arrow-right"></i>`;
  }

  const footerNote = Array.from(modal.querySelectorAll('div, p')).find(
    (el) => el.textContent && el.textContent.includes('Yuklangan rasmlar faqat diagnostika maqsadida')
  );
  if (footerNote) {
    const box = footerNote.closest('.rounded-xl, .rounded-2xl, div');
    if (box && box !== shell) {
      box.style.background = 'rgba(251, 247, 240, 0.92)';
      box.style.borderColor = '#EADFCD';
      box.style.color = '#402022';
      box.querySelectorAll('i, svg').forEach((ic) => (ic.style.color = '#C24E00'));
    }
  }
}

function syncImagesFromWindowGlobals() {
  if (Array.isArray(window.bgSelectedPhotos) && window.bgSelectedPhotos.length > 0) {
    uploadedLeafImages.length = 0;
    window.bgSelectedPhotos.slice(0, 4).forEach((p, i) => {
      const src = p.dataUrl || p.base64 || p.imageBase64 || '';
      if (src) {
        uploadedLeafImages.push({
          base64: src,
          mimeType: p.mimeType || 'image/jpeg',
          name: p.name || `rasm_${i + 1}.jpg`,
        });
      }
    });
    return;
  }

  const fallbackImg =
    window.uploadedImageBase64 ||
    window.selectedImageBase64 ||
    window.currentDiagnosisImage ||
    '';

  if (fallbackImg && uploadedLeafImages.length === 0) {
    uploadedLeafImages.push({
      base64: fallbackImg,
      mimeType: 'image/jpeg',
      name: 'rasm_1.jpg',
    });
  }
}

function ensureScannerAgronomyInputs() {
  const modal = document.getElementById('scannerModal');
  if (!modal) return;
  if (document.getElementById('aiScannerFieldPanel')) return;

  const anchor =
    document.getElementById('aiAnalyzeBtn') ||
    modal.querySelector('button[onclick*="analyzePlantAI"]') ||
    document.getElementById('aiDiagnosisOutput');

  const panel = document.createElement('div');
  panel.id = 'aiScannerFieldPanel';
  panel.className =
    'bogbon-ai-glass-card mt-4 mb-3 p-3.5 sm:p-4 rounded-2xl space-y-3 text-left';

  panel.innerHTML = `
    <div class="flex items-center justify-between gap-2">
      <span class="text-xs font-black uppercase tracking-wider text-[#402022] flex items-center gap-1.5">
        <i class="fa-solid fa-seedling text-[#FF6800] text-sm"></i>
        <span>Maydon va sharoit ma’lumotlari</span>
      </span>
      <span id="aiAreaSqmPreview" class="px-2.5 py-0.5 rounded-full bg-[#FBF7F0] border border-[#EADFCD] text-[11px] font-black text-[#C24E00]">
        Maydon tanlanmagan
      </span>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
      <div>
        <label for="aiPlantNameInput" class="block text-[11px] font-extrabold text-[#402022] mb-1">
1. O‘simlik nomi
        </label>
        <input type="text" id="aiPlantNameInput" placeholder="Masalan: Pomidor, Bodring, Olma..."
               class="w-full px-3 py-2 rounded-xl bg-white border border-[#EADFCD] text-xs font-semibold text-[#402022] outline-none">
      </div>

      <div>
        <label for="aiConditionSelect" class="block text-[11px] font-extrabold text-[#402022] mb-1">
2. Sharoit (ixtiyoriy)
        </label>
        <select id="aiConditionSelect"
                class="w-full px-3 py-2 rounded-xl bg-white border border-[#EADFCD] text-xs font-bold text-[#402022] outline-none">
          <option value="" selected>Tanlash (ixtiyoriy)</option>
          <option value="issiqxona">Issiqxona</option>
          <option value="dala">Dala (ochiq maydon)</option>
          <option value="uy">Uy / Tomorqa / Dibek</option>
        </select>
      </div>

      <div>
        <label for="aiAreaValueInput" class="block text-[11px] font-extrabold text-[#402022] mb-1">
3. Maydon (ixtiyoriy)
        </label>
        <div class="flex items-center gap-1.5">
          <input type="number" id="aiAreaValueInput" min="0.1" step="any" value="" placeholder="Maydonni kiriting"
                 class="w-full px-2.5 py-2 rounded-xl bg-white border border-[#EADFCD] text-xs font-extrabold text-[#402022] outline-none">
          <select id="aiAreaUnitSelect"
                  class="px-2 py-2 rounded-xl bg-white border border-[#EADFCD] text-xs font-extrabold text-[#402022] outline-none">
            <option value="" selected>Birlik</option>
            <option value="m2">m²</option>
            <option value="sotix">sotix</option>
            <option value="gektar">ga</option>
          </select>
        </div>
      </div>
    </div>
  `;

  if (anchor && anchor.parentElement) {
    anchor.parentElement.insertBefore(panel, anchor);
  } else {
    modal.appendChild(panel);
  }

  const updateSqmBadge = () => {
    const info = getScannerPlotInfo();
    const badge = document.getElementById('aiAreaSqmPreview');
    if (!badge) return;
    if (!(Number(info.areaSqm) > 0)) {
      badge.textContent = 'Maydon tanlanmagan';
      return;
    }
    const formattedSqm = Number.isInteger(info.areaSqm)
      ? info.areaSqm.toLocaleString('uz-UZ')
      : info.areaSqm.toLocaleString('uz-UZ', { maximumFractionDigits: 1 });
    badge.textContent = `${formattedSqm} m²`;
  };

  panel.querySelector('#aiAreaValueInput')?.addEventListener('input', updateSqmBadge);
  panel.querySelector('#aiAreaUnitSelect')?.addEventListener('change', updateSqmBadge);
  panel.querySelector('#aiConditionSelect')?.addEventListener('change', updateSqmBadge);
  updateSqmBadge();
}

function getScannerPlotInfo() {
  const customPlant =
    document.getElementById('aiPlantNameInput')?.value.trim() ||
    document.getElementById('aiPlantName')?.value.trim() ||
    '';

  const rawCond = String(
    document.getElementById('aiConditionSelect')?.value ??
    document.getElementById('aiGrowingCondition')?.value ??
    ''
  ).toLowerCase().trim();

  let conditionType = '';
  let conditionLabel = '';
  if (rawCond.includes('dala') || rawCond.includes('field') || rawCond.includes('ochiq')) {
    conditionType = 'dala';
    conditionLabel = 'Dala (ochiq maydon)';
  } else if (rawCond.includes('uy') || rawCond.includes('home') || rawCond.includes('tomorqa') || rawCond.includes('dibek')) {
    conditionType = 'uy';
    conditionLabel = 'Uy / Tomorqa';
  } else if (rawCond.includes('issiq')) {
    conditionType = 'issiqxona';
    conditionLabel = 'Issiqxona';
  }

  const rawAreaValue = document.getElementById('aiAreaValueInput')?.value ?? document.getElementById('aiAreaSize')?.value ?? '';
  const parsedArea = parseFloat(rawAreaValue);
  const areaValue = Number.isFinite(parsedArea) && parsedArea > 0 ? parsedArea : null;
  const rawUnit = String(
    document.getElementById('aiAreaUnitSelect')?.value ??
    document.getElementById('aiAreaUnit')?.value ??
    ''
  ).toLowerCase().trim();

  let areaUnit = rawUnit;
  let areaSqm = null;
  if (areaValue && ['m2', 'm?', 'sqm'].includes(rawUnit)) {
    areaUnit = 'm2';
    areaSqm = areaValue;
  } else if (areaValue && (rawUnit.includes('sot') || rawUnit === 'ar')) {
    areaUnit = 'sotix';
    areaSqm = areaValue * 100;
  } else if (areaValue && (rawUnit.includes('ga') || rawUnit.includes('ha') || rawUnit.includes('gektar'))) {
    areaUnit = 'gektar';
    areaSqm = areaValue * 10000;
  }

  return { plantName: customPlant, conditionType, conditionLabel, areaValue, areaUnit, areaSqm };
}

function openScannerModal() {
  const modal = document.getElementById('scannerModal');
  if (modal) modal.classList.remove('hidden');
  ensureScannerAgronomyInputs();
  fixScannerUploadLayout();
  applyAiScannerVisualOverhaul();
}

function closeScannerModal() {
  const modal = document.getElementById('scannerModal');
  if (modal) modal.classList.add('hidden');
}

function fixScannerUploadLayout() {
  const dropZone =
    document.getElementById('leafDropZone') ||
    document.querySelector('#scannerModal [class*="border-dashed"]');

  if (!dropZone) return;

  dropZone.style.display = 'flex';
  dropZone.style.flexDirection = 'column';
  dropZone.style.alignItems = 'center';
  dropZone.style.justifyContent = 'center';
  dropZone.style.width = '100%';
  dropZone.style.textAlign = 'center';
  dropZone.style.padding = '20px 16px';

  dropZone.querySelectorAll('p, span, div, label').forEach((el) => {
    if (el.tagName === 'P' || el.tagName === 'DIV') {
      el.style.maxWidth = '100%';
      el.style.wordBreak = 'normal';
      el.style.overflowWrap = 'break-word';
    }
  });

  const buttons = dropZone.querySelectorAll('button, label[for]');
  if (buttons.length >= 2) {
    const parent = buttons[0].parentElement;
    if (parent) {
      parent.style.display = 'flex';
      parent.style.flexWrap = 'wrap';
      parent.style.alignItems = 'center';
      parent.style.justifyContent = 'center';
      parent.style.gap = '12px';
      parent.style.width = '100%';
      parent.style.margin = '12px 0';
    }
    buttons.forEach((b, idx) => {
      b.style.whiteSpace = 'nowrap';
      b.style.width = 'auto';
      b.style.minWidth = '145px';
      b.style.display = 'inline-flex';
      b.style.alignItems = 'center';
      b.style.justifyContent = 'center';
      b.style.gap = '8px';
      b.style.padding = '10px 20px';

      const bTxt = (b.textContent || '').toLowerCase();
      if (bTxt.includes('kamera') || idx === 0) {
        b.classList.add('bogbon-ai-cam-btn');
      } else {
        b.classList.add('bogbon-ai-file-btn');
      }
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  ensureScannerAgronomyInputs();
  fixScannerUploadLayout();
  applyAiScannerVisualOverhaul();
  bindMainCartTelegramOrderBridge();
});

function handleLeafUpload(input) {
  const files = Array.from(input?.files || []);
  if (!files.length) return;

  const remainingSlots = 4 - uploadedLeafImages.length;
  if (remainingSlots <= 0) {
    if (typeof showToast === 'function') showToast('Maksimal 4 ta rasm yuklash mumkin!');
    else alert('Maksimal 4 ta rasm yuklash mumkin!');
    input.value = '';
    return;
  }

  const selectedFiles = files.slice(0, remainingSlots);
  const fileNameEl = document.getElementById('leafFileName');
  if (fileNameEl) fileNameEl.textContent = `Tayyorlanmoqda (${selectedFiles.length} ta rasm)...`;

  selectedFiles.forEach((file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 900;
        let width = img.width;
        let height = img.height;

        if (width > MAX_WIDTH) {
          height = Math.round((height * MAX_WIDTH) / width);
          width = MAX_WIDTH;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        const compressedBase64 = canvas.toDataURL('image/jpeg', 0.8);
        if (uploadedLeafImages.length < 4) {
          uploadedLeafImages.push({
            base64: compressedBase64,
            mimeType: 'image/jpeg',
            name: file.name,
          });
        }
        renderUploadedLeafPreviews();
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });

  input.value = '';
}

function removeLeafImage(index) {
  uploadedLeafImages.splice(index, 1);
  renderUploadedLeafPreviews();
}

function renderUploadedLeafPreviews() {
  const countBadge = document.getElementById('leafImageCount') || document.getElementById('leafCountBadge');
  if (countBadge) {
    countBadge.textContent = `${uploadedLeafImages.length} / 4 ta rasm`;
  }

  const fileNameEl = document.getElementById('leafFileName');
  if (fileNameEl) {
    fileNameEl.textContent =
      uploadedLeafImages.length > 0
        ? `${uploadedLeafImages.length} / 4 ta rasm tayyor`
        : '';
  }

  const singlePreview = document.getElementById('leafPreviewImg');
  if (singlePreview) {
    if (uploadedLeafImages.length > 0) {
      singlePreview.src = uploadedLeafImages[0].base64;
      singlePreview.classList.remove('hidden');
    } else {
      singlePreview.classList.add('hidden');
    }
  }

  let grid = document.getElementById('leafPreviewGrid');
  if (!grid) {
    const dropZone =
      document.getElementById('leafDropZone') ||
      document.querySelector('#scannerModal [class*="border-dashed"]');
    if (dropZone) {
      grid = document.createElement('div');
      grid.id = 'leafPreviewGrid';
      grid.className = 'grid grid-cols-2 sm:grid-cols-4 gap-3 w-full mt-4';
      dropZone.appendChild(grid);
    }
  }

  if (!grid) return;

  if (uploadedLeafImages.length === 0) {
    grid.innerHTML = '';
    return;
  }

  grid.innerHTML = uploadedLeafImages
    .map(
      (item, idx) => `
      <div class="relative rounded-xl overflow-hidden border-2 border-[#FF6800] bg-slate-100 aspect-square shadow-sm">
        <img src="${item.base64}" alt="Rasm ${idx + 1}" class="w-full h-full object-cover">
        <span class="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-[#402022]/85 text-white text-[10px] font-extrabold">${idx + 1}</span>
        <button type="button" onclick="event.stopPropagation(); removeLeafImage(${idx})"
                class="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center justify-center shadow">
          ×
        </button>
      </div>
    `
    )
    .join('');
}

// =========================================================================
// 2. KATALOG MAHSULOTLARI VA RASMLARINI TO'LIQ YIG'ISH (Supabase + Katalog)
// =========================================================================
function collectBogbonCatalogItems() {
  const list = [];
  const seenNames = new Set();

  const extractImageUrl = (item) => {
    if (!item || typeof item !== 'object') return '';
    if (Array.isArray(item.images) && item.images.length > 0) {
      const first = item.images[0];
      if (typeof first === 'string' && first.trim()) return first.trim();
      if (first && typeof first === 'object' && (first.url || first.src)) return String(first.url || first.src).trim();
    }
    const candidates = [
      item.image,
      item.image_url,
      item.imageUrl,
      item.img,
      item.photo,
      item.photo_url,
      item.picture,
      item.thumbnail,
    ];
    for (const c of candidates) {
      if (typeof c === 'string' && c.trim()) return c.trim();
    }
    return '';
  };

  const addItems = (arr, defaultSection) => {
    if (!Array.isArray(arr)) return;
    arr.forEach((item) => {
      const name = (item.name || item.title || '').trim();
      if (!name) return;
      const key = name.toLowerCase();
      const image = extractImageUrl(item);

      const group = item.subCategory || item.subcategory || item.group || item.category || defaultSection;
      const comp = item.composition || item.active_ingredient || '';
      const desc = item.description || item.desc || item.usage || '';
      const priceNum =
        Number(item.priceNum) ||
        parseFloat(String(item.price || item.price_uzs || '0').replace(/[^\d.]/g, '')) ||
        0;
      const unit = item.unit || item.weight || 'dona / qadoq';

      if (seenNames.has(key)) {
        const prev = list.find((x) => x.name.toLowerCase() === key);
        if (prev) {
          if (image && !prev.image) prev.image = image;
          if (priceNum > 0 && !prev.priceNum) prev.priceNum = priceNum;
          if (item.id && !prev.id) prev.id = item.id;
        }
        return;
      }
      seenNames.add(key);

      list.push({
        id: item.id || `cat-${list.length + 1}`,
        name,
        group,
        comp,
        desc,
        priceNum,
        unit,
        image,
      });
    });
  };

  // 1) Window global massivlari
  if (typeof window !== 'undefined') {
    if (Array.isArray(window.ALL_PRODUCTS)) addItems(window.ALL_PRODUCTS, 'Katalog');
    if (Array.isArray(window.allProducts)) addItems(window.allProducts, 'Katalog');
    if (Array.isArray(window.SUPABASE_PRODUCTS)) addItems(window.SUPABASE_PRODUCTS, 'Katalog');
    if (Array.isArray(window.products)) addItems(window.products, 'Katalog');
    if (Array.isArray(window.CHEMICALS_DATA)) addItems(window.CHEMICALS_DATA, 'Himoya vositalari');
    if (Array.isArray(window.FERTILIZERS_DATA)) addItems(window.FERTILIZERS_DATA, 'Mineral o‘g‘it');
    if (Array.isArray(window.SEEDS_DATA)) addItems(window.SEEDS_DATA, 'Urug‘lar');
    if (Array.isArray(window.IRRIGATION_DATA)) addItems(window.IRRIGATION_DATA, 'Sug‘orish');
    if (Array.isArray(window.FLOWERS_DATA)) addItems(window.FLOWERS_DATA, 'Bog‘bon gullari');
    if (Array.isArray(window.AGROGOODS_DATA)) addItems(window.AGROGOODS_DATA, 'Q/X tovarlari');
  }

  // 2) Global scope massivlari (const/let)
  try { if (typeof CHEMICALS_DATA !== 'undefined') addItems(CHEMICALS_DATA, 'Himoya vositalari'); } catch (_) {}
  try { if (typeof FERTILIZERS_DATA !== 'undefined') addItems(FERTILIZERS_DATA, 'Mineral o‘g‘it'); } catch (_) {}
  try { if (typeof SEEDS_DATA !== 'undefined') addItems(SEEDS_DATA, 'Urug‘lar'); } catch (_) {}
  try { if (typeof IRRIGATION_DATA !== 'undefined') addItems(IRRIGATION_DATA, 'Sug‘orish'); } catch (_) {}
  try { if (typeof FLOWERS_DATA !== 'undefined') addItems(FLOWERS_DATA, 'Bog‘bon gullari'); } catch (_) {}
  try { if (typeof AGROGOODS_DATA !== 'undefined') addItems(AGROGOODS_DATA, 'Q/X tovarlari'); } catch (_) {}

  // 3) localStorage dagi keshlangan kataloglar (agar sahifa yangilangan bo'lsa)
  try {
    ['bogbon_products_cache', 'bogbon_catalog_cache', 'supabase_products'].forEach((k) => {
      const raw = localStorage.getItem(k);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) addItems(parsed, 'Katalog');
      }
    });
  } catch (_) {}

  return list;
}

function matchCatalogProduct(recName) {
  const catalog = collectBogbonCatalogItems();
  const q = String(recName || '').toLowerCase().trim();
  if (!q) return null;

  const cleanStr = (s) => s.toLowerCase().replace(/[^a-z0-9а-яёўқғҳ\s]/gi, ' ').replace(/\s+/g, ' ').trim();
  const qClean = cleanStr(q);

  return (
    catalog.find((c) => c.name.toLowerCase() === q) ||
    catalog.find((c) => cleanStr(c.name) === qClean) ||
    catalog.find((c) => c.name.toLowerCase().includes(q) || q.includes(c.name.toLowerCase())) ||
    catalog.find((c) => {
      const firstWord = qClean.split(/\s+/)[0];
      return firstWord && firstWord.length >= 4 && cleanStr(c.name).includes(firstWord);
    }) ||
    null
  );
}

function buildProductThumbHtml(imageUrl, productName) {
  const safeName = escapeScannerHtml(productName || 'Preparat');
  if (imageUrl) {
    return `
      <div class="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#FBF7F0] border border-[#EADFCD] p-1.5 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs">
        <img src="${escapeScannerHtml(imageUrl)}" alt="${safeName}"
             onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"
             class="w-full h-full object-contain rounded-xl">
        <div style="display:none;" class="w-full h-full items-center justify-center text-[#C24E00] text-xl">
          <i class="fa-solid fa-flask-vial"></i>
        </div>
      </div>
    `;
  }
  return `
    <div class="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#FBF7F0] border border-[#EADFCD] flex items-center justify-center shrink-0 text-[#C24E00] text-2xl shadow-2xs">
      <i class="fa-solid fa-flask-vial"></i>
    </div>
  `;
}

function calculateTreatmentDosage(rec, matchedProduct, areaSqm, conditionType) {
  if (rec && typeof rec === 'object' && rec.calculated_amount) {
    return {
      amountFormatted: String(rec.calculated_amount),
      waterFormatted: String(rec.water_volume || ''),
      cartQty: Math.max(1, Number(rec.recommended_cart_qty) || Math.ceil(areaSqm / 250)),
    };
  }

  const text = `${rec?.name || ''} ${rec?.dose || ''} ${rec?.dosage || ''} ${rec?.usage || ''} ${matchedProduct?.comp || ''} ${matchedProduct?.group || ''}`.toLowerCase();

  let waterPer100m2 = 6;
  if (conditionType === 'dala') waterPer100m2 = 4;
  else if (conditionType === 'uy') waterPer100m2 = 3;

  let dosePer100m2 = 25;
  let unit = 'ml';

  if (text.includes('kg') || text.includes('o‘g‘it') || text.includes('ugit') || text.includes('azot') || text.includes('npk') || text.includes('ammofos')) {
    unit = 'g';
    dosePer100m2 = conditionType === 'dala' ? 350 : 250;
  } else if (text.includes('fung') || text.includes('zamburug') || text.includes('bordo') || text.includes('oltingugurt')) {
    unit = 'g';
    dosePer100m2 = conditionType === 'issiqxona' ? 30 : 25;
  } else if (text.includes('insek') || text.includes('hasharot') || text.includes('oq qanot') || text.includes('shira') || text.includes('kanal')) {
    unit = 'ml';
    dosePer100m2 = conditionType === 'issiqxona' ? 20 : 15;
  } else if (text.includes('biostim') || text.includes('aminokislota') || text.includes('gum')) {
    unit = 'ml';
    dosePer100m2 = 30;
  }

  const totalWaterLiters = Math.max(0.5, (areaSqm / 100) * waterPer100m2);
  let totalAmount = (areaSqm / 100) * dosePer100m2;

  if (unit === 'ml' && totalAmount >= 1000) {
    totalAmount = Number((totalAmount / 1000).toFixed(2));
    unit = 'l';
  } else if (unit === 'g' && totalAmount >= 1000) {
    totalAmount = Number((totalAmount / 1000).toFixed(2));
    unit = 'kg';
  } else {
    totalAmount = totalAmount < 10 ? Number(totalAmount.toFixed(1)) : Math.round(totalAmount);
  }

  const cartQty = Math.max(1, Math.ceil(areaSqm / 250));

  return {
    amountFormatted: `${totalAmount.toLocaleString('uz-UZ')} ${unit}`,
    waterFormatted: `${totalWaterLiters < 10 ? totalWaterLiters.toFixed(1) : Math.round(totalWaterLiters)} l suv`,
    cartQty,
  };
}

function stripRecommendationCartButtons(containerEl) {
  if (!containerEl) return;
  const smetaBlock = containerEl.querySelector('#aiCalculatedDosageList');

  containerEl.querySelectorAll('button').forEach((btn) => {
    if (smetaBlock && smetaBlock.contains(btn)) return;
    const txt = (btn.textContent || '').trim().toLowerCase();
    if (
      txt.includes('savatga') ||
      txt.includes('savat') ||
      btn.querySelector('.fa-cart-plus, .fa-shopping-cart, .fa-check')
    ) {
      btn.remove();
    }
  });
}

// =========================================================================
// 3. ASOSIY KATALOG SAVATI BILAN TO'LIQ SINXRONIZATSIYA VA OCHISH OQIMI
// =========================================================================
function syncCartWithLocalStorage() {
  if (!Array.isArray(window.cart)) {
    try {
      const saved = JSON.parse(
        localStorage.getItem('bogbon_cart_v2') ||
        localStorage.getItem('bogbon_cart') ||
        localStorage.getItem('cart') ||
        '[]'
      );
      window.cart = Array.isArray(saved) ? saved : [];
    } catch (_) {
      window.cart = [];
    }
  }
  try {
    localStorage.setItem('bogbon_cart_v2', JSON.stringify(window.cart));
    localStorage.setItem('bogbon_cart', JSON.stringify(window.cart));
    localStorage.setItem('cart', JSON.stringify(window.cart));
  } catch (_) {}
}

function hasMainCartUiAvailable() {
  return (
    Boolean(document.getElementById('cartModal') || document.getElementById('cartDrawer')) ||
    typeof window.toggleCartModal === 'function' ||
    typeof window.openCartModal === 'function' ||
    typeof window.openCart === 'function'
  );
}

function refreshMainCartDrawer() {
  syncCartWithLocalStorage();
  const fns = [
    'renderCart',
    'renderCartDrawer',
    'renderCartItems',
    'updateCartUI',
    'updateCartDrawer',
    'syncCartBadges',
    'updateCartCount',
    'updateCartBadge',
  ];
  fns.forEach((fnName) => {
    if (typeof window[fnName] === 'function') {
      try {
        window[fnName]();
      } catch (_) {}
    }
  });

  // Savat badge raqamini qo'lda ham yangilaymiz
  const totalQty = (window.cart || []).reduce((sum, item) => sum + (Number(item.qty) || 1), 0);
  document.querySelectorAll('#cartCount, #headerCartCount, .cart-badge, [data-cart-count]').forEach((el) => {
    el.textContent = String(totalQty);
    if (totalQty > 0) el.classList.remove('hidden');
  });
}

function fillCartCustomerInputsFromScanner() {
  const ctx = window.lastScannerContext || lastScannerContext || getScannerPlotInfo();
  if (!ctx) return;

  if (ctx.clientName) {
    const nameInputs = document.querySelectorAll(
      'input[placeholder*="Ism" i], input[name*="name" i], #cartClientName, #orderClientName, #customerName'
    );
    nameInputs.forEach((el) => {
      if (el && el.id !== 'aiClientName' && !el.value.trim()) {
        el.value = ctx.clientName;
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
  }

  if (ctx.clientPhone) {
    const phoneInputs = document.querySelectorAll(
      'input[placeholder*="998"], input[type="tel"], #cartClientPhone, #orderClientPhone, #customerPhone'
    );
    phoneInputs.forEach((el) => {
      if (el && el.id !== 'aiClientPhone' && !el.value.trim()) {
        el.value = ctx.clientPhone;
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
  }
}

function addSingleRowToMainCart(row, qty, options = {}) {
  const count = Math.max(1, Number(qty) || 1);
  const matched = matchCatalogProduct(row.name);
  const targetId = matched?.id || row.matchedId || row.id;
  const finalName = matched?.name || row.name;
  const finalPrice = matched?.priceNum || row.priceNum || 0;
  const finalImage = matched?.image || row.image || '';
  const finalGroup = matched?.group || row.group || 'Himoya vositalari';
  const finalUnit = matched?.unit || row.unit || 'dona';
  const normName = String(finalName || '').toLowerCase().trim();

  syncCartWithLocalStorage();

  const existingItem = window.cart.find(
    (c) =>
      (targetId && String(c.id) === String(targetId)) ||
      String(c.name || '').toLowerCase().trim() === normName
  );

  if (existingItem) {
    existingItem.qty = (Number(existingItem.qty) || 0) + count;
    if (finalPrice > 0 && !existingItem.price) {
      existingItem.price = finalPrice;
      existingItem.priceNum = finalPrice;
    }
    if (finalImage && !existingItem.image) existingItem.image = finalImage;
    if (row.calculatedAmount) {
      existingItem.note = `Kerak: ${row.calculatedAmount}${row.waterVolume ? ` (${row.waterVolume})` : ''}`;
    }
  } else {
    window.cart.push({
      id: targetId,
      name: finalName,
      category: finalGroup,
      group: finalGroup,
      price: finalPrice,
      priceNum: finalPrice,
      image: finalImage,
      qty: count,
      unit: finalUnit,
      note: row.calculatedAmount
        ? `Kerak: ${row.calculatedAmount}${row.waterVolume ? ` (${row.waterVolume})` : ''}`
        : undefined,
    });
  }

  if (typeof window.saveCart === 'function') {
    try {
      window.saveCart();
    } catch (_) {}
  }

  fillCartCustomerInputsFromScanner();
  if (!options.silentRefresh) {
    refreshMainCartDrawer();
  }
}

function transferSmetaToCatalogAndOpenCart(triggerBtn) {
  if (!Array.isArray(smetaCartRows) || smetaCartRows.length === 0) return;

  // 1) Barcha hisoblangan preparatlarni asosiy katalog savatiga o'tkazamiz
  smetaCartRows.forEach((row) => {
    addSingleRowToMainCart(row, row.qty, { silentRefresh: true });
  });
  refreshMainCartDrawer();

  // Kabinetda katalog savati (#cartModal / #cartDrawer) yo'q bo'lsa,
  // redirect qilmasdan zayafkani to'g'ridan-to'g'ri Telegramga yuboramiz
  if (!hasMainCartUiAvailable()) {
    sendSmetaOrderToTelegram(triggerBtn || document.getElementById('aiSendOrderTelegramBtn'), {
      fromMainCart: false,
    });
    return;
  }

  // 2) AI Skaner oynasini yopamiz
  closeScannerModal();

  // 3) Katalog (Himoya vositalari / Katalog) bo'limiga o'tamiz
  if (typeof window.switchMainView === 'function') {
    try {
      window.switchMainView('chemicals');
    } catch (_) {
      try {
        window.switchMainView('catalog');
      } catch (__) {}
    }
  } else {
    const catalogSection =
      document.getElementById('catalogSection') ||
      document.getElementById('chemicalsSection') ||
      document.getElementById('productsGrid')?.parentElement;
    if (catalogSection) {
      catalogSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  // 4) Katalog savati (zayafka) oynasini ochamiz va mijoz ma'lumotlarini to'ldiramiz
  setTimeout(() => {
    if (typeof window.toggleCartModal === 'function') {
      const cartModal = document.getElementById('cartModal') || document.getElementById('cartDrawer');
      if (!cartModal || cartModal.classList.contains('hidden')) {
        window.toggleCartModal();
      }
    } else if (typeof window.openCartModal === 'function') {
      window.openCartModal();
    } else if (typeof window.openCart === 'function') {
      window.openCart();
    } else {
      const cartBtn =
        document.getElementById('headerCartBtn') ||
        document.querySelector('[onclick*="toggleCart"], [onclick*="openCart"], button .fa-shopping-cart')?.closest('button');
      if (cartBtn) cartBtn.click();
    }

    refreshMainCartDrawer();
    fillCartCustomerInputsFromScanner();

    if (typeof window.showToast === 'function') {
      window.showToast(`${smetaCartRows.length} ta mahsulot katalog savatiga o‘tkazildi. Endi zayafka yuboring!`);
    }
  }, 150);
}

function getCurrentCartItemsForOrder() {
  if (Array.isArray(window.cart) && window.cart.length > 0) {
    return window.cart.map((c) => ({
      name: c.name || c.title || 'Mahsulot',
      group: c.group || c.category || 'Agropreparat',
      qty: Number(c.qty || 1),
      priceNum: Number(c.priceNum || c.price || 0),
      calculatedAmount: c.note || '',
      waterVolume: '',
    }));
  }
  return smetaCartRows.map((r) => ({ ...r }));
}

async function sendSmetaOrderToTelegram(btnEl, options = {}) {
  const fromMainCart = Boolean(options?.fromMainCart);
  const itemsSource = fromMainCart ? getCurrentCartItemsForOrder() : smetaCartRows;
  if (!itemsSource || !itemsSource.length) return;

  const ctx = window.lastScannerContext || lastScannerContext || getScannerPlotInfo();

  const domName =
    Array.from(
      document.querySelectorAll('input[placeholder*="Ism" i], input[name*="name" i], #cartClientName, #customerName, #aiClientName')
    )
      .map((el) => (el.value || '').trim())
      .find(Boolean) || '';

  const domPhone =
    Array.from(
      document.querySelectorAll('input[placeholder*="998"], input[type="tel"], #cartClientPhone, #customerPhone, #aiClientPhone')
    )
      .map((el) => (el.value || '').trim())
      .find(Boolean) || '';

  const finalName = domName || (ctx.clientName || '').trim() || 'Mijoz';
  const finalPhone = domPhone || (ctx.clientPhone || '').trim() || '-';

  const originalHtml = btnEl ? btnEl.innerHTML : '';
  if (btnEl) {
    btnEl.disabled = true;
    btnEl.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Yuborilmoqda...';
  }

  let totalSum = 0;
  const itemsLines = itemsSource.map((r, idx) => {
    const qty = Number(r.qty || 1);
    const lineSum = (Number(r.priceNum) || 0) * qty;
    totalSum += lineSum;
    const pricePart = lineSum > 0 ? `${lineSum.toLocaleString('uz-UZ')} so‘m` : 'Narxi kelishiladi';
    const amtText = r.calculatedAmount || r.note || '';
    const waterText = r.waterVolume ? ` (${r.waterVolume})` : '';
    return (
      `${idx + 1}. <b>${escapeScannerHtml(r.name)}</b> — <b>${qty} ta</b>\n` +
      (amtText ? `   • Kerakli miqdor: <i>${escapeScannerHtml(amtText)}</i>${escapeScannerHtml(waterText)}\n` : '') +
      `   • Summa: ${pricePart}`
    );
  });

  const rawPhone = String(finalPhone || '').trim();
  const digitsOnly = rawPhone.replace(/[^0-9]/g, '');
  const cleanPhoneDisplay = escapeScannerHtml(rawPhone || '-');
  const telHref = digitsOnly ? `tel:+${digitsOnly.replace(/^998/, '998')}` : '';

  const orderMessage =
    `🛒 <b>KATALOG SAVATI BUYURTMASI (AI SKANER ZAYAFKASI)</b>\n` +
    `👤 <b>Mijoz:</b> ${escapeScannerHtml(finalName)}\n` +
    `📞 <b>Telefon:</b> ${telHref ? `<a href="${telHref}">${cleanPhoneDisplay}</a>` : `<code>${cleanPhoneDisplay}</code>`}\n` +
    (ctx.plantName || ctx.crop ? `🌿 <b>O‘simlik:</b> ${escapeScannerHtml(ctx.plantName || ctx.crop)}\n` : '') +
    (ctx.conditionLabel ? `🏡 <b>Sharoit:</b> ${escapeScannerHtml(ctx.conditionLabel)}\n` : '') +
    (ctx.areaSqm ? `📐 <b>Maydon:</b> ${ctx.areaValue} ${escapeScannerHtml(ctx.areaUnit)} (${ctx.areaSqm} m²)\n` : '') +
    (ctx.problem ? `🔍 <b>Tashxis:</b> ${escapeScannerHtml(ctx.problem)}\n` : '') +
    `\n📦 <b>Buyurtma vositalari:</b>\n${itemsLines.join('\n')}\n` +
    (totalSum > 0
      ? `\n💰 <b>Jami hisoblangan summa:</b> <b>${totalSum.toLocaleString('uz-UZ')} so‘m</b>`
      : '\n💰 <b>Jami:</b> Menejer bilan kelishiladi');

  try {
    const res = await fetch('/api/diagnose', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'order_smeta',
        separateMessage: true,
        clientName: finalName,
        clientPhone: finalPhone,
        telegramOrderMessage: orderMessage,
        orderItems: itemsSource,
        plantName: ctx.plantName || ctx.crop,
        conditionLabel: ctx.conditionLabel,
        areaSqm: ctx.areaSqm,
      }),
    });

    const data = await res.json();
    if (!res.ok || data.error) {
      throw new Error(data.error || 'Zayafka yuborishda xatolik');
    }

    if (typeof window.showToast === 'function') {
      window.showToast('Zayafka Telegramga yuborildi!');
    }

    if (btnEl) {
      btnEl.innerHTML = '<i class="fa-solid fa-check"></i> Zayafka yuborildi';
      btnEl.classList.add('bg-emerald-700');
    }
  } catch (err) {
    if (typeof window.showToast === 'function') {
      window.showToast(`Xatolik: ${err.message}`);
    } else {
      alert(`Xatolik: ${err.message}`);
    }
    if (btnEl) {
      btnEl.disabled = false;
      btnEl.innerHTML = originalHtml;
    }
  }
}

function bindMainCartTelegramOrderBridge() {
  if (window.__bogbonCartOrderBridgeBound) return;
  window.__bogbonCartOrderBridgeBound = true;

  document.addEventListener(
    'click',
    (e) => {
      const btn = e.target.closest('button');
      if (!btn || btn.id === 'aiSendOrderTelegramBtn') return;
      const txt = (btn.textContent || '').trim().toLowerCase();
      const inCartArea = btn.closest('#cartModal, #cartDrawer, [id*="cart" i]');
      if (inCartArea && (txt.includes('telegramga yuborish') || txt.includes('buyurtma berish'))) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        sendSmetaOrderToTelegram(btn, { fromMainCart: true });
      }
    },
    true
  );
}

// =========================================================================
// 4. TASHXIS NATIJALARINI YANGI DIZAYN + KATALOG RASMLARI BILAN CHIZISH
// =========================================================================
function cleanDiagnosisHeaderAndInjectImages(data, containerEl) {
  if (!containerEl) return;

  let replacedWithLogo = false;
  containerEl.querySelectorAll('span, div, p').forEach((el) => {
    if (el.children.length > 2) return;
    const txt = (el.textContent || '').trim();
    if (/Bog.?bon\s*199\+|Agro-Baza|Gemini AI/i.test(txt)) {
      if (!replacedWithLogo) {
        el.outerHTML = getHeaderBogbonLogoClone();
        replacedWithLogo = true;
      } else {
        el.remove();
      }
    } else if (/Ishonchlilik\s*:/i.test(txt)) {
      el.remove();
    }
  });

  const recs = Array.isArray(data?.recommendations)
    ? data.recommendations
    : Array.isArray(data?.products)
      ? data.products
      : Array.isArray(data?.treatments)
        ? data.treatments
        : [];

  recs.forEach((rec) => {
    const recName = typeof rec === 'string' ? rec : rec.name || rec.product || rec.title || '';
    if (!recName) return;
    const matched = matchCatalogProduct(recName);
    const imgUrl = matched?.image || (typeof rec === 'object' ? (rec.image || rec.image_url || '') : '');

    const titleEl = Array.from(containerEl.querySelectorAll('h3, h4, strong, span, div')).find(
      (el) =>
        el.children.length === 0 &&
        !el.closest('#aiCalculatedDosageList') &&
        (el.textContent || '').trim().toLowerCase().includes(recName.toLowerCase())
    );

    if (titleEl) {
      const cardBox = titleEl.closest('.rounded-2xl, .rounded-xl, .border, div[class*="p-"]');
      if (cardBox && !cardBox.dataset.bogbonImgInjected) {
        cardBox.dataset.bogbonImgInjected = '1';
        cardBox.style.background = 'rgba(255, 255, 255, 0.96)';
        cardBox.style.borderColor = '#EADFCD';

        const oldInner = cardBox.innerHTML;
        cardBox.innerHTML = `
          <div class="flex items-start gap-3">
            ${buildProductThumbHtml(imgUrl, recName)}
            <div class="min-w-0 flex-1">${oldInner}</div>
          </div>
        `;
      }
    }
  });
}

function enhanceDiagnosisWithQuantities(data, containerEl) {
  if (!containerEl) return;
  const info = window.lastScannerContext || lastScannerContext || getScannerPlotInfo();
  if (data?.crop) info.crop = data.crop;
  if (data?.problem) info.problem = data.problem;
  window.lastScannerContext = info;
  fillCartCustomerInputsFromScanner();

  cleanDiagnosisHeaderAndInjectImages(data, containerEl);
  stripRecommendationCartButtons(containerEl);

  if (!containerEl.querySelector('#aiPlotSummaryBanner')) {
    const banner = document.createElement('div');
    banner.id = 'aiPlotSummaryBanner';
    banner.className =
      'mb-3 p-3 rounded-2xl bg-[#FBF7F0] border border-[#EADFCD] flex flex-wrap items-center justify-between gap-2 text-xs';

    const sqmTxt = Number(info.areaSqm) > 0
      ? (Number.isInteger(info.areaSqm) ? info.areaSqm.toLocaleString('uz-UZ') : info.areaSqm.toLocaleString('uz-UZ', { maximumFractionDigits: 1 }))
      : 'kiritilmagan';

    banner.innerHTML = `
      <div class="flex flex-wrap items-center gap-2 font-bold text-[#402022]">
        <span><i class="fa-solid fa-leaf text-[#FF6800]"></i> O‘simlik: <strong>${escapeScannerHtml(info.plantName || data?.crop || 'Rasmdan aniqlandi')}</strong></span>
        <span>·</span>
        <span><i class="fa-solid fa-house-chimney-window text-[#FF6800]"></i> Sharoit: <strong>${escapeScannerHtml(info.conditionLabel || 'tanlanmagan')}</strong></span>
        <span>·</span>
        <span><i class="fa-solid fa-ruler-combined text-[#FF6800]"></i> Maydon: <strong>${escapeScannerHtml(Number(info.areaSqm) > 0 ? `${info.areaValue} ${info.areaUnit} (${sqmTxt} m²)` : 'tanlanmagan')}</strong></span>
      </div>
    `;
    containerEl.prepend(banner);
  }

  const recs = Array.isArray(data?.recommendations)
    ? data.recommendations
    : Array.isArray(data?.products)
      ? data.products
      : Array.isArray(data?.treatments)
        ? data.treatments
        : [];

  if (data?.aiAvailable === false) return;

  if (!info.conditionType || !(Number(info.areaSqm) > 0)) {
    const contextNotice = document.createElement('div');
    contextNotice.className = 'mt-3 p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold leading-relaxed';
    contextNotice.textContent = 'Aniq preparat miqdori va suv sarfini hisoblash uchun sharoitni hamda maydon qiymati va birligini tanlang. Hozirgi xulosa faqat rasm va kiritilgan izohga asoslanadi.';
    containerEl.appendChild(contextNotice);
    return;
  }

  if (!recs.length || containerEl.querySelector('#aiCalculatedDosageList')) return;

  smetaCartRows = recs.map((rec, i) => {
    const recName = typeof rec === 'string' ? rec : rec.name || rec.product || rec.title || `Vosita ${i + 1}`;
    const recNote = typeof rec === 'string' ? '' : rec.reason || rec.desc || rec.how_to_use || rec.usage || '';
    const matched = matchCatalogProduct(recName);
    const calc = calculateTreatmentDosage(rec, matched, info.areaSqm, info.conditionType);
    const imgUrl = matched?.image || (typeof rec === 'object' ? (rec.image || rec.image_url || '') : '');

    return {
      id: matched?.id || `smeta-${i}-${recName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      matchedId: matched?.id || null,
      name: matched?.name || recName,
      group: matched?.group || (typeof rec === 'object' ? rec.group : '') || 'Himoya vositalari',
      note: recNote,
      calculatedAmount: calc.amountFormatted,
      waterVolume: calc.waterFormatted,
      priceNum: matched?.priceNum || 0,
      unit: matched?.unit || 'dona',
      image: imgUrl,
      qty: calc.cartQty,
    };
  });

  const listBox = document.createElement('div');
  listBox.id = 'aiCalculatedDosageList';
  listBox.className = 'mt-3 space-y-2.5';

  listBox.innerHTML = `
    <div class="text-xs font-black uppercase tracking-wider text-[#402022] flex items-center gap-1.5">
      <i class="fa-solid fa-calculator text-[#FF6800]"></i>
      <span>Maydon uchun hisoblangan miqdor va savat</span>
    </div>
  `;

  smetaCartRows.forEach((row) => {
    const card = document.createElement('div');
    card.className =
      'p-3 rounded-2xl bg-white/95 border border-[#EADFCD] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs';

    const updatePriceText = () => {
      const priceEl = card.querySelector('.ai-row-price');
      if (!priceEl) return;
      const lineSum = (row.priceNum || 0) * row.qty;
      priceEl.innerHTML =
        lineSum > 0
          ? `Narx: <strong class="text-[#C24E00]">${lineSum.toLocaleString('uz-UZ')} so‘m</strong> (${row.priceNum.toLocaleString('uz-UZ')} so‘m / ${escapeScannerHtml(row.unit)})`
          : 'Narx: menejer bilan kelishiladi';
    };

    card.innerHTML = `
      <div class="flex items-center gap-3 min-w-0 flex-1">
        ${buildProductThumbHtml(row.image, row.name)}
        <div class="space-y-1 min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-xs sm:text-sm font-black text-[#402022]">${escapeScannerHtml(row.name)}</span>
            <span class="px-2 py-0.5 rounded-full bg-[#FBF7F0] text-[#C24E00] text-[11px] font-black">
              Kerak: ${escapeScannerHtml(row.calculatedAmount)}
            </span>
            ${row.waterVolume ? `<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-extrabold">${escapeScannerHtml(row.waterVolume)}</span>` : ''}
          </div>
          ${row.note ? `<p class="text-[11px] text-slate-600 leading-snug">${escapeScannerHtml(row.note)}</p>` : ''}
          <div class="ai-row-price text-[11px] font-bold text-slate-500"></div>
        </div>
      </div>

      <div class="flex items-center justify-end gap-2 shrink-0">
        <div class="flex items-center bg-[#FBF7F0] rounded-full border border-[#EADFCD] px-1 py-0.5">
          <button type="button" class="ai-qty-minus w-7 h-7 rounded-full hover:bg-[#FBF7F0] text-[#402022] font-black text-sm">−</button>
          <span class="ai-qty-val px-2.5 text-xs font-black text-[#402022] min-w-[24px] text-center">${row.qty}</span>
          <button type="button" class="ai-qty-plus w-7 h-7 rounded-full hover:bg-[#FBF7F0] text-[#402022] font-black text-sm">+</button>
        </div>

        <button type="button" class="ai-add-cart-btn bogbon-ai-cam-btn px-3.5 py-2 text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer">
          <i class="fa-solid fa-cart-plus text-[#FF6800]"></i>
          <span>Savatga</span>
        </button>
      </div>
    `;

    updatePriceText();

    const qtyEl = card.querySelector('.ai-qty-val');
    const minusBtn = card.querySelector('.ai-qty-minus');
    const plusBtn = card.querySelector('.ai-qty-plus');
    const addBtn = card.querySelector('.ai-add-cart-btn');

    minusBtn?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      row.qty = Math.max(1, row.qty - 1);
      if (qtyEl) qtyEl.textContent = String(row.qty);
      updatePriceText();
    });

    plusBtn?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      row.qty += 1;
      if (qtyEl) qtyEl.textContent = String(row.qty);
      updatePriceText();
    });

    addBtn?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      addSingleRowToMainCart(row, row.qty);
      addBtn.innerHTML = '<i class="fa-solid fa-check text-[#FF6800]"></i> <span>Qo‘shildi</span>';
      if (typeof window.showToast === 'function') {
        window.showToast(`"${row.name}" (${row.qty} dona) katalog savatiga qo‘shildi`);
      }
    });

    listBox.appendChild(card);
  });

  const orderWrap = document.createElement('div');
  orderWrap.id = 'aiSmetaOrderActionBox';
  orderWrap.className = 'pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5';
  const orderHintText = hasMainCartUiAvailable()
    ? 'Mahsulotlar katalog savatiga o‘tadi va zayafka oynasi ochiladi'
    : 'Mahsulotlar savatga saqlanadi va zayafka Telegramga yuboriladi';
  orderWrap.innerHTML = `
    <span class="text-[11px] font-bold text-[#402022] bg-white/90 px-3 py-1.5 rounded-full border border-[#EADFCD]">
      <i class="fa-solid fa-cart-arrow-down text-[#FF6800] mr-1"></i>
      ${orderHintText}
    </span>
    <button type="button" id="aiSendOrderTelegramBtn"
            class="bogbon-ai-primary-btn px-5 py-3 rounded-full text-xs sm:text-sm font-black flex items-center justify-center gap-2 cursor-pointer">
      <i class="fa-solid fa-bag-shopping text-base"></i>
      <span>Buyurtma berish</span>
    </button>
  `;

  orderWrap.querySelector('#aiSendOrderTelegramBtn')?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    transferSmetaToCatalogAndOpenCart(e.currentTarget);
  });

  listBox.appendChild(orderWrap);
  containerEl.appendChild(listBox);
}

async function analyzePlantAI() {
  ensureScannerAgronomyInputs();
  applyAiScannerVisualOverhaul();
  syncImagesFromWindowGlobals();

  const btn = document.getElementById('aiAnalyzeBtn');
  const output = document.getElementById('aiDiagnosisOutput');
  const rawNotes = document.getElementById('aiUserNotes')?.value.trim() || '';
  const nameInput = document.getElementById('aiClientName');
  const phoneInput = document.getElementById('aiClientPhone');
  const clientName = nameInput ? nameInput.value.trim() : '';
  const clientPhone = phoneInput ? phoneInput.value.trim() : '';
  const plotInfo = getScannerPlotInfo();

  lastScannerContext = {
    ...plotInfo,
    clientName,
    clientPhone,
    problem: '',
    crop: plotInfo.plantName,
  };
  window.lastScannerContext = lastScannerContext;

  if (!clientName || clientName.length < 2) {
    if (typeof showToast === 'function') showToast('Iltimos, avval ismingizni kiriting!');
    else alert('Iltimos, avval ismingizni kiriting!');
    if (nameInput) {
      nameInput.classList.add('border-rose-500', 'ring-2', 'ring-rose-200');
      nameInput.focus();
    }
    return;
  } else if (nameInput) {
    nameInput.classList.remove('border-rose-500', 'ring-2', 'ring-rose-200');
  }

  const phoneDigits = clientPhone.replace(/[^0-9]/g, '');
  if (!clientPhone || phoneDigits.length < 9) {
    if (typeof showToast === 'function') showToast('Iltimos, telefon raqamingizni to‘liq kiriting!');
    else alert('Iltimos, telefon raqamingizni to‘liq kiriting!');
    if (phoneInput) {
      phoneInput.classList.add('border-rose-500', 'ring-2', 'ring-rose-200');
      phoneInput.focus();
    }
    return;
  } else if (phoneInput) {
    phoneInput.classList.remove('border-rose-500', 'ring-2', 'ring-rose-200');
  }

  if (uploadedLeafImages.length === 0) {
    if (typeof showToast === 'function') showToast('Iltimos, kamida 1 ta o‘simlik rasmini yuklang!');
    else alert('Iltimos, kamida 1 ta o‘simlik rasmini yuklang!');
    return;
  }

  const enrichedNotes = [
    plotInfo.plantName ? `O‘simlik nomi: ${plotInfo.plantName}` : '',
    plotInfo.conditionLabel ? `Sharoit: ${plotInfo.conditionLabel}` : '',
    plotInfo.areaSqm ? `Maydon: ${plotInfo.areaValue} ${plotInfo.areaUnit} (${plotInfo.areaSqm} m²)` : '',
    rawNotes ? `Qo‘shimcha izoh: ${rawNotes}` : '',
  ].filter(Boolean).join(' | ');

  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Tahlil qilinmoqda...';
  }
  if (output) {
    output.classList.remove('hidden');
    const contextText = plotInfo.conditionType && plotInfo.areaSqm
      ? `Sharoit va ${plotInfo.areaSqm.toLocaleString('uz-UZ')} m² maydon bilan`
      : 'Kiritilgan rasm va izoh asosida';
    output.innerHTML = `
      <div class="flex items-center justify-center gap-2 py-6 text-[#402022] font-bold bg-white/95 rounded-2xl border border-[#EADFCD]">
        <i class="fa-solid fa-microscope fa-bounce text-[#FF6800] text-lg"></i>
        <span>${uploadedLeafImages.length} ta rasm ${contextText} AI Agronom tomonidan tahlil qilinmoqda...</span>
      </div>
    `;
  }

  try {
    const availableCatalog = collectBogbonCatalogItems();

    const res = await fetch('/api/diagnose', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageBase64: uploadedLeafImages[0].base64,
        mimeType: uploadedLeafImages[0].mimeType,
        images: uploadedLeafImages.map((img) => ({
          imageBase64: img.base64,
          mimeType: img.mimeType,
        })),
        plantName: plotInfo.plantName,
        condition: plotInfo.conditionType,
        conditionLabel: plotInfo.conditionLabel,
        areaValue: plotInfo.areaValue,
        areaUnit: plotInfo.areaUnit,
        areaSqm: plotInfo.areaSqm,
        notes: enrichedNotes,
        clientName: clientName,
        clientPhone: clientPhone,
        catalogItems: availableCatalog,
      }),
    });

    const data = await res.json();

    if (!res.ok || data.error) {
      throw new Error(data.error || 'Server xatosi');
    }

    if (typeof window.renderDiagnosisResult === 'function' && output) {
      window.renderDiagnosisResult(data, output);
      enhanceDiagnosisWithQuantities(data, output);
      if (data.telegramNotification?.sent) {
        if (typeof window.showToast === 'function') window.showToast('AI Agronom xulosasi Telegram botga yuborildi.');
      } else if (data.telegramNotification?.error) {
        console.error('[AI Agronom] Telegram yuborish xatosi:', data.telegramNotification.error);
        if (typeof window.showToast === 'function') window.showToast('Tahlil tayyor, Telegramga yuborilmadi: ' + data.telegramNotification.error);
      }
    }
  } catch (err) {
    if (output) {
      output.innerHTML = `
        <div class="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
          Aloqa xatosi: ${escapeScannerHtml(err.message)}. Internetni tekshirib qayta urinib ko‘ring.
        </div>
      `;
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-calculator"></i> <span>AI Kompleks Tahlil Qilish</span> <i class="fa-solid fa-arrow-right"></i>';
    }
  }
}

function escapeScannerHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

window.openScannerModal = openScannerModal;
window.closeScannerModal = closeScannerModal;
window.handleLeafUpload = handleLeafUpload;
window.removeLeafImage = removeLeafImage;
window.analyzePlantAI = analyzePlantAI;
window.sendSmetaOrderToTelegram = sendSmetaOrderToTelegram;
window.transferSmetaToCatalogAndOpenCart = transferSmetaToCatalogAndOpenCart;
