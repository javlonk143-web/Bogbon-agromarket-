// =========================================================================
// BOG'BON AGROMARKET — KAMERA + UPLOAD + 4 TAGACHA RASM SKANERI (js/scanner-multi-camera.js)
// =========================================================================
(function () {
    const MAX_IMAGES = 4;
    let selectedPhotos = []; // [{ id, name, dataUrl, mimeType }]
    let activeStream = null;
    let scannerHooked = false;

    // Rasmni avtomatik yengillashtirish (4 ta rasm Vercel limitidan oshmasligi uchun max 1024px)
    function compressImageFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => {
                    const maxDim = 1024;
                    let w = img.width;
                    let h = img.height;
                    if (w > maxDim || h > maxDim) {
                        if (w > h) {
                            h = Math.round((h * maxDim) / w);
                            w = maxDim;
                        } else {
                            w = Math.round((w * maxDim) / h);
                            h = maxDim;
                        }
                    }
                    const canvas = document.createElement('canvas');
                    canvas.width = w;
                    canvas.height = h;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, w, h);
                    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
                    resolve({
                        id: Date.now() + '_' + Math.random().toString(36).slice(2, 6),
                        name: file.name || `rasm_${selectedPhotos.length + 1}.jpg`,
                        dataUrl,
                        mimeType: 'image/jpeg'
                    });
                };
                img.onerror = reject;
                img.src = e.target.result;
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    async function handleIncomingFiles(fileList) {
        if (!fileList || !fileList.length) return;
        const remaining = MAX_IMAGES - selectedPhotos.length;
        if (remaining <= 0) {
            if (typeof window.showToast === 'function') {
                window.showToast(`Maksimal ${MAX_IMAGES} ta rasm yuklash mumkin!`);
            }
            return;
        }

        const filesToProcess = Array.from(fileList).slice(0, remaining);
        for (const f of filesToProcess) {
            if (!f.type.startsWith('image/')) continue;
            try {
                const compressed = await compressImageFile(f);
                selectedPhotos.push(compressed);
            } catch (err) {
                console.warn('Rasmni o‘qishda xatolik:', err);
            }
        }
        renderSelectedPhotosGrid();
    }

    function renderSelectedPhotosGrid() {
        const grid = document.getElementById('bgMultiPhotoGrid');
        const counter = document.getElementById('bgPhotoCounterBadge');
        if (!grid) return;

        if (counter) {
            counter.textContent = `${selectedPhotos.length} / ${MAX_IMAGES} ta rasm`;
        }

        // Eski bitta rasm uchun ishlatiladigan global o'zgaruvchilarni ham sinxronlash
        if (selectedPhotos.length > 0) {
            window.uploadedImageBase64 = selectedPhotos[0].dataUrl;
            window.selectedImageBase64 = selectedPhotos[0].dataUrl;
            window.currentDiagnosisImage = selectedPhotos[0].dataUrl;
            if (typeof uploadedLeafBase64 !== 'undefined') {
                uploadedLeafBase64 = selectedPhotos[0].dataUrl;
            }
        } else {
            window.uploadedImageBase64 = '';
            window.selectedImageBase64 = '';
            window.currentDiagnosisImage = '';
            if (typeof uploadedLeafBase64 !== 'undefined') {
                uploadedLeafBase64 = '';
            }
        }

        if (!selectedPhotos.length) {
            grid.innerHTML = `
                <div class="col-span-2 sm:col-span-4 py-4 text-center text-xs text-slate-400 font-semibold">
                    Barg, poya, meva yoki tuproq holatini <strong>1 tadan 4 tagacha</strong> turli burchakdan yuklang
                </div>
            `;
            return;
        }

        grid.innerHTML = selectedPhotos.map((p, idx) => `
            <div class="relative group rounded-2xl overflow-hidden border-2 border-[#EADFCD] bg-white aspect-square shadow-2xs">
                <img src="${p.dataUrl}" alt="${p.name}" class="w-full h-full object-cover">
                <span class="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-[#402022]/85 text-white text-[10px] font-black">
                    #${idx + 1}
                </span>
                <button type="button" onclick="window.removeScannerPhoto('${p.id}')"
                        class="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs flex items-center justify-center shadow">
                    <i class="fa-solid fa-xmark"></i>
                </button>
            </div>
        `).join('');
    }

    window.removeScannerPhoto = function (id) {
        selectedPhotos = selectedPhotos.filter(p => p.id !== id);
        renderSelectedPhotosGrid();
    };

    window.clearAllScannerPhotos = function () {
        selectedPhotos = [];
        renderSelectedPhotosGrid();
    };

    // Jonli kamera modalini ochish (Kompyuter va Telefonda ishlaydi)
    window.openLiveScannerCamera = async function () {
        if (selectedPhotos.length >= MAX_IMAGES) {
            if (typeof window.showToast === 'function') {
                window.showToast(`Allaqachon ${MAX_IMAGES} ta rasm tanlangan!`);
            }
            return;
        }

        let camModal = document.getElementById('bgLiveCameraModal');
        if (!camModal) {
            camModal = document.createElement('div');
            camModal.id = 'bgLiveCameraModal';
            camModal.className = 'fixed inset-0 z-[99999] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4';
            camModal.innerHTML = `
                <div class="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-[#EADFCD]">
                    <div class="px-5 py-3.5 bg-[#402022] text-white flex items-center justify-between">
                        <span class="text-sm font-black flex items-center gap-2">
                            <i class="fa-solid fa-camera text-[#FF6800]"></i> Kamera orqali rasmga olish
                        </span>
                        <button type="button" onclick="window.closeLiveScannerCamera()" class="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center">
                            <i class="fa-solid fa-xmark"></i>
                        </button>
                    </div>
                    <div class="relative bg-black aspect-[4/3] flex items-center justify-center overflow-hidden">
                        <video id="bgCameraVideoEl" autoplay playsinline class="w-full h-full object-cover"></video>
                    </div>
                    <div class="p-4 flex items-center justify-between gap-3 bg-[#FBF7F0]">
                        <span id="bgCamCountInfo" class="text-xs font-extrabold text-[#402022]">${selectedPhotos.length} / ${MAX_IMAGES} rasm</span>
                        <div class="flex items-center gap-2">
                            <button type="button" onclick="window.captureLiveCameraFrame()"
                                    class="px-5 py-2.5 rounded-full bg-[#FF6800] hover:bg-[#FF8F29] text-white text-xs font-black flex items-center gap-2 shadow">
                                <i class="fa-solid fa-camera"></i> Suratga olish
                            </button>
                            <button type="button" onclick="window.closeLiveScannerCamera()"
                                    class="px-4 py-2.5 rounded-full bg-[#402022] text-white text-xs font-extrabold">
                                Tayyor
                            </button>
                        </div>
                    </div>
                </div>
            `;
            document.body.appendChild(camModal);
        } else {
            camModal.classList.remove('hidden');
            const info = document.getElementById('bgCamCountInfo');
            if (info) info.textContent = `${selectedPhotos.length} / ${MAX_IMAGES} rasm`;
        }

        try {
            activeStream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
                audio: false
            });
            const videoEl = document.getElementById('bgCameraVideoEl');
            if (videoEl) videoEl.srcObject = activeStream;
        } catch (err) {
            window.closeLiveScannerCamera();
            const nativeCamInput = document.getElementById('bgNativeCameraInput');
            if (nativeCamInput) nativeCamInput.click();
        }
    };

    window.captureLiveCameraFrame = function () {
        if (selectedPhotos.length >= MAX_IMAGES) {
            if (typeof window.showToast === 'function') window.showToast(`Maksimal ${MAX_IMAGES} ta rasm!`);
            window.closeLiveScannerCamera();
            return;
        }
        const videoEl = document.getElementById('bgCameraVideoEl');
        if (!videoEl || !videoEl.videoWidth) return;

        const maxDim = 1024;
        let w = videoEl.videoWidth;
        let h = videoEl.videoHeight;
        if (w > maxDim || h > maxDim) {
            if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim; }
            else { w = Math.round((w * maxDim) / h); h = maxDim; }
        }

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(videoEl, 0, 0, w, h);

        selectedPhotos.push({
            id: Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            name: `kamera_${selectedPhotos.length + 1}.jpg`,
            dataUrl: canvas.toDataURL('image/jpeg', 0.85),
            mimeType: 'image/jpeg'
        });

        renderSelectedPhotosGrid();
        const info = document.getElementById('bgCamCountInfo');
        if (info) info.textContent = `${selectedPhotos.length} / ${MAX_IMAGES} rasm`;
        if (typeof window.showToast === 'function') {
            window.showToast(`Rasm #${selectedPhotos.length} olindi!`);
        }

        if (selectedPhotos.length >= MAX_IMAGES) {
            window.closeLiveScannerCamera();
        }
    };

    window.closeLiveScannerCamera = function () {
        if (activeStream) {
            activeStream.getTracks().forEach(t => t.stop());
            activeStream = null;
        }
        const camModal = document.getElementById('bgLiveCameraModal');
        if (camModal) camModal.classList.add('hidden');
    };

    // /api/diagnose so'rovini avtomatik ushlab, barcha 4 tagacha rasmni birga yuborish
    function hookDiagnoseFetch() {
        if (scannerHooked) return;
        scannerHooked = true;

        const origFetch = window.fetch;
        window.fetch = async function (resource, init) {
            const urlStr = typeof resource === 'string' ? resource : (resource && resource.url) || '';
            if (urlStr.includes('/api/diagnose') && init && init.method === 'POST' && init.body) {
                try {
                    const parsedBody = JSON.parse(init.body);
                    if (selectedPhotos.length > 0) {
                        parsedBody.images = selectedPhotos.map(p => ({
                            dataUrl: p.dataUrl,
                            mimeType: p.mimeType,
                            name: p.name
                        }));
                        parsedBody.imageBase64 = selectedPhotos[0].dataUrl;
                        parsedBody.mimeType = selectedPhotos[0].mimeType;
                    }
                    const fullCatalog = [
                        ...(window.FERTILIZERS_DATA || []),
                        ...(window.CHEMICALS_DATA || []),
                        ...(window.FLOWERS_DATA || []),
                        ...(window.SEEDS_DATA || []),
                        ...(window.allProducts || [])
                    ];
                    if (fullCatalog.length > 0) {
                        parsedBody.catalogItems = fullCatalog;
                    }
                    init = { ...init, body: JSON.stringify(parsedBody) };
                } catch (_) {}
            }
            return origFetch.call(this, resource, init);
        };
    }

    // AI Skaner oynasiga "Kamera" + "Fayl yuklash" + "4 talik rasm setkasi"ni BIR MARTA o'rnatish
    function mountScannerDropzoneUI() {
        // Agar allaqachon o'rnatilgan bo'lsa, qayta yaratmaslik
        if (document.getElementById('bgMultiScannerRoot')) return;

        const fileInputs = Array.from(document.querySelectorAll('input[type="file"]'));
        const scanInput = fileInputs.find(inp => {
            if (inp.id === 'bgMultiUploadInput' || inp.id === 'bgNativeCameraInput') return false;
            const wrap = inp.closest('div[class*="border-dashed"]') || inp.closest('div');
            return wrap && /rasm|yuklash|tayyor:|skaner|tahlil/i.test(wrap.textContent || '');
        });

        if (!scanInput) return;
        const box = scanInput.closest('div[class*="border-dashed"]') || scanInput.parentElement;
        if (!box || box.dataset.multiMounted === '1') return;
        box.dataset.multiMounted = '1';

        box.removeAttribute('onclick');
        box.style.display = 'block';
        box.style.width = '100%';
        box.style.height = 'auto';
        box.style.minHeight = '0';

        box.innerHTML = `
            <div id="bgMultiScannerRoot" class="w-full space-y-3 p-2 text-left">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs font-extrabold text-[#402022]">
                        1. O‘simlik rasmlarini kiriting (ixtiyoriy 1–4 ta):
                    </span>
                    <span id="bgPhotoCounterBadge" class="px-2.5 py-0.5 rounded-full bg-[#FFF1E3] text-[#FF6800] text-[11px] font-black">
                        0 / 4 ta rasm
                    </span>
                </div>

                <!-- 2 TA TUGMA: KAMERA VA UPLOAD FILE -->
                <div class="grid grid-cols-2 gap-2.5 w-full">
                    <button type="button" onclick="window.openLiveScannerCamera()"
                            class="w-full py-3 px-4 rounded-2xl bg-[#402022] hover:bg-[#402022] text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-xs transition">
                        <i class="fa-solid fa-camera text-[#FF8F29]"></i>
                        <span>Kamera</span>
                    </button>

                    <button type="button" onclick="document.getElementById('bgMultiUploadInput').click()"
                            class="w-full py-3 px-4 rounded-2xl bg-white hover:bg-[#FFF1E3] text-[#402022] border-2 border-[#FF6800] text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-xs transition">
                        <i class="fa-solid fa-cloud-arrow-up text-[#FF6800]"></i>
                        <span>Fayl yuklash</span>
                    </button>
                </div>

                <input type="file" id="bgMultiUploadInput" accept="image/*" multiple class="hidden">
                <input type="file" id="bgNativeCameraInput" accept="image/*" capture="environment" class="hidden">

                <!-- 4 TAGACHA TANLANGAN RASMLAR KO'RINISHI -->
                <div id="bgMultiPhotoGrid" class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 w-full"></div>
            </div>
        `;

        const multiInput = document.getElementById('bgMultiUploadInput');
        if (multiInput) {
            multiInput.addEventListener('change', (e) => {
                handleIncomingFiles(e.target.files);
                e.target.value = '';
            });
        }

        const nativeCam = document.getElementById('bgNativeCameraInput');
        if (nativeCam) {
            nativeCam.addEventListener('change', (e) => {
                handleIncomingFiles(e.target.files);
                e.target.value = '';
            });
        }

        box.addEventListener('dragover', (e) => {
            e.preventDefault();
            box.classList.add('border-[#FF6800]');
        });
        box.addEventListener('dragleave', () => box.classList.remove('border-[#FF6800]'));
        box.addEventListener('drop', (e) => {
            e.preventDefault();
            box.classList.remove('border-[#FF6800]');
            if (e.dataTransfer && e.dataTransfer.files) {
                handleIncomingFiles(e.dataTransfer.files);
            }
        });

        renderSelectedPhotosGrid();
    }

    function initMultiScanner() {
        hookDiagnoseFetch();
        mountScannerDropzoneUI();
        // O'rnatilgandan keyin timer to'xtaydi — cheksiz cho'zilish bo'lmaydi
        const mountTimer = setInterval(() => {
            if (document.getElementById('bgMultiScannerRoot')) {
                clearInterval(mountTimer);
                return;
            }
            mountScannerDropzoneUI();
        }, 500);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initMultiScanner);
    } else {
        initMultiScanner();
    }
})();
