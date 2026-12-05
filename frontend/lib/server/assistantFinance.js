// Outils de l'assistant IA Finance : lecture des factures et préparation de
// brouillons. L'assistant ne modifie rien lui-même : il propose, l'utilisateur valide.

import { backendJson } from "./backend";

const jour = (d) => new Date(d).toISOString().slice(0, 10);
const arrondi = (n) => Math.round(Number(n) * 100) / 100;

async function toutesLesFactures() {
  const lots = await Promise.all(
    ["outgoing", "incoming"].map((d) => backendJson(`/invoices?limit=100&direction=${d}`))
  );
  for (const l of lots) {
    if (!l.ok) throw new Error(l.data?.error || "Serveur de facturation indisponible");
  }
  return lots.flatMap((l) => l.data.items);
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
        "Calcule les indicateurs financiers : chiffre d'affaires facturé, encaissé, reste à encaisser, retards, factures fournisseurs à payer et échéances des 30 prochains jours.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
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
    const liste = await toutesLesFactures();
    const emises = liste.filter((f) => f.direction === "outgoing" && f.status === "issued");
    const recues = liste.filter((f) => f.direction === "incoming");
    const somme = (l) => arrondi(l.reduce((s, f) => s + Number(f.totalTtc), 0));
    const aujourdhui = jour(new Date());
    const dans30 = jour(Date.now() + 30 * 86400000);
    const impayees = emises.filter((f) => !f.paidAt);
    const retard = impayees.filter((f) => f.dueDate < aujourdhui);
    const fournisseursAPayer = recues.filter((f) => ![210, 211, 212].includes(f.lifecycleCode));
    return {
      date: aujourdhui,
      factureTtc: somme(emises),
      encaisseTtc: somme(emises.filter((f) => f.paidAt)),
      resteAEncaisserTtc: somme(impayees),
      enRetard: { nombre: retard.length, montantTtc: somme(retard), factures: retard.map(resumeFacture) },
      aEncaisserSous30Jours: somme(impayees.filter((f) => f.dueDate >= aujourdhui && f.dueDate <= dans30)),
      fournisseursAPayerTtc: somme(fournisseursAPayer),
      fournisseursSous30Jours: somme(fournisseursAPayer.filter((f) => f.dueDate && f.dueDate <= dans30)),
      brouillons: liste.filter((f) => f.status === "draft").length,
    };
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
    if (!vendeur?.siren) {
      return {
        brouillon,
        avertissement:
          "Les informations de l'entreprise émettrice ne sont pas encore renseignées : l'utilisateur les complétera dans le formulaire.",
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
