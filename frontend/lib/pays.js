// Pays (ISO 3166-1) et Union européenne : mêmes listes que backend/accounts/countries.js

export const PAYS = ["AD","AE","AF","AG","AI","AL","AM","AO","AQ","AR","AS","AT","AU","AW","AX","AZ","BA","BB","BD","BE","BF","BG","BH","BI","BJ","BL","BM","BN","BO","BQ","BR","BS","BT","BV","BW","BY","BZ","CA","CC","CD","CF","CG","CH","CI","CK","CL","CM","CN","CO","CR","CU","CV","CW","CX","CY","CZ","DE","DJ","DK","DM","DO","DZ","EC","EE","EG","EH","ER","ES","ET","FI","FJ","FK","FM","FO","FR","GA","GB","GD","GE","GF","GG","GH","GI","GL","GM","GN","GP","GQ","GR","GS","GT","GU","GW","GY","HK","HM","HN","HR","HT","HU","ID","IE","IL","IM","IN","IO","IQ","IR","IS","IT","JE","JM","JO","JP","KE","KG","KH","KI","KM","KN","KP","KR","KW","KY","KZ","LA","LB","LC","LI","LK","LR","LS","LT","LU","LV","LY","MA","MC","MD","ME","MF","MG","MH","MK","ML","MM","MN","MO","MP","MQ","MR","MS","MT","MU","MV","MW","MX","MY","MZ","NA","NC","NE","NF","NG","NI","NL","NO","NP","NR","NU","NZ","OM","PA","PE","PF","PG","PH","PK","PL","PM","PN","PR","PS","PT","PW","PY","QA","RE","RO","RS","RU","RW","SA","SB","SC","SD","SE","SG","SH","SI","SJ","SK","SL","SM","SN","SO","SR","SS","ST","SV","SX","SY","SZ","TC","TD","TF","TG","TH","TJ","TK","TL","TM","TN","TO","TR","TT","TV","TW","TZ","UA","UG","UM","US","UY","UZ","VA","VC","VE","VG","VI","VN","VU","WF","WS","YE","YT","ZA","ZM","ZW"];
export const UE = ["AT","BE","BG","CY","CZ","DE","DK","EE","ES","FI","FR","GR","HR","HU","IE","IT","LT","LU","LV","MT","NL","PL","PT","RO","SE","SI","SK"];
// Exemple de n° de TVA intracommunautaire par pays de l'UE
export const EXEMPLE_TVA = {"AT":"ATU12345678","BE":"BE0123456789","BG":"BG123456789","CY":"CY12345678X","CZ":"CZ12345678","DE":"DE123456789","DK":"DK12345678","EE":"EE123456789","GR":"EL123456789","ES":"ESX1234567X","FI":"FI12345678","FR":"FR12345678901","HR":"HR12345678901","HU":"HU12345678","IE":"IE1234567X","IT":"IT12345678901","LT":"LT123456789","LU":"LU12345678","LV":"LV12345678901","MT":"MT12345678","NL":"NL123456789B01","PL":"PL1234567890","PT":"PT123456789","RO":"RO1234567","SE":"SE123456789001","SI":"SI12345678","SK":"SK1234567890"};

export const estUE = (code) => UE.includes(code);

// Pays triés par leur nom dans la langue donnée
export function listePays(langue = "fr") {
  let noms;
  try {
    noms = new Intl.DisplayNames([langue, "fr"], { type: "region" });
  } catch {
    noms = { of: (c) => c };
  }
  return PAYS.map((code) => ({ code, nom: noms.of(code) || code })).sort((a, b) => a.nom.localeCompare(b.nom, langue));
}

// Pays probable du visiteur, d'après la langue de son navigateur (fr-BE → BE)
export function paysProbable() {
  if (typeof navigator === "undefined") return "FR";
  for (const l of navigator.languages || [navigator.language]) {
    const m = /-([A-Z]{2})$/i.exec(l || "");
    if (m && PAYS.includes(m[1].toUpperCase())) return m[1].toUpperCase();
  }
  return "FR";
}

// Nom d'un pays dans la langue du navigateur
export function nomPays(code) {
  if (!code) return "";
  try {
    const langue = typeof navigator === "undefined" ? "fr" : (navigator.language || "fr").split("-")[0];
    return new Intl.DisplayNames([langue, "fr"], { type: "region" }).of(code) || code;
  } catch {
    return code;
  }
}
