// Mise en page commune des pages légales
import Link from "next/link";
import { aCompleter, DATE_CONDITIONS } from "../../lib/legal";

// Valeur d'une mention légale, ou repère visible si elle manque encore
export function Mention({ v }) {
  if (aCompleter(v)) return <mark className="nw-legal-manque">à compléter</mark>;
  return <span translate="no">{v}</span>;
}

export default function PageLegale({ titre, intro, date = DATE_CONDITIONS, children }) {
  return (
    <main className="nw-legal">
      <p className="nw-legal-fil">
        <Link href="/">Accueil</Link> › {titre}
      </p>
      <h1>{titre}</h1>
      <p className="nw-legal-date">En vigueur au {date}</p>
      {intro && <p className="nw-legal-intro">{intro}</p>}
      {children}
      <p className="nw-legal-langue">
        Ce document est rédigé en français. Une traduction automatique peut être affichée dans la langue de votre
        navigateur pour faciliter la lecture : seule la version française fait foi.
      </p>
      <nav className="nw-legal-liens" aria-label="Documents légaux">
        <Link href="/mentions-legales">Mentions légales</Link>
        <Link href="/conditions-generales">Conditions générales</Link>
        <Link href="/confidentialite">Confidentialité</Link>
        <Link href="/confidentialite#cookies">Cookies</Link>
      </nav>
    </main>
  );
}
