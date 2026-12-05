// Accès temporaire à l'espace de gestion par code (NUMEWEB_ACCESS_CODE),
// en attendant les comptes utilisateurs. Compatible runtime Edge (middleware).

export const ACCESS_COOKIE = "nw_access";

async function hmac(value, secret) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(value));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

// Jeton stocké dans le cookie : dérivé du code, jamais le code lui-même.
export async function accessToken() {
  const code = process.env.NUMEWEB_ACCESS_CODE;
  if (!code) return null;
  return hmac("numeweb-access-v1", code);
}

export async function isValidAccessToken(token) {
  const expected = await accessToken();
  if (!expected || !token || token.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < token.length; i += 1) diff |= token.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}
