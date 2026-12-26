"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { NAVIGATION, ESPACE } from "../lib/navigation";
import { useSession, deconnecter } from "../lib/compte";
import Image from "next/image";

function estActif(pathname, href) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href + "/");
}

function Chevron() {
  return (
    <svg className="nw-chevron" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M5 7.5 10 12.5 15 7.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Entrée d'un sous-menu : un lien, ou une action (déconnexion)
function ElementMenu({ e, pathname, role }) {
  const contenu = (
    <>
      <span className="nw-menu-icone" aria-hidden="true">{e.icone}</span>
      <span>
        <div className="nw-menu-titre">{e.label}</div>
        <div className="nw-menu-desc">{e.desc}</div>
      </span>
    </>
  );
  if (e.action === "deconnexion") {
    return (
      <button type="button" role={role} className="nw-menu-lien nw-menu-action" onClick={deconnecter}>
        {contenu}
      </button>
    );
  }
  return (
    <Link href={e.href} role={role} className={`nw-menu-lien${pathname === e.href ? " actif" : ""}`}>
      {contenu}
    </Link>
  );
}

export default function Header() {
  const pathname = usePathname() || "/";
  const session = useSession();
  const menu = session ? [...NAVIGATION, ESPACE] : NAVIGATION;
  const [ouvert, setOuvert] = useState(null); // menu déroulant ouvert (bureau)
  const [mobile, setMobile] = useState(false);
  const [defile, setDefile] = useState(false);
  const [progression, setProgression] = useState(0);
  const fermeture = useRef(null);
  const navRef = useRef(null);

  // Ferme les menus quand on change de page (sans effet, cf. règle react-hooks).
  const [page, setPage] = useState(pathname);
  if (page !== pathname) {
    setPage(pathname);
    setOuvert(null);
    setMobile(false);
  }

  useEffect(() => {
    function onScroll() {
      const h = document.documentElement;
      const max = h.scrollHeight - h.clientHeight;
      setDefile(h.scrollTop > 8);
      setProgression(max > 0 ? Math.min(100, (h.scrollTop / max) * 100) : 0);
    }
    function onKey(e) {
      if (e.key === "Escape") {
        setOuvert(null);
        setMobile(false);
      }
    }
    function onClick(e) {
      if (navRef.current && !navRef.current.contains(e.target)) setOuvert(null);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, []);

  function entrer(label) {
    clearTimeout(fermeture.current);
    setOuvert(label);
  }
  function sortir() {
    clearTimeout(fermeture.current);
    fermeture.current = setTimeout(() => setOuvert(null), 140);
  }

  return (
    <header className={`nw-header${defile ? " nw-defile" : ""}`}>
      <div className="nw-header-inner">
        <Link href="/" className="nw-logo" aria-label="NUMÉWEB, accueil">
          <Image src="/logo-numeweb.png" alt="" width={34} height={34} priority />
          <span translate="no">NUMÉWEB</span>
        </Link>

        <nav className="nw-nav" ref={navRef} aria-label="Navigation principale">
          {menu.map((item) =>
            item.enfants ? (
              <div
                key={item.label}
                className={`nw-nav-item${ouvert === item.label ? " ouvert" : ""}`}
                onMouseEnter={() => entrer(item.label)}
                onMouseLeave={sortir}
              >
                <button
                  type="button"
                  className={`nw-nav-lien${item.enfants.some((e) => e.href && estActif(pathname, e.href)) ? " actif" : ""}`}
                  aria-expanded={ouvert === item.label}
                  onClick={() => setOuvert(ouvert === item.label ? null : item.label)}
                >
                  {item.label}
                  <Chevron />
                </button>
                <div className="nw-menu" role="menu">
                  {item.enfants.map((e) => (
                    <ElementMenu key={e.label} e={e} pathname={pathname} role="menuitem" />
                  ))}
                </div>
              </div>
            ) : (
              <div key={item.href} className="nw-nav-item">
                <Link href={item.href} className={`nw-nav-lien${estActif(pathname, item.href) ? " actif" : ""}`}>
                  {item.label}
                </Link>
              </div>
            )
          )}
        </nav>

        <div className="nw-header-actions">
          {/* Un seul bouton : « Connexion » (se connecter ou créer son compte),
              remplacé par le nom de l'utilisateur une fois connecté. */}
          {session === null && (
            <Link href="/connexion" className="nw-cta">
              Connexion <span aria-hidden="true">→</span>
            </Link>
          )}
          {session && (
            <Link
              href="/compte"
              className={`nw-nav-lien nw-compte-lien${estActif(pathname, "/compte") ? " actif" : ""}`}
              title={`${session.user.name} · ${session.organization.name} — Mon compte`}
            >
              <span className="nw-compte-initiale" aria-hidden="true">{session.user.name.slice(0, 1).toUpperCase()}</span>
              <span translate="no">{session.user.name}</span>
            </Link>
          )}
          <button
            type="button"
            className={`nw-burger${mobile ? " ouvert" : ""}`}
            aria-label={mobile ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={mobile}
            onClick={() => setMobile(!mobile)}
          >
            <span />
          </button>
        </div>
      </div>

      <div className={`nw-mobile${mobile ? " ouvert" : ""}`}>
        <div className="nw-mobile-inner">
          {menu.map((item) =>
            item.enfants ? (
              <div key={item.label}>
                <div className="nw-mobile-groupe">{item.label}</div>
                {item.enfants.map((e) => (
                  <ElementMenu key={e.label} e={e} pathname={pathname} />
                ))}
              </div>
            ) : (
              <Link key={item.href} href={item.href} className={`nw-nav-lien${estActif(pathname, item.href) ? " actif" : ""}`}>
                {item.label}
              </Link>
            )
          )}
        </div>
      </div>

      <div className="nw-progress" style={{ width: `${progression}%` }} aria-hidden="true" />
    </header>
  );
}
