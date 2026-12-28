"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Container, Kicker, Glass } from "../../components/Ui";
import { appelCompte } from "../../lib/compte";
import CaseConditions from "../../components/legal/CaseConditions";

function Formulaire() {
  const jeton = useSearchParams().get("jeton") || "";
  const [invitation, setInvitation] = useState(undefined); // undefined : chargement
  const [erreur, setErreur] = useState("");
  const [nom, setNom] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [chargement, setChargement] = useState(false);
  const [conditions, setConditions] = useState(false);

  useEffect(() => {
    appelCompte(`/api/auth/invitation?jeton=${encodeURIComponent(jeton)}`)
      .then((d) => setInvitation(d.invitation))
      .catch((e) => {
        setInvitation(null);
        setErreur(e.message);
      });
  }, [jeton]);

  async function valider(e) {
    e.preventDefault();
    setChargement(true);
    setErreur("");
    try {
      await appelCompte("/api/auth/invitation", {
        method: "POST",
        body: { token: jeton, name: nom, password: motDePasse, acceptTerms: conditions },
      });
      window.location.assign("/espace");
    } catch (err) {
      setErreur(err.message);
      setChargement(false);
    }
  }

  if (invitation === undefined) return <div className="nw-muted">Vérification de l’invitation…</div>;
  if (!invitation) {
    return (
      <>
        <div className="nw-erreur">{erreur || "Invitation invalide."}</div>
        <p className="nw-muted" style={{ marginTop: 12 }}>
          Demandez un nouveau lien à l’administrateur du compte, ou{" "}
          <Link href="/connexion" style={{ color: "#2563eb", fontWeight: 600 }}>connectez-vous</Link>.
        </p>
      </>
    );
  }

  return (
    <form onSubmit={valider} className="nw-form">
      <p style={{ margin: 0, lineHeight: 1.6 }}>
        Vous êtes invité(e) à rejoindre <strong>{invitation.organizationName}</strong> sur NUMEWEB avec
        l’adresse <strong>{invitation.email}</strong>.
      </p>
      <div>
        <label className="nw-label" htmlFor="nom">Votre nom *</label>
        <input id="nom" className="nw-input" autoComplete="name" value={nom} onChange={(e) => setNom(e.target.value)} required />
      </div>
      <div>
        <label className="nw-label" htmlFor="mdp">Mot de passe * (10 caractères minimum)</label>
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
      <CaseConditions coche={conditions} onChange={setConditions} />
      {erreur && <div className="nw-erreur">{erreur}</div>}
      <button className="nw-btn nw-btn-primaire" disabled={chargement}>
        {chargement ? "Création du compte…" : "Rejoindre l’entreprise"}
      </button>
    </form>
  );
}

export default function InvitationPage() {
  return (
    <main>
      <Container>
        <Kicker>Espace de gestion</Kicker>
        <h1 className="nw-h1">Invitation</h1>
        <Glass style={{ padding: 20, maxWidth: 520 }}>
          <Suspense fallback={null}>
            <Formulaire />
          </Suspense>
        </Glass>
      </Container>
    </main>
  );
}
