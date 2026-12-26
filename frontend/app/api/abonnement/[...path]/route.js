// Relais vers les abonnements (état, paiement Stripe, portail client)
// avec la session de l'utilisateur.
import { relay } from "../../../../lib/server/backend";

const ALLOWED = /^(status|checkout|sync|portal)$/;

async function handler(req, { params }) {
  const { path } = await params;
  const sub = path.join("/");
  if (!ALLOWED.test(sub)) {
    return Response.json({ ok: false, error: "Cette adresse n’existe pas." }, { status: 404 });
  }
  return relay(req, `billing/${sub}`);
}

export const GET = handler;
export const POST = handler;
