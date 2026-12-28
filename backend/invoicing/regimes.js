// Régimes de TVA d'une facture émise par une entreprise établie en France.
//
// - france : TVA française (taux normal ou réduits, ou exonération avec sa mention) ;
// - autoliquidation : prestation de services à un professionnel d'un autre pays de
//   l'UE (CGI art. 259-1 et 283-2 ; directive 2006/112/CE art. 44 et 196) ;
// - intracom : livraison de biens à un professionnel d'un autre pays de l'UE
//   (CGI art. 262 ter I) ;
// - export : livraison de biens hors de l'UE (CGI art. 262 I) ;
// - hors_champ : prestation de services à un professionnel établi hors de l'UE
//   (CGI art. 259-1).
//
// Chaque régime fixe la catégorie de TVA EN 16931 (BT-151) et le code d'exonération
// VATEX (BT-121) du XML Factur-X, et une mention par défaut sur la facture.

const REGIMES = {
  france: { category: null, vatex: null, mention: null },
  autoliquidation: {
    category: 'AE',
    vatex: 'VATEX-EU-AE',
    mention:
      'Autoliquidation : TVA due par le preneur (article 283-2 du CGI ; article 196 de la directive 2006/112/CE).',
    buyer: 'eu',
    operations: ['services', 'mixte'],
  },
  intracom: {
    category: 'K',
    vatex: 'VATEX-EU-IC',
    mention:
      'Exonération de TVA, article 262 ter I du CGI : livraison intracommunautaire de biens.',
    buyer: 'eu',
    operations: ['biens', 'mixte'],
  },
  export: {
    category: 'G',
    vatex: 'VATEX-EU-G',
    mention: 'Exonération de TVA, article 262 I du CGI : exportation de biens.',
    buyer: 'outside',
    operations: ['biens', 'mixte'],
  },
  hors_champ: {
    category: 'O',
    vatex: 'VATEX-EU-O',
    mention:
      'TVA non applicable, article 259-1 du CGI : prestation de services à un preneur établi hors de l’Union européenne.',
    buyer: 'outside',
    operations: ['services', 'mixte'],
  },
};

const VAT_REGIMES = Object.keys(REGIMES);

// Régime à proposer d'après le pays du client et la nature des opérations
function suggestedRegime(buyerCountry, operationCategory, { isEU }) {
  const c = buyerCountry || 'FR';
  if (c === 'FR' || c === 'MC') return 'france';
  const goods = operationCategory === 'biens';
  if (isEU(c)) return goods ? 'intracom' : 'autoliquidation';
  return goods ? 'export' : 'hors_champ';
}

module.exports = { REGIMES, VAT_REGIMES, suggestedRegime };
