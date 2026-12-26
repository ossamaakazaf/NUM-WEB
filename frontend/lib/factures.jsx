// Outils partagés par les pages de facturation (côté navigateur).

import { versConnexion } from "./compte";

export async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(`/api/factures/${path}`, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    versConnexion();
    throw new Error("Session expirée : reconnexion…");
  }
  if (!res.ok) {
    const details = data?.validation?.body?.message;
    throw new Error(details || data?.error || data?.message || `Erreur ${res.status}`);
  }
  return data;
}

export const euros = (n) =>
  Number(n || 0).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

// N° de TVA intracommunautaire français calculé à partir du SIREN : FR + clé + SIREN
export const tvaDepuisSiren = (siren) => {
  const s = String(siren || "").replace(/\D/g, "");
  if (s.length !== 9) return null;
  const cle = (12 + 3 * (Number(s) % 97)) % 97;
  return `FR${String(cle).padStart(2, "0")}${s}`;
};

// Remet en forme un n° de TVA saisi : un SIREN (9 chiffres) devient le n° FR complet
export const normaliserTva = (v) => {
  const brut = String(v || "").replace(/[\s.-]/g, "").toUpperCase();
  if (/^\d{9}$/.test(brut)) return tvaDepuisSiren(brut);
  if (/^\d{11}$/.test(brut)) return `FR${brut}`;
  return brut;
};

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

// Brouillon proposé par l'assistant Finance (transmis via sessionStorage)
export const CLE_BROUILLON = "numeweb.brouillon";
