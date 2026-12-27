// Traduction automatique du site dans la langue du visiteur.
//
// Le site est rédigé en français. Les textes affichés sont envoyés par lots,
// traduits une seule fois par l'IA (OpenAI), puis gardés en base : les visiteurs
// suivants les reçoivent aussitôt. Variable : OPENAI_API_KEY (et, en option,
// OPENAI_TRANSLATE_MODEL). Sans clé, le site reste en français.

const crypto = require('crypto');

const SOURCE = 'fr';
const BATCH = 40; // textes par appel à l'IA

// Noms des langues les plus courantes, pour guider l'IA (les autres codes passent tels quels)
const LANGUAGE_NAMES = {
  en: 'English',
  es: 'Spanish (Español)',
  de: 'German (Deutsch)',
  it: 'Italian (Italiano)',
  pt: 'Portuguese (Português)',
  nl: 'Dutch (Nederlands)',
  ar: 'Arabic (العربية)',
  zh: 'Simplified Chinese (简体中文)',
  ja: 'Japanese (日本語)',
  ko: 'Korean (한국어)',
  ru: 'Russian (Русский)',
  uk: 'Ukrainian (Українська)',
  pl: 'Polish (Polski)',
  tr: 'Turkish (Türkçe)',
  ro: 'Romanian (Română)',
  sv: 'Swedish (Svenska)',
  da: 'Danish (Dansk)',
  no: 'Norwegian (Norsk)',
  nb: 'Norwegian Bokmål (Norsk bokmål)',
  fi: 'Finnish (Suomi)',
  cs: 'Czech (Čeština)',
  el: 'Greek (Ελληνικά)',
  he: 'Hebrew (עברית)',
  hi: 'Hindi (हिन्दी)',
  vi: 'Vietnamese (Tiếng Việt)',
  id: 'Indonesian (Bahasa Indonesia)',
};

const hashOf = (lang, text) =>
  crypto.createHash('sha256').update(`${lang}\n${text}`).digest('hex');

function normalizeLang(code) {
  const m = /^([a-z]{2,3})(?:[-_][a-z0-9]{2,8})?$/i.exec(String(code || ''));
  return m ? m[1].toLowerCase() : null;
}

// Appel à OpenAI : renvoie les traductions dans le même ordre que les textes
function createOpenAITranslator({
  apiKey,
  model = 'gpt-4.1-mini',
  fetchImpl = globalThis.fetch,
}) {
  return async function translate(lang, texts) {
    const language = LANGUAGE_NAMES[lang] || `the language with code "${lang}"`;
    const res = await fetchImpl('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              `You translate the user interface of NUMEWEB, a French SaaS platform of AI collaborators ` +
              `for businesses (marketing, communication, sales, AI website builder, French e-invoicing reform 2026). ` +
              `Translate each French string into ${language}, in a natural, professional tone suited to a web app. ` +
              `Rules: keep "NUMEWEB", product names, people's first names, emojis, numbers, amounts, dates, ` +
              `e-mail addresses, URLs and punctuation such as "→", "·", "✓" unchanged; keep leading/trailing spaces; ` +
              `keep French legal or administrative terms that have no equivalent (SIREN, SIRET, TVA, RCS, Factur-X) ` +
              `and add nothing else. The strings come in page order: a sentence is sometimes split into several strings by ` +
              `formatting (bold, links, line breaks); translate such fragments so they read naturally when put back together in order. ` +
              `Answer with JSON {"t": [...]} holding exactly one translation per input, in order.`,
          },
          { role: 'user', content: JSON.stringify({ t: texts }) },
        ],
      }),
    });
    if (!res.ok) {
      const detail = await res.json().catch(() => ({}));
      throw new Error(
        `OpenAI ${res.status} : ${detail?.error?.code || ''} ${detail?.error?.message || ''}`
          .replace(/sk-[A-Za-z0-9_*-]+/g, 'sk-…')
          .trim(),
      );
    }
    const data = await res.json();
    const out = JSON.parse(data.choices?.[0]?.message?.content || '{}').t;
    if (!Array.isArray(out) || out.length !== texts.length) {
      throw new Error('OpenAI : réponse incomplète');
    }
    return out.map((t, i) =>
      typeof t === 'string' && t.trim() ? t : texts[i],
    );
  };
}

function translatorFromEnv() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  return createOpenAITranslator({
    apiKey,
    model: process.env.OPENAI_TRANSLATE_MODEL || 'gpt-4.1-mini',
  });
}

function createTranslationService({ getPool, translator }) {
  const enabled = Boolean(translator);
  const pending = new Map(); // traductions en cours, partagées entre requêtes simultanées

  async function lookup(lang, texts) {
    const hashes = texts.map((t) => hashOf(lang, t));
    const r = await getPool().query(
      'select hash, target from translations where lang = $1 and hash = any($2)',
      [lang, hashes],
    );
    const byHash = new Map(r.rows.map((row) => [row.hash.trim(), row.target]));
    const found = {};
    texts.forEach((t, i) => {
      if (byHash.has(hashes[i])) found[t] = byHash.get(hashes[i]);
    });
    return found;
  }

  async function translateMissing(lang, texts) {
    const out = {};
    for (let i = 0; i < texts.length; i += BATCH) {
      const chunk = texts.slice(i, i + BATCH);
      const key = `${lang}\n${chunk.join('\u0000')}`;
      if (!pending.has(key)) {
        pending.set(
          key,
          translator(lang, chunk).finally(() => pending.delete(key)),
        );
      }
      const translated = await pending.get(key);
      const rows = [];
      chunk.forEach((t, j) => {
        out[t] = translated[j];
        rows.push(lang, hashOf(lang, t), t, translated[j]);
      });
      const values = chunk
        .map(
          (_, j) =>
            `($${j * 4 + 1}, $${j * 4 + 2}, $${j * 4 + 3}, $${j * 4 + 4})`,
        )
        .join(', ');
      await getPool().query(
        `insert into translations(lang, hash, source, target) values ${values}
         on conflict (lang, hash) do nothing`,
        rows,
      );
    }
    return out;
  }

  // { texte français → texte traduit } ; un texte non traduit est absent
  async function translate(langCode, texts) {
    const lang = normalizeLang(langCode);
    const unique = [...new Set(texts.filter((t) => t && t.trim()))];
    if (!lang || lang === SOURCE || !unique.length) {
      return { lang: lang || SOURCE, translations: {} };
    }
    const found = await lookup(lang, unique);
    const missing = unique.filter((t) => !(t in found));
    if (missing.length && enabled) {
      try {
        Object.assign(found, await translateMissing(lang, missing));
      } catch (err) {
        // Le visiteur garde le texte français pour ce qui n'a pas pu être traduit
        console.error('[traduction]', lang, err.message);
      }
    }
    return {
      lang,
      translations: found,
      complete: Object.keys(found).length === unique.length,
    };
  }

  // Diagnostic lisible : clé présente, base prête, traduction réelle d'un mot
  async function status() {
    if (!enabled) {
      return {
        ok: false,
        enabled: false,
        message:
          'La traduction est désactivée : la variable OPENAI_API_KEY est absente du serveur backend (Render).',
      };
    }
    try {
      await getPool().query('select 1 from translations limit 1');
    } catch (err) {
      return {
        ok: false,
        enabled: true,
        message: `La table des traductions n’est pas accessible : ${err.message}`,
      };
    }
    try {
      const [mot] = await translator('en', ['Bonjour']);
      return {
        ok: true,
        enabled: true,
        message: `La traduction fonctionne (« Bonjour » → « ${mot} »).`,
      };
    } catch (err) {
      return {
        ok: false,
        enabled: true,
        message: `OpenAI refuse la traduction : ${err.message}`,
      };
    }
  }

  return { enabled, translate, status };
}

module.exports = {
  createTranslationService,
  createOpenAITranslator,
  translatorFromEnv,
  normalizeLang,
  LANGUAGE_NAMES,
};
