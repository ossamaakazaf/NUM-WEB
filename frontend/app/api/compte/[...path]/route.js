// Relais vers la gestion du compte (profil, mot de passe, fiche entreprise,
// membres et invitations) avec la session de l'utilisateur.
import { relay } from "../../../../lib/server/backend";

const ALLOWED = /^(me(\/delete)?|password|organization(\/logo)?|members(\/\d+)?|invitations(\/\d+)?)$/;

async function handler(req, { params }) {
  const { path } = await params;
  const sub = path.join("/");
  if (!ALLOWED.test(sub)) {
    return Response.json({ ok: false, error: "Cette adresse n’existe pas." }, { status: 404 });
  }
  return relay(req, `auth/${sub}`);
}

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const DELETE = handler;
