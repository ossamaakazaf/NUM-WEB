"use client";

import { useState } from "react";
import Link from "next/link";
import { Container, Kicker, Glass } from "../../components/Ui";
import { appelCompte } from "../../lib/compte";

export default function MotDePasseOubliePage() {
  const [email, setEmail] = useState("");
  const [envoye, setEnvoye] = useState(false);
  const [erreur, setErreur] = useState("");
  const [chargement, setChargement] = useState(false);

  async function valider(e) {
    e.preventDefault();
    setChargement(true);
    setErreur("");
    try {
      await appelCompte("/api/auth/oubli", { method: "POST", body: { email } });
      setEnvoye(true);
    } catch (err) {
      setErreur(err.message);
    } finally {
      setChargement(false);
    }
  }

  return (
    <main>
      <Container>
        <Kicker>Espace de gestion</Kicker>
        <h1 className="nw-h1">Mot de passe oublié</h1>
        <Glass style={{ padding: 20, maxWidth: 480 }}>
          {envoye ? (
            <div className="nw-succes" style={{ lineHeight: 1.6 }}>
              Si un compte existe pour {email}, un e-mail vient de lui être envoyé avec un lien pour choisir un
              nouveau mot de passe (valable une heure). Pensez à vérifier les indésirables.
            </div>
          ) : (
            <form onSubmit={valider} className="nw-form">
              <div>
                <label className="nw-label" htmlFor="email">E-mail du compte</label>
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
              {erreur && <div className="nw-erreur">{erreur}</div>}
              <button className="nw-btn nw-btn-primaire" disabled={chargement}>
                {chargement ? "Envoi…" : "Recevoir un lien de réinitialisation"}
              </button>
            </form>
          )}
          <p className="nw-muted" style={{ marginTop: 16, fontSize: 14 }}>
            <Link href="/connexion" style={{ color: "#2563eb", fontWeight: 600 }}>← Retour à la connexion</Link>
          </p>
        </Glass>
      </Container>
    </main>
  );
}
