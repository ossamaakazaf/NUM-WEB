// Appels au backend NUMEWEB depuis le serveur Next.js uniquement.
// Le jeton de session vit dans un cookie HttpOnly : le navigateur ne le lit
// jamais, le serveur Next.js le transmet au backend (Authorization: Bearer).

import { cookies, headers } from "next/headers";
import { SESSION_COOKIE, clearSessionCookie } from "./session";

export const BACKEND_URL =
  process.env.NUMEWEB_API_URL || process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:5555";

export async function sessionToken() {
  return (await cookies()).get(SESSION_COOKIE)?.value || null;
}

// Adresse du visiteur, transmise au backend pour ses limites de débit
// (sinon tous les visiteurs auraient l'adresse du serveur Next.js).
export async function clientIpHeader() {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") || "").split(",")[0].trim() || h.get("x-real-ip") || "";
  return ip ? { "X-Client-IP": ip } : {};
}

export async function backendFetch(path, { method = "GET", body, headers, token } = {}) {
  const jeton = token === undefined ? await sessionToken() : token;
  return fetch(`${BACKEND_URL}/api/v1${path}`, {
    method,
    cache: "no-store",
    headers: {
      ...(await clientIpHeader()),
      ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}),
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

// Relaie une requête du navigateur vers le backend, avec la session de l'utilisateur.
// Une session refusée (401) efface le cookie pour renvoyer vers la connexion.
export async function relay(req, path) {
  try {
    const res = await fetch(`${BACKEND_URL}/api/v1/${path}${req.nextUrl.search}`, {
      method: req.method,
      cache: "no-store",
      headers: {
        ...(await clientIpHeader()),
        Authorization: `Bearer ${(await sessionToken()) || ""}`,
        "Content-Type": "application/json",
      },
      body: ["GET", "HEAD", "DELETE"].includes(req.method) ? undefined : await req.text(),
    });
    const headers = new Headers();
    for (const h of ["content-type", "content-disposition", "cache-control"]) {
      const v = res.headers.get(h);
      if (v) headers.set(h, v);
    }
    if (res.status === 401) headers.append("Set-Cookie", clearSessionCookie());
    return new Response(res.body, { status: res.status, headers });
  } catch {
    return Response.json({ ok: false, error: "Le service NUMEWEB est momentanément indisponible. Réessayez dans quelques instants." }, { status: 502 });
  }
}
