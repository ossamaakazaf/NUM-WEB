// Cookie de session de l'espace de gestion. Il contient un jeton opaque délivré
// par le backend, qui seul sait s'il est valide (sessions révocables en base).
// Sans dépendance à next/headers : utilisable dans le middleware.

export const SESSION_COOKIE = "nw_session";

const secure = () => (process.env.NODE_ENV === "production" ? "; Secure" : "");

export function sessionCookie(token, maxAge) {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure()}`;
}

export function clearSessionCookie() {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure()}`;
}

// Forme d'un jeton émis par le backend (32 octets en base64url)
export const looksLikeToken = (v) => typeof v === "string" && /^[A-Za-z0-9_-]{40,64}$/.test(v);
