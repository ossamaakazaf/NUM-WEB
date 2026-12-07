// Analyses financières calculées à partir des factures (fonctions pures,
// sans appel réseau) : partagées par le tableau de bord et l'assistant IA.

const JOUR_MS = 86400000;
export const TAUX_PENALITE_DEFAUT = 12.15; // % annuel, taux minimal légal usuel
export const INDEMNITE_FORFAITAIRE = 40; // € par facture (C. com. L441-10)

const arrondi = (n) => Math.round(Number(n || 0) * 100) / 100;
const iso = (d) => new Date(d).toISOString().slice(0, 10);
const somme = (liste, cle = "totalTtc") => arrondi(liste.reduce((s, f) => s + Number(f[cle] || 0), 0));
const jours = (de, a) => Math.round((Date.parse(iso(a)) - Date.parse(iso(de))) / JOUR_MS);
const moisDe = (d) => iso(d).slice(0, 7);

const NOMS_MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const libelleMois = (cle) => `${NOMS_MOIS[Number(cle.slice(5, 7)) - 1]} ${cle.slice(2, 4)}`;

// --- Classement des factures -------------------------------------------------

const estEmise = (f) => f.direction !== "incoming" && f.status === "issued";
const estRecue = (f) => f.direction === "incoming";
const estEncaissee = (f) => Boolean(f.paidAt) || f.lifecycleCode === 212;
const estAnnulee = (f) => [210, 213].includes(f.lifecycleCode);
// Facture fournisseur déjà réglée ou refusée : plus rien à payer
const fournisseurSoldee = (f) => Boolean(f.paidAt) || [210, 211, 212, 213].includes(f.lifecycleCode);

const nomClient = (f) => f.buyer?.name || "Client inconnu";
const dateFacture = (f) => f.issueDate || f.issuedAt || f.createdAt;

export function impayes(factures) {
  return factures.filter((f) => estEmise(f) && !estEncaissee(f) && !estAnnulee(f));
}

// --- Indicateurs clés -------------------------------------------------------

export function indicateurs(factures, aujourdhui = new Date()) {
  const emises = factures.filter((f) => estEmise(f) && !estAnnulee(f));
  const encaissees = emises.filter(estEncaissee);
  const ouvertes = impayes(factures);
  const retard = ouvertes.filter((f) => f.dueDate && jours(f.dueDate, aujourdhui) > 0);
  const annee = iso(aujourdhui).slice(0, 4);
  const delais = encaissees
    .filter((f) => f.paidAt && dateFacture(f))
    .map((f) => Math.max(0, jours(dateFacture(f), f.paidAt)));
  const retardsPaiement = encaissees
    .filter((f) => f.paidAt && f.dueDate)
    .map((f) => jours(f.dueDate, f.paidAt));
  return {
    date: iso(aujourdhui),
    caHtTotal: somme(emises, "totalHt"),
    caHtAnnee: somme(emises.filter((f) => String(dateFacture(f)).startsWith(annee)), "totalHt"),
    factureTtc: somme(emises),
    encaisseTtc: somme(encaissees),
    resteAEncaisserTtc: somme(ouvertes),
    enRetardTtc: somme(retard),
    nombreEnRetard: retard.length,
    nombreFactures: emises.length,
    panierMoyenHt: emises.length ? arrondi(somme(emises, "totalHt") / emises.length) : 0,
    // Délai moyen entre émission et encaissement (proche du DSO)
    delaiMoyenPaiementJours: delais.length ? Math.round(delais.reduce((a, b) => a + b, 0) / delais.length) : null,
    // Part des factures encaissées après leur échéance
    tauxPaiementEnRetard: retardsPaiement.length
      ? Math.round((retardsPaiement.filter((j) => j > 0).length / retardsPaiement.length) * 100)
      : null,
    fournisseursAPayerTtc: somme(factures.filter((f) => estRecue(f) && !fournisseurSoldee(f))),
    brouillons: factures.filter((f) => f.status === "draft").length,
  };
}

// --- Chiffre d'affaires par mois --------------------------------------------

export function chiffreAffairesParMois(factures, aujourdhui = new Date(), nbMois = 12) {
  const fin = new Date(Date.UTC(new Date(aujourdhui).getUTCFullYear(), new Date(aujourdhui).getUTCMonth(), 1));
  const mois = [];
  for (let i = nbMois - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(fin.getUTCFullYear(), fin.getUTCMonth() - i, 1));
    mois.push(moisDe(d));
  }
  const parMois = Object.fromEntries(mois.map((m) => [m, { mois: m, libelle: libelleMois(m), factureHt: 0, encaisseTtc: 0, nombre: 0 }]));
  for (const f of factures) {
    if (!estEmise(f) || estAnnulee(f)) continue;
    const m = dateFacture(f) && moisDe(dateFacture(f));
    if (parMois[m]) {
      parMois[m].factureHt = arrondi(parMois[m].factureHt + Number(f.totalHt || 0));
      parMois[m].nombre += 1;
    }
    const p = f.paidAt && moisDe(f.paidAt);
    if (p && parMois[p]) parMois[p].encaisseTtc = arrondi(parMois[p].encaisseTtc + Number(f.totalTtc || 0));
  }
  const serie = mois.map((m) => parMois[m]);
  // Le mois en cours est incomplet : on compare le dernier mois complet au précédent
  const dernier = serie[serie.length - 2];
  const precedent = serie[serie.length - 3];
  return {
    mois: serie,
    moisCompare: dernier && precedent ? { mois: dernier.libelle, precedent: precedent.libelle } : null,
    evolutionMoisPrecedentPct: precedent?.factureHt ? Math.round(((dernier.factureHt - precedent.factureHt) / precedent.factureHt) * 100) : null,
    moyenneMensuelle3MoisHt: arrondi(serie.slice(-4, -1).reduce((s, m) => s + m.factureHt, 0) / 3),
  };
}

// --- Meilleurs clients ------------------------------------------------------

export function meilleursClients(factures, nombre = 5) {
  const parClient = new Map();
  for (const f of factures) {
    if (!estEmise(f) || estAnnulee(f)) continue;
    const cle = f.buyer?.siren || nomClient(f);
    const c = parClient.get(cle) || { client: nomClient(f), siren: f.buyer?.siren || null, caHt: 0, impayeTtc: 0, factures: 0 };
    c.caHt = arrondi(c.caHt + Number(f.totalHt || 0));
    if (!estEncaissee(f)) c.impayeTtc = arrondi(c.impayeTtc + Number(f.totalTtc || 0));
    c.factures += 1;
    parClient.set(cle, c);
  }
  const total = [...parClient.values()].reduce((s, c) => s + c.caHt, 0);
  const liste = [...parClient.values()]
    .sort((a, b) => b.caHt - a.caHt)
    .map((c) => ({ ...c, partPct: total ? Math.round((c.caHt / total) * 100) : 0 }));
  return {
    clients: liste.slice(0, nombre),
    nombreClients: liste.length,
    // Risque de dépendance : part du premier client dans le CA
    concentrationPremierClientPct: liste[0]?.partPct ?? 0,
  };
}

// --- Balance âgée des créances ---------------------------------------------

export const TRANCHES = [
  { cle: "non_echu", libelle: "Non échu", min: -Infinity, max: 0 },
  { cle: "1_30", libelle: "1 à 30 j", min: 1, max: 30 },
  { cle: "31_60", libelle: "31 à 60 j", min: 31, max: 60 },
  { cle: "61_90", libelle: "61 à 90 j", min: 61, max: 90 },
  { cle: "plus_90", libelle: "+ de 90 j", min: 91, max: Infinity },
];

export function balanceAgee(factures, aujourdhui = new Date()) {
  const tranches = TRANCHES.map((t) => ({ cle: t.cle, libelle: t.libelle, montantTtc: 0, nombre: 0 }));
  for (const f of impayes(factures)) {
    const retard = f.dueDate ? jours(f.dueDate, aujourdhui) : 0;
    const i = TRANCHES.findIndex((t) => retard >= t.min && retard <= t.max);
    tranches[i].montantTtc = arrondi(tranches[i].montantTtc + Number(f.totalTtc || 0));
    tranches[i].nombre += 1;
  }
  return { tranches, totalTtc: arrondi(tranches.reduce((s, t) => s + t.montantTtc, 0)) };
}

// --- Relances suggérées -----------------------------------------------------

export function niveauRelance(joursRetard) {
  if (joursRetard <= 0) return { niveau: 0, libelle: "Rappel avant échéance", ton: "courtois" };
  if (joursRetard <= 15) return { niveau: 1, libelle: "Rappel amiable", ton: "courtois" };
  if (joursRetard <= 45) return { niveau: 2, libelle: "Relance ferme", ton: "ferme" };
  return { niveau: 3, libelle: "Mise en demeure", ton: "formel" };
}

export function penalitesRetard(f, aujourdhui = new Date()) {
  const retard = f.dueDate ? Math.max(0, jours(f.dueDate, aujourdhui)) : 0;
  if (!retard) return { joursRetard: 0, penalites: 0, indemnite: 0, total: 0 };
  const taux = Number(f.paymentTerms?.latePenaltyRate ?? TAUX_PENALITE_DEFAUT);
  const indemnite = Number(f.paymentTerms?.fixedRecoveryFee ?? INDEMNITE_FORFAITAIRE);
  const penalites = arrondi((Number(f.totalTtc || 0) * (taux / 100) * retard) / 365);
  return { joursRetard: retard, tauxAnnuel: taux, penalites, indemnite, total: arrondi(penalites + indemnite) };
}

// Factures à relancer : en retard, ou arrivant à échéance sous `delaiPreventif` jours.
export function relancesSuggerees(factures, aujourdhui = new Date(), delaiPreventif = 3) {
  return impayes(factures)
    .filter((f) => f.dueDate && jours(f.dueDate, aujourdhui) >= -delaiPreventif)
    .map((f) => {
      const joursRetard = jours(f.dueDate, aujourdhui);
      return {
        id: f.id,
        numero: f.number,
        client: nomClient(f),
        email: f.buyer?.email || null,
        dateEmission: f.issueDate,
        echeance: f.dueDate,
        montantTtc: Number(f.totalTtc || 0),
        joursRetard,
        ...niveauRelance(joursRetard),
        penalites: penalitesRetard(f, aujourdhui),
      };
    })
    .sort((a, b) => b.joursRetard - a.joursRetard || b.montantTtc - a.montantTtc);
}

const eurosTexte = (n) =>
  Number(n || 0).toLocaleString("fr-FR", { style: "currency", currency: "EUR" }).replace(/ | /g, " ");
const dateTexte = (d) => (d ? new Date(d).toLocaleDateString("fr-FR", { timeZone: "UTC" }) : "");

// Modèle d'e-mail de relance (sans IA), adapté au niveau de retard.
export function modeleRelance(r, vendeur = null) {
  const signature = vendeur?.name ? `\n\nCordialement,\n${vendeur.name}` : "\n\nCordialement,";
  const ref = `la facture n° ${r.numero} du ${dateTexte(r.dateEmission)} d'un montant de ${eurosTexte(r.montantTtc)} TTC`;
  if (r.niveau === 0) {
    return {
      objet: `Rappel : échéance de la facture ${r.numero} le ${dateTexte(r.echeance)}`,
      corps: `Bonjour,\n\nNous nous permettons de vous rappeler que ${ref} arrive à échéance le ${dateTexte(r.echeance)}.\n\nSi le règlement est déjà en cours, merci de ne pas tenir compte de ce message.${signature}`,
    };
  }
  if (r.niveau === 1) {
    return {
      objet: `Facture ${r.numero} : échéance dépassée`,
      corps: `Bonjour,\n\nSauf erreur de notre part, ${ref}, échue le ${dateTexte(r.echeance)}, n'a pas encore été réglée.\n\nPourriez-vous procéder à son règlement dans les meilleurs délais ? S'il s'agit d'un oubli ou si le paiement est déjà parti, merci de ne pas tenir compte de ce message.${signature}`,
    };
  }
  const pen = r.penalites || {};
  const detail = `\n\nConformément à nos conditions de paiement et à l'article L441-10 du Code de commerce, ce retard de ${r.joursRetard} jours entraîne des pénalités de ${eurosTexte(pen.penalites)} (taux annuel de ${String(pen.tauxAnnuel).replace(".", ",")} %) ainsi qu'une indemnité forfaitaire pour frais de recouvrement de ${eurosTexte(pen.indemnite)}.`;
  if (r.niveau === 2) {
    return {
      objet: `Relance : facture ${r.numero} impayée depuis ${r.joursRetard} jours`,
      corps: `Bonjour,\n\nMalgré notre précédent rappel, ${ref}, échue le ${dateTexte(r.echeance)}, reste impayée à ce jour.${detail}\n\nNous vous remercions de régulariser la situation sous 8 jours.${signature}`,
    };
  }
  return {
    objet: `Mise en demeure de payer : facture ${r.numero}`,
    corps: `Madame, Monsieur,\n\nMalgré nos relances, ${ref}, échue le ${dateTexte(r.echeance)}, demeure impayée.${detail}\n\nPar la présente, nous vous mettons en demeure de régler la somme de ${eurosTexte(r.montantTtc + (pen.total || 0))} sous 8 jours à compter de la réception de ce courrier. À défaut, nous engagerons une procédure de recouvrement.${signature}`,
  };
}

// --- Prévision de trésorerie ------------------------------------------------

// Projection semaine par semaine : encaissements clients attendus à échéance,
// paiements fournisseurs à échéance, et (option) ventes futures estimées
// d'après la moyenne des 3 derniers mois.
export function previsionTresorerie(factures, { aujourdhui = new Date(), soldeInitial = 0, semaines = 13, ventesEstimees = false } = {}) {
  const debut = Date.parse(iso(aujourdhui));
  const tranches = [];
  for (let i = 0; i < semaines; i += 1) {
    const du = iso(debut + i * 7 * JOUR_MS);
    tranches.push({ semaine: i + 1, du, au: iso(debut + (i * 7 + 6) * JOUR_MS), encaissements: 0, decaissements: 0, ventesEstimees: 0, details: [] });
  }
  const indexSemaine = (date) => {
    const d = Math.max(0, jours(aujourdhui, date)); // les échéances passées tombent en semaine 1
    const i = Math.floor(d / 7);
    return i < semaines ? i : -1;
  };

  const retards = [];
  for (const f of impayes(factures)) {
    if (!f.dueDate) continue;
    // Les factures très en retard (> 60 j) sont jugées incertaines : hors prévision
    if (jours(f.dueDate, aujourdhui) > 60) {
      retards.push(f);
      continue;
    }
    const i = indexSemaine(f.dueDate);
    if (i < 0) continue;
    tranches[i].encaissements = arrondi(tranches[i].encaissements + Number(f.totalTtc || 0));
    tranches[i].details.push({ type: "encaissement", libelle: `${f.number || "Facture"} · ${nomClient(f)}`, montant: Number(f.totalTtc || 0) });
  }
  for (const f of factures.filter((x) => estRecue(x) && !fournisseurSoldee(x))) {
    const i = indexSemaine(f.dueDate || dateFacture(f));
    if (i < 0) continue;
    tranches[i].decaissements = arrondi(tranches[i].decaissements + Number(f.totalTtc || 0));
    tranches[i].details.push({ type: "decaissement", libelle: `${f.number || "Facture"} · ${f.seller?.name || "Fournisseur"}`, montant: Number(f.totalTtc || 0) });
  }

  let ventesHebdo = 0;
  if (ventesEstimees) {
    const { moyenneMensuelle3MoisHt } = chiffreAffairesParMois(factures, aujourdhui);
    // Encaissement des nouvelles ventes estimé à partir de la 5e semaine (paiement à 30 jours), TVA 20 %
    ventesHebdo = arrondi(((moyenneMensuelle3MoisHt * 1.2) * 12) / 52);
    for (const t of tranches) if (t.semaine >= 5) t.ventesEstimees = ventesHebdo;
  }

  let solde = Number(soldeInitial || 0);
  let soldeMin = { montant: solde, semaine: 0 };
  for (const t of tranches) {
    solde = arrondi(solde + t.encaissements + t.ventesEstimees - t.decaissements);
    t.soldeFin = solde;
    if (solde < soldeMin.montant) soldeMin = { montant: solde, semaine: t.semaine, du: t.du };
  }
  return {
    soldeInitial: Number(soldeInitial || 0),
    semaines: tranches,
    totalEncaissements: somme(tranches, "encaissements"),
    totalDecaissements: somme(tranches, "decaissements"),
    totalVentesEstimees: somme(tranches, "ventesEstimees"),
    soldeFinal: solde,
    soldeMinimum: soldeMin,
    alerteTresorerie: soldeMin.montant < 0,
    creancesIncertainesTtc: somme(retards),
    nombreCreancesIncertaines: retards.length,
  };
}

// --- Synthèse complète ------------------------------------------------------

export function analyseComplete(factures, options = {}) {
  const aujourdhui = options.aujourdhui || new Date();
  const a = {
    nombreFactures: factures.length,
    indicateurs: indicateurs(factures, aujourdhui),
    chiffreAffaires: chiffreAffairesParMois(factures, aujourdhui),
    clients: meilleursClients(factures),
    balanceAgee: balanceAgee(factures, aujourdhui),
    relances: relancesSuggerees(factures, aujourdhui),
    prevision: previsionTresorerie(factures, { ...options, aujourdhui }),
  };
  return { ...a, pointsAttention: pointsAttention(a) };
}

// --- Points d'attention (règles simples, sans IA) ---------------------------

export function pointsAttention(a) {
  const points = [];
  const k = a.indicateurs;
  if (a.prevision?.alerteTresorerie) {
    points.push({
      gravite: "critique",
      titre: "Trésorerie négative en vue",
      texte: `Le solde projeté passe à ${eurosTexte(a.prevision.soldeMinimum.montant)} la semaine du ${dateTexte(a.prevision.soldeMinimum.du)}. Relancez les retards et décalez si possible les paiements fournisseurs.`,
      onglet: "tresorerie",
    });
  }
  if (k.nombreEnRetard) {
    points.push({
      gravite: k.enRetardTtc > k.resteAEncaisserTtc * 0.3 ? "important" : "info",
      titre: `${k.nombreEnRetard} facture(s) en retard`,
      texte: `${eurosTexte(k.enRetardTtc)} TTC sont échus et non encaissés, soit ${Math.round((k.enRetardTtc / (k.resteAEncaisserTtc || 1)) * 100)} % de vos créances.`,
      onglet: "relances",
    });
  }
  if (a.clients?.nombreClients >= 2 && a.clients.concentrationPremierClientPct >= 40) {
    points.push({
      gravite: "important",
      titre: "Dépendance à un client",
      texte: `${a.clients.clients[0].client} représente ${a.clients.concentrationPremierClientPct} % de votre chiffre d'affaires. Diversifier réduirait le risque.`,
    });
  }
  if (k.delaiMoyenPaiementJours !== null && k.delaiMoyenPaiementJours > 45) {
    points.push({
      gravite: "info",
      titre: "Clients lents à payer",
      texte: `Vos clients paient en ${k.delaiMoyenPaiementJours} jours en moyenne. Un acompte ou un délai plus court améliorerait la trésorerie.`,
    });
  }
  const evol = a.chiffreAffaires?.evolutionMoisPrecedentPct;
  if (evol !== null && evol !== undefined && Math.abs(evol) >= 20) {
    points.push({
      gravite: evol > 0 ? "positif" : "info",
      titre: evol > 0 ? "Chiffre d'affaires en hausse" : "Chiffre d'affaires en baisse",
      texte: `${evol > 0 ? "+" : ""}${evol} % de facturation HT en ${a.chiffreAffaires.moisCompare.mois} par rapport à ${a.chiffreAffaires.moisCompare.precedent}.`,
    });
  }
  if (k.brouillons) {
    points.push({
      gravite: "info",
      titre: `${k.brouillons} brouillon(s) en attente`,
      texte: "Émettez-les pour qu'ils comptent dans votre chiffre d'affaires et soient payés plus tôt.",
      lien: "/factures",
    });
  }
  return points;
}
