"use client";

import { useState } from "react";
import { Container, Kicker, PrimaryBtnLink, BtnLink } from "../../components/Ui";
import { TitreSection } from "../../components/home/Sections";

// Offres NUMÉWEB. Prix HT par mois ; en annuel, 2 mois sont offerts.
const OFFRES = [
  {
    nom: "Essentiel",
    pour: "Pour démarrer",
    mensuel: 29,
    annuel: 24,
    cta: { label: "Commencer avec Essentiel", href: "/inscription" },
    points: [
      "Facturation électronique conforme à la réforme 2026, jusqu’à 100 factures par mois",
      "Assistant Finance + 1 pôle de collaborateurs IA au choix",
      "Tableau de bord et indicateurs",
      "Automatisations de base",
      "1 utilisateur",
      "Support en français",
    ],
  },
  {
    nom: "Pro",
    pour: "Pour accélérer",
    mise: true,
    mensuel: 79,
    annuel: 66,
    cta: { label: "Commencer avec Pro", href: "/inscription" },
    points: [
      "Tout Essentiel, avec jusqu’à 500 factures par mois",
      "Les 10 pôles : 22 collaborateurs IA",
      "Création de site IA (1 site)",
      "Automatisations avancées",
      "5 utilisateurs",
      "Support prioritaire",
    ],
  },
  {
    nom: "Entreprise",
    pour: "Sur mesure",
    devis: "À partir de 199 €",
    cta: { label: "Demander un devis", href: "mailto:contact@numeweb.com?subject=Offre%20Entreprise%20NUM%C3%89WEB" },
    points: [
      "Tout Pro, avec factures illimitées",
      "Collaborateurs IA configurés pour votre entreprise",
      "Plusieurs sites web",
      "Automatisations et intégrations sur mesure",
      "Utilisateurs illimités",
      "Interlocuteur dédié",
    ],
  },
];

export default function AbonnementsPage() {
  const [annuel, setAnnuel] = useState(false);
  return (
    <main>
      <Container>
        <div style={{ textAlign: "center" }}>
          <Kicker>Abonnements</Kicker>
          <h1 className="nw-rfe-titre">
            Choisissez votre <span className="nw-accent">équipe IA</span>
          </h1>
          <p className="nw-rfe-texte" style={{ margin: "0 auto 18px" }}>
            Toutes les offres incluent la facturation électronique conforme à la réforme 2026, transmise via une
            plateforme agréée partenaire, et des collaborateurs IA pour votre entreprise.
          </p>
          <div className="nw-periode" role="group" aria-label="Période de facturation">
            <button type="button" className={annuel ? "" : "actif"} onClick={() => setAnnuel(false)} aria-pressed={!annuel}>
              Mensuel
            </button>
            <button type="button" className={annuel ? "actif" : ""} onClick={() => setAnnuel(true)} aria-pressed={annuel}>
              Annuel <span>2 mois offerts</span>
            </button>
          </div>
        </div>

        <div className="nw-offres">
          {OFFRES.map((o) => (
            <div key={o.nom} className={`nw-offre${o.mise ? " mise" : ""}`}>
              {o.mise && <span className="nw-offre-tag">Le plus complet</span>}
              <div className="nw-offre-pour">{o.pour}</div>
              <h2>{o.nom}</h2>
              {o.devis ? (
                <div className="nw-offre-montant">
                  <strong className="petit">Sur devis</strong>
                  <span>{o.devis} HT / mois</span>
                </div>
              ) : (
                <div className="nw-offre-montant">
                  <strong>{annuel ? o.annuel : o.mensuel} €</strong>
                  <span>
                    HT / mois
                    <br />
                    {annuel ? `soit ${o.annuel * 12} € HT par an` : "facturé chaque mois"}
                  </span>
                </div>
              )}
              <a href={o.cta.href} className={`nw-offre-cta${o.mise ? " plein" : ""}`}>
                {o.cta.label} →
              </a>
              <ul>
                {o.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="nw-offres-note">
          Prix hors taxes. Au-delà du nombre de factures inclus, vous pouvez passer à l’offre supérieure à tout moment.
        </p>

        <section className="nw-section">
          <TitreSection
            titre="Commencez dès aujourd’hui"
            texte="Créez le compte de votre entreprise : la facturation électronique et vos premiers collaborateurs IA sont disponibles tout de suite."
          />
          <div className="nw-btn-row" style={{ justifyContent: "center" }}>
            <PrimaryBtnLink href="/inscription">Créer le compte de mon entreprise →</PrimaryBtnLink>
            <BtnLink href="/services">Voir les collaborateurs IA →</BtnLink>
          </div>
        </section>
      </Container>
    </main>
  );
}
