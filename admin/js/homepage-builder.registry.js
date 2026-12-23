// admin/js/homepage-builder.registry.js
// Bogbon Admin — Home Page Builder xavfsiz komponentlar kutubxonasi (Whitelist & Schema)

(function (global) {
  "use strict";

  global.BogbonAdmin = global.BogbonAdmin || {};

  const LANGUAGES = [
    { code: "uz", label: "O‘zbekcha", short: "UZ" },
    { code: "ru", label: "Русский", short: "RU" },
    { code: "en", label: "English", short: "EN" },
  ];

  const ALLOWED_CONTAINER_WIDTHS = ["lg", "xl", "full"];
  const ALLOWED_ALIGNMENTS = ["left", "center", "right"];
  const ALLOWED_CARD_STYLES = ["glass-blue", "clean-white", "soft-emerald", "bordered"];
  const ALLOWED_FONTS = [
    "Inter, system-ui, sans-serif",
    "'Plus Jakarta Sans', Inter, sans-serif",
    "system-ui, -apple-system, sans-serif",
  ];

  const THEME_PRESETS = {
    "light-blue-glass": {
      id: "light-blue-glass",
      name: "Moviy Shisha (Standart)",
      palette: "light-blue-glass",
      primaryColor: "#00774A",
      secondaryColor: "#004762",
      surfaceColor: "#FFFFFF",
      borderRadius: 16,
      fontFamily: "Inter, system-ui, sans-serif",
    },
    "clean-white": {
      id: "clean-white",
      name: "Minimal Oq va Yashil",
      palette: "clean-white",
      primaryColor: "#00774A",
      secondaryColor: "#0F766E",
      surfaceColor: "#FFFFFF",
      borderRadius: 12,
      fontFamily: "Inter, system-ui, sans-serif",
    },
    "agro-sky": {
      id: "agro-sky",
      name: "Osmon Moviy Agro",
      palette: "agro-sky",
      primaryColor: "#004762",
      secondaryColor: "#00774A",
      surfaceColor: "#FBF7F0",
      borderRadius: 18,
      fontFamily: "'Plus Jakarta Sans', Inter, sans-serif",
    },
  };

  // =========================================================================
  // XAVFSIZLIK VA VALIDATSIYA YORDAMCHILARI
  // =========================================================================

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function sanitizePlainText(value, maxLen = 1200) {
    if (value === null || value === undefined) return "";
    return String(value)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
      .replace(/<[^>]*>/g, "")
      .slice(0, maxLen);
  }

  function sanitizeI18nObject(raw, fallback = { uz: "", ru: "", en: "" }, maxLen = 1200) {
    const base = typeof fallback === "object" && fallback !== null ? fallback : { uz: "", ru: "", en: "" };
    if (typeof raw === "string") {
      const clean = sanitizePlainText(raw, maxLen);
      return { uz: clean, ru: base.ru || clean, en: base.en || clean };
    }
    const src = raw && typeof raw === "object" ? raw : {};
    return {
      uz: sanitizePlainText(src.uz !== undefined ? src.uz : base.uz, maxLen),
      ru: sanitizePlainText(src.ru !== undefined ? src.ru : base.ru, maxLen),
      en: sanitizePlainText(src.en !== undefined ? src.en : base.en, maxLen),
    };
  }

  function sanitizeUrl(raw, fallback = "#") {
    const val = String(raw ?? "").trim();
    if (!val) return fallback;
    // Ruxsat etilgan xavfsiz sxemalar: ichki anchor (#), nisbiy yo‘l (/), https://, tel:, mailto:
    if (val.startsWith("#") || (val.startsWith("/") && !val.startsWith("//"))) {
      return val.replace(/[<>"'`\s]/g, "").slice(0, 500) || fallback;
    }
    if (/^(https:\/\/|tel:|mailto:)/i.test(val)) {
      return val.replace(/[<>"'`]/g, "").slice(0, 500);
    }
    return fallback;
  }

  function sanitizeImageUrl(raw) {
    const val = String(raw ?? "").trim();
    if (!val) return "";
    if (val.startsWith("/") && !val.startsWith("//")) {
      return val.replace(/[<>"'`\s]/g, "").slice(0, 600);
    }
    if (/^https:\/\//i.test(val)) {
      return val.replace(/[<>"'`]/g, "").slice(0, 600);
    }
    return "";
  }

  function sanitizeHexColor(raw, fallback = "#FFFFFF") {
    const val = String(raw ?? "").trim();
    if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(val)) {
      return val.toUpperCase();
    }
    return fallback;
  }

  function clampNumber(raw, min, max, fallback) {
    const n = Number(raw);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(Math.max(Math.round(n), min), max);
  }

  function sanitizeId(raw, prefix = "sec") {
    const clean = String(raw ?? "")
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .slice(0, 64);
    if (clean) return clean;
    const rand = Math.random().toString(36).slice(2, 7);
    return `${prefix}_${Date.now().toString(36)}_${rand}`;
  }

  // =========================================================================
  // TASDIQLANGAN KOMPONENTLAR KUTUBXONASI (WHITELIST)
  // =========================================================================

  const COMPONENTS = {
    hero_banner: {
      type: "hero_banner",
      category: "hero",
      icon: "layout-template",
      allowMultiple: false,
      maxInstances: 1,
      label: {
        uz: "Asosiy Hero Banner",
        ru: "Главный Hero Баннер",
        en: "Main Hero Banner",
      },
      description: {
        uz: "Sahifaning yuqori qismidagi asosiy sarlavha, tavsif, rasm va harakat tugmalari.",
        ru: "Главный заголовок, описание, изображение и кнопки действий в верхней части страницы.",
        en: "Top hero headline, subtitle, banner image, and primary/secondary CTA buttons.",
      },
      fields: [
        { key: "badge", type: "i18n_text", label: "Yuqori belgi (Badge)", maxLength: 100 },
        { key: "title", type: "i18n_text", label: "Asosiy sarlavha (H1)", maxLength: 180, required: true },
        { key: "subtitle", type: "i18n_textarea", label: "Ostsarlavha / Tavsif", maxLength: 450 },
        { key: "primaryCtaText", type: "i18n_text", label: "1-tugma matni", maxLength: 60 },
        { key: "primaryCtaUrl", type: "url", label: "1-tugma havolasi", placeholder: "#catalog" },
        { key: "secondaryCtaText", type: "i18n_text", label: "2-tugma matni", maxLength: 60 },
        { key: "secondaryCtaUrl", type: "url", label: "2-tugma havolasi", placeholder: "#agro-services" },
        { key: "imageUrl", type: "image", label: "Banner rasmi", folder: "hero" },
        { key: "imageAlt", type: "i18n_text", label: "Rasm tavsifi (SEO Alt)", maxLength: 140 },
      ],
      defaultContent: {
        badge: {
          uz: "Jomboy • Professional Agro-ekotizim",
          ru: "Джамбай • Профессиональная агро-экосистема",
          en: "Jomboy • Professional Agro-Ecosystem",
        },
        title: {
          uz: "Bog‘bon Agromarket — Hosildorlik uchun zamonaviy yechimlar",
          ru: "Bogbon Agromarket — Современные решения для высокой урожайности",
          en: "Bogbon Agromarket — Modern Solutions for High Yield",
        },
        subtitle: {
          uz: "Elita urug‘lar, mineral va suyuq o‘g‘itlar, biostimulyatorlar, o‘simliklarni himoya qilish vositalari hamda tomchilatib sug‘orish tizimlari.",
          ru: "Элитные семена, минеральные и жидкие удобрения, биостимуляторы, средства защиты растений и системы капельного орошения.",
          en: "Elite seeds, mineral and liquid fertilizers, biostimulants, crop protection products, and drip irrigation systems.",
        },
        primaryCtaText: {
          uz: "Katalogni ko‘rish",
          ru: "Смотреть каталог",
          en: "Browse Catalog",
        },
        primaryCtaUrl: "#catalog",
        secondaryCtaText: {
          uz: "AI Agronom maslahati",
          ru: "Консультация AI Агронома",
          en: "AI Agronomist Advice",
        },
        secondaryCtaUrl: "#agro-services",
        imageUrl: "",
        imageAlt: {
          uz: "Bog‘bon Agromarket mahsulotlari",
          ru: "Продукция Bogbon Agromarket",
          en: "Bogbon Agromarket products",
        },
      },
      defaultDesign: {
        backgroundColor: "#E3F4F6",
        textColor: "#402022",
        accentColor: "#00774A",
        paddingTop: 56,
        paddingBottom: 56,
        containerWidth: "xl",
        alignment: "left",
        cardStyle: "glass-blue",
      },
    },

    agro_services_bar: {
      type: "agro_services_bar",
      category: "services",
      icon: "sparkles",
      allowMultiple: false,
      maxInstances: 1,
      label: {
        uz: "Aqlli Agro-Xizmatlar Paneli",
        ru: "Панель Умных Агро-Сервисов",
        en: "Smart Agro-Services Bar",
      },
      description: {
        uz: "AI o‘simlik kasalliklari skaneri, o‘g‘it va sug‘orish kalkulyatorlariga tezkor kirish bloki.",
        ru: "Быстрый доступ к AI-сканеру болезней растений, калькуляторам удобрений и орошения.",
        en: "Quick access cards for AI Plant Scanner, Fertilizer Calculator, and Irrigation Calculator.",
      },
      fields: [
        { key: "title", type: "i18n_text", label: "Bo‘lim sarlavhasi", maxLength: 140 },
        { key: "subtitle", type: "i18n_textarea", label: "Qisqa izoh", maxLength: 280 },
        { key: "showAiScanner", type: "toggle", label: "AI O‘simlik Skanerini ko‘rsatish" },
        { key: "showFertilizerCalc", type: "toggle", label: "O‘g‘it kalkulyatorini ko‘rsatish" },
        { key: "showIrrigationCalc", type: "toggle", label: "Sug‘orish kalkulyatorini ko‘rsatish" },
      ],
      defaultContent: {
        title: {
          uz: "Aqlli agro-xizmatlar",
          ru: "Умные агро-сервисы",
          en: "Smart Agro Services",
        },
        subtitle: {
          uz: "Ekinlaringiz uchun aniq hisob-kitob va tezkor diagnostika",
          ru: "Точные расчеты и быстрая диагностика для ваших культур",
          en: "Accurate calculations and instant diagnostics for your crops",
        },
        showAiScanner: true,
        showFertilizerCalc: true,
        showIrrigationCalc: true,
      },
      defaultDesign: {
        backgroundColor: "#FFFFFF",
        textColor: "#402022",
        accentColor: "#004762",
        paddingTop: 36,
        paddingBottom: 36,
        containerWidth: "xl",
        alignment: "center",
        cardStyle: "glass-blue",
      },
    },

    categories_grid: {
      type: "categories_grid",
      category: "catalog",
      icon: "grid",
      allowMultiple: false,
      maxInstances: 1,
      label: {
        uz: "Mahsulot Kategoriyalari",
        ru: "Категории Товаров",
        en: "Product Categories Grid",
      },
      description: {
        uz: "Urug‘lar, o‘g‘itlar, biostimulyatorlar, himoya vositalari va sug‘orish bo‘limlari.",
        ru: "Разделы семян, удобрений, биостимуляторов, средств защиты и орошения.",
        en: "Catalog categories grid connected to existing store categories.",
      },
      fields: [
        { key: "title", type: "i18n_text", label: "Bo‘lim sarlavhasi", maxLength: 140 },
        { key: "subtitle", type: "i18n_textarea", label: "Bo‘lim tavsifi", maxLength: 280 },
        {
          key: "columns",
          type: "select",
          label: "Ustunlar soni (Desktop)",
          options: [
            { value: 3, label: "3 ta ustun" },
            { value: 4, label: "4 ta ustun" },
            { value: 5, label: "5 ta ustun" },
          ],
        },
        { key: "showProductCounts", type: "toggle", label: "Mahsulotlar sonini ko‘rsatish" },
      ],
      defaultContent: {
        title: {
          uz: "Mahsulot kategoriyalari",
          ru: "Категории товаров",
          en: "Product Categories",
        },
        subtitle: {
          uz: "Dehqonchilik va bog‘dorchilik uchun barcha zarur vositalar bir joyda",
          ru: "Все необходимое для земледелия и садоводства в одном месте",
          en: "Everything needed for farming and horticulture in one place",
        },
        columns: 4,
        showProductCounts: true,
      },
      defaultDesign: {
        backgroundColor: "#FBF7F0",
        textColor: "#402022",
        accentColor: "#00774A",
        paddingTop: 48,
        paddingBottom: 48,
        containerWidth: "xl",
        alignment: "left",
        cardStyle: "clean-white",
      },
    },

    featured_products: {
      type: "featured_products",
      category: "catalog",
      icon: "shopping-bag",
      allowMultiple: true,
      maxInstances: 3,
      label: {
        uz: "Tanlangan Mahsulotlar Vitrinasi",
        ru: "Витрина Избранных Товаров",
        en: "Featured Products Showcase",
      },
      description: {
        uz: "Ommabop, yangi yoki qo‘lda tanlangan mahsulotlarni asosiy sahifada namoyish etadi.",
        ru: "Показывает популярные, новые или выбранные вручную товары на главной странице.",
        en: "Displays popular, newest, or manually curated products from your catalog.",
      },
      fields: [
        { key: "title", type: "i18n_text", label: "Vitrina sarlavhasi", maxLength: 140 },
        { key: "subtitle", type: "i18n_textarea", label: "Vitrina tavsifi", maxLength: 280 },
        {
          key: "sourceMode",
          type: "select",
          label: "Mahsulotlarni tanlash usuli",
          options: [
            { value: "auto_popular", label: "Avtomatik — Eng ommabop" },
            { value: "auto_newest", label: "Avtomatik — Yangi qo‘shilganlar" },
            { value: "manual", label: "Qo‘lda tanlash (Katalogdan)" },
          ],
        },
        { key: "productIds", type: "product_picker", label: "Tanlangan mahsulotlar" },
        { key: "maxItems", type: "number", label: "Ko‘rsatiladigan mahsulotlar soni", min: 2, max: 16 },
        { key: "ctaText", type: "i18n_text", label: "Pastki tugma matni", maxLength: 60 },
      ],
      defaultContent: {
        title: {
          uz: "Ommabop mahsulotlar",
          ru: "Популярные товары",
          en: "Featured Products",
        },
        subtitle: {
          uz: "Mavsumning eng ko‘p xarid qilinayotgan agro-mahsulotlari",
          ru: "Самые востребованные агро-товары сезона",
          en: "Most requested agro-products of the season",
        },
        sourceMode: "auto_popular",
        productIds: [],
        maxItems: 8,
        ctaText: {
          uz: "Barcha mahsulotlarni ko‘rish",
          ru: "Посмотреть все товары",
          en: "View All Products",
        },
      },
      defaultDesign: {
        backgroundColor: "#FFFFFF",
        textColor: "#402022",
        accentColor: "#00774A",
        paddingTop: 48,
        paddingBottom: 48,
        containerWidth: "xl",
        alignment: "left",
        cardStyle: "clean-white",
      },
    },

    irrigation_promo: {
      type: "irrigation_promo",
      category: "marketing",
      icon: "droplets",
      allowMultiple: true,
      maxInstances: 2,
      label: {
        uz: "Sug‘orish Tizimlari Promo Bloki",
        ru: "Промо-Блок Систем Орошения",
        en: "Irrigation Systems Promo",
      },
      description: {
        uz: "Tomchilatib va yomg‘irlatib sug‘orish loyihalari hamda uskunalarini taqdim etuvchi blok.",
        ru: "Блок презентации систем капельного и дождевального орошения и монтажа.",
        en: "Promotional split-banner for drip & sprinkler irrigation design and supplies.",
      },
      fields: [
        { key: "badge", type: "i18n_text", label: "Yuqori yorliq", maxLength: 100 },
        { key: "title", type: "i18n_text", label: "Sarlavha", maxLength: 160 },
        { key: "description", type: "i18n_textarea", label: "Batafsil matn", maxLength: 600 },
        { key: "ctaText", type: "i18n_text", label: "Tugma matni", maxLength: 60 },
        { key: "ctaUrl", type: "url", label: "Tugma havolasi", placeholder: "#contacts" },
        { key: "imageUrl", type: "image", label: "Promo rasmi", folder: "promo" },
        { key: "imageAlt", type: "i18n_text", label: "Rasm tavsifi (SEO Alt)", maxLength: 140 },
      ],
      defaultContent: {
        badge: {
          uz: "Loyihalash • Yetkazish • O‘rnatish",
          ru: "Проектирование • Поставка • Монтаж",
          en: "Design • Supply • Installation",
        },
        title: {
          uz: "Tomchilatib va yomg‘irlatib sug‘orish tizimlari",
          ru: "Системы капельного и дождевального орошения",
          en: "Drip and Sprinkler Irrigation Systems",
        },
        description: {
          uz: "Magistral quvurlar, shlanglar, klapanlar, filtrlar va fitinglar omborda istalgan hajmda mavjud. Maydoningiz uchun bepul gidravlik hisob-kitob va loyiha tayyorlab beramiz.",
          ru: "Магистральные трубы, шланги, клапаны, фильтры и фитинги в наличии на складе в любом объеме. Бесплатный гидравлический расчет и проект для вашего участка.",
          en: "Main pipes, hoses, valves, filters, and fittings available in stock in any volume. Free hydraulic calculation and design for your field.",
        },
        ctaText: {
          uz: "Loyiha buyurtma qilish",
          ru: "Заказать проект",
          en: "Request a Project",
        },
        ctaUrl: "#contacts",
        imageUrl: "",
        imageAlt: {
          uz: "Tomchilatib sug‘orish uskunalari",
          ru: "Оборудование капельного орошения",
          en: "Drip irrigation equipment",
        },
      },
      defaultDesign: {
        backgroundColor: "#E3F4F6",
        textColor: "#402022",
        accentColor: "#004762",
        paddingTop: 52,
        paddingBottom: 52,
        containerWidth: "xl",
        alignment: "left",
        cardStyle: "glass-blue",
      },
    },

    about_agromarket: {
      type: "about_agromarket",
      category: "info",
      icon: "shield-check",
      allowMultiple: false,
      maxInstances: 1,
      label: {
        uz: "Afzalliklar va Kompaniya Haqida",
        ru: "Преимущества и О Компании",
        en: "Why Choose Us / About",
      },
      description: {
        uz: "Sertifikatlangan mahsulotlar, agronom kuzatuvi va tezkor yetkazib berish kartochkalari.",
        ru: "Карточки преимуществ: сертифицированная продукция, агроном и доставка.",
        en: "3-column value proposition highlights for farmers and growers.",
      },
      fields: [
        { key: "title", type: "i18n_text", label: "Bo‘lim sarlavhasi", maxLength: 140 },
        { key: "subtitle", type: "i18n_textarea", label: "Ostsarlavha", maxLength: 280 },
        { key: "highlights", type: "highlights_list", label: "Afzallik kartochkalari (3 ta)" },
      ],
      defaultContent: {
        title: {
          uz: "Nega fermerlar Bog‘bon Agromarket’ni tanlaydi?",
          ru: "Почему фермеры выбирают Bogbon Agromarket?",
          en: "Why Do Farmers Choose Bogbon Agromarket?",
        },
        subtitle: {
          uz: "Ilmiy yondashuv va sertifikatlangan mahsulotlar kafolati",
          ru: "Научный подход и гарантия сертифицированной продукции",
          en: "Scientific approach and guaranteed certified products",
        },
        highlights: [
          {
            icon: "shield-check",
            title: {
              uz: "100% Original mahsulotlar",
              ru: "100% Оригинальная продукция",
              en: "100% Genuine Products",
            },
            text: {
              uz: "To‘g‘ridan-to‘g‘ri ishlab chiqaruvchilardan sertifikatlangan urug‘ va preparatlar.",
              ru: "Сертифицированные семена и препараты напрямую от производителей.",
              en: "Certified seeds and inputs directly from manufacturers.",
            },
          },
          {
            icon: "sprout",
            title: {
              uz: "Agronom kuzatuvi",
              ru: "Сопровождение агронома",
              en: "Agronomist Support",
            },
            text: {
              uz: "Tuproq tahlili va o‘g‘itlash sxemalarini ilmiy asosda tuzish.",
              ru: "Научный подбор схем питания и анализа почвы.",
              en: "Scientific fertilization schemes and soil analysis.",
            },
          },
          {
            icon: "truck",
            title: {
              uz: "Tezkor yetkazib berish",
              ru: "Быстрая доставка",
              en: "Fast Delivery",
            },
            text: {
              uz: "Jomboy va Samarqand viloyati bo‘ylab ombordan tezkor jo‘natma.",
              ru: "Оперативная отгрузка со склада по Джамбаю и Самаркандской области.",
              en: "Prompt dispatch from stock across Jomboy and Samarkand region.",
            },
          },
        ],
      },
      defaultDesign: {
        backgroundColor: "#FFFFFF",
        textColor: "#402022",
        accentColor: "#00774A",
        paddingTop: 48,
        paddingBottom: 48,
        containerWidth: "xl",
        alignment: "center",
        cardStyle: "clean-white",
      },
    },

    contacts_map: {
      type: "contacts_map",
      category: "info",
      icon: "map-pin",
      allowMultiple: false,
      maxInstances: 1,
      label: {
        uz: "Manzil, Aloqa va Xarita",
        ru: "Адрес, Контакты и Карта",
        en: "Contacts & Satellite Map",
      },
      description: {
        uz: "Jomboy do‘kon manzili, telefon raqami, ish vaqti, xarita va murojaat formasi.",
        ru: "Адрес магазина в Джамбае, телефон, график работы, карта и форма заявки.",
        en: "Store address, phone number, working hours, map view, and customer inquiry form.",
      },
      fields: [
        { key: "title", type: "i18n_text", label: "Bo‘lim sarlavhasi", maxLength: 140 },
        { key: "address", type: "i18n_text", label: "Do‘kon manzili", maxLength: 240 },
        { key: "phone", type: "text", label: "Telefon raqami", maxLength: 40 },
        { key: "workingHours", type: "i18n_text", label: "Ish vaqti", maxLength: 120 },
        { key: "showInquiryForm", type: "toggle", label: "Murojaat formasini ko‘rsatish" },
        { key: "showSatelliteMap", type: "toggle", label: "Sun'iy yo‘ldosh xaritasini ko‘rsatish" },
      ],
      defaultContent: {
        title: {
          uz: "Biz bilan bog‘laning va manzilimiz",
          ru: "Свяжитесь с нами и наш адрес",
          en: "Contact Us & Our Location",
        },
        address: {
          uz: "Samarqand viloyati, Jomboy tumani, Bog‘bon Agromarket",
          ru: "Самаркандская область, Джамбайский район, Bogbon Agromarket",
          en: "Jomboy District, Samarkand Region, Bogbon Agromarket",
        },
        phone: "+998 93 889 88 08",
        workingHours: {
          uz: "Har kuni: 08:00 — 19:00",
          ru: "Ежедневно: 08:00 — 19:00",
          en: "Daily: 08:00 — 19:00",
        },
        showInquiryForm: true,
        showSatelliteMap: true,
      },
      defaultDesign: {
        backgroundColor: "#E3F4F6",
        textColor: "#402022",
        accentColor: "#004762",
        paddingTop: 48,
        paddingBottom: 56,
        containerWidth: "xl",
        alignment: "left",
        cardStyle: "glass-blue",
      },
    },

    seasonal_promo_banner: {
      type: "seasonal_promo_banner",
      category: "marketing",
      icon: "megaphone",
      allowMultiple: true,
      maxInstances: 3,
      label: {
        uz: "Mavsumiy Aksiya / E'lon Banneri",
        ru: "Сезонный Промо-Баннер / Объявление",
        en: "Seasonal Promo / Announcement Banner",
      },
      description: {
        uz: "Bahorgi ekish, kuzgi bug‘doy urug‘lari yoki maxsus chegirmalar uchun tezkor aksiya bloki.",
        ru: "Баннер для сезонных скидок, весеннего сева или специальных предложений.",
        en: "Compact announcement banner for seasonal campaigns and special offers.",
      },
      fields: [
        { key: "badge", type: "i18n_text", label: "Aksiya belgisi", maxLength: 80 },
        { key: "title", type: "i18n_text", label: "Aksiya sarlavhasi", maxLength: 160 },
        { key: "description", type: "i18n_textarea", label: "Aksiya shartlari", maxLength: 400 },
        { key: "ctaText", type: "i18n_text", label: "Tugma matni", maxLength: 50 },
        { key: "ctaUrl", type: "url", label: "Tugma havolasi", placeholder: "#catalog" },
        { key: "imageUrl", type: "image", label: "Qo‘shimcha rasm (ixtiyoriy)", folder: "promo" },
      ],
      defaultContent: {
        badge: {
          uz: "Mavsumiy taklif",
          ru: "Сезонное предложение",
          en: "Seasonal Offer",
        },
        title: {
          uz: "Ulgurji xaridorlar va fermer xo‘jaliklari uchun maxsus narxlar",
          ru: "Специальные цены для оптовых покупателей и фермерских хозяйств",
          en: "Special Pricing for Wholesale Buyers and Farms",
        },
        description: {
          uz: "Mineral o‘g‘itlar va o‘simliklarni himoya qilish vositalarini mavsum oldidan qulay shartlarda band qiling.",
          ru: "Забронируйте минеральные удобрения и средства защиты растений на выгодных условиях.",
          en: "Reserve mineral fertilizers and crop protection inputs on favorable pre-season terms.",
        },
        ctaText: {
          uz: "Batafsil ma'lumot",
          ru: "Подробнее",
          en: "Learn More",
        },
        ctaUrl: "#contacts",
        imageUrl: "",
      },
      defaultDesign: {
        backgroundColor: "#E6F4EA",
        textColor: "#064E3B",
        accentColor: "#00774A",
        paddingTop: 36,
        paddingBottom: 36,
        containerWidth: "xl",
        alignment: "left",
        cardStyle: "soft-emerald",
      },
    },
  };

  // =========================================================================
  // NORMALIZATSIYA VA INSTANCE YARATISH METODLARI
  // =========================================================================

  function sanitizeDesign(rawDesign, fallbackDesign) {
    const base = fallbackDesign || {
      backgroundColor: "#FFFFFF",
      textColor: "#402022",
      accentColor: "#00774A",
      paddingTop: 48,
      paddingBottom: 48,
      containerWidth: "xl",
      alignment: "left",
      cardStyle: "clean-white",
    };
    const src = rawDesign && typeof rawDesign === "object" ? rawDesign : {};
    return {
      backgroundColor: sanitizeHexColor(src.backgroundColor, base.backgroundColor),
      textColor: sanitizeHexColor(src.textColor, base.textColor),
      accentColor: sanitizeHexColor(src.accentColor, base.accentColor),
      paddingTop: clampNumber(src.paddingTop, 0, 140, base.paddingTop),
      paddingBottom: clampNumber(src.paddingBottom, 0, 140, base.paddingBottom),
      containerWidth: ALLOWED_CONTAINER_WIDTHS.includes(src.containerWidth)
        ? src.containerWidth
        : base.containerWidth,
      alignment: ALLOWED_ALIGNMENTS.includes(src.alignment) ? src.alignment : base.alignment,
      cardStyle: ALLOWED_CARD_STYLES.includes(src.cardStyle) ? src.cardStyle : base.cardStyle,
    };
  }

  function sanitizeSectionContent(def, rawContent) {
    const defaults = deepClone(def.defaultContent);
    const src = rawContent && typeof rawContent === "object" ? rawContent : {};
    const out = {};

    for (const field of def.fields) {
      const k = field.key;
      const defVal = defaults[k];
      const rawVal = src[k];

      if (field.type === "i18n_text" || field.type === "i18n_textarea") {
        out[k] = sanitizeI18nObject(rawVal, defVal, field.maxLength || 1000);
      } else if (field.type === "text") {
        out[k] = sanitizePlainText(rawVal !== undefined ? rawVal : defVal, field.maxLength || 200);
      } else if (field.type === "url") {
        out[k] = sanitizeUrl(rawVal !== undefined ? rawVal : defVal, defVal || "#");
      } else if (field.type === "image") {
        out[k] = sanitizeImageUrl(rawVal !== undefined ? rawVal : defVal);
      } else if (field.type === "toggle") {
        out[k] = rawVal !== undefined ? Boolean(rawVal) : Boolean(defVal);
      } else if (field.type === "number") {
        out[k] = clampNumber(rawVal, field.min ?? 1, field.max ?? 100, defVal ?? 4);
      } else if (field.type === "select") {
        const allowedVals = (field.options || []).map((o) => o.value);
        out[k] = allowedVals.includes(rawVal) ? rawVal : defVal;
      } else if (field.type === "product_picker") {
        const arr = Array.isArray(rawVal) ? rawVal : [];
        out[k] = arr
          .map((item) => sanitizePlainText(item, 80))
          .filter(Boolean)
          .slice(0, 24);
      } else if (field.type === "highlights_list") {
        const list = Array.isArray(rawVal) && rawVal.length > 0 ? rawVal : defVal || [];
        out[k] = list.slice(0, 6).map((item, idx) => {
          const fallbackItem = (defVal && defVal[idx]) || {
            icon: "check-circle",
            title: { uz: "", ru: "", en: "" },
            text: { uz: "", ru: "", en: "" },
          };
          return {
            icon: sanitizePlainText(item?.icon || fallbackItem.icon, 40) || "check-circle",
            title: sanitizeI18nObject(item?.title, fallbackItem.title, 120),
            text: sanitizeI18nObject(item?.text, fallbackItem.text, 300),
          };
        });
      }
    }

    return out;
  }

  function sanitizeSection(rawSection) {
    if (!rawSection || typeof rawSection !== "object") return null;
    const def = COMPONENTS[rawSection.type];
    if (!def) return null; // Whitelistdan tashqaridagi komponent rad etiladi

    return {
      id: sanitizeId(rawSection.id, `sec_${def.type}`),
      type: def.type,
      visible: rawSection.visible !== false,
      locked: Boolean(rawSection.locked),
      content: sanitizeSectionContent(def, rawSection.content),
      design: sanitizeDesign(rawSection.design, def.defaultDesign),
    };
  }

  function sanitizeSectionsList(rawList) {
    if (!Array.isArray(rawList)) return [];
    const counts = {};
    const valid = [];

    for (const raw of rawList) {
      const clean = sanitizeSection(raw);
      if (!clean) continue;
      const def = COMPONENTS[clean.type];
      const currentCount = counts[clean.type] || 0;
      const maxAllowed = def.maxInstances || (def.allowMultiple ? 5 : 1);
      if (currentCount >= maxAllowed) continue;

      counts[clean.type] = currentCount + 1;
      valid.push(clean);
    }

    return valid;
  }

  function normalizeTheme(rawTheme) {
    const base = deepClone(THEME_PRESETS["light-blue-glass"]);
    const src = rawTheme && typeof rawTheme === "object" ? rawTheme : {};
    return {
      palette: sanitizePlainText(src.palette || base.palette, 40) || base.palette,
      primaryColor: sanitizeHexColor(src.primaryColor, base.primaryColor),
      secondaryColor: sanitizeHexColor(src.secondaryColor, base.secondaryColor),
      surfaceColor: sanitizeHexColor(src.surfaceColor, base.surfaceColor),
      borderRadius: clampNumber(src.borderRadius, 0, 32, base.borderRadius),
      fontFamily: ALLOWED_FONTS.includes(src.fontFamily) ? src.fontFamily : base.fontFamily,
    };
  }

  function createSection(type) {
    const def = COMPONENTS[type];
    if (!def) {
      throw new Error(`Ruxsat etilmagan komponent turi: ${type}`);
    }
    return {
      id: sanitizeId("", `sec_${def.type}`),
      type: def.type,
      visible: true,
      locked: false,
      content: deepClone(def.defaultContent),
      design: deepClone(def.defaultDesign),
    };
  }

  function duplicateSection(section) {
    const clean = sanitizeSection(section);
    if (!clean) return null;
    const copy = deepClone(clean);
    copy.id = sanitizeId("", `sec_${copy.type}`);
    copy.locked = false;
    return copy;
  }

  function getDefaultSections() {
    return [
      createSection("hero_banner"),
      createSection("agro_services_bar"),
      createSection("categories_grid"),
      createSection("featured_products"),
      createSection("irrigation_promo"),
      createSection("about_agromarket"),
      createSection("contacts_map"),
    ];
  }

  function getComponentDefinition(type) {
    return COMPONENTS[type] || null;
  }

  function getAllComponents() {
    return Object.values(COMPONENTS);
  }

  function getLocalizedText(value, lang = "uz") {
    if (value === null || value === undefined) return "";
    if (typeof value === "string") return value;
    return value[lang] || value.uz || value.ru || value.en || "";
  }

  global.BogbonAdmin.homepageRegistry = {
    LANGUAGES,
    THEME_PRESETS,
    ALLOWED_CONTAINER_WIDTHS,
    ALLOWED_ALIGNMENTS,
    ALLOWED_CARD_STYLES,
    ALLOWED_FONTS,
    COMPONENTS,
    getComponentDefinition,
    getAllComponents,
    createSection,
    duplicateSection,
    sanitizeSection,
    sanitizeSectionsList,
    normalizeTheme,
    getDefaultSections,
    getLocalizedText,
    sanitizeUrl,
    sanitizeImageUrl,
    sanitizeHexColor,
    sanitizePlainText,
  };
})(window);
