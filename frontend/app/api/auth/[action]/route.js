import { messageStatut } from "../../../../lib/erreurs";
// Connexion, inscription, invitation et déconnexion : le serveur Next.js relaie
// vers le backend puis pose (ou efface) le cookie de session HttpOnly.
//
//   GET  /api/auth/session      utilisateur connecté, ou { user: null }
//   GET  /api/auth/config       options d'inscription
//   GET  /api/auth/invitation   ?jeton=… : entreprise et e-mail d'une invitation
//   POST /api/auth/connexion    { email, password }
//   POST /api/auth/inscription  { name, email, password, company: { name, siren }, registrationCode? }
//   POST /api/auth/invitation   { token, name, password }
//   POST /api/auth/deconnexion
//   POST /api/auth/oubli              { email } : envoie un lien de réinitialisation
//   POST /api/auth/reinitialisation   { token, password }

import { backendJson, sessionToken } from "../../../../lib/server/backend";
import { sessionCookie, clearSessionCookie } from "../../../../lib/server/session";

export const dynamic = "force-dynamic";

const indisponible = () =>
  Response.json({ ok: false, error: "Le service NUMÉWEB est momentanément indisponible. Réessayez dans quelques instants." }, { status: 502 });

async function appel(path, options) {
  try {
    return await backendJson(path, { token: null, ...options });
  } catch {
    return null;
  }
}

function erreur(r) {
  const details = r.data?.validation?.body?.message;
  return Response.json(
    { ok: false, error: details || r.data?.error || messageStatut(r.status) },
    { status: r.status }
  );
}

// Réponse de connexion réussie : profil au navigateur, jeton dans le cookie seulement
function connecte(r) {
  const res = Response.json(
    { ok: true, user: r.data.user, organization: r.data.organization },
    { status: r.status }
  );
  res.headers.append("Set-Cookie", sessionCookie(r.data.token, r.data.maxAge));
  return res;
}

export async function GET(req, { params }) {
  const { action } = await params;

  if (action === "session") {
    const token = await sessionToken();
    if (!token) return Response.json({ ok: true, user: null });
    const r = await appel("/auth/me", { token });
    if (!r) return indisponible();
    if (r.status === 401) {
      const res = Response.json({ ok: true, user: null });
      res.headers.append("Set-Cookie", clearSessionCookie());
      return res;
    }
    return r.ok ? Response.json(r.data) : erreur(r);
  }

  if (action === "config") {
    const r = await appel("/auth/config");
    return r ? Response.json(r.data, { status: r.status }) : indisponible();
  }

  if (action === "invitation") {
    const jeton = req.nextUrl.searchParams.get("jeton") || "";
    const r = await appel(`/auth/invitations/token/${encodeURIComponent(jeton)}`);
    if (!r) return indisponible();
    return r.ok ? Response.json(r.data) : erreur(r);
  }

  return Response.json({ ok: false, error: "Cette action n’existe pas." }, { status: 404 });
}

const CHEMINS = {
  connexion: "/auth/login",
  inscription: "/auth/register",
  invitation: "/auth/invitations/accept",
  reinitialisation: "/auth/password/reset",
};

export async function POST(req, { params }) {
  const { action } = await params;

  if (action === "deconnexion") {
    const token = await sessionToken();
    if (token) await appel("/auth/logout", { method: "POST", token });
    const res = Response.json({ ok: true });
    res.headers.append("Set-Cookie", clearSessionCookie());
    return res;
  }

  if (action === "oubli") {
    const body = await req.json().catch(() => ({}));
    const r = await appel("/auth/password/forgot", { method: "POST", body });
    if (!r) return indisponible();
    return r.ok ? Response.json({ ok: true }) : erreur(r);
  }

  const chemin = CHEMINS[action];
  if (!chemin) return Response.json({ ok: false, error: "Cette action n’existe pas." }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const r = await appel(chemin, { method: "POST", body });
  if (!r) return indisponible();
  return r.ok ? connecte(r) : erreur(r);
}
