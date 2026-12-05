// Numérotation des factures : chronologique, continue et sans trou,
// une séquence par vendeur (SIREN) et par année. Exemple : F-2026-00042.
// Le numéro n'est attribué qu'à l'émission (une facture brouillon n'en a pas).

function formatInvoiceNumber(year, seq) {
  return `F-${year}-${String(seq).padStart(5, '0')}`;
}

// À appeler dans une transaction : l'upsert verrouille la ligne du compteur,
// ce qui empêche deux émissions simultanées d'obtenir le même numéro.
async function nextInvoiceNumber(client, sellerSiren, year) {
  const r = await client.query(
    `insert into invoice_counters(seller_siren, year, last_seq)
     values ($1, $2, 1)
     on conflict (seller_siren, year)
     do update set last_seq = invoice_counters.last_seq + 1
     returning last_seq`,
    [sellerSiren, year],
  );
  return formatInvoiceNumber(year, r.rows[0].last_seq);
}

module.exports = { formatInvoiceNumber, nextInvoiceNumber };
