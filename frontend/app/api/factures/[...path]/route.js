// Relais vers l'API de facturation du backend, avec la session de l'utilisateur.
import { relay } from "../../../../lib/server/backend";

const ALLOWED = /^(invoices|platform|ereporting)(\/|$)/;

async function handler(req, { params }) {
  const { path } = await params;
  const sub = path.join("/");
  if (!ALLOWED.test(sub)) {
    return Response.json({ ok: false, error: "Cette adresse n’existe pas." }, { status: 404 });
  }
  return relay(req, sub);
}

export const GET = handler;
export const POST = handler;
