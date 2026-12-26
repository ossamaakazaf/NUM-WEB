// Abonnements : libellés et appels au paiement Stripe (Checkout et portail client).

import { appelCompte } from "./compte";

export const OFFRES_NOMS = { essentiel: "Essentiel", pro: "Pro", premium: "Premium" };
export const PERIODES = { mensuel: "mensuel", annuel: "annuel" };

// Statuts Stripe, en clair
export const STATUTS = {
  active: { texte: "Actif", ton: "ok" },
  trialing: { texte: "Période d’essai", ton: "ok" },
  past_due: { texte: "Paiement en attente", ton: "alerte" },
  unpaid: { texte: "Impayé", ton: "erreur" },
  canceled: { texte: "Résilié", ton: "neutre" },
  incomplete: { texte: "Paiement inachevé", ton: "alerte" },
  incomplete_expired: { texte: "Paiement expiré", ton: "neutre" },
  paused: { texte: "En pause", ton: "neutre" },
};

// Ouvre la page de paiement Stripe pour l'offre choisie
export async function payer(plan, periode) {
  const { url } = await appelCompte("/api/abonnement/checkout", { method: "POST", body: { plan, periode } });
  window.location.assign(url);
}

// Ouvre le portail client Stripe : moyen de paiement, factures, changement d'offre, résiliation
export async function ouvrirPortail() {
  const { url } = await appelCompte("/api/abonnement/portal", { method: "POST" });
  window.location.assign(url);
}
