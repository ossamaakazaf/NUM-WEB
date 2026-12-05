"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Container, Kicker, Glass } from "../../components/Ui";

function Formulaire() {
  const params = useSearchParams();
  const [code, setCode] = useState("");
  const [erreur, setErreur] = useState("");
  const [chargement, setChargement] = useState(false);

  async function valider(e) {
    e.preventDefault();
    setChargement(true);
    setErreur("");
    const res = await fetch("/api/connexion", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const data = await res.json().catch(() => ({}));
    setChargement(false);
    if (!res.ok) return setErreur(data.error || "Erreur de connexion.");
    const suite = params.get("suite");
    // Navigation complète : le cookie d'accès doit être pris en compte par le serveur
    window.location.assign(suite && suite.startsWith("/") && !suite.startsWith("//") ? suite : "/factures");
  }

  return (
    <form onSubmit={valider} className="nw-form" style={{ maxWidth: 420 }}>
      <label className="nw-label" htmlFor="code">Code d’accès</label>
      <input
        id="code"
        className="nw-input"
        type="password"
        autoComplete="current-password"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        required
      />
      {erreur && <div className="nw-erreur">{erreur}</div>}
      <button className="nw-btn nw-btn-primaire" disabled={chargement}>
        {chargement ? "Vérification…" : "Entrer"}
      </button>
    </form>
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
