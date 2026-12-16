"use client";

// Présentation de la réforme de la facturation électronique (RFE) et de la façon
// dont NUMÉWEB la prend en charge, au sein de la plateforme de collaborateurs IA.

import Image from "next/image";
import Link from "next/link";
import { Container, Kicker, PrimaryBtnLink, BtnLink } from "../../components/Ui";
import { TitreSection } from "../../components/home/Sections";
import { useSession } from "../../lib/compte";

const CALENDRIER = [
  {
    date: "1er septembre 2026",
    titre: "Toutes les entreprises reçoivent",
    texte:
      "Chaque entreprise doit pouvoir recevoir des factures électroniques. Les grandes entreprises et les ETI doivent aussi en émettre.",
  },
  {
    date: "1er septembre 2027",
    titre: "Les PME et TPE émettent",
    texte: "Les PME, TPE et micro-entreprises doivent à leur tour émettre leurs factures au format électronique.",
  },
  {
    date: "Dès maintenant",
    titre: "Préparez-vous sans stress",
    texte:
      "Avec NUMÉWEB, vos factures sont déjà au bon format et votre circuit de transmission est prêt avant l’échéance.",
  },
];

const ETAPES = [
  ["🧾", "Création au format Factur-X", "Mentions obligatoires vérifiées, numérotation continue, PDF lisible et données structurées dans le même fichier."],
  ["🔗", "Transmission via une plateforme agréée", "Vos factures partent vers vos clients par une plateforme agréée (PA) partenaire, comme l’exige la réforme."],
  ["📡", "Suivi des statuts", "Déposée, reçue, approuvée, refusée, encaissée… vous voyez où en est chaque facture, en temps réel."],
  ["📥", "Réception des factures fournisseurs", "Les factures de vos fournisseurs arrivent dans votre espace : vous les approuvez, les refusez ou les marquez payées."],
  ["📤", "E-reporting", "Les données de vos ventes hors factures électroniques sont préparées pour la déclaration à l’administration."],
  ["🤖", "Des collaborateurs IA pour vous aider", "Camille surveille vos factures et vous alerte ; Lucas, l’Assistant Finance, répond à vos questions sur vos chiffres."],
];

const CIRCUIT = [
  ["Vous", "créez la facture"],
  ["NUMÉWEB", "vérifie et met au format Factur-X"],
  ["Plateforme agréée", "transmet la facture"],
  ["Votre client", "la reçoit et répond"],
];

export default function FacturationElectroniquePage() {
  const session = useSession();
  return (
    <main>
      <Container>
        <section className="nw-rfe-hero">
          <div>
            <Kicker>Réforme de la facturation électronique</Kicker>
            <h1 className="nw-rfe-titre">
              La facturation électronique, <span className="nw-accent">intégrée à votre équipe IA</span>
            </h1>
            <p className="nw-rfe-texte">
              La réforme 2026 rend la facture électronique obligatoire pour toutes les entreprises françaises. Dans NUMÉWEB,
              elle fait partie de la plateforme : vos factures sont créées au bon format, transmises via une plateforme agréée
              partenaire et suivies par Camille, votre collaboratrice IA dédiée.
            </p>
            <div className="nw-btn-row">
              <PrimaryBtnLink href={session ? "/factures" : "/inscription"}>
                {session ? "Ouvrir mes factures →" : "Créer le compte de mon entreprise →"}
              </PrimaryBtnLink>
              <BtnLink href="/services/facturation-electronique">Rencontrer Camille</BtnLink>
            </div>
          </div>
          <div className="nw-rfe-portrait" aria-hidden="true">
            <Image src="/profiles/camille-photo-profil.png" alt="" width={427} height={640} priority />
            <div className="nw-rfe-badge">
              <strong>Camille</strong>
              <span>Facturation électronique & conformité</span>
            </div>
          </div>
        </section>

        <section className="nw-section">
          <TitreSection
            kicker="Calendrier"
            titre="Ce que la réforme change, et quand"
            texte="Les factures entre entreprises (B2B) passent toutes au format électronique, via une plateforme agréée."
          />
          <div className="nw-etapes">
            {CALENDRIER.map((c) => (
              <div key={c.date} className="nw-etape">
                <div className="nw-etape-num" style={{ width: "auto", padding: "0 12px" }}>
                  {c.date}
                </div>
                <h3>{c.titre}</h3>
                <p>{c.texte}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="nw-section">
          <TitreSection
            kicker="Le circuit"
            titre="De votre facture à votre client"
            texte="NUMÉWEB s’occupe de tout ce qui se passe entre la création et la réception."
          />
          <div className="nw-rfe-circuit">
            {CIRCUIT.map(([qui, quoi], i) => (
              <div key={qui} className={`nw-rfe-maillon${qui === "NUMÉWEB" ? " fort" : ""}`}>
                <span className="nw-rfe-num">{i + 1}</span>
                <strong>{qui}</strong>
                <span>{quoi}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="nw-section">
          <TitreSection
            kicker="Ce que fait NUMÉWEB"
            titre="Tout le cycle de la facture, pris en charge"
            texte="Émission, transmission, suivi, réception et déclarations : tout est dans votre espace."
          />
          <div className="nw-rfe-grille">
            {ETAPES.map(([icone, titre, texte]) => (
              <div key={titre} className="nw-etape">
                <div className="nw-rfe-icone" aria-hidden="true">
                  {icone}
                </div>
                <h3>{titre}</h3>
                <p>{texte}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="nw-final">
          <div className="nw-final-fond" aria-hidden="true" />
          <h2>Passez à la facturation électronique avec vos collaborateurs IA</h2>
          <p>
            Et profitez du reste de la plateforme : communication, marketing, ventes, site web… chaque pôle a ses
            assistants IA.
          </p>
          <div className="nw-final-actions">
            <Link href={session ? "/factures" : "/inscription"} className="nw-final-bouton">
              {session ? "Ouvrir mes factures" : "Créer le compte de mon entreprise"} <span aria-hidden="true">→</span>
            </Link>
            <Link href="/services" className="nw-final-bouton secondaire">
              Voir tous les collaborateurs IA
            </Link>
          </div>
        </section>
      </Container>
    </main>
  );
}
