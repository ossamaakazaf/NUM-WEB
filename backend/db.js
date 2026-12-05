// Réglages communs du client PostgreSQL.
const { types } = require('pg');

function configurePgTypes() {
  // Les colonnes DATE restent des chaînes AAAA-MM-JJ (pas de décalage de fuseau),
  // les bigint (identifiants, compteurs) deviennent des nombres.
  types.setTypeParser(1082, (v) => v);
  types.setTypeParser(20, (v) => Number(v));
}

module.exports = { configurePgTypes };
