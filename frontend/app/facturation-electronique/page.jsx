"use client";

// Présentation de la facturation électronique dans NUMEWEB : le standard européen
// pour tous, puis le cas de la France (réforme 2026, plateforme agréée).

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
      "Avec NUMEWEB, vos factures sont déjà au bon format et votre circuit de transmission est prêt avant l’échéance.",
  },
];

const ETAPES = [
  ["Création au standard européen", "Factur-X (EN 16931) : un PDF lisible et des données structurées dans le même fichier, mentions vérifiées et numérotation continue."],
  ["Suivi des statuts", "Déposée, reçue, approuvée, refusée, encaissée : vous voyez où en est chaque facture."],
  ["Factures fournisseurs", "Elles arrivent dans votre espace : vous les approuvez, les refusez ou les marquez payées."],
  ["Collaborateurs IA", "Camille surveille vos factures ; Lucas, l’Assistant Finance, répond à vos questions sur vos chiffres."],
];

const CIRCUIT = [
  ["Vous", "créez la facture"],
  ["NUMEWEB", "vérifie et met au format Factur-X"],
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
            <Kicker>Facturation électronique</Kicker>
            <h1 className="nw-rfe-titre">
              La facturation électronique, <span className="nw-accent">intégrée à votre équipe IA</span>
            </h1>
            <p className="nw-rfe-texte">
              De plus en plus de pays rendent la facture électronique obligatoire entre entreprises. Avec NUMEWEB, vos
              factures sont créées au standard européen et suivies par Camille, votre collaboratrice IA.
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
            kicker="Pour toutes les entreprises"
            titre="Tout le cycle de la facture"
          />
          <div className="nw-rfe-grille">
            {ETAPES.map(([titre, texte], i) => (
              <div key={titre} className="nw-etape">
                <div className="nw-etape-num">{String(i + 1).padStart(2, "0")}</div>
                <h3>{titre}</h3>
                <p>{texte}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="nw-section">
          <TitreSection
            kicker="En France"
            titre="La réforme 2026, déjà prise en charge"
            texte="Les factures entre entreprises passent au format électronique et transitent par une plateforme agréée : NUMEWEB les y transmet pour vous."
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
            kicker="Le circuit en France"
            titre="De votre facture à votre client"
          />
          <div className="nw-rfe-circuit">
            {CIRCUIT.map(([qui, quoi], i) => (
              <div key={qui} className={`nw-rfe-maillon${qui === "NUMEWEB" ? " fort" : ""}`}>
                <span className="nw-rfe-num">{i + 1}</span>
                <strong>{qui}</strong>
                <span>{quoi}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="nw-final">
          <div className="nw-final-fond" aria-hidden="true" />
          <h2>Passez à la facturation électronique</h2>
          <p>Et profitez du reste de la plateforme : chaque pôle a ses assistants IA.</p>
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
