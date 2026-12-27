// Relais vers la traduction automatique du site (publique, sans session).
//   POST /api/traduction          { lang, texts } → traductions
//   GET  /api/traduction          diagnostic lisible de la traduction
import { relay } from "../../../lib/server/backend";

export async function POST(req) {
  return relay(req, "translate");
}

export async function GET(req) {
  return relay(req, "translate/status");
}
