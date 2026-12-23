// =========================================================================
// BOG'BON AGROMARKET — SUPABASE JONLI ALOQA VA JAVOB CHAT TIZIMI (js/contact-chat.js)
// =========================================================================
(function () {
    let contactPollTimer = null;
    let lastKnownRepliesHash = '';

    function getSessionId() {
        let sid = localStorage.getItem('bogbon_contact_sid');
        if (!sid) {
            sid = 'bg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
            localStorage.setItem('bogbon_contact_sid', sid);
        }
        return sid;
    }

    // Mavjud Supabase klientini yoki REST API kalitlarini avtomatik topish
    function getSupabaseConnection() {
        const client = window.supabaseClient || window._supabase || window.sb;
        if (client && typeof client.from === 'function') {
            return { mode: 'client', client };
        }

        const url = window.SUPABASE_URL
            || (window.CONFIG && window.CONFIG.SUPABASE_URL)
            || '';
        const key = window.SUPABASE_ANON_KEY
            || window.SUPABASE_KEY
            || (window.CONFIG && window.CONFIG.SUPABASE_ANON_KEY)
            || '';

        if (url && key) {
            return { mode: 'rest', url: url.replace(/\/$/, ''), key };
        }
        return { mode: 'none' };
    }

    async function insertContactMessage(payload) {
        const conn = getSupabaseConnection();

        if (conn.mode === 'client') {
            const { data, error } = await conn.client
                .from('contact_messages')
                .insert([payload])
                .select();

            if (error) {
                console.error('Supabase insert xatosi:', error.message || error);
                return null;
            }
            return data;
        }

        if (conn.mode === 'rest') {
            try {
                const res = await fetch(`${conn.url}/rest/v1/contact_messages`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        apikey: conn.key,
                        Authorization: `Bearer ${conn.key}`,
                        Prefer: 'return=representation'
                    },
                    body: JSON.stringify(payload)
                });
                if (!res.ok) {
                    const errTxt = await res.text();
                    console.error('Supabase REST insert xatosi:', res.status, errTxt);
                    return null;
                }
                return await res.json();
            } catch (err) {
                console.error('Tarmoq xatosi:', err);
                return null;
            }
        }

        console.error('Supabase ulanish obyekti yoki kalitlari topilmadi!');
        return null;
    }

    async function fetchContactMessages(sid, savedPhone) {
        const conn = getSupabaseConnection();

        if (conn.mode === 'client') {
            let query = conn.client
                .from('contact_messages')
                .select('*')
                .order('created_at', { ascending: true });

            if (savedPhone) {
                query = query.or(`session_id.eq.${sid},phone.eq.${savedPhone}`);
            } else {
                query = query.eq('session_id', sid);
            }

            const { data, error } = await query;
            if (error) {
                console.error('Supabase select xatosi:', error.message || error);
                return null;
            }
            return data;
        }

        if (conn.mode === 'rest') {
            try {
                const filter = savedPhone
                    ? `or=(session_id.eq.${encodeURIComponent(sid)},phone.eq.${encodeURIComponent(savedPhone)})`
                    : `session_id=eq.${encodeURIComponent(sid)}`;

                const res = await fetch(`${conn.url}/rest/v1/contact_messages?${filter}&order=created_at.asc`, {
                    headers: {
                        apikey: conn.key,
                        Authorization: `Bearer ${conn.key}`
                    }
                });
                if (!res.ok) return null;
                return await res.json();
            } catch (_) {
                return null;
            }
        }

        return null;
    }

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    function formatTime(iso) {
        if (!iso) return '';
        try {
            const d = new Date(iso);
            return d.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' });
        } catch (_) {
            return '';
        }
    }

    // Aloqa modalining ichini Supabase chat bilan boyitish
    function enhanceContactModalUI() {
        const modal = document.getElementById('contactModal') || Array.from(document.querySelectorAll('div')).find(
            el => el.textContent && el.textContent.includes('Bog‘Bon Agromarketi — Aloqa') && el.querySelector('textarea')
        );
        if (!modal || modal.dataset.sbEnhanced === '1') return;
        modal.dataset.sbEnhanced = '1';

        const textarea = modal.querySelector('textarea');
        const inputs = modal.querySelectorAll('input');
        const nameInput = inputs[0];
        const phoneInput = inputs[1];
        const submitBtn = Array.from(modal.querySelectorAll('button')).find(
            b => /yuborish|telegram/i.test(b.textContent || '')
        );

        // Avval kiritilgan ism va telefonni tiklash
        if (nameInput && localStorage.getItem('bogbon_user_name')) {
            nameInput.value = localStorage.getItem('bogbon_user_name');
        }
        if (phoneInput && localStorage.getItem('bogbon_user_phone')) {
            phoneInput.value = localStorage.getItem('bogbon_user_phone');
        }

        // Yozishmalar va Agronom javoblari oynasini textarea tepasiga qo'shish
        if (textarea && !document.getElementById('bogbonContactThread')) {
            const threadBox = document.createElement('div');
            threadBox.id = 'bogbonContactThread';
            threadBox.className = 'mb-3 max-h-52 overflow-y-auto rounded-2xl bg-[#FBF7F0] border border-[#EADFCD] p-3 space-y-2.5 text-xs hidden';
            textarea.parentElement.insertBefore(threadBox, textarea);
        }

        // Tugma matnini va harakatini Supabase'ga ulash
        if (submitBtn) {
            submitBtn.type = 'button';
            submitBtn.innerHTML = `<i class="fa-solid fa-paper-plane"></i> <span>Xabarni yuborish</span>`;
            submitBtn.removeAttribute('onclick');

            const cleanBtn = submitBtn.cloneNode(true);
            submitBtn.parentNode.replaceChild(cleanBtn, submitBtn);

            cleanBtn.addEventListener('click', async (e) => {
                e.preventDefault();
                e.stopPropagation();

                const fullName = (nameInput && nameInput.value.trim()) || 'Mijoz';
                const phone = (phoneInput && phoneInput.value.trim()) || '';
                const msgText = (textarea && textarea.value.trim()) || '';

                if (!phone) {
                    if (typeof window.showToast === 'function') window.showToast('Iltimos, telefon raqamingizni kiriting!');
                    if (phoneInput) phoneInput.focus();
                    return;
                }
                if (!msgText) {
                    if (typeof window.showToast === 'function') window.showToast('Xabar matnini yozing!');
                    if (textarea) textarea.focus();
                    return;
                }

                localStorage.setItem('bogbon_user_name', fullName);
                localStorage.setItem('bogbon_user_phone', phone);

                cleanBtn.disabled = true;
                cleanBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> <span>Yuborilmoqda...</span>`;

                const inserted = await insertContactMessage({
                    session_id: getSessionId(),
                    full_name: fullName,
                    phone: phone,
                    message: msgText
                });

                cleanBtn.disabled = false;
                cleanBtn.innerHTML = `<i class="fa-solid fa-paper-plane"></i> <span>Xabarni yuborish</span>`;

                if (inserted) {
                    if (textarea) textarea.value = '';
                    if (typeof window.showToast === 'function') {
                        window.showToast('Xabaringiz yuborildi! Agronom javobi shu yerda chiqadi.');
                    }
                    await loadUserContactMessages();
                } else {
                    if (typeof window.showToast === 'function') {
                        window.showToast('Xatolik: Supabase jadvali (contact_messages) yaratilganini tekshiring.');
                    }
                }
            });
        }

        loadUserContactMessages();
    }

    // Foydalanuvchining xabarlari va Agronom javoblarini Supabase'dan o'qish
    async function loadUserContactMessages() {
        const sid = getSessionId();
        const savedPhone = (localStorage.getItem('bogbon_user_phone') || '').trim();

        const rows = await fetchContactMessages(sid, savedPhone);
        if (!Array.isArray(rows)) return;

        // Yangi javob kelganini tekshirish
        const repliesHash = rows.map(r => `${r.id}:${r.admin_reply || ''}`).join('|');
        const hasNewReply = lastKnownRepliesHash && repliesHash !== lastKnownRepliesHash && rows.some(r => r.admin_reply);
        lastKnownRepliesHash = repliesHash;

        if (hasNewReply) {
            if (typeof window.showToast === 'function') {
                window.showToast('Agronom Javlon Kamolov sizga javob yozdi!');
            }
            updateHeaderAloqaBadge(true);
        }

        const threadBox = document.getElementById('bogbonContactThread');
        if (!threadBox) return;

        if (!rows.length) {
            threadBox.classList.add('hidden');
            return;
        }

        threadBox.classList.remove('hidden');
        threadBox.innerHTML = rows.map(row => `
            <div class="space-y-1.5">
                <!-- Foydalanuvchi yuborgan xabar -->
                <div class="flex justify-end">
                    <div class="max-w-[85%] rounded-2xl rounded-br-sm bg-[#FF6800] text-white px-3 py-2 shadow-2xs">
                        <p class="leading-relaxed font-medium">${escapeHtml(row.message)}</p>
                        <span class="block text-[9px] text-white/80 text-right mt-0.5">${formatTime(row.created_at)}</span>
                    </div>
                </div>

                <!-- Agronom javobi (Supabase admin_reply ustunidan keladi) -->
                ${row.admin_reply ? `
                    <div class="flex justify-start">
                        <div class="max-w-[88%] rounded-2xl rounded-bl-sm bg-white border border-emerald-200 text-[#402022] px-3 py-2 shadow-2xs">
                            <span class="block text-[10px] font-black text-emerald-700 mb-0.5">
                                <i class="fa-solid fa-user-check mr-1"></i> Javlon Kamolov (Agronom)
                            </span>
                            <p class="leading-relaxed font-semibold">${escapeHtml(row.admin_reply)}</p>
                            <span class="block text-[9px] text-slate-400 text-right mt-0.5">${formatTime(row.replied_at || row.created_at)}</span>
                        </div>
                    </div>
                ` : `
                    <div class="text-[10px] text-slate-400 italic text-right pr-1">
                        <i class="fa-regular fa-clock"></i> Javob kutilmoqda...
                    </div>
                `}
            </div>
        `).join('');

        threadBox.scrollTop = threadBox.scrollHeight;
    }

    // Yuqori menyudagi "Aloqa" tugmasida yangi javob kelganda yashil nuqta ko'rsatish
    function updateHeaderAloqaBadge(hasUnread) {
        const aloqaBtn = Array.from(document.querySelectorAll('#mainHeader button, #mainHeader a')).find(
            el => /aloqa|связь/i.test((el.textContent || '').trim())
        );
        if (!aloqaBtn) return;

        let dot = aloqaBtn.querySelector('.aloqa-reply-dot');
        if (hasUnread) {
            if (!dot) {
                dot = document.createElement('span');
                dot.className = 'aloqa-reply-dot inline-block w-2.5 h-2.5 rounded-full bg-emerald-500 ml-1.5 animate-ping';
                aloqaBtn.appendChild(dot);
            }
        } else if (dot) {
            dot.remove();
        }
    }

    // Har 4 soniyada yangi javoblarni tekshirib turish
    function initContactChat() {
        enhanceContactModalUI();
        loadUserContactMessages();

        if (!contactPollTimer) {
            contactPollTimer = setInterval(() => {
                enhanceContactModalUI();
                loadUserContactMessages();
            }, 4000);
        }

        document.addEventListener('click', (e) => {
            if (e.target.closest('button, a')) {
                setTimeout(() => {
                    enhanceContactModalUI();
                    updateHeaderAloqaBadge(false);
                }, 100);
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initContactChat);
    } else {
        initContactChat();
    }
})();
