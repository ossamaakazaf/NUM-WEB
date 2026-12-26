// Schéma de validation d'une facture conforme aux mentions obligatoires
// françaises (CGI art. 242 nonies A, C. com. L441-9) et aux nouvelles
// mentions de la réforme de la facturation électronique 2026.

const { Joi } = require('celebrate');
const { isValidSiren, isValidSiret, frenchVatNumber } = require('./siren');

// Taux de TVA applicables en France métropolitaine
const VAT_RATES = [20, 10, 5.5, 2.1, 0];

// Catégorie d'opération (nouvelle mention 2026)
const OPERATION_CATEGORIES = ['biens', 'services', 'mixte'];

const siren = Joi.string()
  .replace(/\s/g, '')
  .custom((v, helpers) => (isValidSiren(v) ? v : helpers.error('any.invalid')))
  .messages({ 'any.invalid': 'SIREN invalide (9 chiffres, clé de contrôle)' });

const siret = Joi.string()
  .replace(/\s/g, '')
  .custom((v, helpers) => (isValidSiret(v) ? v : helpers.error('any.invalid')))
  .messages({ 'any.invalid': 'SIRET invalide (14 chiffres, clé de contrôle)' });

// N° de TVA intracommunautaire. Un SIREN saisi à la place donne le numéro
// français (FR + clé + SIREN) ; « 32123456789 » est complété en « FR32123456789 ».
const vatNumber = Joi.string()
  .replace(/[\s.-]/g, '')
  .uppercase()
  .custom((v, helpers) => {
    if (/^\d{9}$/.test(v)) {
      return isValidSiren(v)
        ? frenchVatNumber(v)
        : helpers.error('vat.invalid');
    }
    const n = /^\d{11}$/.test(v) ? `FR${v}` : v;
    if (!/^[A-Z]{2}[0-9A-Z]{2,13}$/.test(n))
      return helpers.error('vat.invalid');
    if (/^FR\d{11}$/.test(n) && frenchVatNumber(n.slice(4)) !== n) {
      return helpers.error('vat.key');
    }
    return n;
  })
  .messages({
    'vat.invalid':
      'format attendu FR + 11 chiffres (ex. FR32 123 456 789) ; laissez vide pour le calculer depuis le SIREN',
    'vat.key':
      'la clé ne correspond pas au numéro ; laissez vide pour le calculer depuis le SIREN',
  });

const address = Joi.object({
  line1: Joi.string().trim().min(1).max(200).required(),
  line2: Joi.string().trim().max(200).allow('', null),
  postalCode: Joi.string().trim().min(2).max(20).required(),
  city: Joi.string().trim().min(1).max(100).required(),
  country: Joi.string().uppercase().length(2).default('FR'),
});

const party = Joi.object({
  name: Joi.string().trim().min(1).max(200).required(),
  siren: siren.required(),
  siret: siret.allow(null),
  vatNumber: vatNumber.allow(null),
  address: address.required(),
  email: Joi.string().email().allow(null),
});

const seller = party.keys({
  legalForm: Joi.string().trim().max(50).allow(null), // ex. SAS
  shareCapital: Joi.number().min(0).allow(null), // capital social en euros
  rcs: Joi.string().trim().max(100).allow(null), // ex. RCS Paris
});

const line = Joi.object({
  description: Joi.string().trim().min(1).max(1000).required(),
  quantity: Joi.number().greater(0).precision(4).required(),
  unit: Joi.string().trim().max(20).default('unité'),
  unitPrice: Joi.number().min(0).precision(4).required(), // € HT
  discount: Joi.number().min(0).precision(2).default(0), // € HT
  vatRate: Joi.number()
    .valid(...VAT_RATES)
    .required(),
});

let invoiceDraft = Joi.object({
  seller: seller.required(),
  buyer: party.required(),
  // Adresse de livraison si différente de celle du client (nouvelle mention 2026)
  deliveryAddress: address.allow(null),
  operationCategory: Joi.string()
    .valid(...OPERATION_CATEGORIES)
    .required(),
  // Option pour le paiement de la TVA d'après les débits (nouvelle mention 2026)
  vatOnDebits: Joi.boolean().default(false),
  currency: Joi.string().valid('EUR').default('EUR'),
  issueDate: Joi.date().iso().required(),
  // Date de la vente ou de la prestation, si différente de la date d'émission
  deliveryDate: Joi.date().iso().allow(null),
  dueDate: Joi.date().iso().min(Joi.ref('issueDate')).required(),
  lines: Joi.array().items(line).min(1).max(500).required(),
  // Mention obligatoire si une ligne est à 0 % (ex. « TVA non applicable, art. 293 B du CGI »)
  vatExemptionReason: Joi.string().trim().max(300).allow(null),
  paymentTerms: Joi.object({
    latePenaltyRate: Joi.number().min(0).required(), // taux annuel en %
    fixedRecoveryFee: Joi.number().valid(40).default(40), // indemnité forfaitaire B2B
    earlyPaymentDiscount: Joi.string()
      .trim()
      .max(300)
      .default('Pas d’escompte pour paiement anticipé'),
  }).required(),
  notes: Joi.string().trim().max(2000).allow('', null),
}).custom((value, helpers) => {
  const hasZeroRate = value.lines.some((l) => l.vatRate === 0);
  if (hasZeroRate && !value.vatExemptionReason) {
    return helpers.message(
      'Indiquez la mention d’exonération de TVA (ex. « TVA non applicable, art. 293 B du CGI ») : une ligne est à 0 %',
    );
  }
  return value;
});

// ===== Messages d'erreur en français, avec le nom du champ tel qu'il apparaît à l'écran
const SECTIONS = {
  seller: 'Votre entreprise',
  buyer: 'Client',
  deliveryAddress: 'Adresse de livraison',
  paymentTerms: 'Conditions de paiement',
};
const CHAMPS = {
  name: 'raison sociale',
  siren: 'SIREN',
  siret: 'SIRET',
  vatNumber: 'n° de TVA intracommunautaire',
  email: 'e-mail',
  line1: 'adresse',
  line2: 'complément d’adresse',
  postalCode: 'code postal',
  city: 'ville',
  country: 'pays',
  legalForm: 'forme juridique',
  shareCapital: 'capital social',
  rcs: 'RCS',
  description: 'désignation',
  quantity: 'quantité',
  unit: 'unité',
  unitPrice: 'prix unitaire HT',
  discount: 'remise',
  vatRate: 'taux de TVA',
  issueDate: 'date d’émission',
  deliveryDate: 'date de la vente ou de la prestation',
  dueDate: 'date d’échéance',
  operationCategory: 'catégorie d’opération',
  vatExemptionReason: 'mention d’exonération de TVA',
  latePenaltyRate: 'pénalités de retard',
  fixedRecoveryFee: 'indemnité forfaitaire',
  earlyPaymentDiscount: 'escompte',
  notes: 'notes',
  lines: 'lignes',
};

function libelle(path) {
  const parts = [];
  path.forEach((k, i) => {
    if (i === 0 && SECTIONS[k]) parts.push(SECTIONS[k]);
    else if (k === 'lines' && typeof path[i + 1] === 'number') return;
    else if (typeof k === 'number' && path[i - 1] === 'lines')
      parts.push(`Ligne ${k + 1}`);
    else if (k !== 'address' && CHAMPS[k]) parts.push(CHAMPS[k]);
  });
  if (!parts.length) return '';
  const [first, ...rest] = parts;
  const champ = rest.join(', ');
  const texte = champ ? `${first} : ${champ}` : first;
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

const RAISONS = {
  'any.required': 'obligatoire',
  'string.empty': 'obligatoire',
  'string.base': 'valeur invalide',
  'string.email': 'adresse e-mail invalide',
  'string.max': 'texte trop long',
  'string.min': 'obligatoire',
  'string.length': 'valeur invalide',
  'number.base': 'nombre attendu',
  'number.min': 'doit être positif ou nul',
  'number.greater': 'doit être supérieur à 0',
  'date.base': 'date invalide',
  'date.min': 'doit être postérieure ou égale à la date d’émission',
  'any.only': 'valeur non autorisée',
  'array.min': 'ajoutez au moins une ligne',
};

function enFrancais(errors) {
  for (const e of errors) {
    const champ = libelle(e.path);
    if (!champ) continue; // message déjà rédigé (règles sur l'ensemble de la facture)
    const cle = e.path[e.path.length - 1];
    const raison =
      e.code === 'any.invalid' && (cle === 'siren' || cle === 'siret')
        ? `numéro invalide (${cle === 'siren' ? '9' : '14'} chiffres avec une clé de contrôle valide)`
        : e.code.startsWith('vat.') || e.code === 'any.invalid'
          ? e.toString()
          : RAISONS[e.code];
    e.message = `${champ} — ${raison || 'valeur invalide'}`;
  }
  return errors;
}

invoiceDraft = invoiceDraft.error(enFrancais);

module.exports = {
  invoiceDraft,
  VAT_RATES,
  OPERATION_CATEGORIES,
  siren,
  siret,
  address,
  vatNumber,
  enFrancais,
};
