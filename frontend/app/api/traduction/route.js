// Relais vers la traduction automatique du site (publique, sans session).
import { relay } from "../../../lib/server/backend";

export async function POST(req) {
  return relay(req, "translate");
}
