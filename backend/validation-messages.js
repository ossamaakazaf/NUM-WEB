// Messages d'erreur de validation rédigés en vraies phrases, avec le nom du champ
// tel qu'il apparaît à l'écran. Ils remplacent les messages techniques de Joi
// (« "buyer.vatNumber" fails to match… ») pour toutes les routes de l'API.
// Le site les traduit ensuite dans la langue du visiteur comme le reste des textes.

const { isCelebrateError } = require('celebrate');

// Où se trouve le champ, ajouté après son nom : « Le champ « Ville » du client… »
const SECTIONS = {
  seller: ' de votre entreprise',
  buyer: ' du client',
  company: ' de l’entreprise',
  deliveryAddress: ' de l’adresse de livraison',
  paymentTerms: '',
};

const FIELDS = {
  name: 'Nom',
  siren: 'SIREN',
  siret: 'SIRET',
  vatNumber: 'N° de TVA intracommunautaire',
  email: 'Adresse e-mail',
  line1: 'Adresse',
  line2: 'Complément d’adresse',
  postalCode: 'Code postal',
  city: 'Ville',
  country: 'Pays',
  legalForm: 'Forme juridique',
  shareCapital: 'Capital social',
  rcs: 'RCS',
  description: 'Désignation',
  quantity: 'Quantité',
  unit: 'Unité',
  unitPrice: 'Prix unitaire HT',
  discount: 'Remise',
  vatRate: 'Taux de TVA',
  issueDate: 'Date d’émission',
  deliveryDate: 'Date de la vente ou de la prestation',
  dueDate: 'Date d’échéance',
  operationCategory: 'Catégorie d’opération',
  vatExemptionReason: 'Mention d’exonération de TVA',
  latePenaltyRate: 'Pénalités de retard',
  fixedRecoveryFee: 'Indemnité forfaitaire de recouvrement',
  earlyPaymentDiscount: 'Escompte',
  notes: 'Notes',
  lines: 'Lignes',
  password: 'Mot de passe',
  currentPassword: 'Mot de passe actuel',
  newPassword: 'Nouveau mot de passe',
  code: 'Code d’inscription',
  token: 'Lien',
  image: 'Logo',
  plan: 'Offre',
  periode: 'Période',
  message: 'Message',
  status: 'Statut',
};

// Nom du champ et précision sur son emplacement
function locate(path, label) {
  let where = '';
  let field = null;
  path.forEach((key, i) => {
    if (i === 0 && key in SECTIONS) where = SECTIONS[key];
    else if (typeof key === 'number' && path[i - 1] === 'lines')
      where = ` de la ligne ${key + 1}`;
  });
  const last = [...path].reverse().find((k) => typeof k === 'string');
  // Le nom d'une entreprise (vendeur, client, inscription) est sa raison sociale
  if (last === 'name' && path.length > 1) field = 'Raison sociale';
  // Libellé personnalisé (.label()) : celui par défaut reprend le chemin du champ
  else if (label && last && !String(label).includes(last)) field = label;
  else field = FIELDS[last] || null;
  return { field, where, last };
}

function messageFor(detail) {
  const { type, path = [], context = {} } = detail;
  const { field, where, last } = locate(path, context.label);
  const champ = `Le champ « ${field} »${where}`;

  // Règles propres à certains champs
  if (type.startsWith('vat.')) {
    return type === 'vat.key'
      ? `La clé du n° de TVA intracommunautaire${where} ne correspond pas au numéro. Laissez le champ vide pour le calculer à partir du SIREN.`
      : `Le n° de TVA intracommunautaire${where} n’est pas au bon format : FR suivi de 11 chiffres (par exemple FR32 123 456 789). Laissez le champ vide pour le calculer à partir du SIREN.`;
  }
  if (type === 'any.invalid' && (last === 'siren' || last === 'siret')) {
    const n = last === 'siren' ? 9 : 14;
    return `Le ${last.toUpperCase()}${where} n’est pas valide : il doit comporter ${n} chiffres avec une clé de contrôle correcte.`;
  }
  if (/password/i.test(last || '') && type === 'string.min') {
    return `Le mot de passe doit contenir au moins ${context.limit} caractères.`;
  }
  if (last === 'dueDate' && type === 'date.min') {
    return 'La date d’échéance ne peut pas être antérieure à la date d’émission.';
  }
  if (type === 'company.vat') {
    return 'Le n° de TVA n’a pas le format attendu pour ce pays. Vérifiez-le, ou laissez le champ vide si votre entreprise n’en a pas.';
  }
  if (type === 'country.invalid') {
    return 'Choisissez le pays de votre entreprise dans la liste.';
  }
  if (last === 'registrationNumber' && type !== 'string.max') {
    return 'Indiquez le numéro d’immatriculation de votre entreprise dans son pays (par exemple son numéro au registre du commerce).';
  }
  if (last === 'acceptTerms') {
    return 'Pour créer votre compte, acceptez les conditions générales et la politique de confidentialité.';
  }
  if (last === 'lines' && type === 'array.min') {
    return 'Ajoutez au moins une ligne à la facture.';
  }
  // Règle portant sur l'ensemble : son message est déjà rédigé
  if (type === 'any.custom' || type === 'invoice.rule' || !path.length) {
    return /[.!?]$/.test(detail.message || '')
      ? detail.message
      : 'Certaines informations du formulaire ne sont pas valides. Vérifiez-les puis réessayez.';
  }
  if (!field) {
    return 'Certaines informations du formulaire ne sont pas valides. Vérifiez-les puis réessayez.';
  }

  switch (type) {
    case 'any.required':
    case 'string.empty':
      return `${champ} est obligatoire.`;
    case 'string.min':
      return context.limit > 1
        ? `${champ} doit contenir au moins ${context.limit} caractères.`
        : `${champ} est obligatoire.`;
    case 'string.max':
      return `${champ} est trop long : ${context.limit} caractères au maximum.`;
    case 'string.email':
      return `${champ} doit contenir une adresse e-mail valide, par exemple nom@entreprise.fr.`;
    case 'number.base':
      return `${champ} doit contenir un nombre.`;
    case 'number.min':
      return context.limit === 0
        ? `${champ} ne peut pas être négatif.`
        : `${champ} doit être au moins égal à ${context.limit}.`;
    case 'number.max':
      return `${champ} ne peut pas dépasser ${context.limit}.`;
    case 'number.greater':
      return `${champ} doit être supérieur à ${context.limit}.`;
    case 'date.base':
    case 'date.format':
      return `${champ} doit contenir une date valide.`;
    case 'date.min':
      return `${champ} contient une date trop ancienne.`;
    case 'any.only':
      return `La valeur choisie pour le champ « ${field} »${where} n’est pas proposée.`;
    case 'array.max':
      return `${champ} contient trop d’éléments.`;
    case 'object.unknown':
      return 'La demande contient une information inattendue. Rechargez la page puis réessayez.';
    default:
      return `${champ} n’est pas valide.`;
  }
}

// Remplace le gestionnaire d'erreurs de celebrate : même format de réponse
// ({ validation: { body: { message } } }) avec un message lisible.
function validationErrors() {
  return (err, _req, res, next) => {
    if (!isCelebrateError(err)) return next(err);
    const [segment, joiError] = err.details.entries().next().value;
    const detail = joiError.details[0];
    const message =
      segment === 'body' || segment === 'query'
        ? messageFor(detail)
        : 'L’adresse demandée n’est pas valide. Vérifiez le lien puis réessayez.';
    res.status(400).json({
      ok: false,
      error: message,
      validation: {
        [segment]: { message, keys: [detail.path.join('.')], source: segment },
      },
    });
  };
}

module.exports = { messageFor, validationErrors };
