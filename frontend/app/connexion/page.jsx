"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Container, Kicker, Glass } from "../../components/Ui";
import { appelCompte, suiteSure } from "../../lib/compte";

function Formulaire() {
  const params = useSearchParams();
  const suite = suiteSure(params.get("suite"));
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [erreur, setErreur] = useState("");
  const [chargement, setChargement] = useState(false);

  async function valider(e) {
    e.preventDefault();
    setChargement(true);
    setErreur("");
    try {
      await appelCompte("/api/auth/connexion", { method: "POST", body: { email, password: motDePasse } });
      // Navigation complète : le cookie de session doit être pris en compte par le serveur
      window.location.assign(suite);
    } catch (err) {
      setErreur(err.message);
      setChargement(false);
    }
  }

  return (
    <>
      <form onSubmit={valider} className="nw-form">
        <div>
          <label className="nw-label" htmlFor="email">E-mail</label>
          <input
            id="email"
            className="nw-input"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="nw-label" htmlFor="mdp">Mot de passe</label>
          <input
            id="mdp"
            className="nw-input"
            type="password"
            autoComplete="current-password"
            value={motDePasse}
            onChange={(e) => setMotDePasse(e.target.value)}
            required
          />
        </div>
        {erreur && <div className="nw-erreur">{erreur}</div>}
        <button className="nw-btn nw-btn-primaire" disabled={chargement}>
          {chargement ? "Connexion…" : "Se connecter"}
        </button>
      </form>
      <p style={{ marginTop: 14, fontSize: 14 }}>
        <Link href="/mot-de-passe-oublie" style={{ color: "#2563eb", fontWeight: 600 }}>
          Mot de passe oublié ?
        </Link>
      </p>
      <div style={{ borderTop: "1px solid #dde8fb", marginTop: 18, paddingTop: 18 }}>
        <div className="nw-muted" style={{ fontSize: 14, marginBottom: 10 }}>Pas encore de compte ?</div>
        <Link
          href={`/inscription?suite=${encodeURIComponent(suite)}`}
          className="nw-btn"
          style={{ display: "flex", justifyContent: "center", textDecoration: "none" }}
        >
          Créer le compte de votre entreprise
        </Link>
      </div>
    </>
  );
}

export default function ConnexionPage() {
  return (
    <main>
      <Container>
        <Kicker>Espace de gestion</Kicker>
        <h1 className="nw-h1">Connexion</h1>
        <Glass style={{ padding: 20, maxWidth: 480 }}>
          <Suspense fallback={null}>
            <Formulaire />
          </Suspense>
        </Glass>
      </Container>
    </main>
  );
}
