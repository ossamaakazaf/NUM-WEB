"use client";

// Session de l'utilisateur côté navigateur : qui est connecté, pour quelle entreprise.
// Le jeton reste dans un cookie HttpOnly ; on ne manipule ici que le profil.

import { useEffect, useState } from "react";
import { lireErreur, requete } from "./erreurs";

let enCours = null; // requête partagée par tous les composants de la page
const abonnes = new Set();

function charger() {
  enCours =
    enCours ||
    fetch("/api/auth/session", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => (d?.user ? { user: d.user, organization: d.organization } : null))
      .catch(() => null);
  return enCours;
}

// À appeler après une modification du profil ou de la fiche entreprise
export function rafraichirSession() {
  enCours = null;
  return charger().then((s) => {
    abonnes.forEach((f) => f(s));
    return s;
  });
}

// undefined pendant le chargement, null si personne n'est connecté
export function useSession() {
  const [session, setSession] = useState(undefined);
  useEffect(() => {
    let actif = true;
    const maj = (s) => actif && setSession(s);
    abonnes.add(maj);
    charger().then(maj);
    return () => {
      actif = false;
      abonnes.delete(maj);
    };
  }, []);
  return session;
}

// Page courante, pour y revenir après la connexion
export const suiteActuelle = () => window.location.pathname + window.location.search;

export function versConnexion() {
  window.location.assign(`/connexion?suite=${encodeURIComponent(suiteActuelle())}`);
}

// Adresse de retour sûre (même site uniquement)
export const suiteSure = (s, defaut = "/espace") => (s && s.startsWith("/") && !s.startsWith("//") ? s : defaut);

export async function deconnecter() {
  await fetch("/api/auth/deconnexion", { method: "POST" }).catch(() => {});
  window.location.assign("/connexion");
}

// Appel JSON vers /api/auth/* ou /api/compte/* ; une session expirée renvoie à la connexion
export async function appelCompte(url, { method = "GET", body } = {}) {
  const res = await requete(url, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && (url.startsWith("/api/compte/") || url.startsWith("/api/abonnement/"))) {
    versConnexion();
    throw new Error("Votre session a expiré. Reconnectez-vous pour continuer.");
  }
  if (!res.ok) throw new Error(lireErreur(data, res.status));
  return data;
}
