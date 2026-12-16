// Menu principal du site, partagé par l'en-tête et le pied de page.
// NUMÉWEB est une plateforme de collaborateurs IA ; la facturation électronique
// (RFE) et la création de site IA en font partie, au même titre que les autres pôles.
export const NAVIGATION = [
  { label: "Accueil", href: "/" },
  { label: "Collaborateurs IA", href: "/services" },
  {
    label: "Plateforme",
    enfants: [
      {
        label: "Facturation électronique",
        href: "/facturation-electronique",
        icone: "🧾",
        desc: "Réforme 2026 : Factur-X via une plateforme agréée",
      },
      { label: "Création de site IA", href: "/interface/site-web", icone: "🌐", desc: "Votre site web généré en quelques minutes" },
      { label: "Automatisations", href: "/automatisations", icone: "⚡", desc: "Vos collaborateurs IA gèrent le répétitif" },
      { label: "Tableau de bord", href: "/interface", icone: "📊", desc: "Toute votre activité dans une seule interface" },
    ],
  },
  { label: "Abonnements", href: "/abonnements" },
];

// Menu « Mon espace », affiché seulement une fois connecté.
export const ESPACE = {
  label: "Mon espace",
  enfants: [
    { label: "Tableau de bord", href: "/espace", icone: "📊", desc: "Votre activité et vos collaborateurs IA" },
    { label: "Factures", href: "/factures", icone: "🧾", desc: "Émises, reçues et leurs statuts" },
    { label: "Nouvelle facture", href: "/factures/nouvelle", icone: "✍️", desc: "Créer et transmettre une facture" },
    { label: "E-reporting", href: "/factures/e-reporting", icone: "📤", desc: "Déclarations de la réforme 2026" },
    { label: "Assistant Finance", href: "/assistant-finance", icone: "💬", desc: "Posez vos questions sur vos chiffres" },
    { label: "Mon compte", href: "/compte", icone: "👤", desc: "Entreprise, logo, équipe et mot de passe" },
    { label: "Se déconnecter", action: "deconnexion", icone: "🚪", desc: "Fermer votre session" },
  ],
};
