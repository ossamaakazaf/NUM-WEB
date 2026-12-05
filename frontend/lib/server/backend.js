// Appels au backend NUMÉWEB depuis le serveur Next.js uniquement :
// la clé INVOICING_API_KEY n'est jamais envoyée au navigateur.

export const BACKEND_URL =
  process.env.NUMEWEB_API_URL || process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:5555";

export async function backendFetch(path, { method = "GET", body, headers } = {}) {
  return fetch(`${BACKEND_URL}/api/v1${path}`, {
    method,
    cache: "no-store",
    headers: {
      "x-api-key": process.env.INVOICING_API_KEY || "",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

export async function backendJson(path, options) {
  const res = await backendFetch(path, options);
  const data = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, data };
}
