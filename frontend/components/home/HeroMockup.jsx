import Image from "next/image";
// Aperçu du logiciel affiché dans le héros de l'accueil (purement visuel).
const BARRES = [42, 55, 48, 66, 60, 74, 69, 82, 78, 92];
const FACTURES = [
  { n: "F-2026-00042", c: "Boulangerie Martin", m: "2 160,00 €", e: "Payée", t: "vert" },
  { n: "F-2026-00041", c: "Cabinet Durand", m: "1 044,00 €", e: "Déposée", t: "bleu" },
  { n: "F-2026-00040", c: "Atelier Bois & Co", m: "1 140,00 €", e: "En retard", t: "orange" },
];

export default function HeroMockup() {
  return (
    <div className="nw-mock-wrap" aria-hidden="true">
      <div className="nw-mock">
        <div className="nw-mock-barre">
          <span /><span /><span />
          <div className="nw-mock-url">app.numeweb.com/tableau-de-bord</div>
        </div>
        <div className="nw-mock-corps">
          <aside className="nw-mock-side">
            <div className="nw-mock-logo">
              <Image src="/logo-numeweb.png" alt="" width={22} height={22} /> NUMÉWEB
            </div>
            {[
              ["📊", "Tableau de bord", true],
              ["🧾", "Factures"],
              ["💬", "Assistant Finance"],
              ["⚡", "Automatisations"],
              ["🤖", "Collaborateurs IA"],
              ["🌐", "Site web"],
            ].map(([i, l, a]) => (
              <div key={l} className={`nw-mock-nav${a ? " actif" : ""}`}>
                <span>{i}</span> {l}
              </div>
            ))}
          </aside>
          <div className="nw-mock-main">
            <div className="nw-mock-titre">
              <div>
                <div className="nw-mock-sur">Bonjour 👋</div>
                <strong>Votre activité ce mois-ci</strong>
              </div>
              <div className="nw-mock-pill">Décembre 2026</div>
            </div>
            <div className="nw-mock-kpis">
              {[
                ["Chiffre d’affaires", "48 320 €", "+12,4 %"],
                ["Factures payées", "92 %", "+3,1 %"],
                ["Temps gagné", "31 h", "+6 h"],
              ].map(([l, v, d]) => (
                <div key={l} className="nw-mock-kpi">
                  <span>{l}</span>
                  <strong>{v}</strong>
                  <em>{d}</em>
                </div>
              ))}
            </div>
            <div className="nw-mock-bas">
              <div className="nw-mock-carte">
                <div className="nw-mock-carte-titre">Encaissements</div>
                <div className="nw-mock-graph">
                  {BARRES.map((h, i) => (
                    <div key={i} style={{ height: `${h}%`, animationDelay: `${300 + i * 60}ms` }} />
                  ))}
                </div>
              </div>
              <div className="nw-mock-carte">
                <div className="nw-mock-carte-titre">Dernières factures</div>
                {FACTURES.map((f) => (
                  <div key={f.n} className="nw-mock-ligne">
                    <div>
                      <strong>{f.n}</strong>
                      <span>{f.c}</span>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <strong>{f.m}</strong>
                      <i className={`nw-mock-etat ${f.t}`}>{f.e}</i>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="nw-flottant nw-flottant-1">
        <div className="nw-flottant-icone vert">✓</div>
        <div>
          <strong>Facture payée</strong>
          <span>F-2026-00042 · 2 160 €</span>
        </div>
      </div>
      <div className="nw-flottant nw-flottant-2">
        <Image src="/profiles/lucas-photo-profil.png" alt="" width={34} height={51} />
        <div>
          <strong>Lucas, assistant Finance</strong>
          <span>3 relances prêtes à envoyer</span>
        </div>
      </div>
      <div className="nw-flottant nw-flottant-3">
        <div className="nw-flottant-icone">⚡</div>
        <div>
          <strong>27 automatisations</strong>
          <span>actives cette semaine</span>
        </div>
      </div>
    </div>
  );
}
