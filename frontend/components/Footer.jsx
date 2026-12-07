import Link from "next/link";
import { NAVIGATION } from "../lib/navigation";

export default function Footer() {
  const groupes = NAVIGATION.filter((n) => n.enfants);
  return (
    <footer className="nw-footer">
      <div className="nw-footer-inner">
        <div>
          <Link href="/" className="nw-logo" style={{ marginBottom: 12, padding: 0 }}>
            <img src="/logo-numeweb.png" alt="" style={{ width: 30, height: 30 }} />
            <span>NUMÉWEB</span>
          </Link>
          <p style={{ margin: 0, color: "#64748b", fontSize: 14, lineHeight: 1.6, maxWidth: 320 }}>
            Pilotez, automatisez et facturez avec des collaborateurs IA spécialisés.
          </p>
        </div>
        {groupes.map((g) => (
          <div key={g.label}>
            <h4>{g.label}</h4>
            {g.enfants.map((e) => (
              <Link key={e.href} href={e.href}>
                {e.label}
              </Link>
            ))}
          </div>
        ))}
        <div>
          <h4>NUMÉWEB</h4>
          <Link href="/abonnements">Abonnements</Link>
          <Link href="/connexion">Connexion</Link>
          <Link href="/inscription">Créer un compte</Link>
        </div>
      </div>
      <div className="nw-footer-bas">© {new Date().getFullYear()} NUMÉWEB. Tous droits réservés.</div>
    </footer>
  );
}
