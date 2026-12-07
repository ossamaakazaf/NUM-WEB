// Appels au backend NUMÉWEB depuis le serveur Next.js uniquement :
// la clé INVOICING_API_KEY et le jeton de session ne vont jamais au navigateur.
import { cookies, headers as requestHeaders } from "next/headers";
import { SESSION_COOKIE, clientIp } from "./session";

export const BACKEND_URL =
  process.env.NUMEWEB_API_URL || process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:5555";

// En-têtes communs : clé serveur, session de l'utilisateur, IP du visiteur
export function backendHeaders({ token, ip } = {}) {
  return {
    "x-api-key": process.env.INVOICING_API_KEY || "",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(ip ? { "x-nw-client-ip": ip } : {}),
  };
}

// Sans jeton explicite, utilise la session du visiteur (cookie de la requête en cours)
export async function backendFetch(path, { method = "GET", body, headers, token } = {}) {
  let session = token;
  let ip;
  try {
    session ??= (await cookies()).get(SESSION_COOKIE)?.value;
    ip = clientIp(await requestHeaders());
  } catch {
    /* hors requête : pas de cookie */
  }
  return fetch(`${BACKEND_URL}/api/v1${path}`, {
    method,
    cache: "no-store",
    headers: {
      ...backendHeaders({ token: session, ip }),
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

export async function backendJson(path, options) {
  try {
    const res = await backendFetch(path, options);
    const data = await res.json().catch(() => ({}));
    return { status: res.status, ok: res.ok, data };
  } catch {
    return { status: 502, ok: false, data: { ok: false, error: "Le serveur NUMÉWEB est injoignable." } };
  }
}
