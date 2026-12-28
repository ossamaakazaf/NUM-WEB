"use client";

import { useState } from "react";
import { Container, Kicker, PrimaryBtnLink, BtnLink } from "../../components/Ui";
import { TitreSection } from "../../components/home/Sections";
import { useSession } from "../../lib/compte";
import { payer, OFFRES_NOMS } from "../../lib/abonnement";

// Offres NUMEWEB. Prix HT par mois ; en annuel, 2 mois sont offerts.
const OFFRES = [
  {
    cle: "essentiel",
    nom: "Essentiel",
    pour: "Pour démarrer",
    mensuel: 29,
    annuel: 24,
    cta: { label: "Commencer avec Essentiel", href: "/inscription" },
    points: [
      "Facturation électronique (standard européen), jusqu’à 100 factures par mois",
      "Assistant Finance + 1 pôle de collaborateurs IA au choix",
      "Tableau de bord et indicateurs",
      "Automatisations de base",
      "1 utilisateur",
      "Support en français",
    ],
  },
  {
    cle: "pro",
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
    nom: "Premium",
    pour: "Sur mesure",
    devis: "À partir de 199 €",
    cta: { label: "Demander un devis", href: "mailto:contact@numeweb.com?subject=Offre%20Premium%20NUM%C3%89WEB" },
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

// Retour de l'inscription (offre déjà choisie) ou d'un paiement annulé
function Bandeau({ demande: { plan, periode, annule }, estAdmin, envoi, choisir }) {
  return (
    <div className={annule ? "nw-erreur nw-offres-bandeau" : "nw-succes nw-offres-bandeau"}>
      <span>
        {annule
          ? "Paiement annulé : aucun montant n’a été prélevé. "
          : `Dernière étape : activez l’offre ${OFFRES_NOMS[plan]} (${periode}). `}
      </span>
      {estAdmin && (
        <button type="button" className="nw-btn nw-btn-primaire" onClick={() => choisir(plan, periode)} disabled={Boolean(envoi)}>
          {envoi ? "Ouverture du paiement…" : annule ? "Reprendre le paiement" : "Payer et activer"}
        </button>
      )}
    </div>
  );
}

// `demande` : offre choisie avant l'inscription, ou paiement annulé (paramètres de l'adresse)
export default function Offres({ demande }) {
  const session = useSession();
  const [annuel, setAnnuel] = useState(demande?.periode === "annuel");
  const [envoi, setEnvoi] = useState(null);
  const [erreur, setErreur] = useState("");

  const abonnement = session?.organization?.subscription;
  const estAdmin = session?.user?.role === "owner";

  async function choisir(plan, periode) {
    setErreur("");
    if (!session) {
      const suite = `/abonnements?offre=${plan}&periode=${periode}`;
      window.location.assign(`/inscription?suite=${encodeURIComponent(suite)}`);
      return;
    }
    if (abonnement?.active) {
      window.location.assign("/compte#abonnement");
      return;
    }
    if (!estAdmin) {
      setErreur("Seul l’administrateur du compte de votre entreprise peut souscrire un abonnement.");
      return;
    }
    setEnvoi(plan);
    try {
      await payer(plan, periode);
    } catch (e) {
      setErreur(e.message);
      setEnvoi(null);
    }
  }

  function libelle(o) {
    if (envoi === o.cle) return "Ouverture du paiement…";
    if (abonnement?.active) return abonnement.plan === o.cle ? "Votre offre actuelle" : "Changer d’offre";
    return o.cta.label;
  }

  const periode = annuel ? "annuel" : "mensuel";

  return (
    <main>
      <Container>
        <div style={{ textAlign: "center" }}>
          <Kicker>Abonnements</Kicker>
          <h1 className="nw-rfe-titre">
            Choisissez votre <span className="nw-accent">équipe IA</span>
          </h1>
          <p className="nw-rfe-texte" style={{ margin: "0 auto 18px" }}>
            Toutes les offres incluent vos collaborateurs IA et la facturation électronique.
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

        {demande && session && !abonnement?.active && (
          <Bandeau demande={demande} estAdmin={estAdmin} envoi={envoi} choisir={choisir} />
        )}
        {erreur && <div className="nw-erreur nw-offres-bandeau">{erreur}</div>}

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
              {o.cle ? (
                <button
                  type="button"
                  className={`nw-offre-cta${o.mise ? " plein" : ""}${abonnement?.active && abonnement.plan === o.cle ? " actuelle" : ""}`}
                  onClick={() => choisir(o.cle, periode)}
                  disabled={Boolean(envoi)}
                >
                  {libelle(o)}
                  {abonnement?.active && abonnement.plan === o.cle ? " ✓" : " →"}
                </button>
              ) : (
                <a href={o.cta.href} className={`nw-offre-cta${o.mise ? " plein" : ""}`}>
                  {o.cta.label} →
                </a>
              )}
              <ul>
                {o.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="nw-offres-note">
          Prix hors taxes, réservés aux professionnels. TVA française de 20 % pour les entreprises établies en France ;
          sans TVA française pour les entreprises d’un autre pays de l’Union européenne disposant d’un n° de TVA
          intracommunautaire valide (autoliquidation) et pour celles établies hors de l’Union européenne. Le montant
          exact s’affiche avant le paiement. Paiement sécurisé par carte avec Stripe ; résiliation à tout moment depuis
          votre compte, effective à la fin de la période en cours. Au-delà du nombre de factures inclus, vous pouvez
          passer à l’offre supérieure à tout moment.
        </p>
        <p className="nw-offres-note">
          La facturation électronique (Factur-X, plateforme agréée, e-reporting) est pour l’instant réservée aux
          entreprises établies en France. Voir les <a href="/conditions-generales">conditions générales</a>.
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
