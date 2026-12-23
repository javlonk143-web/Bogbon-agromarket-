// =========================================================================
// BOG'BON AGROMARKET — POPUP AGRO-KALENDAR VA LIVE ANIMATSIYALI OB-HAVO
// (js/agro-calendar.js)
// =========================================================================
(function () {
    const STORE_KEYS = {
        LOCATION: 'bogbon_auto_location_v12',
        WEATHER_CACHE: 'bogbon_weather_cache_v12',
        FIELDS: 'bogbon_farmer_fields_v11',
        CUSTOM_EVENTS: 'bogbon_custom_events_v11',
        DONE_TASKS: 'bogbon_done_tasks_v11'
    };

    const CACHE_TTL_MS = 10 * 60 * 1000;
    const MONTHS_UZ = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr"];
    const MONTHS_SHORT = ["yan", "fev", "mar", "apr", "may", "iyun", "iyul", "avg", "sen", "okt", "noy", "dek"];
    const WEEKDAYS_SHORT = ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"];
    const WEEKDAYS_UZ_SHORT = ["Yak", "Dush", "Sesh", "Chor", "Pay", "Jum", "Shan"];

    // Har bir agrotexnik tadbir va ekin turi uchun mos rasmlar to'plami
    const PHOTOS = {
        heroBanner: "images/calendar%20home.png",
        bottomBanner: "images/calendar%20ost.png",
        fallbackHero: "https://images.unsplash.com/photo-1625246333195-78d9c38ad449?auto=format&fit=crop&w=1200&q=80",
        fallbackBottom: "https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&w=1200&q=80",

        // Agrotexnik tadbir rasmlari
        soilPrep: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=700&q=80",
        planting: "https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=700&q=80",
        seedlingCare: "https://images.unsplash.com/photo-1523348837708-15d4a09cfac2?auto=format&fit=crop&w=700&q=80",
        fertilizer: "https://images.unsplash.com/photo-1585320806297-9794b3e4eeae?auto=format&fit=crop&w=700&q=80",
        irrigation: "https://images.unsplash.com/photo-1563514227147-6d2ff665a6a0?auto=format&fit=crop&w=700&q=80",
        spraying: "https://images.unsplash.com/photo-1628352081506-83c43123ed6d?auto=format&fit=crop&w=700&q=80",
        flowering: "https://images.unsplash.com/photo-1464226184884-fa280b87c399?auto=format&fit=crop&w=700&q=80",
        harvest: "https://images.unsplash.com/photo-1595855759920-86582396756a?auto=format&fit=crop&w=700&q=80",

        // Ekin turlari rasmlari
        wheat: "https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=600&q=80",
        tomato: "https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=600&q=80",
        orchard: "https://images.unsplash.com/photo-1501004318641-b39e6451bec6?auto=format&fit=crop&w=600&q=80",
        greenhouse: "https://images.unsplash.com/photo-1585320806297-9794b3e4eeae?auto=format&fit=crop&w=600&q=80"
    };

    const UZ_LOCATIONS = {
        "Samarqand viloyati": {
            lat: 39.6542, lon: 66.9597,
            districts: {
                "Jomboy tumani": [39.6989, 67.0933],
                "Ishtixon tumani": [39.9664, 66.4861],
                "Samarqand shahri": [39.6542, 66.9597],
                "Urgut tumani": [39.4022, 67.2431],
                "Pastdarg‘om tumani": [39.6156, 66.6525],
                "Bulung‘ur tumani": [39.7647, 67.2714],
                "Kattaqo‘rg‘on tumani": [39.8989, 66.2561],
                "Oqdaryo tumani": [39.8569, 66.7167],
                "Payariq tumani": [39.9906, 66.8439],
                "Narpay tumani": [39.9261, 65.9486]
            }
        },
        "Toshkent viloyati": { lat: 41.3111, lon: 69.2797, districts: { "Toshkent tumani": [41.39, 69.24], "Zangiota tumani": [41.20, 69.14], "Qibray tumani": [41.38, 69.46], "Yangiyo‘l tumani": [41.11, 69.05], "Bo‘stonliq tumani": [41.58, 69.77] } },
        "Andijon viloyati": { lat: 40.7821, lon: 72.3442, districts: { "Andijon tumani": [40.80, 72.35], "Asaka tumani": [40.64, 72.24], "Shahrixon tumani": [40.71, 72.05] } },
        "Farg‘ona viloyati": { lat: 40.3842, lon: 71.7843, districts: { "Farg‘ona tumani": [40.38, 71.78], "Quva tumani": [40.52, 72.07], "Oltiariq tumani": [40.39, 71.47] } },
        "Namangan viloyati": { lat: 40.9983, lon: 71.6726, districts: { "Namangan tumani": [41.00, 71.67], "Chust tumani": [41.00, 71.23], "To‘raqo‘rg‘on tumani": [40.99, 71.51] } },
        "Buxoro viloyati": { lat: 39.7747, lon: 64.4286, districts: { "Buxoro tumani": [39.77, 64.42], "G‘ijduvon tumani": [40.10, 64.68], "Romitan tumani": [39.93, 64.38] } },
        "Qashqadaryo viloyati": { lat: 38.8606, lon: 65.7891, districts: { "Qarshi tumani": [38.86, 65.78], "Shahrisabz tumani": [39.05, 66.83], "Kitob tumani": [39.12, 66.88] } },
        "Surxondaryo viloyati": { lat: 37.2242, lon: 67.2783, districts: { "Termiz tumani": [37.22, 67.27], "Denov tumani": [38.26, 67.89], "Jarqo‘rg‘on tumani": [37.50, 67.41] } },
        "Jizzax viloyati": { lat: 40.1158, lon: 67.8422, districts: { "Jizzax tumani": [40.11, 67.84], "G‘allaorol tumani": [40.02, 67.59], "Zomin tumani": [39.96, 68.39] } },
        "Sirdaryo viloyati": { lat: 40.4897, lon: 68.7842, districts: { "Guliston tumani": [40.48, 68.78], "Sirdaryo tumani": [40.84, 68.66], "Mirzaobod tumani": [40.50, 68.55] } },
        "Navoiy viloyati": { lat: 40.0844, lon: 65.3792, districts: { "Karmana tumani": [40.13, 65.36], "Qiziltepa tumani": [40.03, 64.85], "Xatirchi tumani": [40.03, 65.96] } },
        "Xorazm viloyati": { lat: 41.5500, lon: 60.6333, districts: { "Urganch tumani": [41.55, 60.63], "Xiva tumani": [41.37, 60.36], "Xonqa tumani": [41.47, 60.78] } },
        "Qoraqalpog‘iston": { lat: 42.4619, lon: 59.6166, districts: { "Nukus tumani": [42.46, 59.61], "To‘rtko‘l tumani": [41.55, 61.00], "Beruniy tumani": [41.69, 60.75] } }
    };

    function findNearestUzLocation(lat, lon) {
        let bestRegion = "Samarqand viloyati";
        let bestDistrict = "Jomboy tumani";
        let minDist = Infinity;
        Object.entries(UZ_LOCATIONS).forEach(([regName, regObj]) => {
            Object.entries(regObj.districts || {}).forEach(([distName, coords]) => {
                const dLat = lat - coords[0];
                const dLon = lon - coords[1];
                const distSq = dLat * dLat + dLon * dLon;
                if (distSq < minDist) {
                    minDist = distSq;
                    bestRegion = regName;
                    bestDistrict = distName;
                }
            });
        });
        return { region: bestRegion, district: bestDistrict };
    }

    // 46 XIL EKIN VA ULARNING ILMIY AGROTEXNIK PARAMETRLARI
    const ALL_46_CROPS = [
        { id: "kuzgi_bugdoy", name: "Kuzgi bug‘doy", group: "don", defaultEnv: "Ochiq dala", img: PHOTOS.wheat, npk: "N180 P90 K60", cycleDays: 245, varieties: "Yumshoq bug‘doy, Timiryazevka 150, Yelanchik, Alekseyvich, Graf", tempOpt: "+15...+25°C", waterNorm: "3500–4200 m³/ga" },
        { id: "bahorgi_bugdoy", name: "Bahorgi bug‘doy", group: "don", defaultEnv: "Ochiq dala", img: PHOTOS.wheat, npk: "N140 P80 K50", cycleDays: 115, varieties: "Sanzar-4, Hazrati Bashir", tempOpt: "+16...+26°C", waterNorm: "2800–3400 m³/ga" },
        { id: "arpa", name: "Arpa (kuzgi / bahorgi)", group: "don", defaultEnv: "Ochiq dala", img: PHOTOS.wheat, npk: "N120 P70 K45", cycleDays: 210, varieties: "Lalmikor, Qizilqo‘rg‘on", tempOpt: "+14...+24°C", waterNorm: "2500–3000 m³/ga" },
        { id: "makkajo_don", name: "Makkajo‘xori (don uchun)", group: "don", defaultEnv: "Ochiq dala", img: PHOTOS.wheat, npk: "N200 P100 K80", cycleDays: 125, varieties: "O‘zbekiston-306, Qorasuv-350", tempOpt: "+22...+30°C", waterNorm: "4500–5200 m³/ga" },
        { id: "makkajo_silos", name: "Makkajo‘xori (silos uchun)", group: "don", defaultEnv: "Ochiq dala", img: PHOTOS.wheat, npk: "N220 P100 K90", cycleDays: 105, varieties: "Vatan, Perejaslavskiy", tempOpt: "+22...+30°C", waterNorm: "4200–4800 m³/ga" },
        { id: "sholi", name: "Sholi", group: "don", defaultEnv: "Ochiq dala", img: PHOTOS.wheat, npk: "N180 P90 K90", cycleDays: 120, varieties: "Avangard, Lazurniy, Iskandar", tempOpt: "+25...+32°C", waterNorm: "12000–15000 m³/ga" },
        { id: "mosh", name: "Mosh", group: "don", defaultEnv: "Ochiq dala", img: PHOTOS.seedlingCare, npk: "N40 P70 K50", cycleDays: 75, varieties: "Durdona, Marjon, Zilola", tempOpt: "+22...+30°C", waterNorm: "2400–3000 m³/ga" },
        { id: "loviya", name: "Loviya", group: "don", defaultEnv: "Ochiq dala", img: PHOTOS.seedlingCare, npk: "N45 P75 K55", cycleDays: 85, varieties: "Ravot, Mahalliy oq", tempOpt: "+20...+28°C", waterNorm: "2600–3200 m³/ga" },
        { id: "noxat", name: "No‘xat", group: "don", defaultEnv: "Ochiq dala", img: PHOTOS.seedlingCare, npk: "N35 P65 K45", cycleDays: 95, varieties: "Yulduz, Umid", tempOpt: "+18...+26°C", waterNorm: "2000–2500 m³/ga" },
        { id: "soya", name: "Soya", group: "don", defaultEnv: "Ochiq dala", img: PHOTOS.seedlingCare, npk: "N60 P90 K60", cycleDays: 115, varieties: "Do‘stlik, Orzu, Nafis", tempOpt: "+22...+30°C", waterNorm: "3800–4500 m³/ga" },
        { id: "goza", name: "G‘o‘za (Paxta)", group: "texnik", defaultEnv: "Ochiq dala", img: PHOTOS.wheat, npk: "N200 P140 K100", cycleDays: 145, varieties: "S-6524, Buxoro-102, Andijon-36, Porloq-4", tempOpt: "+25...+32°C", waterNorm: "5000–6000 m³/ga" },
        { id: "kungaboqar", name: "Kungaboqar", group: "texnik", defaultEnv: "Ochiq dala", img: PHOTOS.flowering, npk: "N100 P80 K80", cycleDays: 110, varieties: "Jahongir, Rodnik", tempOpt: "+20...+28°C", waterNorm: "3200–3800 m³/ga" },
        { id: "qand_lavlagi", name: "Qand lavlagi", group: "texnik", defaultEnv: "Ochiq dala", img: PHOTOS.planting, npk: "N180 P120 K140", cycleDays: 150, varieties: "Bordo, Yaltushkovskaya", tempOpt: "+18...+25°C", waterNorm: "4500–5200 m³/ga" },
        { id: "tamaki", name: "Tamaki", group: "texnik", defaultEnv: "Ochiq dala", img: PHOTOS.seedlingCare, npk: "N110 P90 K120", cycleDays: 130, varieties: "Dyubek, Izmir", tempOpt: "+22...+30°C", waterNorm: "3600–4200 m³/ga" },
        { id: "raps", name: "Raps (moyli)", group: "texnik", defaultEnv: "Ochiq dala", img: PHOTOS.flowering, npk: "N150 P80 K70", cycleDays: 220, varieties: "Neman, Loris", tempOpt: "+15...+24°C", waterNorm: "3000–3600 m³/ga" },
        { id: "kunjut", name: "Kunjut", group: "texnik", defaultEnv: "Ochiq dala", img: PHOTOS.wheat, npk: "N70 P60 K50", cycleDays: 100, varieties: "Toshkent-122, Qora-shahzoda", tempOpt: "+24...+32°C", waterNorm: "2600–3100 m³/ga" },
        { id: "kartoshka", name: "Kartoshka", group: "sabzavot", defaultEnv: "Ochiq dala", img: PHOTOS.planting, npk: "N160 P120 K180", cycleDays: 95, varieties: "Gala, Arizona, Pikasso, Sante", tempOpt: "+17...+24°C", waterNorm: "3800–4500 m³/ga" },
        { id: "pomidor_dala", name: "Pomidor (ochiq dala)", group: "sabzavot", defaultEnv: "Ochiq dala", img: PHOTOS.tomato, npk: "N180 P120 K200", cycleDays: 105, varieties: "Bobkat F1, Volgogradskiy, Rio Grande", tempOpt: "+22...+28°C", waterNorm: "4200–5000 m³/ga" },
        { id: "bodring_dala", name: "Bodring (ochiq dala)", group: "sabzavot", defaultEnv: "Ochiq dala", img: PHOTOS.seedlingCare, npk: "N140 P100 K160", cycleDays: 75, varieties: "O‘zbekiston-740, Orzu F1", tempOpt: "+22...+28°C", waterNorm: "3800–4600 m³/ga" },
        { id: "piyoz", name: "Piyoz (bosh piyoz)", group: "sabzavot", defaultEnv: "Ochiq dala", img: PHOTOS.planting, npk: "N180 P120 K140", cycleDays: 130, varieties: "Istiqbol, Banko, Manas F1", tempOpt: "+16...+25°C", waterNorm: "4500–5500 m³/ga" },
        { id: "sabzi", name: "Sabzi", group: "sabzavot", defaultEnv: "Ochiq dala", img: PHOTOS.planting, npk: "N140 P100 K150", cycleDays: 100, varieties: "Mirzoyi sariq, Mirzoyi qizil, Shantane", tempOpt: "+16...+24°C", waterNorm: "3600–4200 m³/ga" },
        { id: "karam", name: "Karam (oq bosh)", group: "sabzavot", defaultEnv: "Ochiq dala", img: PHOTOS.seedlingCare, npk: "N200 P120 K180", cycleDays: 110, varieties: "Saratoni, Toshkent-10, Aggressor F1", tempOpt: "+15...+22°C", waterNorm: "4200–4800 m³/ga" },
        { id: "gulkaram", name: "Gulkaram va Brokkoli", group: "sabzavot", defaultEnv: "Ochiq dala", img: PHOTOS.seedlingCare, npk: "N180 P110 K160", cycleDays: 85, varieties: "Snoubol, Parthenon F1", tempOpt: "+15...+21°C", waterNorm: "3800–4400 m³/ga" },
        { id: "baqlajon", name: "Baqlajon", group: "sabzavot", defaultEnv: "Ochiq dala", img: PHOTOS.tomato, npk: "N170 P110 K180", cycleDays: 110, varieties: "Almaz, Qora shahzoda, Epic F1", tempOpt: "+23...+29°C", waterNorm: "4500–5200 m³/ga" },
        { id: "qalampir_shirin", name: "Shirin qalampir (bolgarskiy)", group: "sabzavot", defaultEnv: "Ochiq dala", img: PHOTOS.tomato, npk: "N160 P110 K180", cycleDays: 105, varieties: "Zarya, Kalifornia Wonder, Vedrana F1", tempOpt: "+22...+28°C", waterNorm: "4200–4900 m³/ga" },
        { id: "qalampir_achchiq", name: "Achchiq qalampir", group: "sabzavot", defaultEnv: "Ochiq dala", img: PHOTOS.tomato, npk: "N140 P90 K150", cycleDays: 100, varieties: "Marg‘ilon-330, Uchqun", tempOpt: "+22...+29°C", waterNorm: "3800–4400 m³/ga" },
        { id: "sarimsoq", name: "Sarimsoqpiyoz (chesnok)", group: "sabzavot", defaultEnv: "Ochiq dala", img: PHOTOS.planting, npk: "N140 P100 K120", cycleDays: 210, varieties: "Janubiy binafsha, Mayskiy", tempOpt: "+14...+22°C", waterNorm: "3400–4000 m³/ga" },
        { id: "osh_lavlagi", name: "Osh lavlagi (qizil)", group: "sabzavot", defaultEnv: "Ochiq dala", img: PHOTOS.planting, npk: "N130 P90 K150", cycleDays: 95, varieties: "Bordo-237, Pablo F1", tempOpt: "+16...+24°C", waterNorm: "3500–4100 m³/ga" },
        { id: "turp_sholgom", name: "Turp va Sholg‘om", group: "sabzavot", defaultEnv: "Ochiq dala", img: PHOTOS.planting, npk: "N100 P70 K110", cycleDays: 70, varieties: "Marg‘ilon turpi, Namangan sholg‘omi", tempOpt: "+14...+20°C", waterNorm: "2800–3300 m³/ga" },
        { id: "kokatlar_dala", name: "Ko‘katlar (ukrop, kashnich, ismaloq)", group: "sabzavot", defaultEnv: "Ochiq dala", img: PHOTOS.seedlingCare, npk: "N90 P50 K70", cycleDays: 45, varieties: "Orom, Uzbekskiy-243", tempOpt: "+15...+22°C", waterNorm: "2200–2800 m³/ga" },
        { id: "pomidor_issiqxona", name: "Pomidor (issiqxona)", group: "issiqxona", defaultEnv: "Issiqxona", img: PHOTOS.tomato, npk: "N280 P150 K360", cycleDays: 160, varieties: "Pink Paradise F1, Alamina F1, Torry F1", tempOpt: "+20...+26°C", waterNorm: "5500–6500 m³/ga (tomchilatib)" },
        { id: "bodring_issiqxona", name: "Bodring (issiqxona)", group: "issiqxona", defaultEnv: "Issiqxona", img: PHOTOS.greenhouse, npk: "N240 P130 K300", cycleDays: 120, varieties: "Multistar F1, Kuraj F1, Merenga F1", tempOpt: "+22...+27°C", waterNorm: "5000–6000 m³/ga (tomchilatib)" },
        { id: "qulupnay_issiqxona", name: "Qulupnay (issiqxona / ochiq dala)", group: "issiqxona", defaultEnv: "Issiqxona", img: PHOTOS.tomato, npk: "N140 P90 K180", cycleDays: 110, varieties: "Albion, San Andreas, Murano, Kabrillo", tempOpt: "+18...+24°C", waterNorm: "3800–4500 m³/ga" },
        { id: "qalampir_issiqxona", name: "Shirin qalampir (issiqxona)", group: "issiqxona", defaultEnv: "Issiqxona", img: PHOTOS.greenhouse, npk: "N220 P130 K280", cycleDays: 150, varieties: "Magno F1, Ferrari F1", tempOpt: "+21...+26°C", waterNorm: "4800–5600 m³/ga" },
        { id: "salat_issiqxona", name: "Salat bargi va ko‘katlar (issiqxona)", group: "issiqxona", defaultEnv: "Issiqxona", img: PHOTOS.seedlingCare, npk: "N110 P60 K120", cycleDays: 40, varieties: "Lollo Bionda, Aysberg", tempOpt: "+14...+20°C", waterNorm: "2400–3000 m³/ga" },
        { id: "qovun", name: "Qovun", group: "poliz", defaultEnv: "Ochiq dala", img: PHOTOS.harvest, npk: "N110 P90 K120", cycleDays: 90, varieties: "Obi novvot, Bo‘rikalla, Ko‘kcha, Amiri", tempOpt: "+25...+32°C", waterNorm: "3400–4000 m³/ga" },
        { id: "tarvuz", name: "Tarvuz", group: "poliz", defaultEnv: "Ochiq dala", img: PHOTOS.harvest, npk: "N120 P90 K130", cycleDays: 85, varieties: "Krimson Svit, Chillaki, Dolbi F1", tempOpt: "+25...+32°C", waterNorm: "3200–3800 m³/ga" },
        { id: "qovoq", name: "Qovoq (oshqovoq)", group: "poliz", defaultEnv: "Ochiq dala", img: PHOTOS.harvest, npk: "N100 P80 K110", cycleDays: 110, varieties: "Ispanskiy-73, Palov kadu", tempOpt: "+22...+30°C", waterNorm: "3000–3600 m³/ga" },
        { id: "olxori", name: "Olxo‘ri (Vengerka domashnaya)", group: "bog", defaultEnv: "Ochiq dala", img: PHOTOS.orchard, npk: "N150 P90 K160", cycleDays: 165, varieties: "Vengerka domashnaya, Stenli, Ispolinskaya", tempOpt: "+18...+26°C", waterNorm: "4200–5000 m³/ga (tomchilatib)" },
        { id: "olma", name: "Olma (intensiv va an’anaviy)", group: "bog", defaultEnv: "Ochiq dala", img: PHOTOS.orchard, npk: "N160 P90 K180", cycleDays: 180, varieties: "Golden Delishes, Semerenko, Fuji, Gala", tempOpt: "+18...+25°C", waterNorm: "4500–5500 m³/ga" },
        { id: "nok", name: "Nok", group: "bog", defaultEnv: "Ochiq dala", img: PHOTOS.orchard, npk: "N140 P85 K150", cycleDays: 175, varieties: "Lesnaya krasavitsa, Konferens", tempOpt: "+18...+26°C", waterNorm: "4200–5000 m³/ga" },
        { id: "gilos", name: "Gilos va Olcha", group: "bog", defaultEnv: "Ochiq dala", img: PHOTOS.orchard, npk: "N140 P80 K150", cycleDays: 110, varieties: "Valovye serdtse, Bahor, Revershon", tempOpt: "+18...+25°C", waterNorm: "3800–4500 m³/ga" },
        { id: "shaftoli_orik", name: "Shaftoli va O‘rik", group: "bog", defaultEnv: "Ochiq dala", img: PHOTOS.orchard, npk: "N150 P85 K160", cycleDays: 135, varieties: "Subxoni, Arzami, Elberta, Nektarin", tempOpt: "+20...+28°C", waterNorm: "4000–4800 m³/ga" },
        { id: "uzum", name: "Uzum (tokzor)", group: "bog", defaultEnv: "Ochiq dala", img: PHOTOS.orchard, npk: "N140 P100 K180", cycleDays: 160, varieties: "Kishmish qora, Husayni, Toyfi, Rizamat", tempOpt: "+22...+30°C", waterNorm: "4000–4800 m³/ga" },
        { id: "yongoq_bodom", name: "Yong‘oq va Bodom", group: "bog", defaultEnv: "Ochiq dala", img: PHOTOS.orchard, npk: "N160 P100 K140", cycleDays: 180, varieties: "Chandler, Ideal, Bo‘stonliq", tempOpt: "+20...+28°C", waterNorm: "4500–5200 m³/ga" },
        { id: "beda", name: "Beda (ko‘p yillik ozuqa)", group: "don", defaultEnv: "Ochiq dala", img: PHOTOS.wheat, npk: "N40 P120 K100", cycleDays: 180, varieties: "Toshkent-1, Xiva, Boygul", tempOpt: "+18...+28°C", waterNorm: "5500–6500 m³/ga" }
    ];

    // O'simlik sikli va tanlangan muhit (Issiqxona / Ochiq dala) asosida to'liq agrotexnik reja
    function buildIndividualCarePlan(crop, envMode = "Ochiq dala") {
        const isGreenhouse = envMode === "Issiqxona";
        const d = Math.round((crop.cycleDays || 120) * (isGreenhouse ? 0.90 : 1));
        const envNote = isGreenhouse
            ? "Issiqxona mikroiqlimi (harorat +20...+26°C, havo namligi 65–75%)"
            : "Ochiq dala sharoiti (tuproq harorati va namligi nazorati)";

        return [
            {
                offsetDays: 0,
                dayBadge: "1-bosqich • Ekish kuni",
                stageName: "Yer tayyorlash va ekish",
                title: isGreenhouse ? "Issiqxona tuprog‘ini tayyorlash va ko‘chat/urug‘ ekish" : "Asosiy shudgor, o‘g‘itlash va urug‘/ko‘chat ekish",
                shortDesc: `${crop.name} (${envMode}) uchun asosiy fosfor-kaliy kiritish va ekish`,
                rowPhoto: PHOTOS.soilPrep,
                fertNorm: `${crop.npk} (fosforning 70% va kaliyning 50% asosiy shudgorda)`,
                product: "Ammofos (12:52) + Kaliy sulfat + Sifatli urug‘lik",
                irrigationAdvice: isGreenhouse ? "Ekishdan oldin egat/pushtalarni tomchilatib namlang (namlik 70%)." : "Tuproq namligi 65–70% bo‘lishi shart; zarur bo‘lsa ekish oldi sug‘orish o‘tkazing.",
                detailSteps: [
                    `${envNote} sharoitida yer maydonini tekislab, begona o‘t qoldiqlaridan tozalang.`,
                    `Yillik ${crop.npk} me’yoridan asosiy fosfor-kaliy o‘g‘itlarini tuproqqa soling.`,
                    `Tavsiya etilgan navlar (${crop.varieties}) urug‘i yoki sog‘lom ko‘chatlarini belgilangan sxemada eking.`,
                    `Ekish yakunlangach ildiz atrofi tuprog‘ini zichlab, dastlabki namlashni bajaring.`
                ]
            },
            {
                offsetDays: Math.max(7, Math.round(d * 0.12)),
                dayBadge: `${Math.max(7, Math.round(d * 0.12))}-kun`,
                stageName: "Nihollash va ildiz oldirish",
                title: "Nihollarni tutib ketishi va ildiz tizimini kuchaytirish",
                shortDesc: "Ildiz biostimulyatori va qatqaloqni yumshatish",
                rowPhoto: PHOTOS.planting,
                fertNorm: "Monoammoniy fosfat (MAP 12:61) + Aminokislota biostimulyatori",
                product: "IZABION / Aminomass + MAP",
                irrigationAdvice: isGreenhouse ? "Tomchilatib sug‘orish orqali ildiz zonasiga ozuqa eritmasi yuboring." : "Yengil sug‘orish va qator oralarini kultivatsiya qilish.",
                detailSteps: [
                    `Nihollar to‘liq unib chiqqach, siyrak qolgan joylarni tekshirib chiqing.`,
                    `Ildiz tizimi baquvvat rivojlanishi uchun fosforli start o‘g‘iti va IZABION (2–3 l/ga) qo‘llang.`,
                    `${isGreenhouse ? "Issiqxonada kunduzgi va tungi harorat keskin o‘zgarishining oldini oling." : "Yomg‘irdan keyin hosil bo‘lgan tuproq qatqalog‘ini yumshating."}`
                ]
            },
            {
                offsetDays: Math.round(d * 0.28),
                dayBadge: `${Math.round(d * 0.28)}-kun`,
                stageName: "Vegetativ o‘sish (1-oziqlantirish)",
                title: "1-kompleks azotli oziqlantirish va begona o‘tlar nazorati",
                shortDesc: "Poya va barg massasini jadal shakllantirish",
                rowPhoto: PHOTOS.fertilizer,
                fertNorm: "Azotli o‘g‘it (Karbamid 46% yoki Ammiakli selitra 34.6%) — yillik N me’yorining 35%",
                product: "Karbamid / Ammiakli selitra + Mikroelementlar",
                irrigationAdvice: isGreenhouse ? "Fertigatsiya (tomchilatib o‘g‘itlash) rejimida EC 1.8–2.2 mS/sm saqlang." : "O‘g‘it solingandan so‘ng darhol sug‘orish o‘tkazing.",
                detailSteps: [
                    `O‘simlik faol vegetatsiya fazasiga kirganda 1-azotli oziqlantirishni bajaring.`,
                    `Begona o‘tlarga qarshi qator orasiga ishlov bering yoki tanlab ta’sir etuvchi gerbitsid qo‘llang.`,
                    `Barg orqali xelatli mikroelementlar (rux, bor, temir) bilan qo‘shimcha oziqlantiring.`
                ]
            },
            {
                offsetDays: Math.round(d * 0.45),
                dayBadge: `${Math.round(d * 0.45)}-kun`,
                stageName: "Profilaktik himoya va 2-oziqlantirish",
                title: "Kasallik va zararkunandalarga qarshi profilaktik ishlov",
                shortDesc: "Zamburug‘li kasalliklar va so‘ruvchi zararkunandalardan himoya",
                rowPhoto: PHOTOS.spraying,
                fertNorm: "NPK (20:20:20) + Kalsiy nitrat (barg va poya mustahkamligi uchun)",
                product: "Fungitsid + Insektitsid + NPK 20:20:20",
                irrigationAdvice: isGreenhouse ? "Purkashdan so‘ng issiqxonani shamollatib, bargda ortiqcha namlik qolmasligini ta’minlang." : "Purkashni shamolsiz kunda (shamol < 12 km/soat) ertalab yoki kechqurun bajaring.",
                detailSteps: [
                    `Barglarning ostki qismini oqkanot, shira, o‘rgimchakkana va zamburug‘li dog‘lanishlarga tekshiring.`,
                    `Profilaktika maqsadida mos fungitsid va insektitsid eritmasini purkang.`,
                    `O‘simlik immunitetini oshirish uchun Kalsiy nitrat va NPK (20:20:20) bering.`
                ]
            },
            {
                offsetDays: Math.round(d * 0.62),
                dayBadge: `${Math.round(d * 0.62)}-kun`,
                stageName: "Gullash va hosil tugish",
                title: "Gullashni jadallashtirish va tugunchalar to‘kilishining oldini olish",
                shortDesc: "Kaliy-fosforli oziqlantirish va muntazam sug‘orish",
                rowPhoto: PHOTOS.flowering,
                fertNorm: "Monokaliy fosfat (MKP 0:52:34) + Bor mikroelementi",
                product: "Monokaliy fosfat + Star Extra / Bor",
                irrigationAdvice: `Optimal harorat (${crop.tempOpt}) va tuproq namligini (75–80%) barqaror ushlang; suv tanqisligiga yo‘l qo‘ymang.`,
                detailSteps: [
                    `Gullash va meva tugish davri eng mas’uliyatli bosqich bo‘lib, sug‘orish oralig‘ini kechiktirmang.`,
                    `Changlanish va tugunchalar saqlanib qolishi uchun Bor va Monokaliy fosfat qo‘llang.`,
                    `${isGreenhouse ? "Issiqxonada changlanishni yaxshilash va nisbiy namlikni 65% atrofida saqlash choralarini ko‘ring." : "Qator oralarini yumshatib, ildizga havo kirishini yaxshilang."}`
                ]
            },
            {
                offsetDays: Math.round(d * 0.78),
                dayBadge: `${Math.round(d * 0.78)}-kun`,
                stageName: "Hosilni to‘ldirish va sifat oshirish",
                title: "Meva/don to‘lishishi uchun kaliyli oziqlantirish",
                shortDesc: "Hosil vazni, ta’mi va saqlanuvchanligini oshirish",
                rowPhoto: PHOTOS.irrigation,
                fertNorm: "Kaliy sulfat (K₂SO₄) yoki NPK (10:10:40) + Magniy sulfat",
                product: "Kaliy sulfat + Magniy sulfat",
                irrigationAdvice: "Me’yorida sug‘orish; ortiqcha suv berish hosil yorilishiga olib kelishi mumkin.",
                detailSteps: [
                    `Azotli o‘g‘itlarni keskin kamaytirib, kaliyli o‘g‘itlarga ustuvorlik bering.`,
                    `Magniy va kaliy nisbatini muvozanatlash orqali hosilning quruq modda va shakar miqdorini oshiring.`,
                    `Zararkunandalarga qarshi faqat kutish muddati qisqa bo‘lgan biopreparatlardan foydalaning.`
                ]
            },
            {
                offsetDays: Math.round(d * 0.95),
                dayBadge: `${Math.round(d * 0.95)}-kun`,
                stageName: "Hosilni yig‘im-terim qilish",
                title: "Pishish va hosilni nobudgarchiliksiz yig‘ib olish",
                shortDesc: "Yig‘im-terimga tayyorgarlik va saqlash",
                rowPhoto: PHOTOS.harvest,
                fertNorm: "O‘g‘itlash to‘xtatiladi (toza suv rejimi)",
                product: "Qoplar, yashiklar va yig‘im-terim anjomlari",
                irrigationAdvice: "Yig‘im-terimdan 5–10 kun oldin sug‘orishni to‘xtating (ekin turiga qarab).",
                detailSteps: [
                    `Hosil texnik yoki biologik pishish darajasiga yetganini tekshiring.`,
                    `Yig‘im-terim uchun idish, qop va transport vositalarini oldindan tayyorlang.`,
                    `Quruq va salqin soatlarda hosilni terib oling hamda saralab omborga joylashtiring.`
                ]
            }
        ];
    }

    const CROP_MAP = {};
    ALL_46_CROPS.forEach(c => {
        CROP_MAP[c.id] = {
            ...c,
            plan: buildIndividualCarePlan(c, c.defaultEnv)
        };
    });

    // =========================================================================
    // 1. TUN/KUN (DAY/NIGHT) ANIQLASH, OB-HAVO IKONKALARI VA ANIMATSIYALAR
    // =========================================================================
    function windDegToDirUz(deg) {
        const dirs = ["Shimol", "Shimoli-sharq", "Sharq", "Janubi-sharq", "Janub", "Janubi-g‘arb", "G‘arb", "Shimoli-g‘arb"];
        return dirs[Math.round(((deg || 0) % 360) / 45) % 8];
    }

    function detectIsNightTime(sunriseStr = "07:40", sunsetStr = "17:10", apiDayOrNight = null) {
        if (apiDayOrNight === "N" || apiDayOrNight === 0) return true;
        if (apiDayOrNight === "D" || apiDayOrNight === 1) return false;

        const now = new Date();
        const curMins = now.getHours() * 60 + now.getMinutes();
        const [srH, srM] = (sunriseStr || "07:40").split(':').map(Number);
        const [ssH, ssM] = (sunsetStr || "17:10").split(':').map(Number);
        const srTotal = (srH || 7) * 60 + (srM || 40);
        const ssTotal = (ssH || 17) * 60 + (ssM || 10);

        return curMins < srTotal || curMins >= ssTotal;
    }

    function mapPhraseAndCodeToMeta(condPhrase, wmoCode = 2, windSpeed = 0, isNight = false) {
        const p = (condPhrase || "").toLowerCase();

        // 1. Qor / Yomg'ir aralash
        if (p.includes("qor") || p.includes("snow") || p.includes("sleet") || [71, 73, 75, 77, 85, 86].includes(wmoCode)) {
            return {
                text: condPhrase || "Qor / Yomg‘ir",
                icon: "fa-snowflake",
                color: "#38BDF8",
                animType: isNight ? "night_snow" : "snow"
            };
        }

        // 2. Yomg'ir / Momaqaldiroq / Jala
        if (p.includes("yomg") || p.includes("rain") || p.includes("shower") || [51, 53, 55, 61, 63, 65, 80, 81, 82, 95, 96, 99].includes(wmoCode)) {
            return {
                text: condPhrase || "Yomg‘ir yog‘adi",
                icon: isNight ? "fa-cloud-moon-rain" : "fa-cloud-sun-rain",
                color: "#004762",
                animType: isNight ? "night_rain" : "rain"
            };
        }

        // 3. Shamol
        if (windSpeed >= 20 || p.includes("shamol") || p.includes("wind")) {
            return {
                text: condPhrase || "Shamolli havo",
                icon: "fa-wind",
                color: "#0D9488",
                animType: isNight ? "night_wind" : "wind"
            };
        }

        // 4. Qisman bulutli
        if (p.includes("qisman") || p.includes("partly") || p.includes("kam bulut") || p.includes("mostly sunny") || p.includes("mostly clear") || [1, 2].includes(wmoCode)) {
            return {
                text: condPhrase || "Qisman bulutli",
                icon: isNight ? "fa-cloud-moon" : "fa-cloud-sun",
                color: isNight ? "#93C5FD" : "#FF8F29",
                animType: isNight ? "night_partly" : "partly_cloudy"
            };
        }

        // 5. To'liq bulutli
        if (p.includes("bulut") || p.includes("cloud") || p.includes("overcast") || wmoCode === 3) {
            return {
                text: condPhrase || "Bulutli",
                icon: "fa-cloud",
                color: isNight ? "#A39A97" : "#746767",
                animType: isNight ? "night_cloudy" : "cloudy"
            };
        }

        // 6. Ochiq osmon (Tun / Kun)
        if (isNight) {
            return {
                text: condPhrase && !/quyosh/i.test(condPhrase) ? condPhrase : "Ochiq tungi osmon",
                icon: "fa-moon",
                color: "#FDE047",
                animType: "night_clear"
            };
        }

        return {
            text: condPhrase || "Quyoshli",
            icon: "fa-sun",
            color: "#FF8F29",
            animType: "sun"
        };
    }

    function renderLiveWeatherAnimationLayer(animType) {
        if (animType.startsWith('night_')) {
            const stars = Array.from({ length: 16 }, (_, i) => {
                const left = (i * 6.3 + 4) % 94;
                const top = (i * 11 + 8) % 68;
                const delay = (i * 0.22) % 2.2;
                const size = (i % 3 === 0) ? 3 : 2;
                return `<span class="bac-night-star" style="left:${left}%;top:${top}%;width:${size}px;height:${size}px;animation-delay:${delay}s;"></span>`;
            }).join('');

            if (animType === 'night_rain') {
                const drops = Array.from({ length: 20 }, (_, i) => {
                    const left = (i * 4.8 + 2) % 96;
                    const delay = (i * 0.14) % 1.4;
                    return `<span class="bac-rain-drop" style="left:${left}%;animation-delay:${delay}s;animation-duration:0.75s;"></span>`;
                }).join('');
                return `<div class="bac-live-fx">${stars}<div class="bac-cloud-puff dark c1"></div>${drops}</div>`;
            }

            if (animType === 'night_snow') {
                const flakes = Array.from({ length: 16 }, (_, i) => {
                    const left = (i * 6 + 3) % 95;
                    const delay = (i * 0.25) % 2.5;
                    return `<span class="bac-snow-flake" style="left:${left}%;animation-delay:${delay}s;animation-duration:2.8s;">❄</span>`;
                }).join('');
                return `<div class="bac-live-fx">${stars}${flakes}</div>`;
            }

            if (animType === 'night_partly' || animType === 'night_cloudy') {
                return `
                    <div class="bac-live-fx">
                        ${stars}
                        <div class="bac-moon-orb"></div>
                        <div class="bac-cloud-puff dark c1"></div>
                        <div class="bac-cloud-puff dark c2"></div>
                    </div>
                `;
            }

            return `
                <div class="bac-live-fx">
                    ${stars}
                    <div class="bac-moon-orb"></div>
                </div>
            `;
        }

        if (animType === 'rain') {
            const drops = Array.from({ length: 22 }, (_, i) => {
                const left = (i * 4.5 + 2) % 98;
                const delay = (i * 0.13) % 1.4;
                const dur = 0.65 + (i % 4) * 0.12;
                return `<span class="bac-rain-drop" style="left:${left}%;animation-delay:${delay}s;animation-duration:${dur}s;"></span>`;
            }).join('');
            return `
                <div class="bac-live-fx bac-fx-rain">
                    <div class="bac-cloud-puff c1"></div>
                    <div class="bac-cloud-puff c2"></div>
                    ${drops}
                </div>
            `;
        }
        if (animType === 'snow') {
            const flakes = Array.from({ length: 18 }, (_, i) => {
                const left = (i * 5.5 + 3) % 96;
                const delay = (i * 0.25) % 2.5;
                const dur = 2.4 + (i % 4) * 0.5;
                return `<span class="bac-snow-flake" style="left:${left}%;animation-delay:${delay}s;animation-duration:${dur}s;">❄</span>`;
            }).join('');
            return `<div class="bac-live-fx bac-fx-snow">${flakes}</div>`;
        }
        if (animType === 'sun') {
            return `
                <div class="bac-live-fx bac-fx-sun">
                    <div class="bac-sun-glow"></div>
                    <div class="bac-sun-rays"></div>
                </div>
            `;
        }
        if (animType === 'wind') {
            return `
                <div class="bac-live-fx bac-fx-wind">
                    <span class="bac-wind-line w1"></span>
                    <span class="bac-wind-line w2"></span>
                    <span class="bac-wind-line w3"></span>
                </div>
            `;
        }
        if (animType === 'partly_cloudy') {
            return `
                <div class="bac-live-fx bac-fx-partly">
                    <div class="bac-sun-glow" style="opacity:0.7;"></div>
                    <div class="bac-cloud-puff c1"></div>
                    <div class="bac-cloud-puff c2"></div>
                </div>
            `;
        }
        return `
            <div class="bac-live-fx bac-fx-cloudy">
                <div class="bac-cloud-puff c1"></div>
                <div class="bac-cloud-puff c2"></div>
            </div>
        `;
    }

    function generateStrictMax3WeatherAlerts(forecastDays) {
        const days = (forecastDays || []).slice(0, 7);
        const list = [];

        const minusDay = days.find(d => d.tMin < 0);
        if (minusDay) {
            const whenTxt = minusDay.label === "Bugun" ? "Bugun kechasi" : `${minusDay.fullDateLabel} kechasi`;
            list.push({
                type: "frost",
                badge: minusDay.label === "Bugun" ? "Bugun kechasi" : minusDay.dateLabel,
                title: `Harorat minusga (${minusDay.tMin}°C) tushadi!`,
                desc: `${whenTxt} havo harorati ${minusDay.tMin}°C gacha pasayadi. Issiqxona isitish tizimi, ko‘chatlar va ochiq maydondagi ekinlarni sovuqdan himoyalang.`
            });
        } else if (days[0] && days[0].tMin <= 3) {
            list.push({
                type: "frost",
                badge: "Bugun kechasi",
                title: `Kechasi harorat +${days[0].tMin}°C gacha pasayadi`,
                desc: `Kechasi havo salqinlashadi. Nozik ko‘chatlar va issiqxona haroratini nazorat qiling.`
            });
        }

        const precipDay = days.find(d => d.precipProb >= 35 || d.precipMm >= 1);
        if (precipDay) {
            const whenTxt = precipDay.label === "Bugun" ? "Bugun" : precipDay.fullDateLabel;
            list.push({
                type: "rain",
                badge: precipDay.label === "Bugun" ? "Bugun" : precipDay.dateLabel,
                title: `Yog‘ingarchilik ehtimoli ${precipDay.precipProb}%`,
                desc: `${whenTxt} kuni ${precipDay.condText.toLowerCase()} (${precipDay.precipProb}% ehtimol) kutilmoqda. Sug‘orish va bargdan o‘g‘itlash ishlarini qayta ko‘rib chiqing.`
            });
        }

        const windDay = days.find(d => d.windMax >= 15);
        if (windDay) {
            const whenTxt = windDay.label === "Bugun" ? "Bugun" : windDay.fullDateLabel;
            list.push({
                type: "wind",
                badge: windDay.label === "Bugun" ? "Bugun" : windDay.dateLabel,
                title: `Shamol ${windDay.windMax} km/soat gacha kuchayadi`,
                desc: `${whenTxt} shamol tezligi ${windDay.windMax} km/soat (${windDay.windDir}) bo‘ladi. Kimyoviy purkash (dorilash) ishlarini kechiktiring.`
            });
        }

        if (list.length === 0 && days[0]) {
            list.push({
                type: "ok",
                badge: "Bugun",
                title: "Ob-havo agrotexnik ishlar uchun barqaror",
                desc: `Bugun harorat ${days[0].tMax > 0 ? '+' : ''}${days[0].tMax}° / ${days[0].tMin}°C, yog‘in ehtimoli ${days[0].precipProb}%. Rejadagi dala va issiqxona ishlarini bajarishingiz mumkin.`
            });
        }

        return list.slice(0, 3);
    }

    // =========================================================================
    // 2. WEATHER.COM (/tenday) + TUN/KUN LIVE OB-HAVO XIZMATI
    // =========================================================================
    const WeatherService = {
        state: {
            region: "Samarqand viloyati",
            district: "Jomboy tumani",
            lat: 39.6989,
            lon: 67.0933,
            sourceLabel: "Weather.com",
            selectedForecastDateStr: null,
            current: {
                temp: null, tMax: null, tMin: null,
                condText: "Yuklanmoqda...", icon: "fa-cloud-sun", color: "#FF8F29",
                animType: "partly_cloudy", isNight: false,
                humidity: "--", windSpeed: "--", windDir: "", precipProb: 0, precipMm: 0,
                sunrise: "07:40", sunset: "17:10"
            },
            days10: [],
            updatedAt: 0
        },

        init() {
            try {
                const savedLoc = JSON.parse(localStorage.getItem(STORE_KEYS.LOCATION) || 'null');
                if (savedLoc && savedLoc.region && savedLoc.lat) {
                    this.state.region = savedLoc.region;
                    this.state.district = savedLoc.district;
                    this.state.lat = Number(savedLoc.lat);
                    this.state.lon = Number(savedLoc.lon);
                }
                const cached = JSON.parse(localStorage.getItem(STORE_KEYS.WEATHER_CACHE) || 'null');
                if (cached && cached.current && cached.current.temp !== null && Array.isArray(cached.days10) && cached.days10.length > 0) {
                    this.state.current = cached.current;
                    this.state.days10 = cached.days10;
                    this.state.updatedAt = cached.updatedAt || 0;
                    this.state.sourceLabel = cached.sourceLabel || "Weather.com";
                }
            } catch (_) {}
            this.arrangeHeaderLogoFirstThenWeather();
        },

        getActiveDisplayWeather() {
            const selIso = this.state.selectedForecastDateStr;
            if (selIso) {
                const foundDay = this.state.days10.find(d => d.dateStr === selIso);
                if (foundDay) {
                    return {
                        isForecastPreview: true,
                        isNight: false,
                        dateBadge: foundDay.fullDateLabel,
                        temp: foundDay.tMax,
                        tMax: foundDay.tMax,
                        tMin: foundDay.tMin,
                        condText: foundDay.condText,
                        icon: foundDay.icon,
                        color: foundDay.color,
                        animType: foundDay.animType,
                        humidity: foundDay.humidity,
                        windSpeed: foundDay.windMax,
                        windDir: foundDay.windDir,
                        precipProb: foundDay.precipProb,
                        precipMm: foundDay.precipMm,
                        sunrise: foundDay.sunrise,
                        sunset: foundDay.sunset
                    };
                }
            }
            const isNightNow = detectIsNightTime(this.state.current.sunrise, this.state.current.sunset);
            return {
                isForecastPreview: false,
                dateBadge: isNightNow ? "Hozir • Tun" : "Hozir • Kunduz",
                ...this.state.current,
                isNight: isNightNow
            };
        },

        async autoDetectLocationOnStartup() {
            await this.fetchWeatherUnified(true);
            if (!localStorage.getItem(STORE_KEYS.LOCATION)) {
                if (navigator.geolocation) {
                    navigator.geolocation.getCurrentPosition(
                        async (pos) => {
                            const nearest = findNearestUzLocation(pos.coords.latitude, pos.coords.longitude);
                            this.state.lat = pos.coords.latitude;
                            this.state.lon = pos.coords.longitude;
                            this.state.region = nearest.region;
                            this.state.district = nearest.district;
                            localStorage.setItem(STORE_KEYS.LOCATION, JSON.stringify({
                                region: this.state.region, district: this.state.district,
                                lat: this.state.lat, lon: this.state.lon
                            }));
                            await this.fetchWeatherUnified(true);
                        },
                        async () => { await this.detectByIPFallback(); },
                        { timeout: 6000 }
                    );
                } else {
                    await this.detectByIPFallback();
                }
            }
        },

        async detectByIPFallback() {
            try {
                const res = await fetch('https://ipapi.co/json/');
                if (res.ok) {
                    const ipData = await res.json();
                    if (ipData && ipData.latitude && ipData.longitude) {
                        const nearest = findNearestUzLocation(Number(ipData.latitude), Number(ipData.longitude));
                        this.state.lat = Number(ipData.latitude);
                        this.state.lon = Number(ipData.longitude);
                        this.state.region = nearest.region;
                        this.state.district = nearest.district;
                        localStorage.setItem(STORE_KEYS.LOCATION, JSON.stringify({
                            region: this.state.region, district: this.state.district,
                            lat: this.state.lat, lon: this.state.lon
                        }));
                        await this.fetchWeatherUnified(true);
                    }
                }
            } catch (_) {}
        },

        async fetchWeatherUnified(forceRefresh = false) {
            const now = Date.now();
            const cacheKey = `${this.state.region}_${this.state.lat.toFixed(3)}_${this.state.lon.toFixed(3)}`;
            if (!forceRefresh && this.state.cacheKey === cacheKey && (now - this.state.updatedAt) < CACHE_TTL_MS && this.state.days10.length >= 10) {
                this.arrangeHeaderLogoFirstThenWeather();
                return this.state;
            }

            let weatherComObj = null;
            let omData = null;

            // 1. Vercel /api/weather orqali weather.com ma'lumotlarini olish
            try {
                const apiUrl = `/api/weather?region=${encodeURIComponent(this.state.region)}&lat=${this.state.lat}&lon=${this.state.lon}`;
                const res = await fetch(apiUrl, { cache: 'no-store' });
                if (res.ok) {
                    const payload = await res.json();
                    weatherComObj = payload.weatherCom || null;
                    omData = payload.openMeteo || null;
                }
            } catch (e) {
                console.warn("/api/weather ulanish xatosi:", e);
            }

            // 2. Agar /api/weather ishlamasa, to'g'ridan-to'g'ri Open-Meteo zaxira oqimi
            if (!omData) {
                try {
                    const directUrl = `https://api.open-meteo.com/v1/forecast?latitude=${this.state.lat}&longitude=${this.state.lon}&current=temperature_2m,relative_humidity_2m,precipitation,precipitation_probability,weather_code,wind_speed_10m,wind_direction_10m,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_direction_10m_dominant,relative_humidity_2m_mean,sunrise,sunset&forecast_days=10&timezone=auto&models=best_match`;
                    const r2 = await fetch(directUrl, { cache: 'no-store' });
                    if (r2.ok) omData = await r2.json();
                } catch (_) {}
            }

            if (omData || weatherComObj) {
                const wcDaily = Array.isArray(weatherComObj?.dailyForecasts) ? weatherComObj.dailyForecasts : [];
                const timeArr = omData?.daily?.time || Array.from({ length: 10 }, (_, idx) => {
                    const dt = new Date();
                    dt.setDate(dt.getDate() + idx);
                    return dt.toISOString().slice(0, 10);
                });

                const days10 = timeArr.map((iso, idx) => {
                    const d = new Date(iso + 'T00:00:00');
                    const wcItem = wcDaily[idx] || null;

                    // Weather.com ma'lumoti bo'lsa ustuvorlik beriladi
                    const tMax = (wcItem && wcItem.tMax !== null && wcItem.tMax !== undefined)
                        ? Math.round(wcItem.tMax)
                        : Math.round(omData?.daily?.temperature_2m_max?.[idx] ?? 0);

                    const tMin = (wcItem && wcItem.tMin !== null && wcItem.tMin !== undefined)
                        ? Math.round(wcItem.tMin)
                        : Math.round(omData?.daily?.temperature_2m_min?.[idx] ?? 0);

                    const precipProb = (wcItem && wcItem.precipProb !== null && wcItem.precipProb !== undefined)
                        ? Math.round(wcItem.precipProb)
                        : Math.round(omData?.daily?.precipitation_probability_max?.[idx] ?? 0);

                    const precipMm = Math.round(Number(omData?.daily?.precipitation_sum?.[idx] ?? 0) * 10) / 10;
                    const windMax = Math.round(omData?.daily?.wind_speed_10m_max?.[idx] ?? 0);

                    const phraseFromWc = wcItem?.condText || "";
                    const wmoCode = omData?.daily?.weather_code?.[idx] ?? 2;
                    const m = mapPhraseAndCodeToMeta(phraseFromWc, wmoCode, windMax, false);

                    let alertLevel = null;
                    if (tMin < 0) alertLevel = 'frost';
                    else if (precipProb >= 35 || precipMm >= 1) alertLevel = 'rain';
                    else if (windMax >= 16) alertLevel = 'wind';

                    return {
                        dateStr: iso,
                        label: idx === 0 ? "Bugun" : WEEKDAYS_SHORT[(d.getDay() + 6) % 7],
                        dateLabel: `${d.getDate()}-${MONTHS_SHORT[d.getMonth()]}`,
                        fullDateLabel: `${d.getDate()}-${MONTHS_SHORT[d.getMonth()]}, ${WEEKDAYS_UZ_SHORT[d.getDay()]}`,
                        tMax, tMin, precipProb, precipMm, windMax,
                        windDir: windDegToDirUz(omData?.daily?.wind_direction_10m_dominant?.[idx] ?? 0),
                        humidity: Math.round(omData?.daily?.relative_humidity_2m_mean?.[idx] ?? omData?.current?.relative_humidity_2m ?? 65),
                        condText: m.text, icon: m.icon, color: m.color, animType: m.animType,
                        sunrise: (omData?.daily?.sunrise?.[idx] || "T07:40").split('T')[1] || "07:40",
                        sunset: (omData?.daily?.sunset?.[idx] || "T17:10").split('T')[1] || "17:10",
                        alertLevel
                    };
                });

                const sunriseToday = weatherComObj?.sunrise || days10[0]?.sunrise || "07:40";
                const sunsetToday = weatherComObj?.sunset || days10[0]?.sunset || "17:10";
                const isNightNow = detectIsNightTime(sunriseToday, sunsetToday, weatherComObj?.dayOrNight ?? omData?.current?.is_day);

                const curWind = Math.round(omData?.current?.wind_speed_10m ?? 0);
                const curPhrase = weatherComObj?.currentPhrase || days10[0]?.condText || "";
                const curCode = omData?.current?.weather_code ?? 2;
                const curPrecipProb = days10[0]?.precipProb ?? Math.round(omData?.current?.precipitation_probability ?? 0);
                const curMeta = mapPhraseAndCodeToMeta(curPhrase, curCode, curWind, isNightNow);

                const curTemp = (weatherComObj?.currentTemp !== null && weatherComObj?.currentTemp !== undefined)
                    ? Math.round(weatherComObj.currentTemp)
                    : (omData?.current?.temperature_2m !== undefined ? Math.round(omData.current.temperature_2m) : (days10[0]?.tMax ?? 0));

                this.state = {
                    ...this.state,
                    cacheKey,
                    updatedAt: now,
                    sourceLabel: wcDaily.length > 0 ? "Weather.com (uz-UZ)" : "Weather.com / Open-Meteo",
                    current: {
                        temp: curTemp,
                        tMax: days10[0]?.tMax ?? curTemp,
                        tMin: days10[0]?.tMin ?? curTemp,
                        condText: curMeta.text,
                        icon: curMeta.icon,
                        color: curMeta.color,
                        animType: curMeta.animType,
                        isNight: isNightNow,
                        humidity: Math.round(omData?.current?.relative_humidity_2m ?? 65),
                        windSpeed: curWind,
                        windDir: windDegToDirUz(omData?.current?.wind_direction_10m ?? 0),
                        precipProb: curPrecipProb,
                        precipMm: Math.round(Number(omData?.current?.precipitation ?? 0) * 10) / 10,
                        sunrise: sunriseToday,
                        sunset: sunsetToday
                    },
                    days10
                };

                localStorage.setItem(STORE_KEYS.WEATHER_CACHE, JSON.stringify(this.state));
            }

            rerenderAll();
            return this.state;
        },

        async setRegionAndDistrict(region, district) {
            const regObj = UZ_LOCATIONS[region] || UZ_LOCATIONS["Samarqand viloyati"];
            const distNames = Object.keys(regObj.districts || {});
            const finalDist = (district && regObj.districts[district]) ? district : (distNames[0] || region);
            const coords = regObj.districts[finalDist] || [regObj.lat, regObj.lon];
            this.state.region = region;
            this.state.district = finalDist;
            this.state.lat = coords[0];
            this.state.lon = coords[1];
            this.state.selectedForecastDateStr = null;
            localStorage.setItem(STORE_KEYS.LOCATION, JSON.stringify({
                region, district: finalDist, lat: coords[0], lon: coords[1]
            }));
            await this.fetchWeatherUnified(true);
        },

        async refreshWeatherAndLocation(useGPS = false) {
            const iconEl = document.getElementById('bacRefreshIcon');
            if (iconEl) iconEl.classList.add('fa-spin');
            this.state.selectedForecastDateStr = null;

            const doneSpin = () => {
                const el = document.getElementById('bacRefreshIcon');
                if (el) el.classList.remove('fa-spin');
            };

            if (useGPS && navigator.geolocation) {
                navigator.geolocation.getCurrentPosition(
                    async (pos) => {
                        const nearest = findNearestUzLocation(pos.coords.latitude, pos.coords.longitude);
                        this.state.lat = pos.coords.latitude;
                        this.state.lon = pos.coords.longitude;
                        this.state.region = nearest.region;
                        this.state.district = nearest.district;
                        localStorage.setItem(STORE_KEYS.LOCATION, JSON.stringify({
                            region: nearest.region, district: nearest.district,
                            lat: this.state.lat, lon: this.state.lon
                        }));
                        await this.fetchWeatherUnified(true);
                        doneSpin();
                        if (typeof window.showToast === 'function') window.showToast(`Weather.com yangilandi: ${nearest.district}`);
                    },
                    async () => {
                        await this.fetchWeatherUnified(true);
                        doneSpin();
                    },
                    { timeout: 6000 }
                );
            } else {
                await this.fetchWeatherUnified(true);
                doneSpin();
                if (typeof window.showToast === 'function') window.showToast(`Weather.com yangilandi: ${this.state.district}`);
            }
        },

        arrangeHeaderLogoFirstThenWeather() {
            injectIsolatedStyles();
            const disp = this.getActiveDisplayWeather();
            const tempStr = disp.temp !== null ? `${disp.temp > 0 ? '+' : ''}${disp.temp}°` : '...';
            const iconCls = disp.icon || (disp.isNight ? 'fa-moon' : 'fa-cloud-sun');
            const iconClr = disp.color || '#FF8F29';

            const targetDateObj = disp.isForecastPreview && this.state.selectedForecastDateStr
                ? new Date(this.state.selectedForecastDateStr + 'T00:00:00')
                : new Date();
            const shortDateStr = `${targetDateObj.getDate()}-${MONTHS_SHORT[targetDateObj.getMonth()]}`;

            let pill = document.getElementById('bogbonHeaderAgroWeatherBtn');
            if (!pill) {
                const oldWeatherEl = document.getElementById('headerWeatherBtn')
                    || document.getElementById('weatherWidget')
                    || document.getElementById('headerWeatherTemp')?.closest('button, div, a')
                    || document.querySelector('[data-weather-widget], .weather-widget, .header-weather');

                pill = document.createElement('button');
                pill.id = 'bogbonHeaderAgroWeatherBtn';
                pill.type = 'button';
                pill.onclick = () => window.openAgroCalendarPopup();
                pill.title = "Agro-kalendar va Live Ob-havo oynasini ochish";

                if (oldWeatherEl) oldWeatherEl.remove();

                const headerEl = document.querySelector('header, nav');
                if (headerEl) {
                    const logoEl = headerEl.querySelector('a[href="/"], a[href="#"], .logo, [data-logo]')
                        || Array.from(headerEl.querySelectorAll('a, div, button')).find(el => /BOG.?BON/i.test(el.textContent || '') && el.offsetWidth > 50 && el.offsetWidth < 360);

                    if (logoEl && logoEl.parentNode) {
                        logoEl.insertAdjacentElement('afterend', pill);
                    } else {
                        const container = headerEl.querySelector('.flex') || headerEl;
                        container.insertBefore(pill, container.children[1] || null);
                    }
                }
            }

            if (pill) {
                const alerts = generateStrictMax3WeatherAlerts(this.state.days10);
                const hasDanger = alerts.some(a => a.type === 'frost' || a.type === 'rain' || a.type === 'wind');

                pill.removeAttribute('style');
                pill.innerHTML = `
                    <span class="bhaw-weather-part">
                        <span class="bhaw-icon-wrap" style="background:${disp.isNight ? '#402022' : '#FBF7F0'};">
                            <i class="fa-solid ${iconCls}" style="color:${iconClr};font-size:13px;"></i>
                            ${hasDanger ? `<span style="position:absolute;top:-3px;right:-3px;width:11px;height:11px;border-radius:50%;background:#DC2626;color:#fff;font-size:7.5px;font-weight:900;display:flex;align-items:center;justify-content:center;border:1.5px solid #fff;">!</span>` : ''}
                        </span>
                        <span class="bhaw-temp-val" style="font-size:12px;font-weight:900;color:#402022;">${tempStr}</span>
                    </span>
                    <span class="bhaw-date-part">
                        <i class="fa-regular fa-calendar-days" style="font-size:11.5px;"></i>
                        <span>${shortDateStr}</span>
                    </span>
                `;
            }
        }
    };

    window.BogbonWeatherService = WeatherService;

    // =========================================================================
    // 3. AGRO-KALENDAR HOLATI VA SAQLASH
    // =========================================================================
    let calState = {
        activeView: 'dashboard',
        selectedCropId: 'kuzgi_bugdoy',
        activeFieldId: null,
        viewYear: new Date().getFullYear(),
        viewMonth: new Date().getMonth(),
        selectedDayNum: new Date().getDate(),
        selectedDateStr: new Date().toISOString().slice(0, 10),
        fields: [],
        customEvents: [],
        doneTaskIds: []
    };

    function loadCalendarStorage() {
        try {
            calState.fields = JSON.parse(localStorage.getItem(STORE_KEYS.FIELDS) || '[]') || [];
            if (calState.fields.length > 0) calState.activeFieldId = calState.fields[0].id;
            calState.customEvents = JSON.parse(localStorage.getItem(STORE_KEYS.CUSTOM_EVENTS) || '[]') || [];
            calState.doneTaskIds = JSON.parse(localStorage.getItem(STORE_KEYS.DONE_TASKS) || '[]') || [];
        } catch (_) {}
    }

    function saveCalendarStorage() {
        try {
            localStorage.setItem(STORE_KEYS.FIELDS, JSON.stringify(calState.fields));
            localStorage.setItem(STORE_KEYS.CUSTOM_EVENTS, JSON.stringify(calState.customEvents));
            localStorage.setItem(STORE_KEYS.DONE_TASKS, JSON.stringify(calState.doneTaskIds));
        } catch (_) {}
    }

    function addDaysToDate(dateStr, days) {
        const d = new Date(dateStr + 'T00:00:00');
        if (isNaN(d.getTime())) return new Date();
        d.setDate(d.getDate() + days);
        return d;
    }

    function buildAllAgroEvents(filterFieldId = null) {
        const events = [];
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        calState.fields.forEach(field => {
            if (filterFieldId && field.id !== filterFieldId) return;
            const tpl = CROP_MAP[field.cropId] || CROP_MAP.kuzgi_bugdoy;
            const envMode = field.env || tpl.defaultEnv || "Ochiq dala";
            const dynamicPlan = buildIndividualCarePlan(tpl, envMode);

            dynamicPlan.forEach((item, idx) => {
                const dateObj = addDaysToDate(field.plantedDate, item.offsetDays);
                dateObj.setHours(0, 0, 0, 0);
                const taskId = `${field.id}_p_${idx}`;
                const isDone = calState.doneTaskIds.includes(taskId);
                const diffDays = Math.round((dateObj - today) / (1000 * 60 * 60 * 24));
                events.push({
                    id: taskId,
                    fieldId: field.id,
                    cropId: field.cropId,
                    cropName: tpl.name,
                    envMode,
                    area: field.area,
                    dateObj,
                    dateStr: dateObj.toISOString().slice(0, 10),
                    dayBadge: item.dayBadge,
                    stageName: item.stageName,
                    diffDays,
                    title: item.title,
                    shortDesc: item.shortDesc,
                    rowPhoto: item.rowPhoto,
                    fertNorm: item.fertNorm,
                    product: item.product,
                    irrigationAdvice: item.irrigationAdvice,
                    detailSteps: item.detailSteps,
                    isDone
                });
            });
        });

        return events.sort((a, b) => a.dateObj - b.dateObj);
    }

    // =========================================================================
    // 4. POPUP MODAL VA TUN/KUN LIVE OB-HAVO ANIMATSIYA CSS USLUBLARI
    // =========================================================================
    function injectIsolatedStyles() {
        if (document.getElementById('bogbonAgroPopupStyles')) return;
        const style = document.createElement('style');
        style.id = 'bogbonAgroPopupStyles';
        style.textContent = `
            #bogbonHeaderAgroWeatherBtn {
                display: inline-flex !important;
                align-items: center;
                gap: 7px;
                padding: 4px 10px;
                margin-left: 8px;
                border-radius: 999px;
                background: rgba(255, 255, 255, 0.95);
                border: 1px solid #EADFCD;
                cursor: pointer;
                transition: all 0.2s ease;
                box-shadow: 0 2px 8px rgba(64, 32, 34, 0.12);
                flex-shrink: 0;
                z-index: 30;
            }
            #bogbonHeaderAgroWeatherBtn:hover {
                transform: translateY(-1px);
                background: #FFFFFF;
                box-shadow: 0 4px 12px rgba(255, 104, 0, 0.2);
            }
            #bogbonHeaderAgroWeatherBtn .bhaw-weather-part {
                display: inline-flex;
                align-items: center;
                gap: 5px;
                padding-right: 7px;
                border-right: 1px solid #EADFCD;
            }
            #bogbonHeaderAgroWeatherBtn .bhaw-icon-wrap {
                position: relative;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                width: 24px;
                height: 24px;
                border-radius: 50%;
                flex-shrink: 0;
            }
            #bogbonHeaderAgroWeatherBtn .bhaw-date-part {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                font-size: 11.5px;
                font-weight: 800;
                color: #C24E00;
                white-space: nowrap;
            }

            #bogbonAgroPopupBackdrop {
                position: fixed;
                inset: 0;
                z-index: 9995;
                background: rgba(64, 32, 34, 0.68);
                backdrop-filter: blur(5px);
                display: none;
                align-items: center;
                justify-content: center;
                padding: 14px;
                overflow-y: auto;
                overflow-x: hidden;
            }
            #bogbonAgroCalRoot {
                font-family: 'Montserrat', 'Inter', system-ui, -apple-system, sans-serif;
                background: #FBF7F0;
                border: 1px solid #EADFCD;
                border-radius: 26px;
                padding: 16px;
                width: 100%;
                max-width: 1120px;
                max-height: 92vh;
                overflow-y: auto;
                overflow-x: hidden;
                box-shadow: 0 24px 60px rgba(64, 32, 34, 0.35);
                color: #402022;
            }
            #bogbonAgroCalRoot * { box-sizing: border-box; max-width: 100%; }

            .bac-top-grid {
                display: grid;
                grid-template-columns: 1.45fr 1fr;
                gap: 14px;
                margin-bottom: 14px;
            }
            .bac-bottom-grid {
                display: grid;
                grid-template-columns: 1.05fr 1.2fr;
                gap: 14px;
                align-items: stretch;
                margin-bottom: 14px;
            }
            @media (max-width: 960px) {
                .bac-top-grid, .bac-bottom-grid { grid-template-columns: 1fr; }
            }
            .bac-card {
                background: #FFFFFF;
                border: 1px solid #EADFCD;
                border-radius: 20px;
                padding: 15px;
                box-shadow: 0 2px 8px rgba(64, 32, 34, 0.03);
                min-width: 0;
            }
            .bac-hero-card {
                position: relative;
                border-radius: 20px;
                overflow: hidden;
                min-height: 225px;
                padding: 24px;
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                background-size: cover;
                background-position: center right;
                border: 1px solid #FBF7F0;
                min-width: 0;
            }
            .bac-hero-overlay {
                position: absolute;
                inset: 0;
                background: linear-gradient(95deg, rgba(251, 247, 240,0.96) 0%, rgba(251, 247, 240,0.82) 48%, rgba(251, 247, 240,0.12) 100%);
            }
            .bac-btn-green {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 7px;
                background: #FF6800;
                color: #FFFFFF !important;
                font-weight: 800;
                font-size: 13px;
                padding: 10px 18px;
                border-radius: 999px;
                border: none;
                cursor: pointer;
                box-shadow: 0 4px 12px rgba(255, 104, 0, 0.25);
                transition: all 0.2s;
                width: fit-content;
            }
            .bac-btn-green:hover { background: #FF8F29; transform: translateY(-1px); }
            .bac-btn-soft {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 5px;
                background: #FBF7F0;
                color: #C24E00 !important;
                font-weight: 800;
                font-size: 11px;
                padding: 6px 11px;
                border-radius: 999px;
                border: 1px solid #FBF7F0;
                cursor: pointer;
                transition: all 0.2s;
            }
            .bac-btn-soft:hover { background: #FF6800; color: #FFFFFF !important; }

            /* OB-HAVO KARTASI (KUNDUZGI VA TUNGI TEMALAR) */
            .bac-live-weather-card {
                position: relative;
                overflow: hidden;
                border-radius: 20px;
                padding: 16px;
                border: 1px solid #B6E4E5;
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                gap: 10px;
                transition: all 0.4s ease;
                min-width: 0;
            }
            .bac-live-weather-card.theme-sun { background: linear-gradient(145deg, #FEF9C3 0%, #FFF1E3 55%, #FFFFFF 100%); border-color: #FDE68A; }
            .bac-live-weather-card.theme-partly_cloudy { background: linear-gradient(145deg, #FEF3C7 0%, #E3F4F6 60%, #FFFFFF 100%); border-color: #B6E4E5; }
            .bac-live-weather-card.theme-rain { background: linear-gradient(145deg, #E3F4F6 0%, #E3F4F6 60%, #FFFFFF 100%); border-color: #93C5FD; }
            .bac-live-weather-card.theme-snow { background: linear-gradient(145deg, #E3F4F6 0%, #FBF7F0 65%, #FFFFFF 100%); border-color: #B6E4E5; }
            .bac-live-weather-card.theme-wind { background: linear-gradient(145deg, #FFF1DE 0%, #FBF7F0 60%, #FFFFFF 100%); border-color: #EADFCD; }
            .bac-live-weather-card.theme-cloudy { background: linear-gradient(145deg, #F6EFE3 0%, #FBF7F0 65%, #FFFFFF 100%); border-color: #EADFCD; }

            /* TUNGI OSOMON TEMASI */
            .bac-live-weather-card.theme-night {
                background: linear-gradient(145deg, #402022 0%, #402022 58%, #402022 100%);
                border-color: #5A3E3F;
                color: #FBF7F0;
            }
            .bac-live-weather-card.theme-night select { color: #FBF7F0 !important; }
            .bac-live-weather-card.theme-night option { color: #402022 !important; background: #FFFFFF !important; }

            .bac-live-fx {
                position: absolute;
                inset: 0;
                pointer-events: none;
                overflow: hidden;
                z-index: 1;
            }
            .bac-night-star {
                position: absolute;
                border-radius: 50%;
                background: #FFFFFF;
                box-shadow: 0 0 6px #FDE047;
                animation: bacStarTwinkle 2.4s ease-in-out infinite alternate;
            }
            @keyframes bacStarTwinkle {
                0% { opacity: 0.25; transform: scale(0.8); }
                100% { opacity: 1; transform: scale(1.25); }
            }
            .bac-moon-orb {
                position: absolute;
                top: 16px;
                right: 26px;
                width: 58px;
                height: 58px;
                border-radius: 50%;
                background: radial-gradient(circle at 35% 35%, #FEF9C3, #FDE047 65%, rgba(253,224,71,0.1));
                box-shadow: 0 0 28px rgba(253, 224, 71, 0.45);
                opacity: 0.45;
            }
            .bac-rain-drop {
                position: absolute;
                top: -18px;
                width: 2px;
                height: 15px;
                background: linear-gradient(to bottom, rgba(64, 32, 34,0.1), rgba(0, 71, 98,0.75));
                border-radius: 99px;
                animation: bacRainFall linear infinite;
            }
            @keyframes bacRainFall {
                0% { transform: translateY(-10px) translateX(0); opacity: 0; }
                20% { opacity: 1; }
                100% { transform: translateY(240px) translateX(-18px); opacity: 0.2; }
            }
            .bac-snow-flake {
                position: absolute;
                top: -20px;
                color: #38BDF8;
                font-size: 13px;
                animation: bacSnowFall ease-in-out infinite;
            }
            @keyframes bacSnowFall {
                0% { transform: translateY(-10px) translateX(0) rotate(0deg); opacity: 0; }
                20% { opacity: 0.9; }
                50% { transform: translateY(115px) translateX(12px) rotate(180deg); }
                100% { transform: translateY(235px) translateX(-8px) rotate(360deg); opacity: 0.2; }
            }
            .bac-sun-glow {
                position: absolute;
                top: -35px;
                right: -35px;
                width: 145px;
                height: 145px;
                border-radius: 50%;
                background: radial-gradient(circle, rgba(251,191,36,0.45) 0%, rgba(251,191,36,0) 70%);
                animation: bacSunPulse 3.5s ease-in-out infinite;
            }
            .bac-sun-rays {
                position: absolute;
                top: -25px;
                right: -25px;
                width: 125px;
                height: 125px;
                border-radius: 50%;
                border: 2px dashed rgba(245,158,11,0.35);
                animation: bacSunSpin 18s linear infinite;
            }
            @keyframes bacSunPulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.14); } }
            @keyframes bacSunSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

            .bac-cloud-puff {
                position: absolute;
                background: rgba(255, 255, 255, 0.72);
                border-radius: 999px;
                filter: blur(2px);
            }
            .bac-cloud-puff.dark { background: rgba(148, 163, 184, 0.28); }
            .bac-cloud-puff.c1 { width: 95px; height: 28px; top: 18px; right: 24px; animation: bacCloudDrift 7s ease-in-out infinite alternate; }
            .bac-cloud-puff.c2 { width: 70px; height: 22px; top: 44px; right: 65px; animation: bacCloudDrift 9s ease-in-out infinite alternate-reverse; }
            @keyframes bacCloudDrift { from { transform: translateX(-10px); } to { transform: translateX(14px); } }

            .bac-wind-line {
                position: absolute;
                height: 2px;
                border-radius: 99px;
                background: linear-gradient(90deg, rgba(20,184,166,0), rgba(13,148,136,0.55), rgba(20,184,166,0));
                animation: bacWindBlow 2.2s linear infinite;
            }
            .bac-wind-line.w1 { width: 110px; top: 38px; animation-delay: 0s; }
            .bac-wind-line.w2 { width: 140px; top: 82px; animation-delay: 0.7s; }
            .bac-wind-line.w3 { width: 95px; top: 126px; animation-delay: 1.3s; }
            @keyframes bacWindBlow {
                0% { left: -140px; opacity: 0; }
                30% { opacity: 1; }
                100% { left: 105%; opacity: 0; }
            }

            .bac-10day-strip {
                display: flex;
                gap: 6px;
                overflow-x: auto;
                -webkit-overflow-scrolling: touch;
                padding-bottom: 6px;
                width: 100%;
            }
            .bac-day-pill {
                flex: 0 0 64px;
                min-width: 64px;
                display: flex;
                flex-direction: column;
                align-items: center;
                padding: 8px 4px;
                border-radius: 14px;
                border: 1px solid #EADFCD;
                background: #FBF7F0;
                cursor: pointer;
                transition: all 0.15s;
            }
            .bac-day-pill:hover { border-color: #FF6800; background: #FBF7F0; }
            .bac-day-pill.active {
                background: #FBF7F0;
                border: 1.5px solid #FF6800;
                box-shadow: 0 3px 8px rgba(255, 104, 0, 0.15);
            }

            .bac-cal-colorful-box {
                background: #FFF1DE;
                border: 1px solid #EADFCD;
                border-radius: 20px;
                padding: 15px;
                min-width: 0;
            }
            .bac-cal-grid {
                display: grid;
                grid-template-columns: repeat(7, minmax(0, 1fr));
                gap: 5px;
                width: 100%;
            }
            .bac-cal-day {
                position: relative;
                height: 36px;
                min-width: 0;
                padding: 0;
                border-radius: 10px;
                border: 1px solid rgba(242, 233, 219, 0.85);
                background: #FFFFFF;
                font-size: 12px;
                font-weight: 800;
                color: #402022;
                display: flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                transition: all 0.15s;
            }
            .bac-cal-day:hover { border-color: #FF6800; }
            .bac-cal-day.selected { background: #FF6800 !important; color: #FFFFFF !important; border-color: #FF6800 !important; }
            .bac-cal-day.frost-day { background: #FEF2F2; border-color: #FECACA; color: #991B1B; }
            .bac-cal-day.rain-day { background: #E3F4F6; border-color: #B6E4E5; color: #402022; }
            .bac-cal-day.wind-day { background: #FFF1E3; border-color: #FDE68A; color: #92400E; }
            .bac-cal-day.task-day { background: #E6F4EA; border-color: #88D49E; color: #065F46; }
            .bac-cal-badge-mini {
                position: absolute;
                top: -4px;
                right: -3px;
                width: 13px;
                height: 13px;
                border-radius: 50%;
                font-size: 8px;
                font-weight: 900;
                display: flex;
                align-items: center;
                justify-content: center;
                color: #FFFFFF;
                border: 1.5px solid #FFFFFF;
            }

            .bac-alerts-box {
                background: linear-gradient(180deg, #FFF5F5 0%, #FFFFFF 100%);
                border: 1.5px solid #FECACA;
                border-radius: 20px;
                padding: 15px;
                min-width: 0;
            }
            .bac-red-alert-item {
                display: flex;
                align-items: flex-start;
                gap: 10px;
                padding: 10px 12px;
                border-radius: 14px;
                background: #FFFFFF;
                border: 1px solid #FECACA;
                margin-bottom: 8px;
            }
            .bac-red-alert-item:last-child { margin-bottom: 0; }
            .bac-red-excl-badge {
                width: 30px;
                height: 30px;
                border-radius: 10px;
                background: #DC2626;
                color: #FFFFFF;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 16px;
                font-weight: 900;
                flex-shrink: 0;
                box-shadow: 0 3px 8px rgba(220, 38, 38, 0.28);
            }

            .bac-full-bottom-banner {
                position: relative;
                border-radius: 20px;
                overflow: hidden;
                min-height: 112px;
                padding: 18px 26px;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 16px;
                background-size: cover;
                background-position: center;
                border: 1px solid #FBF7F0;
                min-width: 0;
            }
            .bac-bottom-banner-overlay {
                position: absolute;
                inset: 0;
                background: linear-gradient(90deg, rgba(251, 247, 240,0.95) 0%, rgba(251, 247, 240,0.75) 45%, rgba(251, 247, 240,0.12) 100%);
            }

            /* DALALARIM TADBIR KARTOCHKASI */
            .bac-task-card {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 12px;
                padding: 11px 14px;
                border-radius: 16px;
                border: 1px solid #EADFCD;
                background: #FFFFFF;
                transition: all 0.2s ease;
                cursor: pointer;
            }
            .bac-task-card:hover {
                border-color: #FF6800;
                background: #FBF7F0;
                transform: translateY(-1px);
                box-shadow: 0 6px 16px rgba(255, 104, 0, 0.1);
            }
            .bac-task-thumb {
                width: 62px;
                height: 62px;
                border-radius: 12px;
                object-fit: cover;
                flex-shrink: 0;
                border: 1px solid #EADFCD;
            }

            @media (max-width: 640px) {
                #bogbonAgroPopupBackdrop { align-items: flex-start; justify-content: center; padding: 4px; overflow-y: auto; }
                #bogbonAgroCalRoot { width: 100%; border-radius: 16px; padding: 10px; height: auto; max-height: calc(100dvh - 8px); overflow-y: auto; overscroll-behavior: contain; }
                .bac-top-grid, .bac-bottom-grid { gap: 10px; margin-bottom: 10px; }
                .bac-hero-card { min-height: 175px; padding: 15px; }
                .bac-hero-card h2 { font-size: 23px !important; }
                .bac-live-weather-card, .bac-cal-colorful-box, .bac-card, .bac-alerts-box { padding: 11px; border-radius: 16px; }
                .bac-cal-grid { gap: 3px; }
                .bac-cal-day { height: 33px; font-size: 11px; border-radius: 8px; }
                .bac-full-bottom-banner { flex-direction: column; align-items: flex-start; padding: 14px; }
                .bac-task-thumb { width: 52px; height: 52px; }
                #bogbonAgroCalRoot [style*="grid-template-columns:repeat(5,1fr)"] { grid-template-columns: repeat(3, minmax(0, 1fr)) !important; }
                #bogbonAgroCalRoot [style*="grid-template-columns:1fr 1fr"] { grid-template-columns: minmax(0, 1fr) !important; }
                #bogbonAgroCalRoot button, #bogbonAgroCalRoot select, #bogbonAgroCalRoot input { touch-action: manipulation; }
                #bogbonAgroCalRoot button { min-height: 36px; }
                #bogbonAgroCalRoot .bac-cal-day { min-height: 33px; }
            }
        `;
        document.head.appendChild(style);
    }

    // =========================================================================
    // 5. POPUP OYNANI OCHISH / YOPISH VA RENDER QILISH
    // =========================================================================
    window.openAgroCalendarPopup = function (viewName = 'dashboard') {
        calState.activeView = viewName;
        injectIsolatedStyles();
        let backdrop = document.getElementById('bogbonAgroPopupBackdrop');
        if (!backdrop) {
            backdrop = document.createElement('div');
            backdrop.id = 'bogbonAgroPopupBackdrop';
            backdrop.onclick = function (e) { if (e.target === backdrop) window.closeAgroCalendarPopup(); };
            document.body.appendChild(backdrop);
        }
        backdrop.style.display = 'flex';
        document.body.style.overflow = 'hidden';
        renderAgroCalendarPopup();
    };

    window.closeAgroCalendarPopup = function () {
        const backdrop = document.getElementById('bogbonAgroPopupBackdrop');
        if (backdrop) backdrop.style.display = 'none';
        document.body.style.overflow = '';
    };

    function renderAgroCalendarPopup() {
        const backdrop = document.getElementById('bogbonAgroPopupBackdrop');
        if (!backdrop || backdrop.style.display === 'none') return;

        const w = WeatherService.state;
        const disp = WeatherService.getActiveDisplayWeather();
        const weatherAlertsMax3 = generateStrictMax3WeatherAlerts(w.days10);
        const allEvents = buildAllAgroEvents();

        const regOpts = Object.keys(UZ_LOCATIONS).map(r => `<option value="${r}" ${r === w.region ? 'selected' : ''}>${r}</option>`).join('');
        const distOpts = Object.keys((UZ_LOCATIONS[w.region] || UZ_LOCATIONS["Samarqand viloyati"]).districts).map(d => `<option value="${d}" ${d === w.district ? 'selected' : ''}>${d}</option>`).join('');

        // 10 KUNLIK PROGNOZ — HAR BIR KUNDA YOG'INGARCHILIK FOIZI (%) VA HARORAT
        const activeDateIso = w.selectedForecastDateStr || w.days10[0]?.dateStr || calState.selectedDateStr;
        const forecastStripHtml = w.days10.length > 0
            ? w.days10.map(d => `
                <button type="button" onclick="window.selectForecastDay('${d.dateStr}')" class="bac-day-pill ${activeDateIso === d.dateStr ? 'active' : ''}">
                    <span style="font-size:11px;font-weight:800;color:#402022;">${d.label}</span>
                    <span style="font-size:9px;color:#746767;">${d.dateLabel}</span>
                    <i class="fa-solid ${d.icon}" style="color:${d.color};font-size:16px;margin:5px 0 3px;"></i>
                    <span style="font-size:10px;font-weight:900;color:#004762;margin-bottom:3px;">💧 ${d.precipProb}%</span>
                    <span style="font-size:11px;font-weight:900;color:#402022;">${d.tMax > 0 ? '+' : ''}${d.tMax}°</span>
                    <span style="font-size:10px;font-weight:800;color:${d.tMin < 0 ? '#DC2626' : '#746767'};">${d.tMin > 0 ? '+' : ''}${d.tMin}°</span>
                </button>
            `).join('')
            : `<div style="padding:14px;font-size:12px;color:#746767;">Weather.com dan 10 kunlik prognoz yuklanmoqda...</div>`;

        const firstDay = new Date(calState.viewYear, calState.viewMonth, 1);
        const daysInMonth = new Date(calState.viewYear, calState.viewMonth + 1, 0).getDate();
        let startWeekday = firstDay.getDay() - 1;
        if (startWeekday < 0) startWeekday = 6;

        const monthOpts = MONTHS_UZ.map((m, idx) => `<option value="${idx}" ${idx === calState.viewMonth ? 'selected' : ''}>${m}</option>`).join('');
        const curY = new Date().getFullYear();
        const yearOpts = [curY - 1, curY, curY + 1, curY + 2].map(y => `<option value="${y}" ${y === calState.viewYear ? 'selected' : ''}>${y}</option>`).join('');

        const weatherAlertByDate = {};
        w.days10.forEach(d => { if (d.alertLevel) weatherAlertByDate[d.dateStr] = d; });

        let calCellsHtml = WEEKDAYS_SHORT.map(d => `<div style="text-align:center;font-size:11px;font-weight:800;color:#402022;padding:3px 0;">${d}</div>`).join('');
        for (let i = 0; i < startWeekday; i++) calCellsHtml += `<div></div>`;

        for (let day = 1; day <= daysInMonth; day++) {
            const cellIso = `${calState.viewYear}-${String(calState.viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const isSelected = calState.selectedDateStr === cellIso;
            const dayEvs = allEvents.filter(e => e.dateStr === cellIso);
            const wDay = weatherAlertByDate[cellIso];

            let cls = "bac-cal-day";
            let topBadge = "";
            if (wDay) {
                if (wDay.alertLevel === 'frost') { cls += " frost-day"; topBadge = `<span class="bac-cal-badge-mini" style="background:#DC2626;">!</span>`; }
                else if (wDay.alertLevel === 'rain') { cls += " rain-day"; topBadge = `<span class="bac-cal-badge-mini" style="background:#004762;">💧</span>`; }
                else if (wDay.alertLevel === 'wind') { cls += " wind-day"; topBadge = `<span class="bac-cal-badge-mini" style="background:#D97706;">💨</span>`; }
            } else if (dayEvs.length > 0) {
                cls += " task-day";
                topBadge = `<span class="bac-cal-badge-mini" style="background:#00774A;">✓</span>`;
            }
            if (isSelected) cls += " selected";
            calCellsHtml += `<button type="button" onclick="window.selectAgroCalendarDate('${cellIso}', ${day})" class="${cls}">${topBadge}<span>${day}</span></button>`;
        }

        const weatherCardThemeClass = disp.isNight ? 'theme-night' : `theme-${disp.animType || 'partly_cloudy'}`;
        const primaryTextColor = disp.isNight ? '#FBF7F0' : '#402022';
        const subTextColor = disp.isNight ? '#EADFCD' : '#5A3E3F';

        backdrop.innerHTML = `
            <div id="bogbonAgroCalRoot">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding-bottom:12px;margin-bottom:14px;border-bottom:1px solid #EADFCD;flex-wrap:wrap;">
                    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                        <span style="width:36px;height:36px;border-radius:12px;background:#FF6800;color:#fff;display:flex;align-items:center;justify-content:center;font-size:16px;">
                            <i class="fa-solid fa-seedling"></i>
                        </span>
                        <div>
                            <div style="font-size:16px;font-weight:900;color:#402022;">Bog‘Bon Agro-kalendar</div>
                            <div style="font-size:11px;color:#746767;">${w.sourceLabel} • ${w.district}, ${w.region}</div>
                        </div>
                        <div style="display:flex;gap:6px;margin-left:6px;">
                            <button type="button" onclick="window.switchAgroPopupView('dashboard')" style="padding:6px 14px;border-radius:999px;font-size:11.5px;font-weight:800;cursor:pointer;border:1px solid #FBF7F0;background:${calState.activeView === 'dashboard' ? '#FF6800' : '#fff'};color:${calState.activeView === 'dashboard' ? '#fff' : '#402022'};">Asosiy oyna</button>
                            <button type="button" onclick="window.switchAgroPopupView('my_fields')" style="padding:6px 14px;border-radius:999px;font-size:11.5px;font-weight:800;cursor:pointer;border:1px solid #FBF7F0;background:${calState.activeView === 'my_fields' ? '#FF6800' : '#fff'};color:${calState.activeView === 'my_fields' ? '#fff' : '#402022'};">🌱 Dalalarim (${calState.fields.length})</button>
                        </div>
                    </div>
                    <button type="button" onclick="window.closeAgroCalendarPopup()" style="width:34px;height:34px;border-radius:12px;border:1px solid #EADFCD;background:#FFFFFF;font-weight:900;cursor:pointer;">✕</button>
                </div>

                ${calState.activeView === 'my_fields' ? renderMyFieldsSubView() : `
                    <div class="bac-top-grid">
                        <div class="bac-hero-card" style="background-image:url('${PHOTOS.heroBanner}'), url('${PHOTOS.fallbackHero}');">
                            <div class="bac-hero-overlay"></div>
                            <div style="position:relative;z-index:2;max-width:330px;">
                                <span style="display:inline-block;background:#FBF7F0;color:#402022;font-size:10.5px;font-weight:800;padding:3px 10px;border-radius:999px;margin-bottom:8px;">
                                    Bog‘Bon Agromarket • Aqlli Taqvim
                                </span>
                                <h2 style="font-size:32px;font-weight:900;line-height:1.08;margin:0 0 10px;color:#402022;">
                                    Bog‘Bon <br><span style="color:#C24E00;">Agro-kalendar</span>
                                </h2>
                                <p style="font-size:13px;font-weight:600;color:#5A3E3F;margin:0;line-height:1.45;">
                                    Bog‘Bon bilan dehqonchilik yanada samarali. Ekinlaringiz uchun eng yaxshi vaqt va ob-havoga mos tavsiyalar.
                                </p>
                            </div>
                            <div style="position:relative;z-index:2;display:flex;gap:8px;flex-wrap:wrap;padding-top:12px;">
                                <button type="button" onclick="window.switchAgroPopupView('my_fields')" class="bac-btn-green">
                                    <span>Dalalarim va agro-reja</span>
                                    <i class="fa-solid fa-arrow-right"></i>
                                </button>
                            </div>
                        </div>

                        <div class="bac-live-weather-card ${weatherCardThemeClass}">
                            ${renderLiveWeatherAnimationLayer(disp.animType || 'partly_cloudy')}

                            <div style="position:relative;z-index:2;display:flex;align-items:flex-start;justify-content:space-between;gap:6px;flex-wrap:wrap;">
                                <div style="display:flex;align-items:center;gap:6px;">
                                    <i class="fa-solid fa-location-dot" style="color:${disp.isNight ? '#EADFCD' : '#C24E00'};font-size:15px;"></i>
                                    <div>
                                        <select onchange="window.BogbonWeatherService.setRegionAndDistrict(this.value)" style="font-size:12.5px;font-weight:900;color:${primaryTextColor};border:none;background:transparent;cursor:pointer;padding:0;display:block;">
                                            ${regOpts}
                                        </select>
                                        <select onchange="window.BogbonWeatherService.setRegionAndDistrict('${w.region}', this.value)" style="font-size:11px;font-weight:800;color:${disp.isNight ? '#EADFCD' : '#C24E00'};border:none;background:transparent;cursor:pointer;padding:0;display:block;">
                                            ${distOpts}
                                        </select>
                                    </div>
                                </div>
                                <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
                                    ${disp.isForecastPreview ? `
                                        <button type="button" onclick="window.resetForecastToLiveNow()" class="bac-btn-soft" style="background:#FBF7F0;border-color:#FF6800;">
                                            <span>Live (Bugun)</span>
                                        </button>
                                    ` : ''}
                                    <button type="button" onclick="window.BogbonWeatherService.refreshWeatherAndLocation(false)" class="bac-btn-soft" title="Weather.com ma'lumotlarini yangilash">
                                        <i id="bacRefreshIcon" class="fa-solid fa-arrows-rotate"></i>
                                        <span>Yangilash</span>
                                    </button>
                                    <button type="button" onclick="window.BogbonWeatherService.refreshWeatherAndLocation(true)" class="bac-btn-soft" title="GPS joylashuv">
                                        <i class="fa-solid fa-crosshairs"></i>
                                    </button>
                                </div>
                            </div>

                            <div style="position:relative;z-index:2;display:flex;align-items:center;justify-content:space-between;gap:10px;">
                                <div style="display:flex;align-items:center;gap:12px;">
                                    <i class="fa-solid ${disp.icon}" style="color:${disp.color};font-size:40px;filter:drop-shadow(0 3px 8px rgba(0,0,0,0.22));"></i>
                                    <div>
                                        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                                            <span style="font-size:32px;font-weight:900;line-height:1;color:${primaryTextColor};">
                                                ${disp.temp !== null ? `${disp.temp > 0 ? '+' : ''}${disp.temp}°C` : '...'}
                                            </span>
                                            <span style="font-size:10px;font-weight:800;padding:2px 8px;border-radius:999px;background:${disp.isNight ? '#5A3E3F' : (disp.isForecastPreview ? '#DBEAFE' : '#FBF7F0')};color:${disp.isNight ? '#FDE047' : (disp.isForecastPreview ? '#402022' : '#402022')};">
                                                ${disp.dateBadge}
                                            </span>
                                        </div>
                                        <div style="font-size:12.5px;font-weight:800;color:${subTextColor};margin-top:4px;">${disp.condText}</div>
                                    </div>
                                </div>
                                <div style="border-left:1px solid rgba(148,163,184,0.4);padding-left:12px;font-size:12px;font-weight:700;text-align:right;">
                                    <div style="color:${subTextColor};">Yuqori: <strong style="color:${primaryTextColor};">${disp.tMax !== null ? `${disp.tMax > 0 ? '+' : ''}${disp.tMax}°` : '--'}</strong></div>
                                    <div style="color:${subTextColor};margin-top:2px;">Past: <strong style="color:${(disp.tMin ?? 0) < 0 ? '#F87171' : primaryTextColor};">${disp.tMin !== null ? `${disp.tMin > 0 ? '+' : ''}${disp.tMin}°` : '--'}</strong></div>
                                </div>
                            </div>

                            <div style="position:relative;z-index:2;display:grid;grid-template-columns:repeat(5,1fr);gap:4px;padding-top:10px;border-top:1px solid rgba(148,163,184,0.28);text-align:center;background:${disp.isNight ? 'rgba(64, 32, 34,0.55)' : 'rgba(255,255,255,0.68)'};border-radius:12px;padding-bottom:6px;color:${primaryTextColor};">
                                <div>
                                    <i class="fa-solid fa-droplet" style="color:#59C0D1;font-size:12px;"></i>
                                    <div style="font-size:9px;color:${subTextColor};font-weight:700;">Namlik</div>
                                    <div style="font-size:11px;font-weight:900;">${disp.humidity}%</div>
                                </div>
                                <div>
                                    <i class="fa-solid fa-wind" style="color:#14B8A6;font-size:12px;"></i>
                                    <div style="font-size:9px;color:${subTextColor};font-weight:700;">Shamol</div>
                                    <div style="font-size:11px;font-weight:900;">${disp.windSpeed} km/s</div>
                                </div>
                                <div>
                                    <i class="fa-solid fa-cloud-rain" style="color:#59C0D1;font-size:12px;"></i>
                                    <div style="font-size:9px;color:${subTextColor};font-weight:700;">Yog‘in eht.</div>
                                    <div style="font-size:11px;font-weight:900;">${disp.precipProb ?? 0}%</div>
                                </div>
                                <div>
                                    <i class="fa-solid fa-sun" style="color:#FF8F29;font-size:12px;"></i>
                                    <div style="font-size:9px;color:${subTextColor};font-weight:700;">Quyosh</div>
                                    <div style="font-size:11px;font-weight:900;">${disp.sunrise}</div>
                                </div>
                                <div>
                                    <i class="fa-solid fa-moon" style="color:#FDE047;font-size:12px;"></i>
                                    <div style="font-size:9px;color:${subTextColor};font-weight:700;">Botish</div>
                                    <div style="font-size:11px;font-weight:900;">${disp.sunset}</div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="bac-bottom-grid">
                        <div class="bac-cal-colorful-box" style="display:flex;flex-direction:column;justify-content:space-between;">
                            <div>
                                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
                                    <div style="display:flex;align-items:center;gap:6px;">
                                        <i class="fa-solid fa-calendar-check" style="color:#FF6800;font-size:15px;"></i>
                                        <strong style="font-size:14px;color:#402022;">Agro-kalendar</strong>
                                    </div>
                                    <div style="display:flex;align-items:center;gap:4px;">
                                        <button type="button" onclick="window.shiftAgroCalendarMonth(-1)" style="width:26px;height:26px;border-radius:8px;border:1px solid #FBF7F0;background:#fff;cursor:pointer;font-weight:900;">‹</button>
                                        <select onchange="window.setAgroCalendarMonth(this.value)" style="padding:4px 8px;border-radius:8px;border:1px solid #FF6800;background:#FF6800;color:#fff;font-size:11px;font-weight:800;cursor:pointer;">${monthOpts}</select>
                                        <select onchange="window.setAgroCalendarYear(this.value)" style="padding:4px 8px;border-radius:8px;border:1px solid #FBF7F0;background:#fff;color:#402022;font-size:11px;font-weight:800;cursor:pointer;">${yearOpts}</select>
                                        <button type="button" onclick="window.shiftAgroCalendarMonth(1)" style="width:26px;height:26px;border-radius:8px;border:1px solid #FBF7F0;background:#fff;cursor:pointer;font-weight:900;">›</button>
                                    </div>
                                </div>
                                <div class="bac-cal-grid">${calCellsHtml}</div>
                            </div>

                            <div style="margin-top:12px;padding-top:10px;border-top:1px dashed #EADFCD;">
                                <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;font-size:10px;font-weight:800;color:#746767;">
                                    <span style="display:inline-flex;align-items:center;gap:4px;">
                                        <span style="width:14px;height:14px;border-radius:50%;background:#DC2626;color:#fff;font-size:9px;display:inline-flex;align-items:center;justify-content:center;">!</span>
                                        Harorat minusga (sovuq) tushadi
                                    </span>
                                    <span style="display:inline-flex;align-items:center;gap:4px;">
                                        <span style="width:14px;height:14px;border-radius:50%;background:#004762;color:#fff;font-size:8px;display:inline-flex;align-items:center;justify-content:center;">💧</span>
                                        Yog‘ingarchilik ehtimoli
                                    </span>
                                    <span style="display:inline-flex;align-items:center;gap:4px;">
                                        <span style="width:14px;height:14px;border-radius:50%;background:#D97706;color:#fff;font-size:8px;display:inline-flex;align-items:center;justify-content:center;">💨</span>
                                        Kuchli shamol
                                    </span>
                                    <span style="display:inline-flex;align-items:center;gap:4px;">
                                        <span style="width:14px;height:14px;border-radius:50%;background:#00774A;color:#fff;font-size:8px;display:inline-flex;align-items:center;justify-content:center;">✓</span>
                                        Rejadagi agro-ish
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div style="display:flex;flex-direction:column;gap:12px;">
                            <div class="bac-card">
                                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
                                    <strong style="font-size:13.5px;color:#402022;">10 kunlik ob-havo <span style="font-size:10.5px;font-weight:700;color:#C24E00;">(kunni bosing — tepada jonli ko‘rinadi)</span></strong>
                                </div>
                                <div class="bac-10day-strip">${forecastStripHtml}</div>
                            </div>

                            <div class="bac-alerts-box">
                                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
                                    <div style="display:flex;align-items:center;gap:7px;">
                                        <span style="width:24px;height:24px;border-radius:7px;background:#DC2626;color:#fff;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:900;">!</span>
                                        <strong style="font-size:13.5px;color:#991B1B;">Ob-havo bo‘yicha shoshilinch ogohlantirishlar</strong>
                                    </div>
                                    <span style="font-size:10px;font-weight:800;color:#DC2626;background:#FEE2E2;padding:2px 8px;border-radius:999px;">Maks. 3 ta</span>
                                </div>
                                ${weatherAlertsMax3.map(a => `
                                    <div class="bac-red-alert-item">
                                        <div class="bac-red-excl-badge">!</div>
                                        <div style="flex:1;min-width:0;">
                                            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:2px;">
                                                <span style="font-size:12px;font-weight:900;color:#991B1B;">${a.title}</span>
                                                <span style="background:#FEE2E2;color:#B91C1C;font-size:9.5px;font-weight:800;padding:1px 6px;border-radius:999px;flex-shrink:0;">${a.badge}</span>
                                            </div>
                                            <p style="font-size:11px;color:#5A3E3F;line-height:1.35;margin:0;">${a.desc}</p>
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    </div>

                    <div class="bac-full-bottom-banner" style="background-image:url('${PHOTOS.bottomBanner}'), url('${PHOTOS.fallbackBottom}');">
                        <div class="bac-bottom-banner-overlay"></div>
                        <div style="position:relative;z-index:2;max-width:440px;">
                            <div style="font-size:21px;font-weight:900;line-height:1.2;color:#402022;">
                                Hosilingiz barqaror bo‘lsin!
                            </div>
                            <div style="font-size:12.5px;color:#5A3E3F;font-weight:600;margin-top:4px;">
                                Bog‘Bon bilan dehqonchilik yanada samarali. O‘g‘itlar, urug‘lar va himoya vositalari katalogi.
                            </div>
                        </div>
                        <div style="position:relative;z-index:2;">
                            <button type="button" onclick="window.closeAgroCalendarPopup(); if(typeof window.switchMainView==='function') window.switchMainView('fertilizers');" class="bac-btn-green" style="padding:11px 22px;font-size:13.5px;">
                                <span>Agromarket</span>
                                <i class="fa-solid fa-arrow-right"></i>
                            </button>
                        </div>
                    </div>
                `}
            </div>
        `;
    }

    // =========================================================================
    // 6. "DALALARIM" BO'LIMI — MUHIT (ISSIQXONA / OCHIQ DALA), EKISH SANASI VA TADBIRLAR
    // =========================================================================
    function renderMyFieldsSubView() {
        const activeField = calState.fields.find(f => f.id === calState.activeFieldId) || calState.fields[0] || null;
        const cropOpts = ALL_46_CROPS.map(c => `<option value="${c.id}" ${(activeField ? activeField.cropId : calState.selectedCropId) === c.id ? 'selected' : ''}>${c.name}</option>`).join('');

        if (calState.fields.length === 0) {
            return `
                <div style="background:#fff;border:1px solid #EADFCD;border-radius:20px;padding:26px;">
                    <div style="max-width:620px;margin:0 auto;text-align:center;">
                        <span style="display:inline-flex;width:48px;height:48px;border-radius:16px;background:#FBF7F0;color:#C24E00;align-items:center;justify-content:center;font-size:22px;margin-bottom:10px;">🌱</span>
                        <h4 style="font-size:19px;font-weight:900;margin:0 0 6px;">Dalangizni qo‘shing va to‘liq agrotexnik rejani oling</h4>
                        <p style="font-size:13px;color:#746767;margin:0 0 18px;">O‘simlik turini, yetishtirish muhitini (Issiqxona yoki Ochiq dala) va ekilgan sanani tanlang — ekishdan hosil yig‘imigacha barcha ishlar avtomatik tuziladi.</p>
                        <button type="button" onclick="window.openAddFieldModal()" class="bac-btn-green" style="padding:12px 24px;font-size:14px;">+ Yangi dala qo‘shish</button>
                    </div>
                </div>
            `;
        }

        const fieldTabsHtml = calState.fields.map(f => {
            const c = CROP_MAP[f.cropId] || CROP_MAP.kuzgi_bugdoy;
            const isAct = f.id === activeField.id;
            return `
                <button type="button" onclick="window.selectActiveFarmerField('${f.id}')" style="padding:7px 13px;border-radius:999px;font-size:11.5px;font-weight:800;cursor:pointer;border:1px solid ${isAct ? '#C24E00' : '#EADFCD'};background:${isAct ? '#FBF7F0' : '#FFFFFF'};color:${isAct ? '#402022' : '#5A3E3F'};">
                    ${f.env === 'Issiqxona' ? '🏠' : '🌾'} ${c.name} (${f.area} ga)
                </button>
            `;
        }).join('');

        const fieldCrop = CROP_MAP[activeField.cropId] || CROP_MAP.kuzgi_bugdoy;
        const currentEnv = activeField.env || fieldCrop.defaultEnv || "Ochiq dala";
        const fieldEvents = buildAllAgroEvents(activeField.id);

        return `
            <div style="background:#fff;border:1px solid #EADFCD;border-radius:20px;padding:18px;">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:14px;flex-wrap:wrap;">
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">${fieldTabsHtml}</div>
                    <button type="button" onclick="window.openAddFieldModal()" class="bac-btn-green">+ Yangi dala</button>
                </div>

                <!-- TEZKOR PARAMETRLAR PANELI: O'SIMLIK + MUHIT (ISSIQXONA / OCHIQ DALA) + EKILGAN SANA -->
                <div style="background:#FBF7F0;border:1px solid #FBF7F0;border-radius:16px;padding:14px;margin-bottom:14px;">
                    <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(175px, 1fr));gap:10px;align-items:end;">
                        <div>
                            <label style="display:block;font-size:10.5px;font-weight:800;color:#746767;margin-bottom:4px;">O‘simlik turi</label>
                            <select onchange="window.updateActiveFieldParam('cropId', this.value)" style="width:100%;padding:8px 10px;border-radius:10px;border:1px solid #EADFCD;background:#fff;font-size:12px;font-weight:800;color:#402022;">
                                ${cropOpts}
                            </select>
                        </div>
                        <div>
                            <label style="display:block;font-size:10.5px;font-weight:800;color:#746767;margin-bottom:4px;">Yetishtirish muhiti</label>
                            <select onchange="window.updateActiveFieldParam('env', this.value)" style="width:100%;padding:8px 10px;border-radius:10px;border:1px solid #EADFCD;background:#fff;font-size:12px;font-weight:800;color:#C24E00;">
                                <option value="Ochiq dala" ${currentEnv === 'Ochiq dala' ? 'selected' : ''}>🌾 Ochiq dala</option>
                                <option value="Issiqxona" ${currentEnv === 'Issiqxona' ? 'selected' : ''}>🏠 Issiqxona</option>
                            </select>
                        </div>
                        <div>
                            <label style="display:block;font-size:10.5px;font-weight:800;color:#746767;margin-bottom:4px;">Ekilgan sana</label>
                            <input type="date" value="${activeField.plantedDate}" onchange="window.updateActiveFieldParam('plantedDate', this.value)" style="width:100%;padding:7px 10px;border-radius:10px;border:1px solid #EADFCD;background:#fff;font-size:12px;font-weight:800;color:#402022;">
                        </div>
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                            <div style="font-size:11px;color:#5A3E3F;">
                                <div><strong>NPK:</strong> ${fieldCrop.npk}</div>
                                <div><strong>Maydon:</strong> ${activeField.area} ga</div>
                            </div>
                            <button type="button" onclick="window.deleteFarmerField('${activeField.id}')" style="background:#FFF1F2;color:#E11D48;border:1px solid #FECDD3;border-radius:10px;padding:8px 11px;font-size:11px;font-weight:800;cursor:pointer;">O‘chirish</button>
                        </div>
                    </div>
                </div>

                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
                    <strong style="font-size:14px;color:#402022;">To‘liq agrotexnik tadbirlar rejasi (${fieldEvents.length} bosqich)</strong>
                    <span style="font-size:11px;font-weight:700;color:#C24E00;">Batafsil ko‘rish uchun tadbir ustiga bosing ↗</span>
                </div>

                <div style="display:flex;flex-direction:column;gap:9px;">
                    ${fieldEvents.map((ev, idx) => `
                        <div class="bac-task-card" onclick="window.openAgroTaskDetailModal('${ev.id}')">
                            <div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1;">
                                <input type="checkbox" ${ev.isDone ? 'checked' : ''} onclick="event.stopPropagation(); window.toggleAgroTaskDone('${ev.id}')" style="width:18px;height:18px;accent-color:#00774A;flex-shrink:0;cursor:pointer;">
                                <img src="${ev.rowPhoto}" alt="${ev.stageName}" class="bac-task-thumb" onerror="this.src='${PHOTOS.planting}'">
                                <div style="min-width:0;flex:1;">
                                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:2px;">
                                        <span style="font-size:10.5px;font-weight:800;padding:2px 8px;border-radius:999px;background:#FBF7F0;color:#402022;">${idx + 1}-bosqich • ${ev.dateStr}</span>
                                        <span style="font-size:10.5px;font-weight:700;color:#746767;">${ev.dayBadge}</span>
                                    </div>
                                    <div style="font-size:13.5px;font-weight:900;color:#402022;${ev.isDone ? 'text-decoration:line-through;opacity:0.65;' : ''}">${ev.title}</div>
                                    <div style="font-size:11.5px;color:#746767;margin-top:2px;">${ev.shortDesc}</div>
                                </div>
                            </div>
                            <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                                <span class="bac-btn-soft">Batafsil <i class="fa-solid fa-chevron-right"></i></span>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }

    // =========================================================================
    // 7. HAR BIR AGROTEXNIK TADBIR UCHUN QALQIB CHIQUVCHI BATAFSIL OYNA
    // =========================================================================
    window.openAgroTaskDetailModal = function (taskId) {
        const allEvents = buildAllAgroEvents();
        const ev = allEvents.find(item => item.id === taskId);
        if (!ev) return;

        let modal = document.getElementById('agroTaskDetailModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'agroTaskDetailModal';
            modal.style.cssText = 'position:fixed;inset:0;z-index:10000;background:rgba(64, 32, 34,0.78);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:14px;overflow-y:auto;';
            modal.onclick = function (e) { if (e.target === modal) modal.style.display = 'none'; };
            document.body.appendChild(modal);
        }

        const stepsHtml = (ev.detailSteps || []).map((st, idx) => `
            <div style="display:flex;align-items:flex-start;gap:9px;padding:8px 10px;border-radius:12px;background:#FBF7F0;border:1px solid #EADFCD;">
                <span style="width:22px;height:22px;border-radius:50%;background:#FF6800;color:#fff;font-size:11px;font-weight:900;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${idx + 1}</span>
                <span style="font-size:12.5px;color:#402022;line-height:1.45;">${st}</span>
            </div>
        `).join('');

        modal.innerHTML = `
            <div style="background:#FFFFFF;border-radius:24px;max-width:560px;width:100%;overflow:hidden;border:1px solid #EADFCD;box-shadow:0 24px 60px rgba(64, 32, 34,0.4);">
                <div style="position:relative;height:190px;background:#402022;">
                    <img src="${ev.rowPhoto}" alt="${ev.title}" style="width:100%;height:100%;object-fit:cover;opacity:0.9;" onerror="this.src='${PHOTOS.planting}'">
                    <div style="position:absolute;inset:0;background:linear-gradient(to top, rgba(64, 32, 34,0.88) 0%, rgba(64, 32, 34,0.15) 60%, transparent 100%);"></div>
                    <button type="button" onclick="document.getElementById('agroTaskDetailModal').style.display='none'" style="position:absolute;top:12px;right:12px;width:34px;height:34px;border-radius:12px;border:none;background:rgba(255,255,255,0.92);font-weight:900;cursor:pointer;">✕</button>
                    <div style="position:absolute;bottom:14px;left:18px;right:18px;color:#FFFFFF;">
                        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:5px;">
                            <span style="background:#FF6800;color:#fff;font-size:10.5px;font-weight:800;padding:2px 9px;border-radius:999px;">${ev.cropName} • ${ev.envMode}</span>
                            <span style="background:rgba(255,255,255,0.22);color:#fff;font-size:10.5px;font-weight:800;padding:2px 9px;border-radius:999px;">📅 ${ev.dateStr} (${ev.dayBadge})</span>
                        </div>
                        <h3 style="font-size:17px;font-weight:900;margin:0;line-height:1.25;">${ev.title}</h3>
                    </div>
                </div>

                <div style="padding:18px;display:flex;flex-direction:column;gap:12px;max-height:68vh;overflow-y:auto;">
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                        <div style="padding:10px 12px;border-radius:14px;background:#FBF7F0;border:1px solid #EADFCD;">
                            <div style="font-size:10.5px;font-weight:800;color:#402022;margin-bottom:3px;">🧪 O‘g‘it / Preparat me’yori</div>
                            <div style="font-size:12px;font-weight:800;color:#402022;">${ev.fertNorm}</div>
                        </div>
                        <div style="padding:10px 12px;border-radius:14px;background:#E3F4F6;border:1px solid #B6E4E5;">
                            <div style="font-size:10.5px;font-weight:800;color:#402022;margin-bottom:3px;">💧 Sug‘orish va iqlim talabi</div>
                            <div style="font-size:12px;font-weight:700;color:#402022;">${ev.irrigationAdvice}</div>
                        </div>
                    </div>

                    <div style="padding:10px 12px;border-radius:14px;background:#FFF1E3;border:1px solid #FDE68A;">
                        <div style="font-size:10.5px;font-weight:800;color:#92400E;margin-bottom:2px;">🛒 Tavsiya etilgan mahsulotlar (${ev.area} ga maydon uchun)</div>
                        <div style="font-size:12.5px;font-weight:900;color:#402022;">${ev.product}</div>
                    </div>

                    <div>
                        <div style="font-size:12px;font-weight:900;color:#402022;margin-bottom:7px;">📋 Bajariladigan agrotexnik ishlar ketma-ketligi:</div>
                        <div style="display:flex;flex-direction:column;gap:6px;">${stepsHtml}</div>
                    </div>

                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:8px;border-top:1px solid #EADFCD;flex-wrap:wrap;">
                        <button type="button" onclick="window.toggleAgroTaskDone('${ev.id}'); document.getElementById('agroTaskDetailModal').style.display='none';" class="bac-btn-soft" style="padding:9px 14px;font-size:12px;">
                            ${ev.isDone ? '↩ Bajarilmagan deb belgilash' : '✅ Bajarildi deb belgilash'}
                        </button>
                        <button type="button" onclick="document.getElementById('agroTaskDetailModal').style.display='none'; window.closeAgroCalendarPopup(); if(typeof window.switchMainView==='function') window.switchMainView('fertilizers');" class="bac-btn-green">
                            <span>Agromarketdan mahsulot ko‘rish</span>
                            <i class="fa-solid fa-arrow-right"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;
        modal.style.display = 'flex';
    };

    // =========================================================================
    // 8. YANGI DALA QO'SHISH MODALI (O'SIMLIK + ISSIQXONA/OCHIQ DALA + SANA)
    // =========================================================================
    window.openAddFieldModal = function (_, preselectedCropId) {
        let modal = document.getElementById('addFarmerFieldModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'addFarmerFieldModal';
            modal.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(64, 32, 34,0.75);display:flex;align-items:center;justify-content:center;padding:16px;';
            modal.onclick = function (e) { if (e.target === modal) modal.style.display = 'none'; };
            document.body.appendChild(modal);
        }
        const targetCropId = preselectedCropId || calState.selectedCropId || 'kuzgi_bugdoy';
        const cropOpts = ALL_46_CROPS.map(c => `<option value="${c.id}" ${c.id === targetCropId ? 'selected' : ''}>${c.name}</option>`).join('');
        modal.innerHTML = `
            <div style="background:#fff;border-radius:24px;max-width:440px;width:100%;padding:22px;border:1px solid #EADFCD;box-shadow:0 20px 50px rgba(64, 32, 34,0.35);">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
                    <h3 style="font-size:17px;font-weight:900;margin:0;color:#402022;">🌱 Yangi dala qo‘shish</h3>
                    <button type="button" onclick="document.getElementById('addFarmerFieldModal').style.display='none'" style="border:none;background:#F6EFE3;width:32px;height:32px;border-radius:10px;cursor:pointer;font-weight:900;">✕</button>
                </div>
                <form onsubmit="window.submitFarmerFieldForm(event)" style="display:flex;flex-direction:column;gap:12px;font-size:12.5px;">
                    <div>
                        <label style="display:block;font-weight:800;color:#5A3E3F;margin-bottom:4px;">1. Yetishtirish muhitini tanlang</label>
                        <select id="fieldEnvInput" style="width:100%;padding:10px 12px;border-radius:12px;border:1.5px solid #EADFCD;background:#FBF7F0;font-weight:800;color:#402022;">
                            <option value="Ochiq dala">🌾 Ochiq dala</option>
                            <option value="Issiqxona">🏠 Issiqxona</option>
                        </select>
                    </div>
                    <div>
                        <label style="display:block;font-weight:800;color:#5A3E3F;margin-bottom:4px;">2. O‘simlik turini tanlang</label>
                        <select id="fieldCropInput" onchange="window.syncDefaultEnvOnCropSelect(this.value)" style="width:100%;padding:10px 12px;border-radius:12px;border:1px solid #EADFCD;font-weight:800;">${cropOpts}</select>
                    </div>
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                        <div>
                            <label style="display:block;font-weight:800;color:#5A3E3F;margin-bottom:4px;">3. Ekilgan sana</label>
                            <input type="date" id="fieldDateInput" value="${new Date().toISOString().slice(0, 10)}" required style="width:100%;padding:9px 10px;border-radius:12px;border:1px solid #EADFCD;font-weight:800;">
                        </div>
                        <div>
                            <label style="display:block;font-weight:800;color:#5A3E3F;margin-bottom:4px;">4. Maydon (gektar)</label>
                            <input type="number" id="fieldAreaInput" step="0.01" min="0.01" value="1" required placeholder="Masalan: 1.5" style="width:100%;padding:9px 10px;border-radius:12px;border:1px solid #EADFCD;font-weight:800;">
                        </div>
                    </div>
                    <button type="submit" class="bac-btn-green" style="width:100%;padding:12px;font-size:13.5px;margin-top:4px;">Saqlash va agro-rejani tuzish</button>
                </form>
            </div>
        `;
        modal.style.display = 'flex';
    };

    window.syncDefaultEnvOnCropSelect = function (cropId) {
        const crop = CROP_MAP[cropId];
        const envSel = document.getElementById('fieldEnvInput');
        if (crop && envSel && crop.defaultEnv) {
            envSel.value = crop.defaultEnv;
        }
    };

    window.submitFarmerFieldForm = function (e) {
        e.preventDefault();
        const env = document.getElementById('fieldEnvInput').value || 'Ochiq dala';
        const cropId = document.getElementById('fieldCropInput').value;
        const area = Number(document.getElementById('fieldAreaInput').value) || 1;
        const plantedDate = document.getElementById('fieldDateInput').value;
        const newId = 'fld_' + Date.now();
        calState.fields.push({
            id: newId,
            cropId,
            env,
            area,
            plantedDate,
            region: WeatherService.state.region,
            district: WeatherService.state.district
        });
        calState.activeFieldId = newId;
        calState.activeView = 'my_fields';
        saveCalendarStorage();
        document.getElementById('addFarmerFieldModal').style.display = 'none';
        renderAgroCalendarPopup();
    };

    window.updateActiveFieldParam = function (key, value) {
        const field = calState.fields.find(f => f.id === calState.activeFieldId);
        if (!field) return;
        field[key] = value;
        saveCalendarStorage();
        renderAgroCalendarPopup();
    };

    window.selectActiveFarmerField = function (id) {
        calState.activeFieldId = id;
        renderAgroCalendarPopup();
    };

    function rerenderAll() {
        WeatherService.arrangeHeaderLogoFirstThenWeather();
        renderAgroCalendarPopup();
    }

    window.switchAgroPopupView = function (v) { calState.activeView = v; renderAgroCalendarPopup(); };
    window.deleteFarmerField = function (id) { calState.fields = calState.fields.filter(f => f.id !== id); calState.activeFieldId = calState.fields[0]?.id || null; saveCalendarStorage(); renderAgroCalendarPopup(); };
    window.toggleAgroTaskDone = function (id) { const idx = calState.doneTaskIds.indexOf(id); if (idx >= 0) calState.doneTaskIds.splice(idx, 1); else calState.doneTaskIds.push(id); saveCalendarStorage(); renderAgroCalendarPopup(); };
    window.setAgroCalendarMonth = function (m) { calState.viewMonth = Number(m); renderAgroCalendarPopup(); };
    window.setAgroCalendarYear = function (y) { calState.viewYear = Number(y); renderAgroCalendarPopup(); };
    window.shiftAgroCalendarMonth = function (delta) {
        let m = calState.viewMonth + delta, y = calState.viewYear;
        if (m < 0) { m = 11; y--; }
        if (m > 11) { m = 0; y++; }
        calState.viewMonth = m;
        calState.viewYear = y;
        renderAgroCalendarPopup();
    };
    window.selectAgroCalendarDate = function (isoStr, day) {
        calState.selectedDateStr = isoStr;
        calState.selectedDayNum = day;
        if (WeatherService.state.days10.some(d => d.dateStr === isoStr)) {
            WeatherService.state.selectedForecastDateStr = isoStr;
        }
        rerenderAll();
    };
    window.selectForecastDay = function (isoStr) {
        const d = new Date(isoStr + 'T00:00:00');
        calState.selectedDateStr = isoStr;
        calState.viewYear = d.getFullYear();
        calState.viewMonth = d.getMonth();
        calState.selectedDayNum = d.getDate();
        WeatherService.state.selectedForecastDateStr = isoStr;
        rerenderAll();
    };
    window.resetForecastToLiveNow = function () {
        WeatherService.state.selectedForecastDateStr = null;
        rerenderAll();
    };

    function removeOldInlineSectionIfAny() {
        const oldSec = document.getElementById('bogbon-agro-calendar-section');
        if (oldSec) oldSec.remove();
    }

    async function initUnifiedSystem() {
        removeOldInlineSectionIfAny();
        loadCalendarStorage();
        WeatherService.init();
        await WeatherService.autoDetectLocationOnStartup();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initUnifiedSystem);
    else initUnifiedSystem();
})();
