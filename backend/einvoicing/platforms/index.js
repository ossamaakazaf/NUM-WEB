// Connecteur générique vers une plateforme agréée (PA).
//
// Chaque plateforme est un « adaptateur » qui implémente la même interface :
//
//   name                                      identifiant de l'adaptateur
//   sendInvoice({ invoice, pdf, xml })        → { platformId, code }
//   getStatus(platformId)                     → { code, message? }
//   sendStatus(platformId, code, message?)    → void  (statut posé par NUMÉWEB)
//   listIncoming()                            → [{ platformId, xml, receivedAt }]
//   acknowledgeIncoming(platformId)           → void
//   sendEReporting(report)                    → { platformId }
//
// Pour brancher une vraie plateforme agréée, il suffit d'ajouter un adaptateur
// dans ce dossier et de le sélectionner avec EINVOICING_PLATFORM.

const { createSandboxPlatform } = require('./sandbox');

const factories = {
  sandbox: createSandboxPlatform,
};

let cached;

function getPlatform() {
  const name = process.env.EINVOICING_PLATFORM || 'sandbox';
  if (cached && cached.name === name) return cached;
  const factory = factories[name];
  if (!factory) throw new Error(`Plateforme de facturation inconnue : ${name}`);
  cached = factory();
  return cached;
}

module.exports = { getPlatform, factories };
