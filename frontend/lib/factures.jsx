// Outils partagés par les pages de facturation (côté navigateur).

export async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(`/api/factures/${path}`, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) redirigerConnexion();
  if (!res.ok) {
    const details = data?.validation?.body?.message;
    throw new Error(details || data?.error || data?.message || `Erreur ${res.status}`);
  }
  return data;
}

export const euros = (n) =>
  Number(n || 0).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

export const dateFr = (v) => (v ? new Date(v).toLocaleDateString("fr-FR", { timeZone: "UTC" }) : "—");

export const CATEGORIES = {
  biens: "Livraison de biens",
  services: "Prestation de services",
  mixte: "Mixte (biens et services)",
};

export const TAUX_TVA = [20, 10, 5.5, 2.1, 0];

export function estEnRetard(f) {
  return (
    f.direction === "outgoing" &&
    f.status === "issued" &&
    !f.paidAt &&
    f.dueDate &&
    new Date(f.dueDate) < new Date(new Date().toISOString().slice(0, 10))
  );
}

// Badge d'état lisible pour une facture
export function etat(f) {
  if (f.status === "draft") return { texte: "Brouillon", couleur: "" };
  if (f.paidAt || f.lifecycleCode === 212) return { texte: "Encaissée", couleur: "vert" };
  if ([210, 213].includes(f.lifecycleCode)) return { texte: f.lifecycleLabel, couleur: "rouge" };
  if (estEnRetard(f)) return { texte: "En retard", couleur: "orange" };
  if (f.lifecycleLabel) return { texte: f.lifecycleLabel, couleur: "bleu" };
  return { texte: f.direction === "incoming" ? "Reçue" : "Émise", couleur: "bleu" };
}

export function Badge({ f }) {
  const e = etat(f);
  return <span className={`nw-badge ${e.couleur ? `nw-badge-${e.couleur}` : ""}`}>{e.texte}</span>;
}

// Vendeur mémorisé dans le navigateur pour ne pas le ressaisir
const CLE_VENDEUR = "numeweb.vendeur";
export const chargerVendeur = () => {
  try {
    return JSON.parse(localStorage.getItem(CLE_VENDEUR)) || null;
  } catch {
    return null;
  }
};
export const sauverVendeur = (v) => localStorage.setItem(CLE_VENDEUR, JSON.stringify(v));

// Session expirée : retour à la page de connexion, puis à la page en cours
export function redirigerConnexion() {
  const suite = window.location.pathname + window.location.search;
  window.location.assign(`/connexion?suite=${encodeURIComponent(suite)}`);
}

// Compte connecté : { user, company } ou null
export async function chargerCompte() {
  const res = await fetch("/api/compte", { cache: "no-store" }).catch(() => null);
  if (!res?.ok) return null;
  return res.json().catch(() => null);
}

// Vendeur des factures = entreprise du compte. Les coordonnées mémorisées dans
// ce navigateur ne sont reprises que si elles concernent la même entreprise.
export function vendeurDuCompte(compte) {
  const memorise = chargerVendeur();
  if (!compte?.company) return memorise;
  const { name, siren } = compte.company;
  return memorise?.siren === siren ? { ...memorise, siren } : { name, siren };
}

// Brouillon proposé par l'assistant Finance (transmis via sessionStorage)
export const CLE_BROUILLON = "numeweb.brouillon";
