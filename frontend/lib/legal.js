// Informations légales de NUMEWEB, reprises par les pages Mentions légales,
// Conditions générales et Confidentialité.
//
// À COMPLÉTER : chaque valeur `null` s'affiche « à compléter » sur le site.
// Ce sont des mentions obligatoires (loi pour la confiance dans l'économie
// numérique, art. 6 III ; Code de commerce, art. R123-237).

export const EDITEUR = {
  raisonSociale: null, // ex. « NUMEWEB SAS »
  formeJuridique: null, // ex. « SAS », « SASU », « EURL », « entreprise individuelle »
  capital: null, // ex. « 1 000 € » (sauf entreprise individuelle)
  adresse: null, // adresse du siège social
  siren: null, // 9 chiffres
  rcs: null, // ex. « RCS Paris » (ou « RNE » pour un entrepreneur individuel)
  tva: null, // n° de TVA intracommunautaire, ex. « FR12 345678901 »
  directeurPublication: null, // nom et prénom du représentant légal
  email: "contact@numeweb.com",
  telephone: null,
};

// Date de la version en vigueur des conditions générales et de la politique de
// confidentialité. À changer à chaque modification : elle est enregistrée avec
// l'acceptation de chaque utilisateur (doit être identique à TERMS_VERSION du backend).
export const VERSION_CONDITIONS = "2026-12-28";
export const DATE_CONDITIONS = "28 décembre 2026";

// Hébergeurs (LCEN art. 6 III) : à vérifier sur les sites de chaque prestataire
export const HEBERGEURS = [
  {
    nom: "Vercel Inc.",
    role: "Hébergement du site",
    adresse: "440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis",
    site: "https://vercel.com",
  },
  {
    nom: "Render Services, Inc.",
    role: "Hébergement du serveur de l’application",
    adresse: "525 Brannan Street, Suite 300, San Francisco, CA 94107, États-Unis",
    site: "https://render.com",
  },
  {
    nom: "Supabase, Inc.",
    role: "Hébergement de la base de données",
    adresse: "970 Toa Payoh North #07-04, Singapour 318992",
    site: "https://supabase.com",
  },
];

// Sous-traitants au sens du RGPD (art. 28) et pays de traitement
export const SOUS_TRAITANTS = [
  { nom: "Vercel Inc.", objet: "Hébergement et diffusion du site", pays: "États-Unis et Union européenne" },
  { nom: "Render Services, Inc.", objet: "Hébergement du serveur de l’application", pays: "États-Unis ou Union européenne selon la région du serveur" },
  { nom: "Supabase, Inc.", objet: "Base de données (comptes, entreprises, factures)", pays: "Selon la région de la base de données" },
  { nom: "Stripe Payments Europe, Ltd.", objet: "Paiement des abonnements et factures d’abonnement", pays: "Irlande (Union européenne), avec des transferts vers les États-Unis" },
  { nom: "OpenAI, L.L.C. (et OpenAI Ireland Ltd.)", objet: "Fonctionnement des collaborateurs IA et traduction automatique du site", pays: "États-Unis" },
  { nom: "Resend, Inc.", objet: "Envoi des e-mails du service (invitations, mots de passe)", pays: "États-Unis" },
  { nom: "OVHcloud", objet: "Nom de domaine", pays: "France" },
];

export const aCompleter = (v) => v == null || v === "";
