// Tableau de bord de l'assistant Finance : analyses calculées sur les factures
// (sans IA, donc disponible même sans clé OpenAI).
import { toutesLesFactures } from "../../../../lib/server/assistantFinance";
import { analyseComplete } from "../../../../lib/finance/analyse.mjs";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const p = req.nextUrl.searchParams;
  const solde = Number(p.get("solde"));
  try {
    const factures = await toutesLesFactures();
    return Response.json({
      ok: true,
      ...analyseComplete(factures, {
        soldeInitial: Number.isFinite(solde) ? solde : 0,
        ventesEstimees: p.get("ventes") === "1",
      }),
    });
  } catch (e) {
    return Response.json({ ok: false, error: e.message || "Analyse impossible" }, { status: e.status === 401 ? 401 : 502 });
  }
}
