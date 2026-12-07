"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AuthLayout, { Champ, suiteSure } from "../../components/AuthLayout";

function Formulaire() {
  const params = useSearchParams();
  const [erreur, setErreur] = useState("");
  const [chargement, setChargement] = useState(false);

  async function valider(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setChargement(true);
    setErreur("");
    const res = await fetch("/api/connexion", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: f.get("email"), password: f.get("password") }),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setChargement(false);
    if (!res?.ok) return setErreur(data?.error || "Connexion impossible, réessayez.");
    // Navigation complète : le cookie de session doit être pris en compte par le serveur
    window.location.assign(suiteSure(params.get("suite")));
  }

  const suite = params.get("suite");
  return (
    <AuthLayout
      titre="Connexion"
      sousTitre="Accédez à vos factures et à votre assistant Finance."
      bas={
        <>
          Pas encore de compte ?{" "}
          <Link href={`/inscription${suite ? `?suite=${encodeURIComponent(suite)}` : ""}`}>Créer un compte</Link>
        </>
      }
    >
      <form onSubmit={valider} className="nw-form">
        <Champ id="email" label="Adresse e-mail" type="email" autoComplete="email" required autoFocus />
        <Champ id="password" label="Mot de passe" type="password" autoComplete="current-password" required />
        {erreur && <div className="nw-erreur" role="alert">{erreur}</div>}
        <button className="nw-btn nw-btn-primaire nw-auth-bouton" disabled={chargement}>
          {chargement ? "Connexion…" : "Se connecter"}
        </button>
      </form>
    </AuthLayout>
  );
}

export default function ConnexionPage() {
  return (
    <Suspense fallback={null}>
      <Formulaire />
    </Suspense>
  );
}
