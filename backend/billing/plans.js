// Offres payables en ligne. Montants HT en centimes ; la TVA s'ajoute selon le pays du client (tax.js).
// En annuel, 2 mois sont offerts : 24 € et 66 € HT par mois, facturés pour l'année.
// L'offre Premium est sur devis : elle n'est pas vendue en ligne.

const PLANS = {
  essentiel: {
    nom: 'Essentiel',
    description:
      'Facturation électronique (100 factures/mois), Assistant Finance et 1 pôle de collaborateurs IA',
    prix: { mensuel: 2900, annuel: 28800 },
  },
  pro: {
    nom: 'Pro',
    description:
      'Facturation électronique (500 factures/mois), les 10 pôles de collaborateurs IA et un site IA',
    prix: { mensuel: 7900, annuel: 79200 },
  },
};

const INTERVALS = { mensuel: 'month', annuel: 'year' };

const lookupKey = (plan, periode) => `numeweb_${plan}_${periode}`;

// « numeweb_pro_annuel » → { plan: 'pro', periode: 'annuel' }
function parseLookupKey(key) {
  const m = /^numeweb_([a-z]+)_(mensuel|annuel)$/.exec(key || '');
  return m && PLANS[m[1]] ? { plan: m[1], periode: m[2] } : null;
}

// Statuts Stripe qui donnent accès au service (« past_due » : délai de
// régularisation pendant que Stripe relance le paiement)
const ACTIVE_STATUSES = ['active', 'trialing', 'past_due'];

module.exports = {
  PLANS,
  INTERVALS,
  lookupKey,
  parseLookupKey,
  ACTIVE_STATUSES,
};
