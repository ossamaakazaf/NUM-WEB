// Compte connecté (utilisateur + entreprise), ou 401
import { backendJson } from "../../../lib/server/backend";
import { SESSION_COOKIE, clearSessionCookie } from "../../../lib/server/session";

export const dynamic = "force-dynamic";

export async function GET(req) {
  if (!req.cookies.get(SESSION_COOKIE)?.value) {
    return Response.json({ ok: false, code: "session" }, { status: 401 });
  }
  const r = await backendJson("/auth/me");
  const res = Response.json(r.data, { status: r.status });
  if (r.status === 401) res.headers.append("Set-Cookie", clearSessionCookie());
  return res;
}
