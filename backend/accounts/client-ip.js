// Adresse du visiteur pour la limitation de débit.
//
// Le site passe par le serveur Next.js, qui appelle le backend : sans précaution,
// tous les visiteurs auraient l'adresse de ce serveur et partageraient les mêmes
// quotas. Next.js transmet donc l'adresse réelle dans l'en-tête X-Client-IP.
// Cet en-tête peut être falsifié par un appel direct au backend : les limites
// qui protègent les comptes (essais de mot de passe) sont aussi comptées par
// e-mail, ce qui ne se contourne pas en changeant d'adresse.

function clientIp(req) {
  const given = String(req.get('x-client-ip') || '').trim();
  return /^[0-9a-fA-F:.]{2,45}$/.test(given) ? given : req.ip;
}

module.exports = { clientIp };
