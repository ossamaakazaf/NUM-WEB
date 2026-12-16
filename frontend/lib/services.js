// Pôles de collaborateurs IA NUMÉWEB, tous au même niveau.
// « outil » : l'outil de la plateforme que le pôle fait fonctionner (facultatif).
// « page » : une page de présentation complémentaire (facultatif).
export const SERVICES = [
  {
    slug: "marketing",
    name: "Marketing",
    short: "Une cellule IA dédiée à l’acquisition, au contenu et à la performance marketing.",
    long: "Le pôle Marketing NUMÉWEB structure votre visibilité, améliore vos campagnes et vous aide à mieux piloter l’acquisition, les contenus et la performance.",
    kpis: ["Acquisition", "Performance", "SEO", "Contenus", "Campagnes", "Conversion"],
    accent: {
      from: "#7c3aed",
      to: "#38bdf8",
      soft: "rgba(124,58,237,0.20)",
    },
    people: [
      {
        prenom: "Alex",
        gender: "m",
        role: "Manager Marketing",
        file: "/profiles/alex-photo-profil.png",
        pitch: "Alex coordonne la stratégie marketing et aligne les actions d’acquisition avec les objectifs business.",
        utility:
          "Il aide à structurer la vision marketing, à clarifier les priorités et à mieux piloter la performance.",
        gains: ["Une stratégie plus lisible", "Un meilleur pilotage marketing", "Des actions mieux coordonnées"],
        features: [
          "Coordonner les campagnes",
          "Structurer la stratégie",
          "Suivre les indicateurs",
          "Organiser les priorités",
        ],
        scenarioTitle: "Exemple de scénario",
        scenarioText:
          "Une entreprise veut accélérer sa visibilité. Alex aide à prioriser les actions, à mieux piloter les campagnes et à aligner les efforts avec les objectifs.",
      },
      {
        prenom: "Liam",
        gender: "m",
        role: "Responsable Acquisition & Performance Marketing",
        file: "/profiles/liam-photo-profil.png",
        pitch:
          "Liam optimise l’acquisition et identifie les leviers capables de générer plus d’opportunités qualifiées.",
        utility:
          "Il permet d’améliorer les performances des campagnes, de mieux suivre les coûts et de renforcer le retour sur investissement.",
        gains: ["Plus d’opportunités", "Un meilleur ROI", "Des campagnes plus efficaces"],
        features: [
          "Analyser les performances",
          "Optimiser les campagnes",
          "Identifier les canaux efficaces",
          "Améliorer la conversion",
        ],
        scenarioTitle: "Exemple de scénario",
        scenarioText:
          "Les campagnes coûtent trop cher pour peu de résultats. Liam identifie les leviers les plus performants et aide à réorienter l’acquisition.",
      },
      {
        prenom: "Sofia",
        gender: "f",
        role: "Stratège Marketing & Contenus",
        file: "/profiles/sofia-photo-profil.png",
        pitch: "Sofia structure les contenus, renforce la cohérence éditoriale et améliore la présence de marque.",
        utility:
          "Elle aide à produire des contenus plus utiles, mieux alignés avec les objectifs de visibilité et d’image.",
        gains: ["Une communication plus claire", "Des contenus mieux structurés", "Une visibilité renforcée"],
        features: ["Planifier les contenus", "Structurer l’éditorial", "Renforcer la visibilité", "Améliorer le SEO"],
        scenarioTitle: "Exemple de scénario",
        scenarioText:
          "Une entreprise publie de manière irrégulière. Sofia met en place une logique éditoriale plus cohérente et durable.",
      },
    ],
  },
  {
    slug: "communication-marque",
    name: "Communication & Marque",
    short: "Un service IA dédié à votre communication, à votre image de marque et à la création de votre site web.",
    long: "Le pôle Communication & Marque NUMÉWEB renforce votre image, produit vos contenus et génère votre site web avec l’IA, pour une communication cohérente sur tous vos supports.",
    kpis: ["Communication", "Image de marque", "Contenus", "Site web IA", "Cohérence"],
    accent: {
      from: "#ef4444",
      to: "#8b5cf6",
      soft: "rgba(239,68,68,0.20)",
    },
    people: [
      {
        prenom: "Elena",
        gender: "f",
        role: "Manager de la Marque",
        file: "/profiles/elena-photo-profil.png",
        pitch:
          "Elena coordonne l’image de marque et veille à la cohérence globale de la présence visuelle et éditoriale.",
        utility: "Elle aide à maintenir une identité plus forte, plus cohérente et plus lisible pour les clients.",
        gains: ["Une image de marque plus forte", "Une meilleure cohérence", "Une présence plus lisible"],
        features: ["Piloter la marque", "Renforcer la cohérence", "Structurer l’image", "Améliorer la lisibilité"],
        scenarioTitle: "Exemple de scénario",
        scenarioText:
          "Une entreprise communique avec une image trop dispersée. Elena aide à structurer l’identité de marque et à renforcer la cohérence.",
      },
      {
        prenom: "Ava",
        gender: "f",
        role: "Analyste Image & Cohérence et Expérience de Marque",
        file: "/profiles/ava-photo-profil.png",
        pitch: "Ava analyse la cohérence visuelle et l’expérience perçue pour renforcer l’impact de la marque.",
        utility: "Elle permet d’identifier les écarts d’image et d’améliorer la cohérence ressentie par les clients.",
        gains: ["Une meilleure cohérence de marque", "Une image plus harmonieuse", "Une expérience plus claire"],
        features: [
          "Analyser l’image",
          "Renforcer la cohérence",
          "Améliorer l’expérience de marque",
          "Identifier les écarts",
        ],
        scenarioTitle: "Exemple de scénario",
        scenarioText:
          "La marque paraît différente selon les supports. Ava aide à repérer les écarts et à rendre l’ensemble plus homogène.",
      },
      {
        prenom: "Hugo",
        gender: "m",
        role: "Création de contenus & Sites web",
        file: "/profiles/hugo-photo-profil.png",
        pitch: "Hugo participe à la création de contenus et au renforcement de la présence de marque.",
        utility:
          "Il aide à produire des contenus plus cohérents avec l’identité visuelle et les objectifs de communication.",
        gains: ["Des contenus plus cohérents", "Une présence renforcée", "Une production plus claire"],
        features: ["Générer votre site web", "Créer vos contenus", "Décliner vos visuels", "Mettre à jour vos pages"],
        scenarioTitle: "Exemple de scénario",
        scenarioText:
          "Une entreprise veut mieux habiller sa communication. Hugo aide à produire des contenus plus cohérents avec l’identité de marque.",
      },
    ],
    outil: {
      label: "Générer votre site avec l’IA",
      href: "/interface/site-web",
    },
  },
  {
    slug: "commercial-ventes",
    name: "Commercial & Ventes",
    short: "Une équipe IA conçue pour structurer les offres, organiser les relances et améliorer la conversion.",
    long: "Le pôle Commercial & Ventes NUMÉWEB aide à mieux organiser les opportunités, structurer les offres et fluidifier la relation commerciale.",
    kpis: ["Conversion", "Relances", "Offres", "Suivi", "CRM", "Closing"],
    accent: {
      from: "#0ea5e9",
      to: "#22d3ee",
      soft: "rgba(14,165,233,0.20)",
    },
    people: [
      {
        prenom: "Marc",
        gender: "m",
        role: "Manager Commercial",
        file: "/profiles/marc-photo-profil.png",
        pitch:
          "Marc structure l’organisation commerciale, clarifie les priorités et améliore la lisibilité du suivi des prospects.",
        utility:
          "Il permet de mieux piloter l’activité commerciale et d’avoir une vision plus claire sur les opportunités en cours.",
        gains: ["Un pilotage commercial plus clair", "Une meilleure organisation", "Un suivi plus cohérent"],
        features: [
          "Structurer le suivi commercial",
          "Prioriser les prospects",
          "Clarifier les offres",
          "Améliorer le pilotage",
        ],
        scenarioTitle: "Exemple de scénario",
        scenarioText:
          "Une PME suit ses prospects de manière dispersée. Marc aide à structurer le pipeline commercial et à clarifier les étapes de vente.",
      },
      {
        prenom: "Iris",
        gender: "f",
        role: "Architecte d’Offres, Suivi & Relances",
        file: "/profiles/iris-photo-profil.png",
        pitch:
          "Iris aide à structurer les propositions commerciales, les relances et la continuité entre l’offre et la décision client.",
        utility: "Elle permet d’éviter les oublis de relance et de renforcer la qualité du parcours commercial.",
        gains: ["Moins de prospects oubliés", "Des offres mieux présentées", "Une conversion plus fluide"],
        features: [
          "Structurer les offres",
          "Organiser les relances",
          "Suivre les prospects",
          "Fluidifier la conversion",
        ],
        scenarioTitle: "Exemple de scénario",
        scenarioText:
          "Un prospect a reçu une proposition puis ne répond plus. Iris structure les relances et améliore la continuité commerciale.",
      },
    ],
  },
  {
    slug: "facturation-electronique",
    name: "Facturation électronique (RFE)",
    short: "Vos factures conformes à la réforme 2026, émises et reçues via une plateforme agréée partenaire.",
    long: "Le pôle Facturation électronique NUMÉWEB prend en charge la réforme de la facturation électronique (RFE) : factures au format Factur-X, transmission via une plateforme agréée partenaire, suivi des statuts, réception des factures fournisseurs et e-reporting.",
    kpis: ["Factur-X", "Plateforme agréée", "Statuts", "Factures reçues", "E-reporting", "Réforme 2026"],
    accent: {
      from: "#2563eb",
      to: "#22c55e",
      soft: "rgba(37,99,235,0.20)",
    },
    outil: {
      label: "Ouvrir la facturation",
      href: "/factures",
    },
    page: {
      label: "Comprendre la réforme",
      href: "/facturation-electronique",
    },
    people: [
      {
        prenom: "Camille",
        gender: "f",
        role: "Responsable Facturation électronique & Conformité",
        file: "/profiles/camille-photo-profil.png",
        pitch:
          "Camille prend en charge vos factures électroniques de bout en bout : création au format Factur-X, transmission via la plateforme agréée, suivi des statuts et e-reporting.",
        utility:
          "Elle vous évite les erreurs de mentions obligatoires, les factures bloquées et les oublis de déclaration liés à la réforme 2026.",
        gains: [
          "Des factures conformes dès la première fois",
          "Un suivi clair de chaque facture",
          "Aucune déclaration oubliée",
        ],
        features: [
          "Créer des factures Factur-X",
          "Transmettre via la plateforme agréée",
          "Suivre les statuts et paiements",
          "Préparer l’e-reporting",
        ],
        scenarioTitle: "Exemple de scénario",
        scenarioText:
          "Une PME doit passer à la facturation électronique. Camille vérifie les mentions obligatoires, transmet les factures à la plateforme agréée et signale celles qui sont rejetées ou en retard de paiement.",
      },
    ],
  },
  {
    slug: "finances-administration",
    name: "Finances & Administration",
    short: "Un service IA dédié au pilotage financier, à la trésorerie et à la gestion administrative.",
    long: "Le pôle Finances & Administration NUMÉWEB clarifie vos flux financiers, suit votre chiffre d’affaires et votre trésorerie, et répond à vos questions sur vos chiffres grâce à l’Assistant Finance.",
    kpis: ["Chiffre d’affaires", "Trésorerie", "Encaissements", "Pilotage", "Administratif"],
    accent: {
      from: "#f59e0b",
      to: "#38bdf8",
      soft: "rgba(245,158,11,0.20)",
    },
    people: [
      {
        prenom: "Lucas",
        gender: "m",
        role: "Manager Financier",
        file: "/profiles/lucas-photo-profil.png",
        pitch: "Lucas coordonne le pilotage financier et veille à la lisibilité des chiffres utiles à la direction.",
        utility: "Il aide à mieux suivre l’activité, à clarifier les indicateurs et à renforcer le pilotage financier.",
        gains: ["Une meilleure lisibilité financière", "Un suivi plus clair de l’activité", "Un pilotage renforcé"],
        features: [
          "Structurer le pilotage",
          "Suivre les indicateurs",
          "Clarifier les chiffres",
          "Renforcer la visibilité financière",
        ],
        scenarioTitle: "Exemple de scénario",
        scenarioText:
          "Une entreprise manque de visibilité sur ses indicateurs financiers. Lucas aide à clarifier les chiffres et à mieux piloter l’activité.",
      },
      {
        prenom: "Nathan",
        gender: "m",
        role: "Analyste Chiffre d’Affaires et Pilotage financier",
        file: "/profiles/nathan-photo-profil.png",
        pitch:
          "Nathan suit l’évolution du chiffre d’affaires et aide à rendre les données financières plus exploitables.",
        utility: "Il permet de mieux comprendre l’activité, de repérer les variations et d’améliorer le pilotage.",
        gains: ["Une meilleure lecture du CA", "Des analyses plus exploitables", "Un suivi plus précis"],
        features: [
          "Analyser le chiffre d’affaires",
          "Suivre les variations",
          "Améliorer le pilotage",
          "Structurer les lectures financières",
        ],
        scenarioTitle: "Exemple de scénario",
        scenarioText:
          "Le chiffre d’affaires varie sans explication claire. Nathan aide à structurer l’analyse pour mieux comprendre les évolutions.",
      },
    ],
    outil: {
      label: "Ouvrir l’Assistant Finance",
      href: "/assistant-finance",
    },
  },
  {
    slug: "support-relation-client",
    name: "Support & Relations Clients",
    short: "Une cellule dédiée à la qualité de suivi, à l’assistance et à l’amélioration de la satisfaction client.",
    long: "Le pôle Support & Relations Clients NUMÉWEB aide à structurer les échanges, mieux suivre les demandes et améliorer la qualité de service.",
    kpis: ["Support", "Satisfaction", "Suivi", "Réactivité", "Qualité"],
    accent: {
      from: "#8b5cf6",
      to: "#06b6d4",
      soft: "rgba(139,92,246,0.20)",
    },
    people: [
      {
        prenom: "Emma",
        gender: "f",
        role: "Manager Relation Client",
        file: "/profiles/emma-photo-profil.png",
        pitch: "Emma coordonne la relation client et veille à la cohérence de l’expérience sur l’ensemble du suivi.",
        utility:
          "Elle aide à structurer les échanges, à renforcer la satisfaction et à améliorer la qualité de service.",
        gains: ["Une relation client plus claire", "Un suivi plus constant", "Une satisfaction renforcée"],
        features: [
          "Structurer le suivi client",
          "Améliorer la qualité de service",
          "Renforcer la satisfaction",
          "Organiser la relation client",
        ],
        scenarioTitle: "Exemple de scénario",
        scenarioText:
          "Une entreprise reçoit beaucoup de demandes et peine à garder un suivi cohérent. Emma aide à mieux structurer la relation client.",
      },
      {
        prenom: "Clara",
        gender: "f",
        role: "Support Client",
        file: "/profiles/clara-photo-profil.png",
        pitch: "Clara accompagne le traitement des demandes clients et renforce la fluidité de l’assistance.",
        utility:
          "Elle permet de mieux suivre les demandes, de réduire les oublis et de rendre le support plus rassurant.",
        gains: ["Moins de demandes perdues", "Une assistance plus fluide", "Une meilleure continuité de suivi"],
        features: [
          "Suivre les demandes",
          "Fluidifier l’assistance",
          "Renforcer la réactivité",
          "Améliorer la continuité",
        ],
        scenarioTitle: "Exemple de scénario",
        scenarioText:
          "Des clients relancent car ils n’ont pas de réponse claire. Clara aide à rendre le traitement des demandes plus régulier.",
      },
      {
        prenom: "Owen",
        gender: "m",
        role: "Analyste Satisfaction",
        file: "/profiles/owen-photo-profil.png",
        pitch:
          "Owen analyse la satisfaction, repère les points de friction et aide à améliorer l’expérience client dans le temps.",
        utility:
          "Il permet d’identifier ce qui dégrade la qualité perçue et de mieux orienter les améliorations utiles.",
        gains: ["Une meilleure expérience client", "Moins de friction", "Une qualité de service plus constante"],
        features: [
          "Analyser la satisfaction",
          "Identifier les frictions",
          "Améliorer l’expérience",
          "Renforcer la qualité de service",
        ],
        scenarioTitle: "Exemple de scénario",
        scenarioText:
          "Les clients trouvent le parcours de support peu clair. Owen aide à identifier les points faibles et à améliorer l’expérience globale.",
      },
    ],
  },
  {
    slug: "informatique-automatisations",
    name: "Informatique & Automatisations",
    short: "Le moteur technique qui automatise les tâches, connecte les outils et améliore la productivité.",
    long: "Le pôle Informatique & Automatisations NUMÉWEB simplifie les flux, connecte les outils et réduit les tâches répétitives qui ralentissent les équipes.",
    kpis: ["Automatisation", "Workflows", "Support", "Productivité", "Connexions"],
    accent: {
      from: "#2563eb",
      to: "#06b6d4",
      soft: "rgba(37,99,235,0.20)",
    },
    people: [
      {
        prenom: "Julia",
        gender: "f",
        role: "Manager Informatique et Automatisation",
        file: "/profiles/julia-photo-profil.png",
        pitch:
          "Julia pilote les systèmes et les automatisations pour rendre l’environnement technique plus fluide et plus fiable.",
        utility:
          "Elle aide à structurer les outils et à identifier les automatisations les plus utiles pour l’entreprise.",
        gains: ["Moins de tâches répétitives", "Un système plus stable", "Un pilotage technique plus clair"],
        features: [
          "Piloter les systèmes",
          "Structurer les outils",
          "Automatiser les tâches",
          "Améliorer la productivité",
        ],
        scenarioTitle: "Exemple de scénario",
        scenarioText:
          "Une équipe perd du temps sur des actions répétitives entre plusieurs outils. Julia identifie les flux à automatiser et structure l’organisation technique.",
      },
      {
        prenom: "Adam",
        gender: "m",
        role: "Informaticien Support Application",
        file: "/profiles/adam-photo-profil.png",
        pitch: "Adam intervient sur le support applicatif et la résolution des irritants du quotidien.",
        utility:
          "Il assure une meilleure stabilité des outils utilisés par les équipes et réduit les blocages opérationnels.",
        gains: ["Moins de blocages", "Un support plus réactif", "Des outils mieux utilisés"],
        features: ["Support technique", "Résolution des incidents", "Aide aux utilisateurs", "Amélioration des outils"],
        scenarioTitle: "Exemple de scénario",
        scenarioText:
          "Une équipe rencontre des problèmes récurrents sur un outil interne. Adam centralise les irritants et améliore la stabilité des usages.",
      },
      {
        prenom: "Leo",
        gender: "m",
        role: "Optimisateur Automatisation et Productivité",
        file: "/profiles/leo-photo-profil.png",
        pitch:
          "Leo détecte les tâches chronophages et met en place des automatisations capables de réduire la charge manuelle.",
        utility: "Il aide à supprimer les ressaisies inutiles et à fluidifier les workflows entre les outils.",
        gains: ["Un gain de temps concret", "Moins de tâches manuelles", "Des outils mieux connectés"],
        features: ["Analyser les workflows", "Automatiser les tâches", "Relier les outils", "Réduire les frictions"],
        scenarioTitle: "Exemple de scénario",
        scenarioText:
          "Une équipe copie plusieurs fois les mêmes données d’un outil à l’autre. Leo met en place une automatisation qui supprime ces ressaisies.",
      },
    ],
    outil: {
      label: "Voir les automatisations",
      href: "/automatisations",
    },
  },
  {
    slug: "rh-formation",
    name: "Service RH & Formation",
    short: "Un service IA dédié au recrutement, à la structuration RH et au développement des compétences.",
    long: "Le pôle RH & Formation NUMÉWEB aide à mieux organiser le recrutement, suivre les profils et structurer les parcours de compétences.",
    kpis: ["Recrutement", "Candidatures", "Formation", "Compétences", "Parcours"],
    accent: {
      from: "#3b82f6",
      to: "#06b6d4",
      soft: "rgba(59,130,246,0.20)",
    },
    people: [
      {
        prenom: "Lena",
        gender: "f",
        role: "Directrice RH",
        file: "/profiles/lena-photo-profil.png",
        pitch:
          "Lena pilote les enjeux RH et veille à la structuration des parcours humains et des besoins en compétences.",
        utility:
          "Elle aide à clarifier l’organisation RH et à mieux piloter les besoins de recrutement et de montée en compétence.",
        gains: [
          "Une RH mieux structurée",
          "Une meilleure visibilité sur les besoins",
          "Un pilotage plus clair des compétences",
        ],
        features: [
          "Structurer les enjeux RH",
          "Piloter les besoins",
          "Clarifier les parcours",
          "Renforcer l’organisation",
        ],
        scenarioTitle: "Exemple de scénario",
        scenarioText:
          "Une entreprise grandit mais peine à structurer ses besoins RH. Lena aide à clarifier les priorités et les parcours.",
      },
      {
        prenom: "Sarah",
        gender: "f",
        role: "Chargée de Recrutement & Analyse des Candidatures",
        file: "/profiles/sarah-photo-profil.png",
        pitch: "Sarah aide à suivre les candidatures, structurer le recrutement et améliorer la lecture des profils.",
        utility:
          "Elle permet de mieux organiser le traitement des candidatures et de gagner du temps dans l’analyse des profils.",
        gains: ["Un recrutement plus fluide", "Une meilleure lecture des candidatures", "Moins de dispersion"],
        features: ["Suivre les candidatures", "Structurer le recrutement", "Analyser les profils", "Gagner du temps"],
        scenarioTitle: "Exemple de scénario",
        scenarioText:
          "Une entreprise reçoit beaucoup de candidatures mais les traite difficilement. Sarah aide à mieux organiser leur analyse.",
      },
      {
        prenom: "Noah",
        gender: "m",
        role: "Responsable Formation & Parcours de Compétences",
        file: "/profiles/noah-photo-profil.png",
        pitch: "Noah structure les parcours de compétences et aide à mieux organiser la logique de formation.",
        utility: "Il permet de clarifier les besoins de montée en compétence et de rendre la formation plus lisible.",
        gains: [
          "Des parcours plus clairs",
          "Une formation mieux structurée",
          "Une meilleure visibilité sur les compétences",
        ],
        features: [
          "Structurer les parcours",
          "Piloter la formation",
          "Suivre les compétences",
          "Renforcer la montée en compétence",
        ],
        scenarioTitle: "Exemple de scénario",
        scenarioText:
          "Une organisation veut mieux suivre la progression de ses équipes. Noah aide à structurer les parcours de compétences et la logique de formation.",
      },
    ],
  },
  {
    slug: "juridique",
    name: "Service Juridique",
    short: "Un service IA dédié à la conformité, à la vigilance réglementaire et à la sécurité juridique.",
    long: "Le pôle Juridique NUMÉWEB aide à renforcer la conformité, à clarifier les points sensibles et à mieux structurer la vigilance réglementaire.",
    kpis: ["Conformité", "Juridique", "Vigilance", "Réglementation"],
    accent: {
      from: "#ef4444",
      to: "#f59e0b",
      soft: "rgba(239,68,68,0.20)",
    },
    people: [
      {
        prenom: "Victor",
        gender: "m",
        role: "Directeur Juridique & Conformité",
        file: "/profiles/victor-photo-profil.png",
        pitch: "Victor supervise les enjeux de conformité et de vigilance juridique au sein de NUMÉWEB.",
        utility:
          "Il aide à mieux identifier les points de risque, à renforcer la conformité et à structurer la vigilance réglementaire.",
        gains: ["Une meilleure conformité", "Une vision plus claire des risques", "Un pilotage juridique renforcé"],
        features: [
          "Renforcer la conformité",
          "Identifier les risques",
          "Structurer la vigilance",
          "Clarifier les enjeux juridiques",
        ],
        scenarioTitle: "Exemple de scénario",
        scenarioText:
          "Une entreprise veut sécuriser davantage ses pratiques. Victor aide à clarifier les zones sensibles et à renforcer la conformité.",
      },
    ],
  },
  {
    slug: "qualite-audit-interne",
    name: "Service Qualité & Audit Interne",
    short: "Un service stratégique dédié à la qualité, au contrôle interne et à l’audit des agents IA.",
    long: "Le pôle Qualité & Audit Interne NUMÉWEB veille à la fiabilité des agents IA, à la qualité des processus et à la cohérence d’ensemble du système.",
    kpis: ["Qualité", "Audit", "Contrôle", "Fiabilité", "Cohérence"],
    accent: {
      from: "#a855f7",
      to: "#22d3ee",
      soft: "rgba(168,85,247,0.20)",
    },
    people: [
      {
        prenom: "Eden",
        gender: "m",
        role: "Responsable Qualité & Audit des Agents IA",
        file: "/profiles/eden-photo-profil.png",
        pitch:
          "Eden supervise la qualité interne, les audits des agents IA et la cohérence globale du fonctionnement opérationnel.",
        utility:
          "Il aide à détecter les écarts, à renforcer la fiabilité et à maintenir un haut niveau d’exigence sur les processus et les agents.",
        gains: ["Des agents IA plus fiables", "Une meilleure qualité globale", "Un contrôle interne renforcé"],
        features: [
          "Auditer les agents IA",
          "Contrôler la qualité",
          "Identifier les écarts",
          "Renforcer la cohérence globale",
        ],
        scenarioTitle: "Exemple de scénario",
        scenarioText:
          "Une organisation veut s’assurer que ses agents IA restent cohérents et fiables dans le temps. Eden met en place une logique de contrôle et d’audit interne.",
      },
    ],
  },
];
