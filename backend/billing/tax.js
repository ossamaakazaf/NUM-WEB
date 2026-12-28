// TVA des abonnements NUMEWEB selon le pays du client (prestations de services
// électroniques entre professionnels, NUMEWEB étant établie en France).
//
// Règles générales, à faire valider par l'expert-comptable de NUMEWEB :
// - client établi en France (ou à Monaco, assimilé à la France pour la TVA) :
//   TVA française à 20 % ;
// - client établi dans un autre pays de l'UE avec un n° de TVA intracommunautaire
//   valide (vérifié sur VIES) : pas de TVA française, autoliquidation par le
//   client (directive 2006/112/CE art. 44 et 196 ; CGI art. 259-1 et 283-2) ;
// - client d'un autre pays de l'UE sans n° de TVA valide : TVA française à 20 %
//   (au-delà de 10 000 € de ventes annuelles de ce type, la TVA du pays du client
//   s'applique via le guichet unique OSS : à surveiller) ;
// - client établi hors de l'UE : hors du champ de la TVA française (CGI art. 259-1).
//
// Quand Stripe Tax est activé sur le compte Stripe, c'est lui qui calcule la taxe
// (taux de chaque pays, autoliquidation, seuils) : ces règles ne servent plus.

const { isEU } = require('../accounts/countries');

// Mentions obligatoires sur les factures entre professionnels (C. com. art. L441-9 et L441-10)
const B2B_MENTIONS =
  'Paiement à réception. Pénalités de retard : trois fois le taux d’intérêt légal. Indemnité forfaitaire pour frais de recouvrement : 40 € (C. com. art. L441-10). Pas d’escompte pour paiement anticipé.';

const FRENCH_VAT_COUNTRIES = ['FR', 'MC'];

// Traitement fiscal d'une entreprise cliente. `vatValid` : son n° de TVA a été
// reconnu par VIES (null : pas encore vérifié).
function taxTreatment({ country, vatNumber, vatValid }) {
  const c = country || 'FR';
  if (FRENCH_VAT_COUNTRIES.includes(c)) {
    return { kind: 'fr_vat', rate: 20, mention: null };
  }
  if (isEU(c)) {
    if (vatNumber && vatValid) {
      return {
        kind: 'reverse_charge',
        rate: 0,
        mention: `Autoliquidation : TVA due par le preneur (directive 2006/112/CE, art. 196 ; CGI, art. 283-2). N° de TVA intracommunautaire du client : ${vatNumber}.`,
      };
    }
    return { kind: 'eu_no_vat', rate: 20, mention: null };
  }
  return {
    kind: 'outside_eu',
    rate: 0,
    mention:
      'TVA non applicable, article 259-1 du CGI : prestation de services à un preneur établi hors de l’Union européenne.',
  };
}

// Pied de page des factures Stripe du client : mention fiscale puis mentions B2B
function invoiceFooter(treatment) {
  return [treatment.mention, B2B_MENTIONS].filter(Boolean).join('\n');
}

module.exports = { taxTreatment, invoiceFooter, B2B_MENTIONS };
