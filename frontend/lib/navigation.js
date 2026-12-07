// Menu principal du site, partagé par l'en-tête et le pied de page.
export const NAVIGATION = [
  { label: "Accueil", href: "/" },
  {
    label: "Plateforme",
    enfants: [
      { label: "Services IA", href: "/services", icone: "🤖", desc: "Vos collaborateurs IA spécialisés par métier" },
      { label: "Interface", href: "/interface", icone: "📊", desc: "Le tableau de pilotage de votre activité" },
      { label: "Création de site", href: "/interface/site-web", icone: "🌐", desc: "Générez un site web en quelques minutes" },
      { label: "Automatisations", href: "/automatisations", icone: "⚡", desc: "Supprimez les tâches répétitives" },
    ],
  },
  {
    label: "Gestion",
    enfants: [
      { label: "Factures", href: "/factures", icone: "🧾", desc: "Factures conformes et Factur-X" },
      { label: "Nouvelle facture", href: "/factures/nouvelle", icone: "✍️", desc: "Créer et émettre une facture" },
      { label: "E-reporting", href: "/factures/e-reporting", icone: "📤", desc: "Déclarations de la réforme 2026" },
      { label: "Assistant Finance", href: "/assistant-finance", icone: "💬", desc: "Posez vos questions sur vos chiffres" },
      { label: "Mon compte", href: "/compte", icone: "👤", desc: "Entreprise, équipe et mot de passe" },
    ],
  },
  { label: "Abonnements", href: "/abonnements" },
];
