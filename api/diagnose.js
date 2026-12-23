// api/diagnose.js — Bog'bon Agromarket AI Diagnostika (O'simlik, Sharoit, Maydon & Aniq Miqdor Hisobi)
import { AGRONOMIC_KB, getRelevantKnowledgeBase } from './knowledge-base.js';
import { createHash } from 'node:crypto';

const diagnoseRateWindows = globalThis.__bogbonDiagnoseRateWindows || new Map();
globalThis.__bogbonDiagnoseRateWindows = diagnoseRateWindows;

function consumeLocalDiagnoseRateLimit(req) {
  const now = Date.now();
  const windowMs = 5 * 60 * 1000;
  const forwarded = req.headers?.['x-vercel-forwarded-for'] || req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown';
  const key = String(forwarded).split(',')[0].trim().slice(0, 96) || 'unknown';
  const current = diagnoseRateWindows.get(key);
  if (!current || now - current.startedAt >= windowMs) {
    diagnoseRateWindows.set(key, { startedAt: now, count: 1 });
    if (diagnoseRateWindows.size > 5000) {
      for (const [oldKey, value] of diagnoseRateWindows) {
        if (now - value.startedAt >= windowMs) diagnoseRateWindows.delete(oldKey);
      }
      while (diagnoseRateWindows.size > 5000) {
        diagnoseRateWindows.delete(diagnoseRateWindows.keys().next().value);
      }
    }
    return 0;
  }
  if (current.count >= 5) return Math.ceil((windowMs - (now - current.startedAt)) / 1000);
  current.count += 1;
  return 0;
}

async function consumeDiagnoseRateLimit(req) {
  const forwarded = req.headers?.['x-vercel-forwarded-for'] || req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown';
  const ip = String(forwarded).split(',')[0].trim().slice(0, 96) || 'unknown';
  const rateKey = 'diagnose:' + createHash('sha256').update(ip).digest('hex');
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceRoleKey) {
    try {
      const response = await fetch(`${supabaseUrl}/rest/v1/rpc/consume_api_rate_limit`, {
        method: 'POST',
        headers: {
          apikey: serviceRoleKey,
          Authorization: 'Bearer ' + serviceRoleKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ p_rate_key: rateKey, p_limit: 5, p_window_seconds: 300 }),
      });
      if (response.ok) {
        const data = await response.json();
        const row = Array.isArray(data) ? data[0] : data;
        return row?.allowed ? 0 : Math.max(1, Number(row?.retry_after) || 300);
      }
    } catch (_) {}
  }

  return consumeLocalDiagnoseRateLimit(req);
}

function getWordRoots(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[‘’'`ʻ]/g, "'")
    .split(/[\s,.;:!?()/-]+/)
    .filter((w) => w.length >= 3)
    .map((w) => (w.length > 5 ? w.slice(0, 5) : w));
}

function findBestMatchInKB(searchText, kbItems) {
  if (!searchText || !Array.isArray(kbItems) || kbItems.length === 0) return null;

  const normalize = (str) =>
    String(str || '')
      .toLowerCase()
      .replace(/[‘’'`ʻ]/g, "'")
      .trim();

  const q = normalize(searchText);
  const roots = getWordRoots(q);
  if (roots.length === 0) return null;

  let bestItem = null;
  let bestScore = 0;

  for (const item of kbItems) {
    let score = 0;
    const itemName = normalize(item.nomi);
    const itemCrop = normalize(item.ekin);
    const itemSymptoms = normalize(item.belgilar);
    const itemCause = normalize(item.sabab);

    if (itemName && q.includes(itemName)) score += 10;

    const cropTokens = itemCrop.split(/[,/\s()-]+/).filter((w) => w.length >= 3);
    if (cropTokens.some((cw) => q.includes(cw) || (cw.length > 5 && q.includes(cw.slice(0, 5))))) {
      score += 5;
    }

    for (const root of roots) {
      if (itemName.includes(root)) score += 4;
      if (itemSymptoms.includes(root)) score += 2;
      if (itemCause.includes(root)) score += 1;
    }

    if (score > bestScore) {
      bestScore = score;
      bestItem = item;
    }
  }

  return bestScore >= 3 ? bestItem : null;
}

function isProductClinicallyCompatible(problemText, causesText, product) {
  const diag = `${problemText || ''} ${causesText || ''}`
    .toLowerCase()
    .replace(/[‘’'`ʻ]/g, "'");
  const pInfo = `${product.name || ''} ${product.group || ''} ${product.reason || ''} ${product.mechanism || ''} ${product.description || ''}`
    .toLowerCase()
    .replace(/[‘’'`ʻ]/g, "'");

  if (/tomchilatgich|tiqilish|kran|shlang|filtr|bosim|nasos/.test(diag)) {
    return false;
  }

  const isInsecticide = /insekt|akaritsid|shira|oqqanot|trips|kana|qurt|qo'ng'iz|zararkunanda|imidagold|abamektin|emamektin|aktara|konfidor|karate|bi-58/.test(pInfo);
  const isFungicide = /fungitsid|bakteritsid|zamburug'|chirish|un shudring|fitoftor|alternar|dog'lanish|mis|sulfat|mankotseb|ridomil|topaz|skor|kvadris|previ/.test(pInfo);
  const isHerbicide = /gerbitsid|begona o't|raundap|glifosat/.test(pInfo);
  const isFertilizerOrBio = /o'g'it|ugit|mineral|biostim|antistress|aminokislota|gumat|npk|mikroelement|oziqa|xloroz|karbamid|selitra|ammofos|fosfor|kaliy|azot|temir|magniy|kalsiy|bor|rux|isabion|megafol|radifarm|viva|kendal|master|kristalon|plantafol|agromaster|brexil|tekamin|amax|torf|grunt|tuproq|substrat|fertilizer/.test(pInfo);

  const hasPestDiagnosis = /zararkunanda|hasharot|shira|oqqanot|trips|kana|qurt|qo'ng'iz|kemiruvchi|so'ruvchi|bit|virus/.test(diag);
  const hasFungalDiagnosis = /zamburug'|bakteri|chirish|fitoftor|un shudring|soxta un|alternar|antraknoz|fuzarioz|dog'lanish|zang|parsha/.test(diag);
  const isAbioticCareStress = /noto'g'ri parvarish|yorug'lik|ortiqcha namlik|ortiqcha sug'orish|sug'orish|ozuqa yetishmas|xloroz|quyosh kuyish|harorat|stress/.test(diag);

  if (/agar o'simlikda|agar shira|ehtimoliy zararkunanda/.test(pInfo)) {
    return false;
  }

  if (isInsecticide && !hasPestDiagnosis) return false;
  if (isFungicide && !hasFungalDiagnosis) return false;
  if (isHerbicide && !/begona o't/.test(diag)) return false;

  if (isAbioticCareStress && !hasPestDiagnosis && !hasFungalDiagnosis) {
    return isFertilizerOrBio;
  }

  return true;
}

function normalizeAreaSqm(body) {
  const explicitSqm = parseFloat(body?.areaSqm);
  const rawVal = parseFloat(body?.areaValue);
  const rawUnit = String(body?.areaUnit || '').toLowerCase().trim();
  if (!Number.isFinite(rawVal) || rawVal <= 0) {
    return { areaSqm: null, areaValue: null, areaUnit: '' };
  }

  let areaSqm = null;
  let areaUnit = rawUnit;
  if (Number.isFinite(explicitSqm) && explicitSqm > 0) {
    areaSqm = explicitSqm;
  } else if (['m2', 'm?', 'sqm'].includes(rawUnit)) {
    areaSqm = rawVal;
    areaUnit = 'm2';
  } else if (rawUnit.includes('sot') || rawUnit === 'ar') {
    areaSqm = rawVal * 100;
  } else if (rawUnit.includes('ga') || rawUnit.includes('ha') || rawUnit.includes('gektar')) {
    areaSqm = rawVal * 10000;
    areaUnit = 'gektar';
  }

  return areaSqm > 0 ? { areaSqm, areaValue: rawVal, areaUnit } : { areaSqm: null, areaValue: null, areaUnit: '' };
}

function computeProductQuantityForArea(product, problemText, causesText, areaSqm, conditionType) {
  if (!(Number(areaSqm) > 0) || !conditionType) {
    return {
      calculated_amount: 'Maydon va sharoitni tanlang',
      water_volume: '',
      recommended_cart_qty: 1,
      dosage: 'Aniq sarf uchun maydon va yetishtirish sharoitini tanlang.',
    };
  }
  const safeSqm = Number(areaSqm);
  const cond = String(conditionType).toLowerCase();
  const pText = `${product.name || ''} ${product.group || ''} ${product.reason || ''} ${product.mechanism || ''} ${product.dosage || ''}`.toLowerCase();
  const diag = `${problemText || ''} ${causesText || ''}`.toLowerCase();

  let waterPer100m2 = cond === 'dala' ? 4 : cond === 'uy' ? 3 : 6;
  let basePer100m2 = 25;
  let unit = 'ml';

  if (/o'g'it|ugit|npk|selitra|karbamid|ammofos|kristalon|master|kg|kilo/.test(pText) || /ozuqa yetishmas|xloroz/.test(diag)) {
    unit = 'g';
    basePer100m2 = cond === 'dala' ? 350 : 250;
  } else if (/fungitsid|zamburug'|bakteritsid|chirish|un shudring|fitoftor|alternar/.test(pText) || /zamburug'|chirish|dog'lanish/.test(diag)) {
    unit = 'g';
    basePer100m2 = cond === 'issiqxona' ? 30 : 25;
  } else if (/insekt|hasharot|shira|oqqanot|trips|kana|qurt/.test(pText) || /zararkunanda|hasharot|oqqanot|shira/.test(diag)) {
    unit = 'ml';
    basePer100m2 = cond === 'issiqxona' ? 20 : 15;
  } else if (/biostim|antistress|aminokislota|gumat|megafol|isabion|radifarm/.test(pText)) {
    unit = 'ml';
    basePer100m2 = 30;
  }

  let amount = (safeSqm / 100) * basePer100m2;
  if (unit === 'ml' && amount >= 1000) {
    amount = Number((amount / 1000).toFixed(2));
    unit = 'l';
  } else if (unit === 'g' && amount >= 1000) {
    amount = Number((amount / 1000).toFixed(2));
    unit = 'kg';
  } else {
    amount = amount < 10 ? Number(amount.toFixed(1)) : Math.round(amount);
  }

  const waterLiters = Math.max(0.5, (safeSqm / 100) * waterPer100m2);
  const waterFormatted = `${waterLiters < 10 ? waterLiters.toFixed(1) : Math.round(waterLiters)} l suv`;
  const calculatedAmount = `${amount.toLocaleString('uz-UZ')} ${unit}`;
  const cartQty = Math.max(1, Math.ceil(safeSqm / 250));

  return {
    calculated_amount: calculatedAmount,
    water_volume: waterFormatted,
    recommended_cart_qty: cartQty,
    dosage: `${calculatedAmount} (${waterFormatted} ishchi eritmaga, ${safeSqm.toLocaleString('uz-UZ')} m² maydon uchun)`,
  };
}

function findFallbackBioOrFertilizer(catalogItems, areaSqm, conditionType) {
  if (!Array.isArray(catalogItems) || catalogItems.length === 0) return [];

  const bioRegex = /biostim|antistress|aminokislota|gumat|isabion|megafol|radifarm|viva|kendal|npk|master|kristalon|plantafol|mikroelement|o'g'it|ugit|mineral|torf|grunt/i;

  const matches = catalogItems.filter((item) => {
    const text = `${item.name || ''} ${item.group || ''} ${item.category || ''} ${item.comp || ''} ${item.description || ''}`;
    return bioRegex.test(text);
  });

  return matches.slice(0, 4).map((item) => {
    const base = {
      name: item.name,
      group: item.group || item.category || 'O‘g‘it / Biostimulyator',
      reason: 'O‘simlikni stressdan chiqarish, ildiz va barg oziqlanishini tiklash hamda o‘sishni barqarorlashtirish uchun',
      mechanism: item.comp
        ? `Tarkibidagi faol moddalar (${item.comp}) o‘simlik to‘qimalariga singib, moddalar almashinuvini faollashtiradi va hujayra stressini kamaytiradi`
        : 'O‘simlik hujayralarida moddalar almashinuvini rag‘batlantiradi, ildiz o‘sishini tezlashtiradi va noqulay sharoitga chidamliligini oshiradi',
    };
    const qtyMeta = computeProductQuantityForArea(base, 'stress / ozuqa', '', areaSqm, conditionType);
    return { ...base, ...qtyMeta };
  });
}

function parseBase64Item(rawItem, defaultMime = 'image/jpeg') {
  const rawStr = typeof rawItem === 'string' ? rawItem : (rawItem?.dataUrl || rawItem?.base64 || '');
  let mime = (typeof rawItem === 'object' && rawItem?.mimeType) ? rawItem.mimeType : defaultMime;
  let base64 = rawStr;

  if (rawStr.startsWith('data:')) {
    const match = rawStr.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.*)$/);
    if (match) {
      mime = match[1];
      base64 = match[2];
    } else {
      base64 = rawStr.split(',')[1] || rawStr;
    }
  }
  return { mime, base64 };
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// 1. Asosiy AI: Google Gemini (1–4 ta rasmni birga tahlil qiladi)
async function tryGeminiVision(apiKey, promptText, parsedImages, errors) {
  if (!apiKey || !parsedImages.length) return null;
  const models = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'];

  const parts = [
    { text: promptText },
    ...parsedImages.map((img) => ({
      inline_data: { mime_type: img.mime, data: img.base64 },
    })),
  ];

  for (const model of models) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const response = await fetchWithTimeout(
        url,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: { temperature: 0.2 },
          }),
        },
        15000
      );

      const data = await response.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;

      if (response.ok && rawText) {
        const jsonMatch = rawText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          return { parsed: JSON.parse(jsonMatch[0]), provider: 'Gemini AI' };
        }
      } else {
        errors.push(`${model}: ${data?.error?.message || `HTTP ${response.status}`}`);
      }
    } catch (e) {
      errors.push(`${model}: ${e.name === 'AbortError' ? 'Vaqt tugadi' : e.message}`);
    }
  }
  return null;
}

// 2. Bepul zaxira AI: OpenRouter (1–4 ta rasmni birga tahlil qiladi)
async function tryOpenRouterVision(apiKey, promptText, parsedImages, errors) {
  if (!apiKey || !parsedImages.length) return null;
  const models = [
    'openrouter/free',
    'nvidia/nemotron-3.5-super-vl:free',
  ];

  const content = [
    { type: 'text', text: promptText },
    ...parsedImages.map((img) => ({
      type: 'image_url',
      image_url: { url: `data:${img.mime};base64,${img.base64}` },
    })),
  ];

  for (const model of models) {
    try {
      const response = await fetchWithTimeout(
        'https://openrouter.ai/api/v1/chat/completions',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model,
            temperature: 0.2,
            max_tokens: 2200,
            messages: [{ role: 'user', content }],
          }),
        },
        18000
      );

      const data = await response.json();
      const rawText = data?.choices?.[0]?.message?.content;

      if (response.ok && rawText) {
        const jsonMatch = rawText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          return { parsed: JSON.parse(jsonMatch[0]), provider: 'OpenRouter AI' };
        }
      } else {
        errors.push(`${model}: ${data?.error?.message || `HTTP ${response.status}`}`);
      }
    } catch (e) {
      errors.push(`${model}: ${e.message}`);
    }
  }
  return null;
}

// 3. Zaxira AI: Anthropic Claude (1–4 ta rasmni birga tahlil qiladi)
async function tryClaudeVision(apiKey, promptText, parsedImages, errors) {
  if (!apiKey || !parsedImages.length) return null;
  const validClaudeMimes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

  const content = [
    ...parsedImages.map((img) => ({
      type: 'image',
      source: {
        type: 'base64',
        media_type: validClaudeMimes.includes(img.mime) ? img.mime : 'image/jpeg',
        data: img.base64,
      },
    })),
    { type: 'text', text: promptText },
  ];

  try {
    const response = await fetchWithTimeout(
      'https://api.anthropic.com/v1/messages',
      {
        method: 'POST',
        headers: {
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: 'claude-haiku-4-5-20251001',
          max_tokens: 1800,
          temperature: 0.2,
          messages: [{ role: 'user', content }],
        }),
      },
      10000
    );

    const data = await response.json();
    const rawText = data?.content?.[0]?.text;

    if (response.ok && rawText) {
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return { parsed: JSON.parse(jsonMatch[0]), provider: 'Claude AI' };
      }
    } else {
      errors.push(`Claude: ${data?.error?.message || `HTTP ${response.status}`}`);
    }
  } catch (e) {
    errors.push(`Claude: ${e.message}`);
  }
  return null;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = req.body || {};
    const BOT_TOKEN = String(process.env.TELEGRAM_BOT_TOKEN || process.env.TG_BOT_TOKEN || '').trim();
    let ADMIN_ID = String(
      process.env.TELEGRAM_CHAT_ID || process.env.TELEGRAM_ADMIN_ID || process.env.TG_CHAT_ID || process.env.TELEGRAM_ADMIN_CHAT_ID || ''
    ).split(/[,;\s]+/)[0].trim();
    if (BOT_TOKEN && !ADMIN_ID) {
      const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
      const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (supabaseUrl && serviceRoleKey) {
        try {
          const settingsRes = await fetch(`${supabaseUrl}/rest/v1/system_settings?id=eq.1&select=telegram_chat_id&limit=1`, {
            headers: { apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}` },
          });
          if (settingsRes.ok) {
            const settingsRows = await settingsRes.json().catch(() => []);
            ADMIN_ID = String(settingsRows?.[0]?.telegram_chat_id || '').split(/[,;\s]+/)[0].trim();
          }
        } catch (_) {}
      }
    }
    if (body?.action === 'order_smeta' && body?.telegramOrderMessage) {
      const retryAfter = await consumeDiagnoseRateLimit(req);
      if (retryAfter > 0) {
        res.setHeader?.('Retry-After', String(retryAfter));
        return res.status(429).json({ error: 'Juda ko‘p so‘rov yuborildi. Biroz kutib qayta urinib ko‘ring.' });
      }

      const clientName = String(body.clientName || '').trim().slice(0, 120);
      const clientPhone = String(body.clientPhone || '').trim().slice(0, 40);
      if (clientName.length < 2 || clientPhone.replace(/\D/g, '').length < 9) {
        return res.status(400).json({ ok: false, error: 'Ism va to‘g‘ri telefon raqami kerak.' });
      }
      if (!BOT_TOKEN || !ADMIN_ID) {
        return res.status(503).json({ ok: false, error: 'Telegram bot sozlamalari topilmadi.' });
      }

      const message = String(body.telegramOrderMessage)
        .replace(/<[^>]*>/g, '')
        .slice(0, 3900);
      const tgResponse = await fetchWithTimeout(
          `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: ADMIN_ID,
              text: message,
            }),
          },
          3500
        );
      const tgData = await tgResponse.json().catch(() => ({}));
      if (!tgResponse.ok || !tgData?.ok) {
        return res.status(502).json({ ok: false, error: tgData?.description || 'Telegramga yuborib bo‘lmadi.' });
      }
      return res.status(200).json({ ok: true, sent: true });
    }
    const {
      images = [],
      imageBase64,
      mimeType = 'image/jpeg',
      notes = '',
      plantName = '',
      condition = '',
      conditionLabel = '',
      clientName = '',
      clientPhone = '',
      catalogItems = [],
    } = body;

    const cleanName = String(clientName || '').trim();
    const cleanPhone = String(clientPhone || '').trim();
    const phoneDigits = cleanPhone.replace(/[^0-9]/g, '');
    const cleanPlantName = String(plantName || '').trim();
    const cleanConditionType = ['issiqxona', 'dala', 'uy'].includes(String(condition || '').toLowerCase())
      ? String(condition).toLowerCase()
      : '';
    const cleanConditionLabel = String(conditionLabel || '').trim() || (
      cleanConditionType === 'dala' ? 'Dala (ochiq maydon)' :
      cleanConditionType === 'uy' ? 'Uy / Tomorqa' :
      cleanConditionType === 'issiqxona' ? 'Issiqxona' : 'Ko‘rsatilmagan'
    );
    const { areaSqm, areaValue, areaUnit } = normalizeAreaSqm(body);
    const hasQuantityContext = Boolean(cleanConditionType && Number(areaSqm) > 0);
    const areaDescription = hasQuantityContext
      ? `${areaValue} ${areaUnit} (${areaSqm} m2)`
      : 'Ko‘rsatilmagan';
    const quantityInstruction = hasQuantityContext
      ? `Maydon va sharoit ma’lum: dozani faqat ${areaDescription}, ${cleanConditionLabel} uchun hisobla.`
      : 'Maydon yoki sharoit tanlanmagan: preparat miqdori, ishchi eritma va qop sonini taxmin qilma; miqdor ko‘rsatilmasligini yoz.';

    if (cleanName.length < 2) {
      return res.status(400).json({ error: 'Iltimos, tahlil uchun ismingizni kiriting!' });
    }

    if (phoneDigits.length < 9) {
      return res.status(400).json({ error: 'Iltimos, to‘g‘ri telefon raqamingizni kiriting!' });
    }

    let parsedImages = [];
    if (Array.isArray(images) && images.length > 0) {
      parsedImages = images
        .slice(0, 4)
        .map((item) => parseBase64Item(item, mimeType))
        .filter((x) => x.base64 && x.base64.length > 20);
    } else if (imageBase64) {
      const single = parseBase64Item(imageBase64, mimeType);
      if (single.base64 && single.base64.length > 20) {
        parsedImages = [single];
      }
    }

    if (parsedImages.length === 0) {
      return res.status(400).json({ error: 'Kamida 1 ta rasm yuboring' });
    }
    const GEMINI_API_KEY =
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_API_KEY ||
      process.env.GEMINI_KEY;
    const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
    const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY;

    const searchContextText = [cleanPlantName, cleanConditionLabel, notes].filter(Boolean).join(' ');
    const relevantKB = getRelevantKnowledgeBase(searchContextText);
    const directKbMatch = findBestMatchInKB(searchContextText, relevantKB.length ? relevantKB : AGRONOMIC_KB);

    const kbCompactList = AGRONOMIC_KB.map(
      (item) => `#${item.id}|${item.ekin}|${item.nomi}`
    ).join('\n');

    let storeProductsList = '';
    if (Array.isArray(catalogItems) && catalogItems.length > 0) {
      storeProductsList = catalogItems
        .slice(0, 350)
        .map(
          (p) =>
            `• "${p.name}" | Guruh: ${p.group || p.category || 'Agropreparat'}${p.comp ? ` | Tarkibi: ${p.comp}` : ''}${p.dosage ? ` | Me'yor: ${p.dosage}` : ''}${p.description ? ` | Tavsif: ${p.description.slice(0, 80)}` : ''}`
        )
        .join('\n');
    }

    const promptText = `Sen "Bog'bon Agromarket" (Jomboy, Samarqand) bosh agronomi va fitopatologisan. Mijoz (${cleanName}) jami ${parsedImages.length} ta rasm yukladi.
Mijoz kiritgan ma'lumotlar:
- O'simlik nomi: ${cleanPlantName || 'Rasmdan aniqlansin'}
- Yetishtirish sharoiti: ${cleanConditionType ? cleanConditionLabel : 'Tanlanmagan'}
- Maydon o'lchami: ${hasQuantityContext ? areaDescription : 'Tanlanmagan'}
- Izoh: ${notes || 'Yo‘q'}

Barcha yuklangan rasmlarni va foydalanuvchi kiritgan o'simlik nomi hamda izohni tahlil qilib kompleks tashxis qo‘y. Sharoit va maydon faqat foydalanuvchi tanlagan bo‘lsa hisobga olinsin.

ENG MUHIM FILTR (O‘SIMLIK EMAS / BUYUM RASMI):
- Agar rasmlarda tirik o‘simlik, barg, poya, ildiz, urug‘ yoki meva BO‘LMASA (masalan: sug‘orish krani, shlang, truba, qadoq, texnika, odam yoki boshqa buyum bo‘lsa):
  "is_plant": false, "matched_kb_id": null, "products": [] deb qaytar! Uni bazadagi sug‘orish yoki texnik muammolarga ulama!

TIL VA MAYDON HISOBI QOIDALARI:
- Barcha matnlarni FAQAT sof, tushunarli adabiy o‘zbek tilida yoz (faqat o‘simlik va qo‘zg‘atuvchining ilmiy lotincha nomi qavsda bo‘lsin).
- ${quantityInstruction}
- Maydon yoki sharoit tanlanmagan bo‘lsa "calculated_amount", "water_volume" va "dosage" qiymatlarini bo‘sh qoldir. Hech qanday miqdor, suv hajmi yoki qop sonini taxmin qilma.
- "mechanism" maydoniga preparat qanday ta'sir qilishini aniq tushuntir.
- "treatment" maydoniga HECH QACHON "Omborda bunday mahsulot mavjud emas" deb yozma — sharoit tanlangan bo‘lsa shu sharoitga mos, aks holda umumiy agrotexnik davolash va parvarish rejasini yoz.
- Ombordagi ("OMBOR") ro‘yxatdan aniqlangan muammoga eng mos **3 tadan 5 tagacha** preparat yoki o‘g‘itni tanla.

FAQAT sof JSON qaytar:
{
  "is_plant": true,
  "matched_kb_id": null,
  "confidence": "Yuqori",
  "crop": "${cleanPlantName || 'O‘simlik nomi (Lotincha)'}",
  "visual_symptoms": "Barcha rasmlarda ko‘ringan klinik belgilar",
  "problem": "Muammo nomi",
  "causes": "Sabablari va belgilari",
  "treatment": "Oldini olish va davolash rejasi",
  "products": [
    {
      "name": "Ombordagi aniq mahsulot nomi",
      "group": "Guruhi",
      "reason": "Nima uchun tavsiya etilgani",
      "mechanism": "Qanday ta'sir qilishi",
      "calculated_amount": "${hasQuantityContext ? 'Hisoblangan miqdor' : ''}",
      "water_volume": "${hasQuantityContext ? 'Hisoblangan suv hajmi' : ''}",
      "dosage": "${hasQuantityContext ? `${areaDescription} maydon uchun sarf me'yori` : ''}"
    }
  ]
}

BAZA (199 TA MUAMMO):
${kbCompactList}

OMBOR:
${storeProductsList || 'Bo‘sh'}`;

    const errors = [];
    let aiResponse = await tryGeminiVision(GEMINI_API_KEY, promptText, parsedImages, errors);
    if (!aiResponse) {
      aiResponse = await tryOpenRouterVision(OPENROUTER_API_KEY, promptText, parsedImages, errors);
    }
    if (!aiResponse) {
      aiResponse = await tryClaudeVision(ANTHROPIC_API_KEY, promptText, parsedImages, errors);
    }

    let parsedResult = aiResponse ? aiResponse.parsed : null;
    const activeProvider = aiResponse ? aiResponse.provider : '';

    if (parsedResult && parsedResult.is_plant === false) {
      return res.status(200).json({
        source: `${activeProvider} Tekshiruv`,
        confidence: 'O‘simlik aniqlanmadi',
        crop: cleanPlantName || 'O‘simlik emas (jihoz / buyum)',
        condition: cleanConditionLabel,
        areaSqm,
        problem: 'Rasmda o‘simlik yoki ekin tasviri topilmadi',
        causes: `**Rasmda aniqlangan holat:** ${parsedResult.visual_symptoms || 'Yuklangan rasmda o‘simlik emas, balki texnik jihoz yoki boshqa buyum tasvirlangan.'}`,
        treatment: 'Aniq diagnostika olish uchun kasallangan o‘simlikning bargi, poyasi, mevasi yoki ildiz qismini yaqindan suratga olib yuklang.',
        products: [],
      });
    }

    if (parsedResult) {
      if (cleanPlantName) {
        parsedResult.crop = cleanPlantName;
      }
      const imgCountTag = parsedImages.length > 1 ? ` (${parsedImages.length} rasm)` : '';
      if (parsedResult.matched_kb_id) {
        const kbItem = AGRONOMIC_KB.find((x) => Number(x.id) === Number(parsedResult.matched_kb_id));
        if (kbItem) {
          if (!cleanPlantName) parsedResult.crop = kbItem.ekin;
          parsedResult.source = `Bog‘bon 199+ Agro-Baza (#${kbItem.id}) • ${activeProvider}${imgCountTag}`;
          parsedResult.causes =
            `**Rasmda aniqlangan belgilar:** ${parsedResult.visual_symptoms || kbItem.belgilar}\n` +
            `**Qo‘zg‘atuvchi:** *${kbItem.sabab}*\n` +
            `**Tavsif:** ${kbItem.tavsif}`;
          parsedResult.treatment =
            `**Oldini olish:** ${kbItem.oldini_olish}\n` +
            `**Kurash choralari:** ${kbItem.kurash}` +
            (kbItem.izoh ? `\n**Eslatma:** ${kbItem.izoh}` : '');
        } else {
          parsedResult.source = `${activeProvider} Mustaqil Tahlil${imgCountTag}`;
        }
      } else {
        parsedResult.source = `${activeProvider} Mustaqil Tahlil${imgCountTag}`;
        if (parsedResult.visual_symptoms) {
          parsedResult.causes = `**Rasmda aniqlangan belgilar:** ${parsedResult.visual_symptoms}\n${parsedResult.causes || ''}`;
        }
      }
    }

    if (!parsedResult) {
      if (directKbMatch) {
        parsedResult = {
          source: `Bog‘bon 199+ Agro-Baza (#${directKbMatch.id})`,
          confidence: 'Baza protokoli',
          crop: cleanPlantName || directKbMatch.ekin,
          problem: `${directKbMatch.nomi} (${directKbMatch.turi})`,
          causes:
            `**Qo‘zg‘atuvchi / Sabab:** *${directKbMatch.sabab}*\n` +
            `**Tavsif:** ${directKbMatch.tavsif}\n` +
            `**Klinik belgilari:** ${directKbMatch.belgilar}`,
          treatment:
            `**Oldini olish:** ${directKbMatch.oldini_olish}\n` +
            `**Kurash choralari:** ${directKbMatch.kurash}`,
          products: [],
        };
      } else {
        parsedResult = {
          source: 'Bog‘bon 199+ Agro-Baza + Agronom',
          confidence: 'Tashxis aniqlanmadi',
          crop: cleanPlantName || (notes ? notes.slice(0, 40) : 'Aniqlanmoqda'),
          problem: 'Rasmni hozir tahlil qilib bo‘lmadi',
          causes: 'AI tahlil xizmati hozir javob bermadi. Bir ozdan so‘ng qayta urinib ko‘ring.',
          treatment: 'Aniq xulosa olinmagani uchun o‘simlikka dori yoki o‘g‘it tavsiya qilinmadi. Muammo davom etsa agronomga murojaat qiling: **+998 93 889 88 08**.',
          products: [],
        };
      }
    }

    let productsArr = Array.isArray(parsedResult.products) ? parsedResult.products : [];
    if (Array.isArray(catalogItems) && catalogItems.length > 0) {
      const validNames = catalogItems.map((c) => c.name.toLowerCase().trim());
      productsArr = productsArr
        .slice(0, 5)
        .filter((p) => {
          const pName = (p.name || '').toLowerCase().trim();
          const existsInStore = validNames.some((v) => v.includes(pName) || pName.includes(v));
          if (!existsInStore) return false;
          return isProductClinicallyCompatible(parsedResult.problem, parsedResult.causes, p);
        })
        .map((p) => {
          const matchedCatalog = catalogItems.find(
            (c) =>
              c.name.toLowerCase().includes((p.name || '').toLowerCase().trim()) ||
              (p.name || '').toLowerCase().trim().includes(c.name.toLowerCase())
          );
          const enriched = {
            ...p,
            group: p.group || matchedCatalog?.group || 'Agropreparat',
            mechanism:
              p.mechanism ||
              (matchedCatalog?.comp
                ? `${matchedCatalog.comp} faol moddasi orqali o‘simlikdagi muammoga ta’sir ko‘rsatadi`
                : 'O‘simlik to‘qimalariga singib, muammoni bartaraf etishga yordam beradi'),
          };
          const qtyCalc = hasQuantityContext
            ? computeProductQuantityForArea(enriched, parsedResult.problem, parsedResult.causes, areaSqm, cleanConditionType)
            : {
                calculated_amount: 'Maydon va sharoitni tanlang',
                water_volume: '',
                recommended_cart_qty: 1,
                dosage: 'Aniq sarf uchun maydon va yetishtirish sharoitini tanlang.',
              };
          return {
            ...enriched,
            calculated_amount: hasQuantityContext ? (p.calculated_amount || qtyCalc.calculated_amount) : qtyCalc.calculated_amount,
            water_volume: hasQuantityContext ? (p.water_volume || qtyCalc.water_volume) : '',
            recommended_cart_qty: hasQuantityContext ? (p.recommended_cart_qty || qtyCalc.recommended_cart_qty) : 1,
            dosage: hasQuantityContext && p.dosage && p.dosage.includes('m²') ? p.dosage : qtyCalc.dosage,
          };
        });

      const diagCombined = `${parsedResult.problem || ''} ${parsedResult.causes || ''}`
        .toLowerCase()
        .replace(/[‘’'`ʻ]/g, "'");
      const isIrrigationHardware = /tomchilatgich|tiqilish|kran|shlang|filtr|bosim|nasos/.test(diagCombined);
      const isCareOrNutrientStress =
        !isIrrigationHardware &&
        /noto'g'ri parvarish|yorug'lik|ortiqcha namlik|ortiqcha sug'orish|ozuqa yetishmas|xloroz|stress/.test(diagCombined);

      if (hasQuantityContext && productsArr.length === 0 && isCareOrNutrientStress) {
        productsArr = findFallbackBioOrFertilizer(catalogItems, areaSqm, condition);
      }
    }

    if (!hasQuantityContext) {
      productsArr = productsArr.map((product) => ({
        ...product,
        calculated_amount: 'Maydon va sharoitni tanlang',
        water_volume: '',
        recommended_cart_qty: 1,
        dosage: 'Aniq sarf uchun maydon va yetishtirish sharoitini tanlang.',
      }));
    }

    const telegramNotification = { sent: false, photosSent: 0, error: '' };
    const hasUsableDiagnosis = Boolean(aiResponse || directKbMatch);
    if (!hasUsableDiagnosis) {
      console.error('[AI Agronom] Barcha tahlil provayderlari xato berdi:', errors.join(' | '));
      telegramNotification.error = 'Tashxis aniqlanmagani uchun xulosa yuborilmadi.';
    } else if (!BOT_TOKEN || !ADMIN_ID) {
      telegramNotification.error = 'Telegram bot muhiti sozlanmagan.';
    } else {
      const productsReport = productsArr.length
        ? productsArr.map((p, i) =>
            (i + 1) + '. <b>' + escapeHtml(p.name) + '</b> (' + escapeHtml(p.group || 'Preparat') + ')\n' +
            '   • Kerakli miqdor: <b>' + escapeHtml(p.calculated_amount || '-') + '</b> (' + escapeHtml(p.water_volume || '-') + ')\n' +
            '   • Nima uchun: ' + escapeHtml(p.reason || '-') + '\n' +
            '   • Qo‘llash me’yori: ' + escapeHtml(p.dosage || '-')
          ).join('\n')
        : 'Agrotexnik parvarish tavsiya etildi.';
      const fullReport = [
        '📋 <b>AI AGRONOM XULOSASI</b>',
        '👤 <b>Mijoz:</b> ' + escapeHtml(cleanName) + ' (' + escapeHtml(cleanPhone) + ')',
        '🌿 <b>O‘simlik:</b> ' + escapeHtml(parsedResult.crop),
        '🏡 <b>Sharoit:</b> ' + escapeHtml(cleanConditionLabel),
        '📐 <b>Maydon:</b> ' + escapeHtml(hasQuantityContext ? areaDescription : 'Tanlanmagan'),
        notes ? '📝 <b>Izoh:</b> ' + escapeHtml(notes) : '',
        '🔎 <b>Tashxis:</b> ' + escapeHtml(parsedResult.problem),
        '📊 <b>Ishonchlilik:</b> ' + escapeHtml(parsedResult.confidence),
        '',
        '⚠️ <b>Sabablari va belgilari:</b>',
        formatForTelegramHtml(parsedResult.causes),
        '',
        '💊 <b>Davolash rejasi:</b>',
        formatForTelegramHtml(parsedResult.treatment),
        '',
        '📦 <b>Tavsiya etilgan vositalar:</b>',
        productsReport
      ].filter(function (line) { return line !== ''; }).join('\n');

      try {
        const reportChunks = splitTelegramText(telegramPlainText(fullReport));
        for (let i = 0; i < reportChunks.length; i += 1) {
          const messageRes = await fetchWithTimeout(
            'https://api.telegram.org/bot' + BOT_TOKEN + '/sendMessage',
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ chat_id: ADMIN_ID, text: reportChunks[i] }),
            },
            9000
          );
          const messageData = await messageRes.json().catch(function () { return {}; });
          if (!messageRes.ok || !messageData.ok) {
            throw new Error(messageData.description || ('Telegram HTTP ' + messageRes.status));
          }
        }
        telegramNotification.sent = true;
      } catch (error) {
        telegramNotification.error = String(error && error.message || 'Telegram xabarini yuborib bo‘lmadi.');
      }

      if (telegramNotification.sent && parsedImages.length) {
        const photoResults = await Promise.all(parsedImages.map(async function (imgObj, idx) {
          try {
            const imgBlob = new Blob([Buffer.from(imgObj.base64, 'base64')], { type: imgObj.mime });
            const formData = new FormData();
            formData.append('chat_id', ADMIN_ID);
            formData.append('photo', imgBlob, 'plant-scan-' + (idx + 1) + '.jpg');
            const photoRes = await fetchWithTimeout(
              'https://api.telegram.org/bot' + BOT_TOKEN + '/sendPhoto',
              { method: 'POST', body: formData },
              6500
            );
            const photoData = await photoRes.json().catch(function () { return {}; });
            return photoRes.ok && Boolean(photoData.ok);
          } catch (_) {
            return false;
          }
        }));
        telegramNotification.photosSent = photoResults.filter(Boolean).length;
      }
    }
    return res.status(200).json({
      aiAvailable: hasUsableDiagnosis,
      source: parsedResult.source || 'Bog‘bon AI Kompleks Diagnostika',
      confidence: parsedResult.confidence || 'Yuqori',
      crop: parsedResult.crop,
      condition: cleanConditionLabel,
      areaValue,
      areaUnit,
      areaSqm,
      telegramNotification,
      problem: parsedResult.problem,
      causes: parsedResult.causes,
      treatment: parsedResult.treatment,
      products: productsArr,
    });
  } catch (error) {
    return res.status(200).json({
      source: 'Bog‘bon Tizim Xabarnomasi',
      confidence: 'Tekshiruv',
      crop: 'Aniqlanmoqda',
      problem: 'Serverda ichki xatolik yuz berdi',
      causes: `**Xato tafsiloti:** ${error.message}`,
      treatment: 'Agronom bilan bog‘laning: **+998 93 889 88 08**.',
      products: [],
    });
  }
}

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatForTelegramHtml(text) {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/\*(.+?)\*/g, '<i>$1</i>');
}

function splitTelegramText(text, maxLength = 3800) {
  const chunks = [];
  let remaining = String(text || '').trim();
  while (remaining.length > maxLength) {
    let splitAt = remaining.lastIndexOf('\n', maxLength);
    if (splitAt < Math.floor(maxLength * 0.6)) splitAt = maxLength;
    chunks.push(remaining.slice(0, splitAt).trim());
    remaining = remaining.slice(splitAt).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

function telegramPlainText(html) {
  return String(html || '')
    .replace(/<br\s*\/?\s*>/gi, '\n')
    .replace(/<\/(?:b|i|u|s|code|pre)>/gi, '')
    .replace(/<(?:b|i|u|s|code|pre)(?:\s[^>]*)?>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}
