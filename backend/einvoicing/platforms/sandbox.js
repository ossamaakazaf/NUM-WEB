// Plateforme agréée simulée (« bac à sable »), pour développer et faire des
// démonstrations sans compte réel. Les données sont gardées en mémoire et
// disparaissent au redémarrage du serveur.

const crypto = require('crypto');

function createSandboxPlatform() {
  const sent = new Map(); // platformId → { code, history }
  const inbox = new Map(); // platformId → { xml, receivedAt }
  const reports = [];

  // Progression simulée d'une facture envoyée : déposée → émise → reçue → mise à disposition
  const NEXT = { 200: 201, 201: 202, 202: 203 };

  return {
    name: 'sandbox',

    async sendInvoice({ xml }) {
      if (!xml || !xml.includes('CrossIndustryInvoice')) {
        return { platformId: null, code: 213, message: 'Format non reconnu' };
      }
      const platformId = `SBX-${crypto.randomUUID()}`;
      sent.set(platformId, { code: 200, history: [] });
      return { platformId, code: 200 };
    },

    async getStatus(platformId) {
      const entry = sent.get(platformId);
      if (!entry) return { code: null };
      if (NEXT[entry.code]) entry.code = NEXT[entry.code];
      return { code: entry.code };
    },

    async sendStatus(platformId, code, message) {
      const entry = sent.get(platformId) || inbox.get(platformId);
      if (entry) {
        entry.history = entry.history || [];
        entry.history.push({ code, message, at: new Date().toISOString() });
        if (sent.has(platformId)) entry.code = code;
      }
    },

    async listIncoming() {
      return [...inbox.entries()]
        .filter(([, v]) => !v.acknowledged)
        .map(([platformId, v]) => ({
          platformId,
          xml: v.xml,
          receivedAt: v.receivedAt,
        }));
    },

    async acknowledgeIncoming(platformId) {
      const entry = inbox.get(platformId);
      if (entry) entry.acknowledged = true;
    },

    async sendEReporting(report) {
      const platformId = `SBX-ER-${crypto.randomUUID()}`;
      reports.push({ platformId, report });
      return { platformId };
    },

    // Spécifique au bac à sable : simule l'arrivée d'une facture fournisseur
    injectIncoming(xml) {
      const platformId = `SBX-IN-${crypto.randomUUID()}`;
      inbox.set(platformId, { xml, receivedAt: new Date().toISOString() });
      return platformId;
    },
  };
}

module.exports = { createSandboxPlatform };
