import Link from "next/link";
import Image from "next/image";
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
            <Image src="/logo-numeweb.png" alt="" width={30} height={30} style={{ width: 30, height: 30 }} />
            <span translate="no">NUMÉWEB</span>
          </Link>
          <p style={{ margin: 0, color: "#64748b", fontSize: 14, lineHeight: 1.6, maxWidth: 320 }}>
            La plateforme de collaborateurs IA pour les entreprises : communication, marketing, ventes, site web et
            facturation électronique conforme à la réforme 2026.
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
          <h4>NUMÉWEB</h4>
          <Link href="/abonnements">Abonnements</Link>
          <Link href="/inscription">Créer un compte</Link>
          <Link href="/connexion">Connexion</Link>
        </div>
      </div>
      <div className="nw-footer-bas">
        <span>© {new Date().getFullYear()} NUMÉWEB. Tous droits réservés.</span>
        <ChoixLangue />
      </div>
    </footer>
  );
}
