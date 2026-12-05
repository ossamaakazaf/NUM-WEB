// Contrôle des identifiants d'entreprise français (algorithme de Luhn).
// Le SIREN du client devient une mention obligatoire avec la réforme 2026 :
// il sert à adresser la facture via l'annuaire des plateformes agréées.

function luhnValid(digits) {
  let sum = 0;
  for (let i = 0; i < digits.length; i += 1) {
    let n = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
}

const clean = (value) => String(value || '').replace(/\s/g, '');

function isValidSiren(value) {
  const v = clean(value);
  return /^\d{9}$/.test(v) && luhnValid(v);
}

function isValidSiret(value) {
  const v = clean(value);
  if (!/^\d{14}$/.test(v)) return false;
  // Exception connue : établissements de La Poste (SIREN 356000000)
  if (v.startsWith('356000000')) {
    return [...v].reduce((s, d) => s + Number(d), 0) % 5 === 0;
  }
  return luhnValid(v);
}

// Numéro de TVA intracommunautaire français : FR + clé (2) + SIREN (9)
function frenchVatNumber(siren) {
  const s = clean(siren);
  const key = (12 + 3 * (Number(s) % 97)) % 97;
  return `FR${String(key).padStart(2, '0')}${s}`;
}

module.exports = { isValidSiren, isValidSiret, frenchVatNumber, clean };
