// Création d'un compte : entreprise + premier utilisateur, connecté aussitôt
import { backendJson } from "../../../lib/server/backend";
import { sessionCookie } from "../../../lib/server/session";

export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  const r = await backendJson("/auth/register", { method: "POST", body, token: "" });
  if (!r.ok) {
    const details = r.data?.validation?.body?.message;
    return Response.json({ ok: false, error: details || r.data?.error || "Inscription impossible." }, { status: r.status });
  }
  const { token, ...compte } = r.data;
  const res = Response.json(compte, { status: 201 });
  res.headers.append("Set-Cookie", sessionCookie(token));
  return res;
}
