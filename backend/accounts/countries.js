// Pays (ISO 3166-1 alpha-2) et règles propres à l'Union européenne :
// identification des entreprises et format des numéros de TVA intracommunautaire.

const COUNTRIES =
  `AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ
CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR
GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP
KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT
MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW
SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG
UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW`.split(/\s+/);

// États membres de l'Union européenne (la Grèce utilise le préfixe EL pour la TVA)
const EU =
  `AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK`.split(
    ' ',
  );
const vatPrefix = (country) => (country === 'GR' ? 'EL' : country);

// Formats des numéros de TVA intracommunautaire, sans le préfixe pays (source : VIES)
const EU_VAT_FORMATS = {
  AT: /^U\d{8}$/,
  BE: /^[01]\d{9}$/,
  BG: /^\d{9,10}$/,
  CY: /^\d{8}[A-Z]$/,
  CZ: /^\d{8,10}$/,
  DE: /^\d{9}$/,
  DK: /^\d{8}$/,
  EE: /^\d{9}$/,
  EL: /^\d{9}$/,
  ES: /^[0-9A-Z]\d{7}[0-9A-Z]$/,
  FI: /^\d{8}$/,
  FR: /^[0-9A-Z]{2}\d{9}$/,
  HR: /^\d{11}$/,
  HU: /^\d{8}$/,
  IE: /^(\d{7}[A-W][A-I]?|\d[A-Z+*]\d{5}[A-W])$/,
  IT: /^\d{11}$/,
  LT: /^(\d{9}|\d{12})$/,
  LU: /^\d{8}$/,
  LV: /^\d{11}$/,
  MT: /^\d{8}$/,
  NL: /^\d{9}B\d{2}$/,
  PL: /^\d{10}$/,
  PT: /^\d{9}$/,
  RO: /^\d{2,10}$/,
  SE: /^\d{12}$/,
  SI: /^\d{8}$/,
  SK: /^\d{10}$/,
};

const isCountry = (c) => COUNTRIES.includes(c);
const isEU = (c) => EU.includes(c);

// Numéro de TVA nettoyé et préfixé (« 123456789B01 » aux Pays-Bas → « NL123456789B01 »),
// ou null s'il n'a pas le format du pays. Hors UE, tout identifiant fiscal raisonnable est accepté.
function normalizeVat(country, value) {
  const v = String(value || '')
    .replace(/[\s.\-/]/g, '')
    .toUpperCase();
  if (!v) return null;
  if (!isEU(country)) return /^[0-9A-Z]{2,20}$/.test(v) ? v : null;
  const prefix = vatPrefix(country);
  const body = v.startsWith(prefix) ? v.slice(prefix.length) : v;
  return EU_VAT_FORMATS[prefix]?.test(body) ? `${prefix}${body}` : null;
}

module.exports = { COUNTRIES, EU, isCountry, isEU, vatPrefix, normalizeVat };
