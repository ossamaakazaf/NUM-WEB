// Menu principal du site, partagé par l'en-tête et le pied de page.
// NUMEWEB est une plateforme de collaborateurs IA ; la facturation électronique
// et la création de site IA en font partie, au même titre que les autres pôles.
export const NAVIGATION = [
  { label: "Accueil", href: "/" },
  { label: "Collaborateurs IA", href: "/services" },
  {
    label: "Plateforme",
    enfants: [
      { label: "Facturation électronique", href: "/facturation-electronique" },
      { label: "Création de site IA", href: "/interface/site-web" },
      { label: "Automatisations", href: "/automatisations" },
      { label: "Tableau de bord", href: "/interface" },
    ],
  },
  { label: "Abonnements", href: "/abonnements" },
];

// Menu « Mon espace », affiché seulement une fois connecté.
export const ESPACE = {
  label: "Mon espace",
  enfants: [
    { label: "Tableau de bord", href: "/espace" },
    { label: "Factures", href: "/factures" },
    { label: "Nouvelle facture", href: "/factures/nouvelle" },
    { label: "E-reporting", href: "/factures/e-reporting" },
    { label: "Assistant Finance", href: "/assistant-finance" },
    { label: "Mon compte", href: "/compte" },
    { label: "Se déconnecter", action: "deconnexion" },
  ],
};
