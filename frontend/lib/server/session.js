// Session utilisateur : le jeton remis par le backend est gardé dans un cookie
// HttpOnly (illisible par le JavaScript de la page) et renvoyé au backend par
// le serveur Next.js uniquement.

export const SESSION_COOKIE = "nw_session";
const MAX_AGE = 30 * 24 * 3600; // 30 jours, comme côté backend

const secure = () => (process.env.NODE_ENV === "production" ? "; Secure" : "");

export function sessionCookie(token) {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE}${secure()}`;
}

export function clearSessionCookie() {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure()}`;
}

// IP du visiteur, transmise au backend pour limiter les essais de mot de passe
export function clientIp(headers) {
  return (headers.get("x-forwarded-for") || "").split(",")[0].trim() || headers.get("x-real-ip") || "";
}
