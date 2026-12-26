"use client";

// Traduction automatique de tout le site dans la langue du visiteur.
//
// Le site est écrit en français. Pour un visiteur dont la langue est autre, on
// relève les textes affichés (et les placeholders, titres, libellés), on les fait
// traduire par lots (/api/traduction, traduits une fois puis gardés en base) et on
// les remplace dans la page. Les changements de page et les contenus qui
// apparaissent ensuite (messages d'erreur, listes…) sont traduits à leur tour.
// Les données des clients (noms, factures…) portent translate="no" : on n'y touche pas.

import { useEffect } from "react";
import { langueVisiteur, LANGUE_SOURCE, LANGUES_RTL } from "../lib/langue";

const ATTRIBUTS = ["placeholder", "title", "aria-label", "alt"];
const BALISES_IGNOREES = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "CODE", "PRE", "TEXTAREA", "IFRAME"]);
const LOT = 100; // textes par demande
const CACHE_MAX = 5000;

// Un texte vaut la peine d'être traduit s'il contient des lettres et n'est ni une
// adresse e-mail, ni un lien, ni un identifiant (ex. F-2026-00001)
const aTraduire = (t) =>
  t.length <= 3000 &&
  /\p{L}{2}/u.test(t) &&
  !/^\S+@\S+\.\S+$/.test(t) &&
  !/^(https?:\/\/|www\.)\S+$/.test(t) &&
  !/^[A-Z0-9][A-Z0-9-]*\d[A-Z0-9-]*$/.test(t);

function ignore(el) {
  for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
    if (BALISES_IGNOREES.has(e.tagName)) return true;
    if (e.getAttribute("translate") === "no" || e.classList?.contains("notranslate")) return true;
    if (e.isContentEditable) return true;
  }
  return false;
}

// Garde les espaces autour du texte (ils séparent souvent deux éléments)
function decouper(valeur) {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(valeur);
  return { avant: m[1], coeur: m[2], apres: m[3] };
}

export default function Traduction() {
  useEffect(() => {
    const langue = langueVisiteur();
    const html = document.documentElement;
    if (langue === LANGUE_SOURCE) {
      html.classList.remove("nw-trad-attente");
      return;
    }
    html.lang = langue;
    if (LANGUES_RTL.includes(langue)) html.dir = "rtl";

    // Traductions déjà connues de ce navigateur
    const cleCache = `nw-trad-${langue}`;
    let cache = {};
    try {
      cache = JSON.parse(localStorage.getItem(cleCache) || "{}");
    } catch {}
    const memoriser = () => {
      try {
        const cles = Object.keys(cache);
        if (cles.length > CACHE_MAX) for (const k of cles.slice(0, cles.length - CACHE_MAX)) delete cache[k];
        localStorage.setItem(cleCache, JSON.stringify(cache));
      } catch {}
    };

    const textes = new WeakMap(); // nœud texte → { source, applique }
    const attributs = new WeakMap(); // élément → { [attribut]: { source, applique } }
    const enAttente = new Set(); // textes français à demander
    const demandes = new Set(); // textes déjà demandés (évite les doublons)
    let titre = null;
    let premierPassage = true;
    let minuteur = null;
    let actif = true;

    const traduit = (source) => cache[source];

    function texteSource(noeud) {
      const suivi = textes.get(noeud);
      if (suivi && noeud.nodeValue === suivi.applique) return suivi.source;
      return decouper(noeud.nodeValue).coeur ? noeud.nodeValue : null;
    }

    function appliquerTexte(noeud) {
      const source = texteSource(noeud);
      if (source == null) return;
      const { avant, coeur, apres } = decouper(source);
      if (!aTraduire(coeur)) return;
      const t = traduit(coeur);
      if (t === undefined) {
        textes.set(noeud, { source, applique: noeud.nodeValue === source ? null : noeud.nodeValue });
        if (!demandes.has(coeur)) enAttente.add(coeur);
        return;
      }
      const valeur = avant + t + apres;
      if (noeud.nodeValue !== valeur) noeud.nodeValue = valeur;
      textes.set(noeud, { source, applique: valeur });
    }

    function appliquerAttributs(el) {
      const suivis = attributs.get(el) || {};
      for (const a of ATTRIBUTS) {
        const v = el.getAttribute(a);
        if (!v) continue;
        const suivi = suivis[a];
        const source = suivi && v === suivi.applique ? suivi.source : v;
        const coeur = source.trim();
        if (!aTraduire(coeur)) continue;
        const t = traduit(coeur);
        if (t === undefined) {
          if (!demandes.has(coeur)) enAttente.add(coeur);
          suivis[a] = { source, applique: null };
          continue;
        }
        if (v !== t) el.setAttribute(a, t);
        suivis[a] = { source, applique: t };
      }
      attributs.set(el, suivis);
    }

    function appliquerTitre() {
      const actuel = document.title;
      const source = titre && actuel === titre.applique ? titre.source : actuel;
      if (!aTraduire(source)) return;
      const t = traduit(source);
      if (t === undefined) {
        if (!demandes.has(source)) enAttente.add(source);
        titre = { source, applique: null };
        return;
      }
      if (actuel !== t) document.title = t;
      titre = { source, applique: t };
    }

    function parcourir() {
      const marcheur = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => (ignore(n.parentElement) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
      });
      for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) appliquerTexte(n);
      for (const el of document.body.querySelectorAll(ATTRIBUTS.map((a) => `[${a}]`).join(","))) {
        if (!ignore(el)) appliquerAttributs(el);
      }
      appliquerTitre();
    }

    async function demander() {
      const liste = [...enAttente];
      enAttente.clear();
      liste.forEach((t) => demandes.add(t));
      for (let i = 0; i < liste.length; i += LOT) {
        const lot = liste.slice(i, i + LOT);
        try {
          const res = await fetch("/api/traduction", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ lang: langue, texts: lot }),
          });
          const data = await res.json().catch(() => ({}));
          Object.assign(cache, data.translations || {});
          // Ce qui n'a pas pu être traduit pourra être redemandé plus tard
          lot.forEach((t) => !(t in cache) && demandes.delete(t));
        } catch {
          lot.forEach((t) => demandes.delete(t));
        }
      }
      memoriser();
    }

    async function passage() {
      if (!actif) return;
      parcourir();
      if (enAttente.size) {
        await demander();
        if (!actif) return;
        parcourir();
      }
      if (premierPassage) {
        premierPassage = false;
        html.classList.remove("nw-trad-attente");
      }
    }

    const planifier = () => {
      clearTimeout(minuteur);
      minuteur = setTimeout(passage, 120);
    };

    const observateur = new MutationObserver(planifier);
    observateur.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRIBUTS,
    });
    const observateurTitre = new MutationObserver(planifier);
    const balise = document.querySelector("title");
    if (balise) observateurTitre.observe(balise, { childList: true, characterData: true, subtree: true });

    passage();
    return () => {
      actif = false;
      clearTimeout(minuteur);
      observateur.disconnect();
      observateurTitre.disconnect();
    };
  }, []);

  return null;
}
