// Tests des analyses financières : node --test lib/finance/
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  indicateurs,
  chiffreAffairesParMois,
  meilleursClients,
  balanceAgee,
  relancesSuggerees,
  penalitesRetard,
  modeleRelance,
  previsionTresorerie,
  analyseComplete,
} from "./analyse.mjs";

const AUJ = new Date("2026-12-07T10:00:00Z");
const client = (name, siren) => ({ name, siren, email: `${siren}@ex.fr` });
const emise = (id, o) => ({
  id,
  direction: "outgoing",
  status: "issued",
  number: `F-${id}`,
  buyer: client("Alpha", "111"),
  paymentTerms: { latePenaltyRate: 12.15, fixedRecoveryFee: 40 },
  ...o,
});

const FACTURES = [
  // Encaissée en retard de 5 j
  emise(1, { issueDate: "2026-10-01", dueDate: "2026-10-31", paidAt: "2026-11-05", totalHt: 1000, totalTtc: 1200 }),
  // En retard de 7 j
  emise(2, { issueDate: "2026-11-01", dueDate: "2026-11-30", totalHt: 500, totalTtc: 600 }),
  // En retard de 37 j, autre client
  emise(3, { issueDate: "2026-10-01", dueDate: "2026-10-31", totalHt: 2000, totalTtc: 2400, buyer: client("Beta", "222") }),
  // Échéance dans 2 j
  emise(4, { issueDate: "2026-11-09", dueDate: "2026-12-09", totalHt: 100, totalTtc: 120 }),
  // Échéance dans 30 j
  emise(5, { issueDate: "2026-12-01", dueDate: "2027-01-06", totalHt: 1000, totalTtc: 1200 }),
  // En retard de 98 j (créance incertaine)
  emise(6, { issueDate: "2026-08-01", dueDate: "2026-08-31", totalHt: 300, totalTtc: 360, buyer: client("Gamma", "333") }),
  // Brouillon et facture refusée : ignorés
  emise(7, { status: "draft", issueDate: "2026-12-01", dueDate: "2026-12-31", totalHt: 9999, totalTtc: 9999 }),
  emise(8, { lifecycleCode: 210, issueDate: "2026-12-01", dueDate: "2026-12-02", totalHt: 50, totalTtc: 60 }),
  // Fournisseur à payer dans 10 j, et fournisseur déjà payé
  { id: 9, direction: "incoming", status: "issued", number: "A-1", seller: { name: "Fournil" }, issueDate: "2026-12-01", dueDate: "2026-12-17", totalHt: 1500, totalTtc: 1800 },
  { id: 10, direction: "incoming", status: "issued", number: "A-2", seller: { name: "Fournil" }, lifecycleCode: 211, issueDate: "2026-11-01", dueDate: "2026-12-01", totalTtc: 999 },
];

test("indicateurs clés", () => {
  const k = indicateurs(FACTURES, AUJ);
  assert.equal(k.caHtTotal, 4900);
  assert.equal(k.encaisseTtc, 1200);
  assert.equal(k.resteAEncaisserTtc, 600 + 2400 + 120 + 1200 + 360);
  assert.equal(k.enRetardTtc, 600 + 2400 + 360);
  assert.equal(k.nombreEnRetard, 3);
  assert.equal(k.delaiMoyenPaiementJours, 35);
  assert.equal(k.tauxPaiementEnRetard, 100);
  assert.equal(k.fournisseursAPayerTtc, 1800);
  assert.equal(k.brouillons, 1);
});

test("chiffre d'affaires par mois", () => {
  const ca = chiffreAffairesParMois(FACTURES, AUJ);
  assert.equal(ca.mois.length, 12);
  assert.equal(ca.mois.at(-1).mois, "2026-12");
  assert.equal(ca.mois.at(-1).factureHt, 1000);
  assert.equal(ca.mois.at(-2).factureHt, 600);
  assert.equal(ca.mois.at(-2).encaisseTtc, 1200);
  assert.equal(ca.evolutionMoisPrecedentPct, -80); // nov. (600) vs oct. (3000)
  assert.deepEqual(ca.moisCompare, { mois: "nov. 26", precedent: "oct. 26" });
  assert.equal(ca.moyenneMensuelle3MoisHt, 1200); // (sept. 0 + oct. 3000 + nov. 600) / 3
});

test("meilleurs clients et concentration", () => {
  const c = meilleursClients(FACTURES);
  assert.equal(c.nombreClients, 3);
  assert.equal(c.clients[0].client, "Alpha");
  assert.equal(c.clients[0].caHt, 2600);
  assert.equal(c.concentrationPremierClientPct, 53);
});

test("balance âgée", () => {
  const b = balanceAgee(FACTURES, AUJ);
  const t = Object.fromEntries(b.tranches.map((x) => [x.cle, x.montantTtc]));
  assert.deepEqual(t, { non_echu: 1320, "1_30": 600, "31_60": 2400, "61_90": 0, plus_90: 360 });
});

test("relances suggérées : ordre et niveaux", () => {
  const r = relancesSuggerees(FACTURES, AUJ);
  assert.deepEqual(r.map((x) => x.id), [6, 3, 2, 4]);
  assert.deepEqual(r.map((x) => x.niveau), [3, 2, 1, 0]);
});

test("pénalités de retard", () => {
  const p = penalitesRetard(FACTURES[2], AUJ);
  assert.equal(p.joursRetard, 37);
  assert.equal(p.penalites, 29.56);
  assert.equal(p.total, 69.56);
});

test("modèles de relance", () => {
  const [mise, ferme, amiable, avant] = relancesSuggerees(FACTURES, AUJ);
  assert.match(modeleRelance(mise).objet, /Mise en demeure/);
  assert.match(modeleRelance(ferme, { name: "Ma PME" }).corps, /L441-10[\s\S]*Ma PME$/);
  assert.match(modeleRelance(amiable).corps, /F-2/);
  assert.match(modeleRelance(avant).objet, /Rappel/);
});

test("prévision de trésorerie", () => {
  const p = previsionTresorerie(FACTURES, { aujourdhui: AUJ, soldeInitial: 1000 });
  assert.equal(p.semaines.length, 13);
  // Semaine 1 : retards récupérables (600 + 2400) + échéance du 9 déc. (120)
  assert.equal(p.semaines[0].encaissements, 3120);
  assert.equal(p.semaines[1].decaissements, 1800);
  assert.equal(p.semaines[4].encaissements, 1200);
  assert.equal(p.creancesIncertainesTtc, 360);
  assert.equal(p.soldeFinal, 1000 + 3120 + 1200 - 1800);
  assert.equal(p.alerteTresorerie, false);

  const tendue = previsionTresorerie(FACTURES.slice(8), { aujourdhui: AUJ, soldeInitial: 500 });
  assert.equal(tendue.alerteTresorerie, true);
  assert.equal(tendue.soldeMinimum.semaine, 2);
});

test("prévision avec ventes estimées", () => {
  const p = previsionTresorerie(FACTURES, { aujourdhui: AUJ, ventesEstimees: true });
  assert.equal(p.semaines[3].ventesEstimees, 0);
  assert.equal(p.semaines[4].ventesEstimees, 332.31);
});

test("synthèse et points d'attention", () => {
  const a = analyseComplete(FACTURES, { aujourdhui: AUJ, soldeInitial: -5000 });
  const titres = a.pointsAttention.map((p) => p.titre);
  assert.ok(titres.includes("Trésorerie négative en vue"));
  assert.ok(titres.includes("3 facture(s) en retard"));
  assert.ok(titres.includes("Dépendance à un client"));
  assert.ok(titres.includes("1 brouillon(s) en attente"));
});
