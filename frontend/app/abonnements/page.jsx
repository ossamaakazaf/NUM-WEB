import { Container, Kicker, PrimaryBtnLink, BtnLink } from "../../components/Ui";
import { TitreSection } from "../../components/home/Sections";

// Offres NUMÉWEB. Les tarifs seront affichés ici dès qu'ils seront fixés.
const OFFRES = [
  {
    nom: "Essentiel",
    pour: "Pour démarrer",
    points: [
      "Facturation électronique conforme à la réforme 2026",
      "Tableau de bord et indicateurs",
      "Vos premiers collaborateurs IA",
      "3 outils connectés",
    ],
  },
  {
    nom: "Pro",
    pour: "Pour accélérer",
    mise: true,
    points: [
      "Tout Essentiel",
      "Tous les pôles de collaborateurs IA",
      "Création de site IA",
      "Automatisations avancées",
    ],
  },
  {
    nom: "Entreprise",
    pour: "Sur mesure",
    points: ["Tout Pro", "Intégrations spécifiques", "Sécurité renforcée", "Accompagnement dédié"],
  },
];

export default function AbonnementsPage() {
  return (
    <main>
      <Container>
        <div style={{ textAlign: "center" }}>
          <Kicker>Abonnements</Kicker>
          <h1 className="nw-rfe-titre">
            Choisissez votre <span className="nw-accent">équipe IA</span>
          </h1>
          <p className="nw-rfe-texte" style={{ margin: "0 auto 10px" }}>
            Toutes les offres incluent la facturation électronique conforme à la réforme 2026, transmise via une
            plateforme agréée partenaire. Ajoutez les pôles de collaborateurs IA dont votre entreprise a besoin.
          </p>
        </div>

        <div className="nw-offres">
          {OFFRES.map((o) => (
            <div key={o.nom} className={`nw-offre${o.mise ? " mise" : ""}`}>
              {o.mise && <span className="nw-offre-tag">Le plus complet</span>}
              <div className="nw-offre-pour">{o.pour}</div>
              <h2>{o.nom}</h2>
              <div className="nw-offre-prix">Tarif bientôt disponible</div>
              <ul>
                {o.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <section className="nw-section">
          <TitreSection
            titre="Commencez dès aujourd’hui"
            texte="Créez le compte de votre entreprise : la facturation électronique et vos premiers collaborateurs IA sont disponibles tout de suite."
          />
          <div className="nw-btn-row" style={{ justifyContent: "center" }}>
            <PrimaryBtnLink href="/inscription">Créer le compte de mon entreprise →</PrimaryBtnLink>
            <BtnLink href="/services">Voir les collaborateurs IA →</BtnLink>
          </div>
        </section>
      </Container>
    </main>
  );
}
