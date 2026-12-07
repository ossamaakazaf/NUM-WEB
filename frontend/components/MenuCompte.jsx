"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

// Compte connecté (null = visiteur, undefined = chargement)
export function useCompte() {
  const [compte, setCompte] = useState(undefined);
  useEffect(() => {
    let annule = false;
    fetch("/api/compte", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((c) => !annule && setCompte(c?.user ? c : null));
    return () => {
      annule = true;
    };
  }, []);
  return compte;
}

export async function deconnecter() {
  await fetch("/api/connexion", { method: "DELETE" }).catch(() => {});
  window.location.assign("/connexion");
}

const initiales = (nom = "") =>
  nom
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((m) => m[0].toUpperCase())
    .join("") || "?";

// En-tête (bureau) : lien de connexion ou menu du compte
export default function MenuCompte({ compte }) {
  const [ouvert, setOuvert] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    function onClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOuvert(false);
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  if (compte === undefined) return null;
  if (!compte) {
    return (
      <Link href="/connexion" className="nw-connexion-lien">
        Connexion
      </Link>
    );
  }
  return (
    <div className="nw-compte" ref={ref}>
      <button
        type="button"
        className="nw-compte-bouton"
        aria-expanded={ouvert}
        aria-haspopup="menu"
        onClick={() => setOuvert(!ouvert)}
      >
        <span className="nw-compte-avatar" aria-hidden="true">{initiales(compte.user.name)}</span>
        <span className="nw-compte-nom">{compte.company.name}</span>
      </button>
      {ouvert && (
        <div className="nw-compte-menu" role="menu">
          <div className="nw-compte-entete">
            <strong>{compte.user.name}</strong>
            <span>{compte.user.email}</span>
            <br />
            <span>
              {compte.company.name} · SIREN {compte.company.siren}
            </span>
          </div>
          <Link href="/factures" className="nw-compte-item" role="menuitem">🧾 Mes factures</Link>
          <Link href="/assistant-finance" className="nw-compte-item" role="menuitem">💬 Assistant Finance</Link>
          <button type="button" className="nw-compte-item" role="menuitem" onClick={deconnecter}>
            ↩ Se déconnecter
          </button>
        </div>
      )}
    </div>
  );
}
