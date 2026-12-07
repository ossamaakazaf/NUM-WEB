// Connexion (POST) et déconnexion (DELETE)
import { backendJson } from "../../../lib/server/backend";
import { SESSION_COOKIE, sessionCookie, clearSessionCookie } from "../../../lib/server/session";

export async function POST(req) {
  const { email, password } = await req.json().catch(() => ({}));
  const r = await backendJson("/auth/login", { method: "POST", body: { email, password }, token: "" });
  if (!r.ok) {
    if (r.status === 401) await new Promise((ok) => setTimeout(ok, 400)); // ralentit les essais
    const erreur = r.status === 400 ? "Saisissez une adresse e-mail et un mot de passe valides." : r.data.error;
    return Response.json({ ok: false, error: erreur || "Connexion impossible." }, { status: r.status });
  }
  const { token, ...compte } = r.data;
  const res = Response.json(compte);
  res.headers.append("Set-Cookie", sessionCookie(token));
  return res;
}

export async function DELETE(req) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (token) await backendJson("/auth/logout", { method: "POST", token });
  const res = Response.json({ ok: true });
  res.headers.append("Set-Cookie", clearSessionCookie());
  return res;
}
