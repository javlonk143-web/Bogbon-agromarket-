// Bog'Bon Agromarket — AI Agronom Chat va Tavsiyalar (js/agro-chat.js)
(function () {
    let agroChatHistory = [];

    window.formatAgroBold = function (text) {
        if (!text) return '';
        return String(text)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/^#{1,4}\s+(.*)$/gm, '<div style="font-weight:800; color:#402022; margin-top:6px;">$1</div>')
            .replace(/\*\*(.*?)\*\*/g, '<strong class="agro-bold">$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>')
            .replace(/^\s*[-•]\s+/gm, '• ')
            .replace(/\n/g, '<br>');
    };

    window.switchAiAgronomTab = function (tab) {
        const chatSec = document.getElementById('aiChatSection');
        const scanSec = document.getElementById('aiScanSection');
        const chatBtn = document.getElementById('aiTabChatBtn');
        const scanBtn = document.getElementById('aiTabScanBtn');
        if (!chatSec || !scanSec) return;

        if (tab === 'chat') {
            chatSec.classList.remove('hidden');
            scanSec.classList.add('hidden');
            if (chatBtn) {
                chatBtn.className = 'spring-btn bogbon-ai-tab-active py-2.5 px-3 rounded-xl bg-[#FF6800] text-white border text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm transition';
            }
            if (scanBtn) {
                scanBtn.className = 'spring-btn bogbon-ai-tab-inactive py-2.5 px-3 rounded-xl text-slate-700 hover:bg-white/60 border text-xs font-extrabold flex items-center justify-center gap-1.5 transition';
            }
        } else {
            chatSec.classList.add('hidden');
            scanSec.classList.remove('hidden');
            if (scanBtn) {
                scanBtn.className = 'spring-btn bogbon-ai-tab-active py-2.5 px-3 rounded-xl bg-[#FF6800] text-white border text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm transition';
            }
            if (chatBtn) {
                chatBtn.className = 'spring-btn bogbon-ai-tab-inactive py-2.5 px-3 rounded-xl text-slate-700 hover:bg-white/60 border text-xs font-extrabold flex items-center justify-center gap-1.5 transition';
            }
        }
    };

    function appendAgroChatMessage(text, sender) {
        const box = document.getElementById('agroChatMessages');
        if (!box) return;
        const div = document.createElement('div');
        if (sender === 'user') {
            div.className = 'self-end bg-[#FF6800] text-white px-3.5 py-2.5 rounded-2xl rounded-br-sm max-w-[85%] text-xs leading-relaxed shadow-sm whitespace-pre-wrap font-medium about-tab-animate';
            div.textContent = text;
        } else {
            div.className = 'self-start ai-chat-card about-tab-animate';
            div.innerHTML = `
                <div class="ai-chat-badge"><i class="fa-solid fa-circle-check text-[#FF6800]"></i> Bog‘Bon AI Agronom • Ilmiy tahlil</div>
                <div>${window.formatAgroBold(text)}</div>
                <div class="ai-chat-footer">
                    <span>Yakuniy qarorni agronom bilan tasdiqlang</span>
                    <span>Mutaxassis: <strong>+998 93 889 88 08</strong></span>
                </div>
            `;
        }
        box.appendChild(div);
        box.scrollTop = box.scrollHeight;
    }

    function findCatalogProductByName(prodName) {
        if (!prodName) return null;
        const clean = String(prodName).toLowerCase().trim();
        const list = window.allProducts || window.ALL_PRODUCTS || window.catalogProducts || window.productsData || [];
        return list.find(item => {
            const itemName = String(item.name || item.title || '').toLowerCase();
            return itemName && (itemName.includes(clean) || clean.includes(itemName));
        }) || null;
    }

    window.addAiRecommendedToCart = function (prodName, btnEl) {
        const matched = findCatalogProductByName(prodName);
        if (matched && typeof window.addToCart === 'function') {
            window.addToCart(matched.id);
        } else {
            const CART_KEY = 'bogbon_cart_v2';
            let currentCart = Array.isArray(window.cart) ? window.cart : [];
            if (!Array.isArray(window.cart)) {
                try {
                    const saved = JSON.parse(
                        localStorage.getItem(CART_KEY) ||
                        localStorage.getItem('bogbon_cart') ||
                        localStorage.getItem('cart') ||
                        '[]'
                    );
                    currentCart = Array.isArray(saved) ? saved : [];
                } catch (_) {
                    currentCart = [];
                }
                window.cart = currentCart;
            }
            const targetId = matched?.id || ('ai-' + Date.now());
            const finalName = matched?.name || matched?.title || prodName;
            const rawPrice = matched ? (matched.priceNum ?? matched.price) : 0;
            const finalPrice = typeof rawPrice === 'number'
                ? rawPrice
                : (parseFloat(String(rawPrice || '0').replace(/[^\d.]/g, '')) || 0);

            const existing = currentCart.find(
                c => String(c.id) === String(targetId) || String(c.name || '').toLowerCase() === String(finalName).toLowerCase()
            );
            if (existing) {
                existing.qty = (Number(existing.qty) || 1) + 1;
            } else {
                currentCart.push({
                    id: targetId,
                    name: finalName,
                    price: finalPrice,
                    priceNum: finalPrice,
                    qty: 1,
                    unit: matched?.unit || 'dona'
                });
            }
            try {
                localStorage.setItem(CART_KEY, JSON.stringify(currentCart));
                localStorage.setItem('bogbon_cart', JSON.stringify(currentCart));
                localStorage.setItem('cart', JSON.stringify(currentCart));
            } catch (_) {}

            if (typeof window.saveCart === 'function') window.saveCart();
            if (typeof window.updateCartBadge === 'function') window.updateCartBadge();
            if (typeof window.syncCartBadges === 'function') window.syncCartBadges();
            if (typeof window.renderCartDrawer === 'function') window.renderCartDrawer();
        }

        if (btnEl) {
            btnEl.innerHTML = '<i class="fa-solid fa-check"></i> Savatga qo‘shildi';
            btnEl.classList.add('btn-morphed-ok');
            setTimeout(() => btnEl.classList.remove('btn-morphed-ok'), 1400);
        }
        if (typeof window.showToast === 'function') window.showToast(`"${prodName}" savatga qo‘shildi`);
    };

    window.renderDiagnosisResult = function (data, containerElement) {
        if (!containerElement) return;
        containerElement.classList.remove('hidden');

        const productsHTML = (data.products || []).map(p => {
            const safeName = String(p.name || '').replace(/'/g, "\\'");
            const matched = findCatalogProductByName(p.name);
            const rawPrice = matched ? (matched.priceNum ?? matched.price) : 0;
            const numericPrice = typeof rawPrice === 'number'
                ? rawPrice
                : (parseFloat(String(rawPrice || '0').replace(/[^\d.]/g, '')) || 0);
            const priceLabel = numericPrice > 0
                ? `${numericPrice.toLocaleString('uz-UZ')} so‘m`
                : 'Narxi kelishiladi';

            return `
                <div class="diag-prod-box">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <strong style="font-size: 14px; color: #FF6800;">🛒 ${window.formatAgroBold(p.name)}</strong>
                            <span class="diag-prod-group">${window.formatAgroBold(p.group || 'Agropreparat')}</span>
                        </div>
                        <span class="text-[11px] font-extrabold text-slate-600 bg-white px-2 py-0.5 rounded-lg border border-slate-200">${priceLabel}</span>
                    </div>
                    <div style="margin-top: 6px;">• <b>Nima uchun:</b> ${window.formatAgroBold(p.reason)}</div>
                    <div style="margin-top: 3px;">• <b>Ta'sir mexanizmi:</b> ${window.formatAgroBold(p.mechanism)}</div>
                    <div style="margin-top: 3px;">• <b>Qo'llash me'yori:</b> ${window.formatAgroBold(p.dosage)}</div>
                    <div class="mt-2.5 flex items-center gap-2">
                        <button type="button" onclick="addAiRecommendedToCart('${safeName}', this)"
                            class="spring-btn px-3 py-1.5 rounded-xl bg-[#FF6800] hover:bg-[#FF8F29] text-white text-[11px] font-extrabold inline-flex items-center gap-1.5 shadow-xs transition">
                            <i class="fa-solid fa-cart-plus"></i> Savatga qo‘shish
                        </button>
                    </div>
                </div>
            `;
        }).join('');

        containerElement.innerHTML = `
            <div class="diag-card about-tab-animate">
                <div class="diag-header diag-result-head">
                    <span class="diag-result-kicker"><i class="fa-solid fa-sparkles"></i> AI Agronom xulosasi</span>
                    <span class="diag-badge">✓ ${window.formatAgroBold(data.source || "Bog'Bon AI Kompleks Diagnostika")}</span>
                    <span class="diag-badge">📊 Ishonchlilik: ${window.formatAgroBold(data.confidence || 'Yuqori')}</span>
                </div>
                <div class="diag-section diag-crop diag-result-crop">🌿 <b>Ekin / O'simlik:</b> ${window.formatAgroBold(data.crop)}</div>
                <div class="diag-section diag-problem">🔍 <b>Tashxis:</b> ${window.formatAgroBold(data.problem)}</div>
                <div class="diag-section">⚠️ <b>Sabablari:</b> ${window.formatAgroBold(data.causes)}</div>
                <div class="diag-section">💊 <b>Davolash rejasi:</b> ${window.formatAgroBold(data.treatment)}</div>
                <section class="diag-products-section">
                    <div class="diag-products-heading"><span class="diag-section-label"><i class="fa-solid fa-box-open"></i> Bog‘Bon tavsiya etgan vositalar</span><span>${(data.products || []).length} ta</span></div>
                    <div class="diag-products-list">${productsHTML || '<div class="diag-empty-products"><i class="fa-solid fa-circle-info"></i><span>Ombordan mos mahsulot topilmadi. Mutaxassis bilan bog‘laning: <b>+998 93 889 88 08</b></span></div>'}</div>
                </section>
                <div class="ai-chat-footer">
                    <span>Yakuniy qarorni agronom bilan tasdiqlang</span>
                    <span>Agronom: <strong>+998 93 889 88 08</strong></span>
                </div>
            </div>
        `;
    };

    document.addEventListener('DOMContentLoaded', () => {
        const chatForm = document.getElementById('agroChatForm');
        if (!chatForm) return;

        chatForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const input = document.getElementById('agroChatInput');
            const sendBtn = document.getElementById('agroChatSendBtn');
            const box = document.getElementById('agroChatMessages');
            const userText = input.value.trim();
            if (!userText) return;

            appendAgroChatMessage(userText, 'user');
            input.value = '';
            sendBtn.disabled = true;
            sendBtn.classList.add('opacity-60');

            const typing = document.createElement('div');
            typing.className = 'self-start text-[11px] font-bold text-slate-500 flex items-center gap-1.5 px-2';
            typing.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin text-[#FF6800]"></i> AI Agronom tahlil qilmoqda...';
            box.appendChild(typing);
            box.scrollTop = box.scrollHeight;

            try {
                const nameVal = document.getElementById('aiClientName')?.value.trim();
                const phoneVal = document.getElementById('aiClientPhone')?.value.trim();
                const tgUser = window.Telegram?.WebApp?.initDataUnsafe?.user;

                let userInfo = 'Veb-sayt mijozi';
                if (nameVal || phoneVal) userInfo = `${nameVal || 'Mijoz'} (${phoneVal || 'raqamsiz'})`;
                else if (tgUser) userInfo = `${tgUser.first_name} (@${tgUser.username || 'username_yoq'})`;

                const res = await fetch('/api/agro-chat', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ message: userText, history: agroChatHistory, userInfo })
                });

                const data = await res.json();
                typing.remove();

                if (data.reply) {
                    appendAgroChatMessage(data.reply, 'model');
                    agroChatHistory.push({ sender: 'user', text: userText });
                    agroChatHistory.push({ sender: 'model', text: data.reply });
                } else {
                    appendAgroChatMessage('Uzr, javob olishda xatolik yuz berdi. Qayta urinib ko‘ring.', 'model');
                }
            } catch (_) {
                typing.remove();
                appendAgroChatMessage('Server bilan aloqa uzildi. Internetni tekshiring.', 'model');
            } finally {
                sendBtn.disabled = false;
                sendBtn.classList.remove('opacity-60');
                input.focus();
            }
        });
    });
})();
