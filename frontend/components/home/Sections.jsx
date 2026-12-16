"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { SERVICES } from "../../lib/services";

const NB_POLES = SERVICES.length;
const NB_COLLABORATEURS = SERVICES.reduce((n, s) => n + s.people.length, 0);

const OUTILS = [
  ["Gmail", "gmail", "#EA4335"],
  ["Google Drive", "googledrive", "#1FA463"],
  ["Google Agenda", "googlecalendar", "#4285F4"],
  ["Google Sheets", "googlesheets", "#0F9D58"],
  ["Microsoft 365", "microsoft365", "#D83B01"],
  ["Outlook", "microsoftoutlook", "#0078D4"],
  ["Teams", "microsoftteams", "#6264A7"],
  ["Stripe", "stripe", "#635BFF"],
  ["LinkedIn", "linkedin", "#0A66C2"],
  ["WhatsApp", "whatsapp", "#25D366"],
  ["HubSpot", "hubspot", "#FF7A59"],
  ["Notion", "notion", "#111827"],
  ["Slack", "slack", "#4A154B"],
];

export function TitreSection({ kicker, titre, texte }) {
  return (
    <div className="nw-sec-tete">
      {kicker && <div className="nw-sec-kicker">{kicker}</div>}
      <h2>{titre}</h2>
      {texte && <p>{texte}</p>}
    </div>
  );
}

// Bandeau défilant des outils connectés.
export function BandeauOutils() {
  const liste = [...OUTILS, ...OUTILS];
  return (
    <section className="nw-bandeau">
      <p>Se connecte aux outils que vous utilisez déjà</p>
      <div className="nw-bandeau-piste">
        <div className="nw-bandeau-defile">
          {liste.map(([nom, slug, couleur], i) => (
            <div key={i} className="nw-bandeau-item" aria-hidden={i >= OUTILS.length}>
              <span
                className="nw-bandeau-logo"
                style={{
                  background: couleur,
                  WebkitMask: `url(https://cdn.jsdelivr.net/npm/simple-icons@v11/icons/${slug}.svg) center / contain no-repeat`,
                  mask: `url(https://cdn.jsdelivr.net/npm/simple-icons@v11/icons/${slug}.svg) center / contain no-repeat`,
                }}
              />
              {nom}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// Grille « bento » des fonctionnalités.
export function Bento() {
  return (
    <section className="nw-section">
      <TitreSection
        kicker="La plateforme"
        titre="Une plateforme, tous vos collaborateurs IA"
        texte="Vos assistants IA communiquent, vendent, créent votre site et gèrent votre facturation électronique, depuis une seule interface."
      />
      <div className="nw-bento">
        <Link href="/facturation-electronique" className="nw-tuile nw-tuile-large">
          <div className="nw-tuile-texte">
            <span className="nw-tuile-tag">Réforme 2026 · intégrée</span>
            <h3>Facturation électronique (RFE)</h3>
            <p>
              Factures Factur-X transmises via une plateforme agréée partenaire, statuts suivis en temps réel, factures
              fournisseurs reçues et e-reporting. Camille, votre collaboratrice IA, s’en occupe.
            </p>
            <span className="nw-tuile-lien">Comprendre la réforme <b>→</b></span>
          </div>
          <div className="nw-tuile-visuel nw-v-factures">
            {[
              ["F-2026-00042", "Payée", "vert", "2 160 €"],
              ["F-2026-00041", "Déposée", "bleu", "1 044 €"],
              ["F-2026-00040", "Émise", "gris", "1 140 €"],
              ["F-2026-00039", "Payée", "vert", "980 €"],
            ].map(([n, e, t, m], i) => (
              <div key={n} className="nw-v-ligne" style={{ animationDelay: `${i * 90}ms` }}>
                <span className="nw-v-doc">🧾</span>
                <strong>{n}</strong>
                <i className={`nw-mock-etat ${t}`}>{e}</i>
                <b>{m}</b>
              </div>
            ))}
          </div>
        </Link>

        <Link href="/services/marketing" className="nw-tuile">
          <div className="nw-tuile-texte">
            <span className="nw-tuile-tag">Communication & Marketing</span>
            <h3>Votre visibilité, prise en main</h3>
            <p>Posts, campagnes, contenus : vos assistants préparent, vous validez.</p>
          </div>
          <div className="nw-v-chat">
            <div className="nw-v-bulle moi">Prépare 3 posts LinkedIn pour notre nouvelle offre</div>
            <div className="nw-v-bulle ia">Voici 3 propositions avec leurs visuels. Je les programme ?</div>
          </div>
        </Link>

        <Link href="/automatisations" className="nw-tuile">
          <div className="nw-tuile-texte">
            <span className="nw-tuile-tag">Automatisations</span>
            <h3>Le répétitif disparaît</h3>
            <p>Relances, classement, rapports : NUMÉWEB s’en occupe.</p>
          </div>
          <div className="nw-v-flux">
            <span>📩 Devis sans réponse</span>
            <i />
            <span>🤖 Relance rédigée</span>
            <i />
            <span>✅ Envoyée</span>
          </div>
        </Link>

        <Link href="/services" className="nw-tuile">
          <div className="nw-tuile-texte">
            <span className="nw-tuile-tag">Équipe IA</span>
            <h3>{NB_COLLABORATEURS} collaborateurs IA</h3>
            <p>{NB_POLES} pôles : marketing, communication, ventes, facturation, support, RH, juridique… un expert par métier.</p>
          </div>
          <div className="nw-v-avatars">
            {["alex", "julia", "lucas", "emma", "marc", "sofia"].map((p) => (
              <Image key={p} src={`/profiles/${p}-photo-profil.png`} alt="" width={46} height={69} />
            ))}
            <span>+{NB_COLLABORATEURS - 6}</span>
          </div>
        </Link>

        <Link href="/interface/site-web" className="nw-tuile">
          <div className="nw-tuile-texte">
            <span className="nw-tuile-tag">Création de site IA</span>
            <h3>Votre site en quelques minutes</h3>
            <p>Décrivez votre activité, l’IA construit les pages.</p>
          </div>
          <div className="nw-v-site">
            <div className="a" />
            <div className="b" />
            <div className="c"><span /><span /><span /></div>
          </div>
        </Link>
      </div>
    </section>
  );
}

function Compteur({ fin, suffixe = "", decimales = 0 }) {
  const ref = useRef(null);
  const [val, setVal] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVal(fin);
      return undefined;
    }
    let raf;
    const obs = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      obs.disconnect();
      const t0 = performance.now();
      const pas = (t) => {
        const p = Math.min(1, (t - t0) / 1200);
        setVal(fin * (1 - Math.pow(1 - p, 3)));
        if (p < 1) raf = requestAnimationFrame(pas);
      };
      raf = requestAnimationFrame(pas);
    });
    obs.observe(el);
    return () => {
      obs.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [fin]);
  return (
    <span ref={ref}>
      {val.toLocaleString("fr-FR", { minimumFractionDigits: decimales, maximumFractionDigits: decimales })}
      {suffixe}
    </span>
  );
}

export function Chiffres() {
  const items = [
    { fin: NB_POLES, suffixe: "", label: "pôles métier couverts par l’IA" },
    { fin: NB_COLLABORATEURS, suffixe: "", label: "collaborateurs IA spécialisés" },
    { fin: 100, suffixe: " %", label: "factures au format Factur-X" },
    { texte: "24/7", label: "assistants IA disponibles" },
  ];
  return (
    <section className="nw-chiffres">
      {items.map((it) => (
        <div key={it.label} className="nw-chiffre">
          <strong>
            {it.texte || <Compteur fin={it.fin} suffixe={it.suffixe} />}
          </strong>
          <span>{it.label}</span>
        </div>
      ))}
    </section>
  );
}

export function Etapes() {
  const etapes = [
    ["01", "Créez le compte de votre entreprise", "Votre e-mail, un mot de passe et votre SIREN : votre espace est prêt en deux minutes."],
    ["02", "Choisissez vos collaborateurs IA", "Communication, marketing, ventes, facturation électronique… activez les pôles dont vous avez besoin."],
    ["03", "Ils travaillent pour vous", "Contenus, relances, site web, factures transmises via la plateforme agréée : vous validez, ils exécutent."],
  ];
  return (
    <section className="nw-section">
      <TitreSection kicker="Comment ça marche" titre="Opérationnel en trois étapes" />
      <div className="nw-etapes">
        {etapes.map(([n, t, d]) => (
          <div key={n} className="nw-etape">
            <div className="nw-etape-num">{n}</div>
            <h3>{t}</h3>
            <p>{d}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

const QUESTIONS = [
  [
    "Qu’est-ce que NUMÉWEB ?",
    "Une plateforme de collaborateurs IA pour les entreprises. Chaque pôle (communication, marketing, ventes, relation client, facturation électronique, finances, RH, juridique…) a ses assistants IA spécialisés, qui préparent et exécutent le travail répétitif depuis une seule interface.",
  ],
  [
    "Qu’est-ce que la réforme de la facturation électronique (RFE) ?",
    "À partir du 1er septembre 2026, toutes les entreprises françaises devront pouvoir recevoir des factures électroniques, et les grandes entreprises et ETI devront en émettre. Les PME, TPE et micro-entreprises devront en émettre à partir du 1er septembre 2027. Les factures passent alors par une plateforme agréée (PA).",
  ],
  [
    "Mes factures seront-elles conformes ?",
    "Oui. NUMÉWEB produit des factures Factur-X avec les mentions obligatoires et une numérotation continue, les transmet via une plateforme agréée partenaire, suit leurs statuts et prépare votre e-reporting.",
  ],
  [
    "Faut-il des compétences techniques ?",
    "Non. Tout se fait depuis l’interface, en français. Les collaborateurs IA vous guident et préparent le travail à votre place.",
  ],
  [
    "Mes données sont-elles en sécurité ?",
    "Chaque entreprise a son espace protégé par mot de passe : vos factures et vos informations ne sont visibles que par les membres de votre équipe.",
  ],
  [
    "Puis-je commencer avec un seul service ?",
    "Oui. Commencez par exemple par la facturation électronique, puis ajoutez d’autres pôles de collaborateurs IA quand vous le souhaitez.",
  ],
];

export function Faq() {
  const [ouvert, setOuvert] = useState(0);
  return (
    <section className="nw-section nw-faq">
      <TitreSection kicker="FAQ" titre="Questions fréquentes" />
      <div className="nw-faq-liste">
        {QUESTIONS.map(([q, r], i) => (
          <div key={q} className={`nw-faq-item${ouvert === i ? " ouvert" : ""}`}>
            <button type="button" onClick={() => setOuvert(ouvert === i ? -1 : i)} aria-expanded={ouvert === i}>
              {q}
              <span className="nw-faq-plus" aria-hidden="true" />
            </button>
            <div className="nw-faq-rep">
              <p>{r}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function AppelFinal() {
  return (
    <section className="nw-final">
      <div className="nw-final-fond" aria-hidden="true" />
      <h2>Prêt à travailler avec vos collaborateurs IA ?</h2>
      <p>
        Créez le compte de votre entreprise : vos assistants IA et la facturation électronique conforme à la réforme 2026
        sont prêts en quelques minutes.
      </p>
      <div className="nw-final-actions">
        <Link href="/inscription" className="nw-final-bouton">
          Créer le compte de mon entreprise <span aria-hidden="true">→</span>
        </Link>
        <Link href="/services" className="nw-final-bouton secondaire">
          Voir les collaborateurs IA
        </Link>
      </div>
      <div className="nw-final-points">
        <span>✓ Inscription en deux minutes</span>
        <span>✓ Conforme réforme 2026</span>
        <span>✓ Support en français</span>
      </div>
    </section>
  );
}
