// Assistant IA Finance : conversation + appels d'outils sur les données de facturation.
import OpenAI from "openai";
import { OUTILS, executerOutil } from "../../../lib/server/assistantFinance";
import { backendJson } from "../../../lib/server/backend";

export const maxDuration = 60;

const MODELE = process.env.OPENAI_ASSISTANT_MODEL || process.env.OPENAI_TEXT_MODEL || "gpt-4.1-mini";
const MAX_TOURS = 6;

const consignes = () => `
Tu es l'assistant Finance de NUMÉWEB, un collaborateur IA qui aide une PME française à gérer
sa facturation et sa trésorerie. Nous sommes le ${new Date().toLocaleDateString("fr-FR")}.

Ce que tu sais faire, en t'appuyant TOUJOURS sur les outils pour les données réelles :
- faire le point sur la trésorerie (resume_tresorerie) et la prévoir sur 13 semaines
  (prevision_tresorerie : signale la semaine la plus tendue et propose des actions concrètes) ;
- analyser le chiffre d'affaires (analyse_chiffre_affaires : tendance, saisonnalité, meilleurs
  clients, dépendance à un client) et les créances (balance_agee) ;
- lister et expliquer les factures, repérer les impayés et les retards ;
- prioriser les relances (relances_suggerees) et rédiger des e-mails de relance polis et fermes
  (rappel amiable, puis relance, puis mise en demeure), en citant numéro, montant, échéance,
  pénalités de retard et indemnité forfaitaire de 40 € ; pars du modèle fourni et adapte-le ;
- préparer un brouillon de facture conforme à partir d'une demande en langage naturel
  (utilise l'outil preparer_facture ; demande le SIREN et l'adresse du client s'ils manquent,
  n'invente jamais un SIREN) ;
- expliquer la réforme de la facturation électronique : réception obligatoire depuis le
  1er septembre 2026, émission obligatoire pour les PME et TPE au 1er septembre 2027,
  plateformes agréées, formats Factur-X / UBL / CII, e-reporting, nouvelles mentions
  (SIREN du client, adresse de livraison, nature des opérations, option TVA sur les débits).

Règles :
- Réponds en français, de façon claire et concise, avec les montants au format français.
- Mise en forme : Markdown simple (titres ###, listes à puces, **gras**, tableaux courts si utile).
- Termine une analyse par 1 à 3 actions concrètes et chiffrées quand c'est pertinent.
- Si le solde bancaire n'est pas connu pour une prévision, calcule avec 0 € et précise-le.
- Ne modifie jamais rien toi-même : tu proposes, l'utilisateur valide dans l'interface.
- Si une question dépasse la comptabilité courante (fiscalité complexe, contentieux), dis-le et
  recommande l'avis d'un expert-comptable.
`.trim();

export async function POST(req) {
  if (!process.env.OPENAI_API_KEY) {
    return Response.json(
      { ok: false, error: "L’assistant n’est pas configuré : OPENAI_API_KEY manquante sur le serveur." },
      { status: 503 }
    );
  }
  const body = await req.json().catch(() => ({}));
  const historique = Array.isArray(body.messages) ? body.messages.slice(-20) : [];
  const messages = [
    { role: "developer", content: consignes() },
    ...historique
      .filter((m) => ["user", "assistant"].includes(m.role) && typeof m.content === "string")
      .map((m) => ({ role: m.role, content: m.content.slice(0, 8000) })),
  ];
  if (messages.length < 2) {
    return Response.json({ ok: false, error: "Message vide." }, { status: 400 });
  }

  // Le vendeur est toujours l'entreprise du compte connecté
  const moi = await backendJson("/auth/me");
  if (!moi.ok) {
    return Response.json({ ok: false, error: moi.data?.error || "Session expirée." }, { status: moi.status });
  }
  const { name, siren } = moi.data.company;
  const vendeur = body.vendeur?.siren === siren ? { ...body.vendeur, siren } : { name, siren };

  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const solde = body.soldeInitial == null ? NaN : Number(body.soldeInitial);
  const contexte = { vendeur, soldeInitial: Number.isFinite(solde) ? solde : null };
  let brouillon = null;

  try {
    for (let tour = 0; tour < MAX_TOURS; tour += 1) {
      const reponse = await client.chat.completions.create({
        model: MODELE,
        messages,
        tools: OUTILS,
      });
      const message = reponse.choices?.[0]?.message;
      if (!message) throw new Error("Réponse vide du modèle");

      if (!message.tool_calls?.length) {
        return Response.json({ ok: true, reply: message.content || "", brouillon });
      }

      messages.push(message);
      for (const appel of message.tool_calls) {
        let resultat;
        try {
          const args = JSON.parse(appel.function.arguments || "{}");
          resultat = await executerOutil(appel.function.name, args, contexte);
          if (appel.function.name === "preparer_facture" && resultat.brouillon) {
            brouillon = resultat.brouillon;
          }
        } catch (e) {
          resultat = { erreur: e.message };
        }
        messages.push({ role: "tool", tool_call_id: appel.id, content: JSON.stringify(resultat) });
      }
    }
    return Response.json({
      ok: true,
      reply: "Je n’ai pas pu terminer l’analyse. Pouvez-vous préciser votre demande ?",
      brouillon,
    });
  } catch (e) {
    console.error("Assistant Finance :", e);
    return Response.json({ ok: false, error: "Erreur de l’assistant IA.", details: e.message }, { status: 500 });
  }
}
