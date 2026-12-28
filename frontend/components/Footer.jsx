import Link from "next/link";
import LogoNW from "./marque/LogoNW";
import { NAVIGATION } from "../lib/navigation";
import { SERVICES } from "../lib/services";
import ChoixLangue from "./ChoixLangue";

export default function Footer() {
  const plateforme = NAVIGATION.find((n) => n.label === "Plateforme")?.enfants || [];
  return (
    <footer className="nw-footer">
      <div className="nw-footer-inner">
        <div>
          <Link href="/" className="nw-logo" style={{ marginBottom: 12, padding: 0 }}>
            <LogoNW largeur={40} />
            <span translate="no">NUMEWEB</span>
          </Link>
          <p style={{ margin: 0, color: "#64748b", fontSize: 14, lineHeight: 1.6, maxWidth: 320 }}>
            Vos collaborateurs IA pour la communication, le marketing, les ventes, votre site web et vos factures.
          </p>
        </div>
        <div>
          <h4>Collaborateurs IA</h4>
          {SERVICES.map((s) => (
            <Link key={s.slug} href={`/services/${s.slug}`}>
              {s.name}
            </Link>
          ))}
        </div>
        <div>
          <h4>Plateforme</h4>
          {plateforme.map((e) => (
            <Link key={e.href} href={e.href}>
              {e.label}
            </Link>
          ))}
        </div>
        <div>
          <h4>NUMEWEB</h4>
          <Link href="/abonnements">Abonnements</Link>
          <Link href="/inscription">Créer un compte</Link>
          <Link href="/connexion">Connexion</Link>
        </div>
      </div>
      <div className="nw-footer-bas">
        <span>© {new Date().getFullYear()} NUMEWEB. Tous droits réservés.</span>
        <nav className="nw-footer-legal" aria-label="Informations légales">
          <Link href="/mentions-legales">Mentions légales</Link>
          <Link href="/conditions-generales">Conditions générales</Link>
          <Link href="/confidentialite">Confidentialité</Link>
          <Link href="/confidentialite#cookies">Cookies</Link>
        </nav>
        <ChoixLangue />
      </div>
    </footer>
  );
}
