"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Container, Kicker, Glass } from "../../components/Ui";
import { appelCompte, suiteSure } from "../../lib/compte";
import CaseConditions from "../../components/legal/CaseConditions";
import { EXEMPLE_TVA, estUE, listePays, paysProbable } from "../../lib/pays";

function Formulaire() {
  const params = useSearchParams();
  const suite = suiteSure(params.get("suite"));
  const [f, setF] = useState({ name: "", email: "", password: "", entreprise: "", pays: "FR", siren: "", numero: "", tva: "", code: "" });
  const [pays, setPays] = useState(() => listePays("fr"));
  const [codeRequis, setCodeRequis] = useState(false);
  const [conditions, setConditions] = useState(false);
  const [erreur, setErreur] = useState("");
  const [chargement, setChargement] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  // Pays du visiteur et noms des pays dans sa langue (calculés dans le navigateur)
  useEffect(() => {
    const langue = (navigator.language || "fr").split("-")[0];
    const probable = paysProbable();
    queueMicrotask(() => {
      setPays(listePays(langue));
      setF((v) => ({ ...v, pays: probable }));
    });
  }, []);

  useEffect(() => {
    fetch("/api/auth/config")
      .then((r) => r.json())
      .then((d) => setCodeRequis(Boolean(d.registrationCodeRequired)))
      .catch(() => {});
  }, []);

  async function valider(e) {
    e.preventDefault();
    setChargement(true);
    setErreur("");
    try {
      await appelCompte("/api/auth/inscription", {
        method: "POST",
        body: {
          name: f.name,
          email: f.email,
          password: f.password,
          company:
            f.pays === "FR"
              ? { name: f.entreprise, country: "FR", siren: f.siren, vatNumber: f.tva || null }
              : { name: f.entreprise, country: f.pays, registrationNumber: f.numero, vatNumber: f.tva || null },
          registrationCode: f.code || null,
          acceptTerms: conditions,
        },
      });
      window.location.assign(suite === "/espace" ? "/compte?bienvenue=1" : suite);
    } catch (err) {
      setErreur(err.message);
      setChargement(false);
    }
  }

  return (
    <>
      <form onSubmit={valider} className="nw-form">
        <div className="nw-h2" style={{ marginBottom: 0 }}>Votre entreprise</div>
        <div className="nw-grid2">
          <div>
            <label className="nw-label" htmlFor="pays">Pays de l’entreprise *</label>
            <select id="pays" className="nw-input" value={f.pays} onChange={set("pays")} translate="no" required>
              {pays.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.nom}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="nw-label" htmlFor="entreprise">Raison sociale *</label>
            <input id="entreprise" className="nw-input" value={f.entreprise} onChange={set("entreprise")} required />
          </div>
        </div>
        <div className="nw-grid2">
          {f.pays === "FR" ? (
            <div>
              <label className="nw-label" htmlFor="siren">SIREN *</label>
              <input id="siren" className="nw-input" inputMode="numeric" placeholder="9 chiffres" value={f.siren} onChange={set("siren")} required />
            </div>
          ) : (
            <div>
              <label className="nw-label" htmlFor="numero">N° d’immatriculation de l’entreprise *</label>
              <input id="numero" className="nw-input" placeholder="Registre du commerce ou équivalent" value={f.numero} onChange={set("numero")} required />
            </div>
          )}
          <div>
            <label className="nw-label" htmlFor="tva">
              {estUE(f.pays) ? "N° de TVA intracommunautaire" : "N° de TVA ou identifiant fiscal"} (si vous en avez un)
            </label>
            <input id="tva" className="nw-input" placeholder={EXEMPLE_TVA[f.pays] ? `ex. ${EXEMPLE_TVA[f.pays]}` : ""} value={f.tva} onChange={set("tva")} translate="no" />
          </div>
        </div>
        {f.pays !== "FR" && (
          <p className="nw-muted" style={{ margin: 0, fontSize: 13, lineHeight: 1.55 }}>
            {estUE(f.pays)
              ? "Avec un n° de TVA intracommunautaire valide, votre abonnement est facturé sans TVA française (autoliquidation). La facturation électronique française (Factur-X, plateforme agréée) est réservée aux entreprises établies en France."
              : "Votre abonnement est facturé sans TVA française. La facturation électronique française (Factur-X, plateforme agréée) est réservée aux entreprises établies en France."}
          </p>
        )}
        <div className="nw-h2" style={{ marginBottom: 0, marginTop: 6 }}>Vous</div>
        <div className="nw-grid2">
          <div>
            <label className="nw-label" htmlFor="nom">Nom *</label>
            <input id="nom" className="nw-input" autoComplete="name" value={f.name} onChange={set("name")} required />
          </div>
          <div>
            <label className="nw-label" htmlFor="email">E-mail professionnel *</label>
            <input id="email" className="nw-input" type="email" autoComplete="email" value={f.email} onChange={set("email")} required />
          </div>
        </div>
        <div>
          <label className="nw-label" htmlFor="mdp">Mot de passe * (10 caractères minimum)</label>
          <input
            id="mdp"
            className="nw-input"
            type="password"
            autoComplete="new-password"
            minLength={10}
            value={f.password}
            onChange={set("password")}
            required
          />
        </div>
        {codeRequis && (
          <div>
            <label className="nw-label" htmlFor="code">Code d’inscription *</label>
            <input id="code" className="nw-input" value={f.code} onChange={set("code")} required />
            <div className="nw-muted" style={{ fontSize: 13, marginTop: 4 }}>
              Les inscriptions sont pour l’instant ouvertes sur invitation : ce code vous a été transmis par NUMEWEB.
            </div>
          </div>
        )}
        <CaseConditions coche={conditions} onChange={setConditions} professionnel />
        {erreur && <div className="nw-erreur">{erreur}</div>}
        <button className="nw-btn nw-btn-primaire" disabled={chargement}>
          {chargement ? "Création du compte…" : "Créer le compte"}
        </button>
      </form>
      <p className="nw-muted" style={{ marginTop: 16, fontSize: 14, lineHeight: 1.6 }}>
        Un seul compte par entreprise : si votre entreprise utilise déjà NUMEWEB, demandez une invitation à
        l’administrateur de son compte.
        <br />
        Déjà inscrit ?{" "}
        <Link href={`/connexion?suite=${encodeURIComponent(suite)}`} style={{ color: "#2563eb", fontWeight: 600 }}>
          Se connecter
        </Link>
      </p>
    </>
  );
}

export default function InscriptionPage() {
  return (
    <main>
      <Container>
        <Kicker>Espace de gestion</Kicker>
        <h1 className="nw-h1">Créer le compte de votre entreprise</h1>
        <Glass style={{ padding: 20, maxWidth: 640 }}>
          <Suspense fallback={null}>
            <Formulaire />
          </Suspense>
        </Glass>
      </Container>
    </main>
  );
}
