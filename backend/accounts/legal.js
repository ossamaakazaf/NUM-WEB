// Version des conditions générales et de la politique de confidentialité.
// À changer à chaque modification (et VERSION_CONDITIONS dans frontend/lib/legal.js) :
// elle est enregistrée avec l'acceptation de chaque utilisateur.

const { Joi } = require('celebrate');

const TERMS_VERSION = '2026-12-28';

// Case « J'accepte les conditions générales… » : obligatoire
const acceptTerms = Joi.boolean().valid(true).required().messages({
  'any.only':
    'Pour créer votre compte, acceptez les conditions générales et la politique de confidentialité.',
  'any.required':
    'Pour créer votre compte, acceptez les conditions générales et la politique de confidentialité.',
});

module.exports = { TERMS_VERSION, acceptTerms };
