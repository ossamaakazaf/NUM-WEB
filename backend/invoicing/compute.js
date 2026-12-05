// Calcul des montants d'une facture (HT, TVA par taux, TTC).
// Tous les calculs se font en centimes entiers pour éviter les erreurs
// d'arrondi des nombres flottants.

const toCents = (euros) => Math.round(Number(euros) * 100);
const fromCents = (cents) => cents / 100;

/**
 * @param {Array<{quantity:number, unitPrice:number, vatRate:number, discount?:number}>} lines
 *   unitPrice en euros HT, vatRate en pourcentage (20, 10, 5.5, 2.1, 0),
 *   discount = remise en euros HT sur la ligne.
 */
function computeInvoice(lines) {
  const vatByRate = new Map();
  let totalHtCents = 0;

  const computedLines = lines.map((line) => {
    // Montant HT de ligne = quantité × prix unitaire − remise (BT-131 EN 16931)
    const grossCents = Math.round(
      Number(line.quantity) * toCents(line.unitPrice),
    );
    const netCents = grossCents - toCents(line.discount || 0);
    totalHtCents += netCents;
    const key = Number(line.vatRate);
    vatByRate.set(key, (vatByRate.get(key) || 0) + netCents);
    return { ...line, totalHt: fromCents(netCents) };
  });

  // La TVA se calcule par taux sur la base HT cumulée (règle EN 16931 BR-CO-17).
  const vatBreakdown = [...vatByRate.entries()]
    .sort(([a], [b]) => b - a)
    .map(([rate, baseCents]) => ({
      rate,
      baseHt: fromCents(baseCents),
      vatAmount: fromCents(Math.round((baseCents * rate) / 100)),
    }));

  const totalVatCents = vatBreakdown.reduce(
    (sum, v) => sum + toCents(v.vatAmount),
    0,
  );

  return {
    lines: computedLines,
    vatBreakdown,
    totalHt: fromCents(totalHtCents),
    totalVat: fromCents(totalVatCents),
    totalTtc: fromCents(totalHtCents + totalVatCents),
  };
}

module.exports = { computeInvoice, toCents, fromCents };
