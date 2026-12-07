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
    if (f.get("password") !== f.get("confirmation")) {
      return setErreur("Les deux mots de passe ne sont pas identiques.");
    }
    setChargement(true);
    setErreur("");
    const res = await fetch("/api/inscription", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        companyName: f.get("companyName"),
        siren: String(f.get("siren") || "").replace(/\s/g, ""),
        name: f.get("name"),
        email: f.get("email"),
        password: f.get("password"),
      }),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setChargement(false);
    if (!res?.ok) return setErreur(data?.error || "Inscription impossible, réessayez.");
    window.location.assign(suiteSure(params.get("suite")));
  }

  const suite = params.get("suite");
  return (
    <AuthLayout
      titre="Créer votre compte"
      sousTitre="Un compte par entreprise. Vos factures ne sont visibles que par vous."
      bas={
        <>
          Déjà un compte ?{" "}
          <Link href={`/connexion${suite ? `?suite=${encodeURIComponent(suite)}` : ""}`}>Se connecter</Link>
        </>
      }
    >
      <form onSubmit={valider} className="nw-form">
        <div className="nw-auth-groupe">Votre entreprise</div>
        <Champ id="companyName" label="Raison sociale" autoComplete="organization" required />
        <Champ
          id="siren"
          label="SIREN"
          inputMode="numeric"
          placeholder="9 chiffres"
          pattern="[0-9 ]{9,11}"
          aide="Il sert de vendeur sur vos factures et pour la numérotation."
          required
        />
        <div className="nw-auth-groupe">Vous</div>
        <Champ id="name" label="Nom et prénom" autoComplete="name" required />
        <Champ id="email" label="Adresse e-mail" type="email" autoComplete="email" required />
        <Champ
          id="password"
          label="Mot de passe"
          type="password"
          autoComplete="new-password"
          minLength={10}
          aide="10 caractères minimum."
          required
        />
        <Champ id="confirmation" label="Confirmez le mot de passe" type="password" autoComplete="new-password" minLength={10} required />
        {erreur && <div className="nw-erreur" role="alert">{erreur}</div>}
        <button className="nw-btn nw-btn-primaire nw-auth-bouton" disabled={chargement}>
          {chargement ? "Création…" : "Créer mon compte"}
        </button>
      </form>
    </AuthLayout>
  );
}

export default function InscriptionPage() {
  return (
    <Suspense fallback={null}>
      <Formulaire />
    </Suspense>
  );
}
