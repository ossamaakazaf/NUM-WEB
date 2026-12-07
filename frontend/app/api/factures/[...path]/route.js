// Relais vers l'API de facturation du backend : ajoute la clé serveur et la
// session de l'utilisateur (le backend ne renvoie que les données de son entreprise).
import { BACKEND_URL, backendHeaders } from "../../../../lib/server/backend";
import { SESSION_COOKIE, clearSessionCookie, clientIp } from "../../../../lib/server/session";

const ALLOWED = /^(invoices|platform|ereporting)(\/|$)/;

async function relay(req, { params }) {
  const { path } = await params;
  const sub = path.join("/");
  if (!ALLOWED.test(sub)) {
    return Response.json({ ok: false, error: "Chemin non autorisé" }, { status: 404 });
  }
  const url = `${BACKEND_URL}/api/v1/${sub}${req.nextUrl.search}`;
  try {
    const res = await fetch(url, {
      method: req.method,
      cache: "no-store",
      headers: {
        ...backendHeaders({ token: req.cookies.get(SESSION_COOKIE)?.value, ip: clientIp(req.headers) }),
        "Content-Type": "application/json",
      },
      body: req.method === "GET" ? undefined : await req.text(),
    });
    const headers = new Headers();
    for (const h of ["content-type", "content-disposition"]) {
      const v = res.headers.get(h);
      if (v) headers.set(h, v);
    }
    // Session expirée : on efface le cookie, la page renverra vers /connexion
    if (res.status === 401) headers.append("Set-Cookie", clearSessionCookie());
    return new Response(res.body, { status: res.status, headers });
  } catch {
    return Response.json(
      { ok: false, error: "Le serveur de facturation est injoignable." },
      { status: 502 }
    );
  }
}

export const GET = relay;
export const POST = relay;
