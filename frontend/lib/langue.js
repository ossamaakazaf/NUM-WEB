// Langue d'affichage du site : celle du navigateur du visiteur, ou celle qu'il a
// choisie dans le pied de page. Le site est rédigé en français ; les autres
// langues sont traduites automatiquement (components/Traduction.jsx).

export const CLE_LANGUE = "nw-langue";
export const LANGUE_SOURCE = "fr";
export const LANGUES_RTL = ["ar", "he", "fa", "ur"];

// Proposées dans le sélecteur (toute autre langue du navigateur fonctionne aussi)
export const LANGUES = [
  ["fr", "Français"],
  ["en", "English"],
  ["es", "Español"],
  ["de", "Deutsch"],
  ["it", "Italiano"],
  ["pt", "Português"],
  ["nl", "Nederlands"],
  ["ar", "العربية"],
  ["tr", "Türkçe"],
  ["pl", "Polski"],
  ["ro", "Română"],
  ["ru", "Русский"],
  ["uk", "Українська"],
  ["zh", "中文"],
  ["ja", "日本語"],
];

export const codeLangue = (v) => {
  const m = /^([a-z]{2,3})(?:[-_]|$)/i.exec(String(v || ""));
  return m ? m[1].toLowerCase() : null;
};

// Choix enregistré, sinon langue du navigateur
export function langueVisiteur() {
  if (typeof window === "undefined") return LANGUE_SOURCE;
  try {
    const choisie = codeLangue(localStorage.getItem(CLE_LANGUE));
    if (choisie) return choisie;
  } catch {}
  const nav = (navigator.languages && navigator.languages[0]) || navigator.language;
  return codeLangue(nav) || LANGUE_SOURCE;
}

export function choisirLangue(code) {
  try {
    if (code) localStorage.setItem(CLE_LANGUE, code);
    else localStorage.removeItem(CLE_LANGUE);
  } catch {}
  window.location.reload();
}

// Script exécuté avant l'affichage : masque la page le temps de la traduire,
// pour ne pas montrer le texte français une fraction de seconde.
export const SCRIPT_AVANT_AFFICHAGE = `(function(){var h=document.documentElement;try{
if(location.pathname!=="/"||sessionStorage.getItem("nw-intro-vue")||matchMedia("(prefers-reduced-motion: reduce)").matches)h.classList.add("nw-sans-intro");
}catch(e){h.classList.add("nw-sans-intro")}try{
var c=localStorage.getItem("${CLE_LANGUE}");
var l=(c||(navigator.languages&&navigator.languages[0])||navigator.language||"fr").slice(0,2).toLowerCase();
if(l!=="fr"){h.classList.add("nw-trad-attente");
setTimeout(function(){h.classList.remove("nw-trad-attente")},2500);}
}catch(e){}})();`;
