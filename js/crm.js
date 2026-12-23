// Bog'Bon Agromarket — Ishonchli CRM ulagich (js/crm.js v2)
(function () {
    const SB_URL = "https://alacbszhbnddzfzwtbuy.supabase.co";
    const SB_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFsYWNic3poYm5kZHpmend0YnV5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUwODk4NTMsImV4cCI6MjExMDY2NTg1M30.3jxofoKuW8gYjKSo2NQTvy2_POvieY-aNMh_7Iv4I6c";

    // Sahifa yopilsa yoki Telegramga o'tib ketsa ham bazaga yetib boradigan yuborish funksiyasi
    window.saveLeadToCRM = function ({ name, phone, source, cropOrProduct = '', amount = 0, notes = '' }) {
        const payload = {
            client_name: String(name || 'Veb-sayt mijozi').trim() || 'Veb-sayt mijozi',
            client_phone: String(phone || 'Kiritilmagan').trim() || 'Kiritilmagan',
            source: source,
            crop_or_product: String(cropOrProduct || '').slice(0, 500),
            total_amount: Number(amount) || 0,
            notes: String(notes || '').slice(0, 1000),
            status: 'Yangi'
        };

        try {
            fetch(`${SB_URL}/rest/v1/crm_leads`, {
                method: 'POST',
                keepalive: true,
                headers: {
                    'Content-Type': 'application/json',
                    'apikey': SB_KEY,
                    'Authorization': `Bearer ${SB_KEY}`,
                    'Prefer': 'return=minimal'
                },
                body: JSON.stringify(payload)
            }).catch(err => console.error('CRM fetch xatosi:', err));
        } catch (err) {
            console.error('CRM xatosi:', err);
        }
    };

    // Barcha tugma bosishlarni markazlashgan holda tutib olish (capture phase)
    document.addEventListener('click', function (e) {
        const btn = e.target.closest('button');
        if (!btn) return;
        const onclickAttr = btn.getAttribute('onclick') || '';

        // 1. SAVAT BUYURTMASI (checkoutTelegram)
        if (onclickAttr.includes('checkoutTelegram')) {
            const name = document.getElementById('custName')?.value.trim();
            const phone = document.getElementById('custPhone')?.value.trim();
            let cartList = Array.isArray(window.cart) ? window.cart : [];
            if (cartList.length === 0) {
                try {
                    cartList = JSON.parse(localStorage.getItem('bogbon_cart') || localStorage.getItem('cart') || '[]');
                } catch (_) {}
            }

            if (cartList.length > 0 || phone || name) {
                const summary = cartList.length > 0
                    ? cartList.map(i => `${i.name} (${i.qty || 1} ${i.unit || 'dona'})`).join(', ')
                    : 'Savat buyurtmasi';
                const total = cartList.reduce((sum, i) => sum + ((Number(i.priceNum || i.price) || 0) * (Number(i.qty) || 1)), 0);

                window.saveLeadToCRM({
                    name: name || 'Savat mijozi',
                    phone: phone || 'Kiritilmagan',
                    source: 'Savat',
                    cropOrProduct: summary,
                    amount: total,
                    notes: 'Sayt savati orqali buyurtma berildi'
                });
            }
        }

        // 2. ALOQA FORMASI (sendDirectAgronomMessage)
        if (onclickAttr.includes('sendDirectAgronomMessage')) {
            const name = document.getElementById('agroMsgName')?.value.trim();
            const phone = document.getElementById('agroMsgPhone')?.value.trim();
            const text = document.getElementById('agroMsgText')?.value.trim();

            if (text || phone) {
                window.saveLeadToCRM({
                    name: name || 'Aloqa mijozi',
                    phone: phone || 'Kiritilmagan',
                    source: 'Aloqa',
                    cropOrProduct: 'Agronomga onlayn xabar',
                    notes: text || 'Xabar matni bo‘sh'
                });
            }
        }

        // 3. AI RASM TAHLILI (analyzePlantAI)
        if (onclickAttr.includes('analyzePlantAI')) {
            const name = document.getElementById('aiClientName')?.value.trim();
            const phone = document.getElementById('aiClientPhone')?.value.trim();
            const notes = document.getElementById('aiUserNotes')?.value.trim();

            window.saveLeadToCRM({
                name: name || 'AI Skaner mijozi',
                phone: phone || 'Kiritilmagan',
                source: 'AI Skaner',
                cropOrProduct: 'Rasm orqali kasallik tahlili',
                notes: notes || 'O‘simlik rasmi tahlilga yuborildi'
            });
        }
    }, true);

    // 4. AI AGRONOM CHAT (#agroChatForm)
    document.addEventListener('submit', function (e) {
        if (e.target && e.target.id === 'agroChatForm') {
            const name = document.getElementById('aiClientName')?.value.trim();
            const phone = document.getElementById('aiClientPhone')?.value.trim();
            const question = document.getElementById('agroChatInput')?.value.trim();

            if (question) {
                window.saveLeadToCRM({
                    name: name || 'AI Chat mijozi',
                    phone: phone || 'Kiritilmagan',
                    source: 'AI Chat',
                    cropOrProduct: 'AI Agronom maslahati',
                    notes: question
                });
            }
        }
    }, true);
})();
