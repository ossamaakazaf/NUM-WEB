"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Container, Kicker, Glass } from "../../components/Ui";
import { appelCompte } from "../../lib/compte";

function Formulaire() {
  const jeton = useSearchParams().get("jeton") || "";
  const [motDePasse, setMotDePasse] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [erreur, setErreur] = useState("");
  const [chargement, setChargement] = useState(false);

  async function valider(e) {
    e.preventDefault();
    if (motDePasse !== confirmation) return setErreur("Les deux mots de passe ne correspondent pas.");
    setChargement(true);
    setErreur("");
    try {
      await appelCompte("/api/auth/reinitialisation", {
        method: "POST",
        body: { token: jeton, password: motDePasse },
      });
      window.location.assign("/factures");
    } catch (err) {
      setErreur(err.message);
      setChargement(false);
    }
  }

  if (!jeton) {
    return (
      <div className="nw-erreur">
        Lien incomplet.{" "}
        <Link href="/mot-de-passe-oublie" style={{ color: "#2563eb", fontWeight: 600 }}>Refaire une demande</Link>
      </div>
    );
  }

  return (
    <form onSubmit={valider} className="nw-form">
      <div>
        <label className="nw-label" htmlFor="mdp">Nouveau mot de passe (10 caractères minimum)</label>
        <input
          id="mdp"
          className="nw-input"
          type="password"
          autoComplete="new-password"
          minLength={10}
          value={motDePasse}
          onChange={(e) => setMotDePasse(e.target.value)}
          required
        />
      </div>
      <div>
        <label className="nw-label" htmlFor="mdp2">Confirmation</label>
        <input
          id="mdp2"
          className="nw-input"
          type="password"
          autoComplete="new-password"
          minLength={10}
          value={confirmation}
          onChange={(e) => setConfirmation(e.target.value)}
          required
        />
      </div>
      {erreur && (
        <div className="nw-erreur">
          {erreur}
          {erreur.includes("expiré") && (
            <>
              {" "}
              <Link href="/mot-de-passe-oublie" style={{ color: "#2563eb", fontWeight: 600 }}>Nouvelle demande</Link>
            </>
          )}
        </div>
      )}
      <button className="nw-btn nw-btn-primaire" disabled={chargement}>
        {chargement ? "Enregistrement…" : "Enregistrer et me connecter"}
      </button>
      <div className="nw-muted" style={{ fontSize: 13 }}>Vos autres appareils seront déconnectés.</div>
    </form>
  );
}

export default function ReinitialiserPage() {
  return (
    <main>
      <Container>
        <Kicker>Espace de gestion</Kicker>
        <h1 className="nw-h1">Nouveau mot de passe</h1>
        <Glass style={{ padding: 20, maxWidth: 480 }}>
          <Suspense fallback={null}>
            <Formulaire />
          </Suspense>
        </Glass>
      </Container>
    </main>
  );
}
