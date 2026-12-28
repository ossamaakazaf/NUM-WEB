// Vérification d'un n° de TVA intracommunautaire auprès du service VIES de la
// Commission européenne (API REST publique).

const VIES_URL =
  'https://ec.europa.eu/taxation_customs/vies/rest-api/check-vat-number';

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  err.expose = true;
  return err;
}

// { valid: boolean } ; lève une erreur lisible si VIES ne répond pas
async function checkVatNumber(
  vatNumber,
  { fetchImpl = globalThis.fetch } = {},
) {
  const v = String(vatNumber || '').toUpperCase();
  const countryCode = v.slice(0, 2);
  const number = v.slice(2);
  let res;
  try {
    res = await fetchImpl(VIES_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ countryCode, vatNumber: number }),
      signal: globalThis.AbortSignal.timeout(10_000),
    });
  } catch {
    res = null;
  }
  const data = res?.ok ? await res.json().catch(() => null) : null;
  // VIES répond « valid: false » avec un code d'erreur quand le registre d'un pays est indisponible
  if (
    !data ||
    typeof data.valid !== 'boolean' ||
    (data.errorWrappers && !data.valid)
  ) {
    throw httpError(
      503,
      'Le service européen de vérification des numéros de TVA (VIES) ne répond pas pour le moment. Réessayez dans quelques minutes.',
    );
  }
  return { valid: data.valid };
}

module.exports = { checkVatNumber, VIES_URL };
