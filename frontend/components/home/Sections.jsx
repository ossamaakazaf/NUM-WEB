"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";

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
        kicker="Fonctionnalités"
        titre="Tout ce qu’il faut pour piloter votre activité"
        texte="Factures, finances, automatisations et collaborateurs IA réunis dans une seule interface claire."
      />
      <div className="nw-bento">
        <Link href="/factures" className="nw-tuile nw-tuile-large">
          <div className="nw-tuile-texte">
            <span className="nw-tuile-tag">Réforme 2026</span>
            <h3>Facturation électronique conforme</h3>
            <p>Créez, émettez et suivez vos factures Factur-X. Numérotation sans trou, statuts en temps réel, e-reporting.</p>
            <span className="nw-tuile-lien">Ouvrir les factures <b>→</b></span>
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

        <Link href="/assistant-finance" className="nw-tuile">
          <div className="nw-tuile-texte">
            <span className="nw-tuile-tag">IA</span>
            <h3>Assistant Finance</h3>
            <p>Posez vos questions sur votre trésorerie, en français.</p>
          </div>
          <div className="nw-v-chat">
            <div className="nw-v-bulle moi">Qui ne m’a pas encore payé ?</div>
            <div className="nw-v-bulle ia">2 factures en retard pour 2 184 €. Je prépare les relances ?</div>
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
            <h3>22 collaborateurs IA</h3>
            <p>Marketing, ventes, support, juridique, RH… un expert par métier.</p>
          </div>
          <div className="nw-v-avatars">
            {["alex", "julia", "lucas", "emma", "marc", "sofia"].map((p) => (
              <Image key={p} src={`/profiles/${p}-photo-profil.png`} alt="" width={46} height={69} />
            ))}
            <span>+16</span>
          </div>
        </Link>

        <Link href="/interface/site-web" className="nw-tuile">
          <div className="nw-tuile-texte">
            <span className="nw-tuile-tag">Site web</span>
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
    { fin: 9, suffixe: "", label: "pôles métier couverts par l’IA" },
    { fin: 22, suffixe: "", label: "collaborateurs IA spécialisés" },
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
    ["01", "Connectez vos outils", "Messagerie, agenda, paiements, documents : NUMÉWEB centralise tout en quelques clics."],
    ["02", "Choisissez vos collaborateurs IA", "Activez les pôles dont vous avez besoin : finance, marketing, ventes, support…"],
    ["03", "Pilotez et automatisez", "Suivez vos indicateurs, émettez vos factures et laissez l’IA gérer le répétitif."],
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
    "Mes factures seront-elles conformes à la réforme de 2026 ?",
    "Oui. NUMÉWEB produit des factures Factur-X avec toutes les mentions obligatoires, une numérotation continue et le suivi des statuts, et se connecte à une plateforme agréée pour l’envoi.",
  ],
  [
    "Faut-il des compétences techniques ?",
    "Non. Tout se fait depuis l’interface, en français. Les collaborateurs IA vous guident et préparent le travail à votre place.",
  ],
  [
    "Mes données sont-elles en sécurité ?",
    "Vos données restent dans votre espace, l’accès est protégé et les assistants IA travaillent en lecture seule sur vos factures.",
  ],
  [
    "Puis-je commencer avec un seul service ?",
    "Oui. Activez uniquement ce dont vous avez besoin, par exemple la facturation, puis ajoutez d’autres pôles quand vous le souhaitez.",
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
  const [envoye, setEnvoye] = useState(false);
  return (
    <section className="nw-final">
      <div className="nw-final-fond" aria-hidden="true" />
      <h2>Prêt à gagner du temps chaque semaine ?</h2>
      <p>Rejoignez la bêta NUMÉWEB et recevez vos accès, des exemples d’automatisations et des modèles de tableaux de bord.</p>
      {envoye ? (
        <div className="nw-final-ok">Merci ! Votre demande d’accès est bien enregistrée ✅</div>
      ) : (
        <form
          className="nw-final-form"
          onSubmit={(e) => {
            e.preventDefault();
            setEnvoye(true);
          }}
        >
          <input type="email" required placeholder="votre@email.fr" aria-label="Adresse e-mail" />
          <button type="submit">Demander l’accès</button>
        </form>
      )}
      <div className="nw-final-points">
        <span>✓ Sans engagement</span>
        <span>✓ Conforme réforme 2026</span>
        <span>✓ Support en français</span>
      </div>
    </section>
  );
}
