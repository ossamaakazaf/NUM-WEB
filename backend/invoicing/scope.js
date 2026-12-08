// Cloisonnement des données entre entreprises : une entreprise voit ses factures
// émises (elle est le vendeur) et ses factures reçues (elle est l'acheteur).
// `p` est le numéro du paramètre SQL qui porte le SIREN de l'entreprise.

const ownedBy = (p) =>
  `((direction = 'outgoing' and seller_siren = $${p}) or (direction = 'incoming' and buyer_siren = $${p}))`;

module.exports = { ownedBy };
