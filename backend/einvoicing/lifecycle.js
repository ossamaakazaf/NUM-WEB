// Statuts du cycle de vie des factures électroniques (réforme française).
// Les statuts marqués « obligatoire » doivent être transmis à l'administration.

const LIFECYCLE = {
  200: { label: 'Déposée', mandatory: true },
  201: { label: 'Émise par la plateforme' },
  202: { label: 'Reçue par la plateforme' },
  203: { label: 'Mise à disposition' },
  204: { label: 'Prise en charge' },
  205: { label: 'Approuvée' },
  206: { label: 'Approuvée partiellement' },
  207: { label: 'En litige' },
  208: { label: 'Suspendue' },
  209: { label: 'Complétée' },
  210: { label: 'Refusée', mandatory: true },
  211: { label: 'Paiement transmis' },
  212: { label: 'Encaissée', mandatory: true },
  213: { label: 'Rejetée', mandatory: true },
};

// Statuts que le destinataire d'une facture peut poser lui-même
const BUYER_STATUSES = [204, 205, 206, 207, 208, 210, 211];

// Statuts après lesquels la facture n'évolue plus côté plateforme
const FINAL_STATUSES = [210, 212, 213];

const labelOf = (code) => LIFECYCLE[code]?.label || `Statut ${code}`;

module.exports = { LIFECYCLE, BUYER_STATUSES, FINAL_STATUSES, labelOf };
