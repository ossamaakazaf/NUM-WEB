// Outils de l'assistant IA Finance : lecture des factures et préparation de
// brouillons. L'assistant ne modifie rien lui-même : il propose, l'utilisateur valide.

import { backendJson } from "./backend";
import {
  indicateurs,
  chiffreAffairesParMois,
  meilleursClients,
  balanceAgee,
  relancesSuggerees,
  modeleRelance,
  previsionTresorerie,
} from "../finance/analyse.mjs";

const jour = (d) => new Date(d).toISOString().slice(0, 10);

// Toutes les factures (émises et reçues), par pages de 100 (plafond : 2 000 par sens).
export async function toutesLesFactures() {
  const parSens = async (sens) => {
    const items = [];
    for (let offset = 0; offset < 2000; offset += 100) {
      const l = await backendJson(`/invoices?limit=100&offset=${offset}&direction=${sens}`);
      if (!l.ok) throw new Error(l.data?.error || "Les données de facturation sont momentanément indisponibles.");
      items.push(...l.data.items);
      if (l.data.items.length < 100) break;
    }
    return items;
  };
  const lots = await Promise.all(["outgoing", "incoming"].map(parSens));
  return lots.flat();
}

function resumeFacture(f) {
  const aujourdhui = jour(new Date());
  return {
    id: f.id,
    sens: f.direction === "incoming" ? "reçue (fournisseur)" : "émise (client)",
    numero: f.number || "brouillon",
    tiers: f.direction === "incoming" ? f.seller?.name : f.buyer?.name,
    emailTiers: f.direction === "incoming" ? f.seller?.email : f.buyer?.email,
    dateEmission: f.issueDate,
    echeance: f.dueDate,
    totalTtc: f.totalTtc,
    statut: f.status === "draft" ? "brouillon" : f.lifecycleLabel || (f.direction === "incoming" ? "reçue" : "émise"),
    encaissee: Boolean(f.paidAt),
    enRetard: f.direction === "outgoing" && f.status === "issued" && !f.paidAt && f.dueDate < aujourdhui,
  };
}

export const OUTILS = [
  {
    type: "function",
    function: {
      name: "lister_factures",
      description: "Liste les factures de l'entreprise (émises aux clients et reçues des fournisseurs) avec leur statut.",
      parameters: {
        type: "object",
        properties: {
          sens: { type: "string", enum: ["emises", "recues", "toutes"] },
          filtre: { type: "string", enum: ["toutes", "impayees", "en_retard", "brouillons"] },
        },
        required: ["sens", "filtre"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "resume_tresorerie",
      description:
        "Indicateurs clés : chiffre d'affaires HT (total et année en cours), encaissé, reste à encaisser, retards, délai moyen de paiement des clients, part des paiements en retard, factures fournisseurs à payer.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "analyse_chiffre_affaires",
      description:
        "Chiffre d'affaires mois par mois sur 12 mois (facturé HT et encaissé TTC), évolution vs mois précédent, moyenne des 3 derniers mois, meilleurs clients et part du premier client (risque de dépendance).",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "balance_agee",
      description: "Balance âgée des créances clients : montants impayés non échus, en retard de 1-30, 31-60, 61-90 et plus de 90 jours.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "relances_suggerees",
      description:
        "Factures clients à relancer (en retard ou échéance sous 3 jours), classées par urgence, avec niveau conseillé (rappel, relance ferme, mise en demeure), pénalités de retard calculées et un modèle d'e-mail prêt à envoyer.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "prevision_tresorerie",
      description:
        "Prévision de trésorerie semaine par semaine sur 13 semaines : encaissements clients attendus à échéance, paiements fournisseurs, solde projeté et semaine la plus tendue. Les créances de plus de 60 jours de retard sont exclues (incertaines).",
      parameters: {
        type: "object",
        properties: {
          soldeInitial: { type: ["number", "null"], description: "Solde bancaire actuel en euros, s'il est connu" },
          ventesEstimees: { type: "boolean", description: "Ajouter les ventes futures estimées d'après la moyenne des 3 derniers mois" },
        },
        required: ["soldeInitial", "ventesEstimees"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "details_facture",
      description: "Donne le détail complet d'une facture (lignes, TVA, client, historique) à partir de son identifiant.",
      parameters: {
        type: "object",
        properties: { id: { type: "integer" } },
        required: ["id"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "preparer_facture",
      description:
        "Prépare un brouillon de facture client conforme (non enregistré) que l'utilisateur pourra vérifier puis créer. Les prix sont HT.",
      parameters: {
        type: "object",
        properties: {
          client: {
            type: "object",
            properties: {
              name: { type: "string" },
              siren: { type: "string" },
              email: { type: ["string", "null"] },
              address: {
                type: "object",
                properties: {
                  line1: { type: "string" },
                  postalCode: { type: "string" },
                  city: { type: "string" },
                },
                required: ["line1", "postalCode", "city"],
                additionalProperties: false,
              },
            },
            required: ["name", "siren", "email", "address"],
            additionalProperties: false,
          },
          lignes: {
            type: "array",
            items: {
              type: "object",
              properties: {
                description: { type: "string" },
                quantity: { type: "number" },
                unitPrice: { type: "number" },
                vatRate: { type: "number", enum: [20, 10, 5.5, 2.1, 0] },
              },
              required: ["description", "quantity", "unitPrice", "vatRate"],
              additionalProperties: false,
            },
          },
          categorie: { type: "string", enum: ["biens", "services", "mixte"] },
          echeanceJours: { type: "integer", description: "Délai de paiement en jours (60 maximum en B2B)" },
          motifExoneration: { type: ["string", "null"] },
          notes: { type: ["string", "null"] },
        },
        required: ["client", "lignes", "categorie", "echeanceJours", "motifExoneration", "notes"],
        additionalProperties: false,
      },
    },
  },
];

export async function executerOutil(nom, args, contexte) {
  if (nom === "lister_factures") {
    let liste = await toutesLesFactures();
    if (args.sens === "emises") liste = liste.filter((f) => f.direction === "outgoing");
    if (args.sens === "recues") liste = liste.filter((f) => f.direction === "incoming");
    let resumes = liste.map(resumeFacture);
    if (args.filtre === "impayees")
      resumes = resumes.filter((r) => r.statut !== "brouillon" && !r.encaissee && r.sens.startsWith("émise"));
    if (args.filtre === "en_retard") resumes = resumes.filter((r) => r.enRetard);
    if (args.filtre === "brouillons") resumes = resumes.filter((r) => r.statut === "brouillon");
    return { nombre: resumes.length, factures: resumes.slice(0, 50) };
  }

  if (nom === "resume_tresorerie") {
    return indicateurs(await toutesLesFactures());
  }

  if (nom === "analyse_chiffre_affaires") {
    const liste = await toutesLesFactures();
    return { ...chiffreAffairesParMois(liste), ...meilleursClients(liste, 10) };
  }

  if (nom === "balance_agee") {
    return balanceAgee(await toutesLesFactures());
  }

  if (nom === "relances_suggerees") {
    const relances = relancesSuggerees(await toutesLesFactures());
    return {
      nombre: relances.length,
      relances: relances.slice(0, 20).map((r) => ({ ...r, modele: modeleRelance(r, contexte.vendeur) })),
    };
  }

  if (nom === "prevision_tresorerie") {
    const p = previsionTresorerie(await toutesLesFactures(), {
      soldeInitial: args.soldeInitial ?? contexte.soldeInitial ?? 0,
      ventesEstimees: Boolean(args.ventesEstimees),
    });
    // Détails ligne à ligne inutiles pour le modèle : on garde les totaux
    return { ...p, semaines: p.semaines.map(({ details: _d, ...t }) => t) };
  }

  if (nom === "details_facture") {
    const [a, b] = await Promise.all([
      backendJson(`/invoices/${Number(args.id)}`),
      backendJson(`/invoices/${Number(args.id)}/events`),
    ]);
    if (!a.ok) return { erreur: a.data?.error || "Facture introuvable" };
    const { source_xml: _x, ...facture } = a.data.invoice;
    return { facture, historique: b.data?.items || [] };
  }

  if (nom === "preparer_facture") {
    const vendeur = contexte.vendeur;
    const brouillon = {
      buyer: { ...args.client, address: { ...args.client.address, country: "FR" } },
      lines: args.lignes,
      operationCategory: args.categorie,
      dueDate: jour(Date.now() + Math.min(Math.max(args.echeanceJours, 0), 60) * 86400000),
      vatExemptionReason: args.motifExoneration,
      notes: args.notes,
    };
    if (!vendeur?.siren || !vendeur?.address) {
      return {
        brouillon,
        avertissement:
          "La fiche de l'entreprise (adresse, mentions légales) n'est pas complète : l'utilisateur peut la compléter dans « Mon compte » ou directement dans le formulaire de facture.",
      };
    }
    // Vérification complète (mentions obligatoires, SIREN, TVA) par le backend
    const apercu = await backendJson("/invoices/preview", {
      method: "POST",
      body: {
        seller: vendeur,
        ...brouillon,
        issueDate: jour(new Date()),
        paymentTerms: { latePenaltyRate: 12.15, fixedRecoveryFee: 40 },
      },
    });
    if (!apercu.ok) {
      return { brouillon, erreurValidation: apercu.data?.validation?.body?.message || apercu.data?.error };
    }
    const i = apercu.data.invoice;
    return { brouillon, totaux: { totalHt: i.totalHt, totalTva: i.totalVat, totalTtc: i.totalTtc, tva: i.vatBreakdown } };
  }

  return { erreur: `Outil inconnu : ${nom}` };
}
