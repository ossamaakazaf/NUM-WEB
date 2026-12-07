import Link from "next/link";

const ATOUTS = [
  { icone: "🧾", texte: "Factures conformes à la réforme 2026, Factur-X inclus" },
  { icone: "🔒", texte: "Vos données ne sont visibles que par votre entreprise" },
  { icone: "💬", texte: "L’assistant Finance analyse vos chiffres et vos relances" },
];

// Mise en page commune des pages de connexion et d'inscription
export default function AuthLayout({ titre, sousTitre, children, bas }) {
  return (
    <main className="nw-auth">
      <div className="nw-auth-carte">
        <aside className="nw-auth-cote">
          <div className="nw-auth-marque">NUMÉWEB</div>
          <p className="nw-auth-accroche">Votre espace de gestion, piloté avec vos collaborateurs IA.</p>
          <ul className="nw-auth-atouts">
            {ATOUTS.map((a) => (
              <li key={a.texte}>
                <span aria-hidden="true">{a.icone}</span>
                {a.texte}
              </li>
            ))}
          </ul>
        </aside>
        <section className="nw-auth-form">
          <h1 className="nw-auth-titre">{titre}</h1>
          {sousTitre && <p className="nw-muted nw-auth-sous">{sousTitre}</p>}
          {children}
          {bas && <div className="nw-auth-bas">{bas}</div>}
        </section>
      </div>
      <p className="nw-muted nw-auth-legal">
        En continuant, vous acceptez que vos données de facturation soient hébergées par NUMÉWEB.{" "}
        <Link href="/">Retour à l’accueil</Link>
      </p>
    </main>
  );
}

export function Champ({ id, label, aide, ...props }) {
  return (
    <div>
      <label className="nw-label" htmlFor={id}>{label}</label>
      <input id={id} name={id} className="nw-input" {...props} />
      {aide && <div className="nw-muted nw-auth-aide">{aide}</div>}
    </div>
  );
}

// Adresse de retour sûre (chemin interne uniquement)
export function suiteSure(suite) {
  return suite && suite.startsWith("/") && !suite.startsWith("//") ? suite : "/factures";
}
