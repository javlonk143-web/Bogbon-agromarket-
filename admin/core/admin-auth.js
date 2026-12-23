(function (global) {
  "use strict";

  global.BogbonAdmin = global.BogbonAdmin || {};

  const SESSION_KEY = "bogbon_admin_session";
  const TOKEN_KEY = "bogbon_admin_token";

  function readSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.access_token) return parsed;
      }
      const legacyToken = localStorage.getItem(TOKEN_KEY);
      if (legacyToken) {
        return { access_token: legacyToken };
      }
    } catch (_) {}
    return null;
  }

  function saveSession(session) {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      if (session && session.access_token) {
        localStorage.setItem(TOKEN_KEY, session.access_token);
      }
    } catch (_) {}
    updateTopbarAuthButton();
  }

  function clearSession() {
    try {
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(TOKEN_KEY);
    } catch (_) {}
    updateTopbarAuthButton();
  }

  const auth = {
    getSession() {
      return readSession();
    },

    getToken() {
      const s = readSession();
      return s ? s.access_token || "" : "";
    },

    getAuthHeaders() {
      const token = this.getToken();
      return token ? { Authorization: `Bearer ${token}` } : {};
    },

    isAuthenticated() {
      return Boolean(this.getToken());
    },

    setSession(session) {
      saveSession(session);
    },

    clearSession() {
      clearSession();
    },

    async refreshSession() {
      const current = readSession();
      if (!current || !current.refresh_token) return false;

      try {
        const res = await origFetch("/api/admin/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: current.refresh_token }),
        });
       const payload = await res.json().catch(() => ({}));
        const session = payload.data || payload;
        if (!res.ok || payload.ok === false || !session.access_token) {
          return false;
        }
        saveSession(session);
        return true;
        saveSession(payload.data || payload);
        return true;
      } catch (_) {
        return false;
      }
    },

    async login(email, password) {
      const res = await origFetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const text = await res.text();
      let payload = {};
      try {
        payload = text ? JSON.parse(text) : {};
      } catch (_) {
        payload = { error: text || "Serverdan noto‘g‘ri javob keldi." };
      }

      if (!res.ok || payload.ok === false) {
        return {
          ok: false,
          error: payload.error || `Kirishda xatolik (${res.status})`,
        };
      }

      const session = payload.data || payload;
      if (!session.access_token) {
        return { ok: false, error: "Kirish tokeni olinmadi." };
      }

      saveSession(session);
      return { ok: true, session };
    },

    openLoginModal(onSuccess) {
      const existing = document.getElementById("bogbonAdminAuthModal");
      if (existing) existing.remove();

      const saved = readSession();
      const defaultEmail = saved?.user?.email || "javlonk143@gmail.com";

      const backdrop = document.createElement("div");
      backdrop.id = "bogbonAdminAuthModal";
      backdrop.style.cssText =
        "position:fixed;inset:0;z-index:9999;background:rgba(64, 32, 34,0.52);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:16px;";

      backdrop.innerHTML = `
        <div style="width:100%;max-width:410px;background:#ffffff;border-radius:20px;padding:26px;box-shadow:0 24px 48px rgba(64, 32, 34,0.2);font-family:inherit;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <h3 style="margin:0;font-size:20px;font-weight:800;color:#402022;">Administrator kirishi</h3>
            <button id="bgAuthCloseBtn" type="button" style="border:none;background:none;font-size:22px;line-height:1;color:#746767;cursor:pointer;">&times;</button>
          </div>
          <p style="margin:0 0 16px;font-size:13px;color:#746767;line-height:1.45;">
            Bogbon Agromarket boshqaruv paneliga faqat ruxsat etilgan administratorlar kirishi mumkin.
          </p>

          <div id="bgAuthErrorBox" style="display:none;margin-bottom:14px;padding:10px 12px;border-radius:12px;background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;font-size:13px;font-weight:600;"></div>

          <form id="bgAuthForm" style="display:flex;flex-direction:column;gap:12px;">
            <div>
              <label style="display:block;font-size:13px;font-weight:700;color:#402022;margin-bottom:5px;">Email</label>
              <input id="bgAuthEmail" type="email" required value="${defaultEmail}" style="width:100%;box-sizing:border-box;padding:11px 13px;border:1px solid #DCCFBA;border-radius:12px;font-size:14px;outline:none;" />
            </div>

            <div>
              <label style="display:block;font-size:13px;font-weight:700;color:#402022;margin-bottom:5px;">Parol</label>
              <div style="position:relative;">
                <input id="bgAuthPassword" type="password" required placeholder="Parolingizni kiriting" style="width:100%;box-sizing:border-box;padding:11px 58px 11px 13px;border:1px solid #DCCFBA;border-radius:12px;font-size:14px;outline:none;" />
                <button id="bgAuthTogglePwd" type="button" style="position:absolute;right:10px;top:50%;transform:translateY(-50%);border:none;background:none;color:#746767;cursor:pointer;font-size:12px;font-weight:700;">Ko‘rish</button>
              </div>
            </div>

            <button id="bgAuthSubmitBtn" type="submit" style="margin-top:4px;width:100%;padding:12px;border:none;border-radius:12px;background:#FF6800;color:#ffffff;font-size:14px;font-weight:700;cursor:pointer;">
              Tizimga kirish
            </button>
          </form>
        </div>
      `;

      document.body.appendChild(backdrop);

      const closeModal = () => backdrop.remove();
      backdrop.querySelector("#bgAuthCloseBtn").addEventListener("click", closeModal);

      const pwdInput = backdrop.querySelector("#bgAuthPassword");
      const toggleBtn = backdrop.querySelector("#bgAuthTogglePwd");
      toggleBtn.addEventListener("click", () => {
        const isHidden = pwdInput.type === "password";
        pwdInput.type = isHidden ? "text" : "password";
        toggleBtn.textContent = isHidden ? "Yashirish" : "Ko‘rish";
      });

      const form = backdrop.querySelector("#bgAuthForm");
      const errBox = backdrop.querySelector("#bgAuthErrorBox");
      const submitBtn = backdrop.querySelector("#bgAuthSubmitBtn");

      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        errBox.style.display = "none";
        submitBtn.disabled = true;
        submitBtn.textContent = "Tekshirilmoqda...";

        const emailVal = backdrop.querySelector("#bgAuthEmail").value.trim();
        const passVal = pwdInput.value;

        const result = await auth.login(emailVal, passVal);

        submitBtn.disabled = false;
        submitBtn.textContent = "Tizimga kirish";

        if (!result.ok) {
          errBox.textContent = result.error;
          errBox.style.display = "block";
          return;
        }

        closeModal();
        if (typeof onSuccess === "function") {
          onSuccess(result.session);
        } else {
          window.location.reload();
        }
      });

      setTimeout(() => pwdInput.focus(), 50);
    },
  };

  // Barcha /api/admin/* so'rovlariga (Dashboard, Products va b.) tokenni avtomatik ulash
  const origFetch = global.fetch.bind(global);
  global.fetch = async function (input, init = {}) {
    const url = typeof input === "string" ? input : input?.url || "";
    const isAdminApi = url.includes("/api/admin/") && !url.includes("/api/admin/login");

    if (!isAdminApi) {
      return origFetch(input, init);
    }

    const buildInit = (tokenOverride) => {
      const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
      const token = tokenOverride || auth.getToken();
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }
      return { ...init, headers };
    };

    let response = await origFetch(input, buildInit());

    if (response.status === 401) {
      const refreshed = await auth.refreshSession();
      if (refreshed) {
        response = await origFetch(input, buildInit(auth.getToken()));
      } else {
        updateTopbarAuthButton(true);
      }
    } else if (response.ok) {
      updateTopbarAuthButton(false);
    }

    return response;
  };

  function updateTopbarAuthButton(forceExpired = false) {
    const btn = document.getElementById("bogbonTopbarAuthBtn");
    if (!btn) return;
    const active = !forceExpired && auth.isAuthenticated();
    if (active) {
      btn.textContent = "Admin faol";
      btn.style.background = "#E6F4EA";
      btn.style.color = "#00774A";
      btn.style.border = "1px solid #B9E4C5";
    } else {
      btn.textContent = "Administrator kirishi";
      btn.style.background = "#00774A";
      btn.style.color = "#ffffff";
      btn.style.border = "1px solid #00774A";
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    const topbar = document.querySelector(".bogbon-topbar");
    const storeLink = topbar?.querySelector(".bogbon-store-link");
    if (topbar && storeLink && !document.getElementById("bogbonTopbarAuthBtn")) {
      const wrapper = document.createElement("div");
      wrapper.style.cssText = "display:flex;align-items:center;gap:8px;";

      const authBtn = document.createElement("button");
      authBtn.id = "bogbonTopbarAuthBtn";
      authBtn.type = "button";
      authBtn.style.cssText =
        "padding:9px 14px;border-radius:12px;font-size:13px;font-weight:700;cursor:pointer;transition:all 0.15s ease;";
      authBtn.addEventListener("click", function () {
        auth.openLoginModal(function () {
          window.location.reload();
        });
      });

      storeLink.parentNode.insertBefore(wrapper, storeLink);
      wrapper.appendChild(authBtn);
      wrapper.appendChild(storeLink);
      updateTopbarAuthButton();
    }
  });

  global.BogbonAdmin.auth = auth;
})(window);
