"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Container, Kicker, Glass, BtnLink } from "../../components/Ui";
import { chargerVendeur, CLE_BROUILLON, euros } from "../../lib/factures";

const SUGGESTIONS = [
  "Fais-moi le point sur ma trésorerie.",
  "Quelles factures sont en retard de paiement ?",
  "Rédige une relance pour ma plus ancienne facture impayée.",
  "Prépare une facture de 3 jours de conseil à 600 € HT pour un client.",
  "Qu’est-ce qui change pour ma PME avec la facturation électronique ?",
];

export default function AssistantFinancePage() {
  const router = useRouter();
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Bonjour, je suis votre assistant Finance. Je peux analyser vos factures et votre trésorerie, rédiger des relances et préparer des factures conformes à la réforme 2026. Que puis-je faire pour vous ?",
    },
  ]);
  const [saisie, setSaisie] = useState("");
  const [brouillon, setBrouillon] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState("");
  const fin = useRef(null);

  async function envoyer(texte) {
    const contenu = (texte ?? saisie).trim();
    if (!contenu || chargement) return;
    const suite = [...messages, { role: "user", content: contenu }];
    setMessages(suite);
    setSaisie("");
    setErreur("");
    setChargement(true);
    try {
      const res = await fetch("/api/assistant-finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: suite, vendeur: chargerVendeur() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Erreur de l’assistant.");
      setMessages([...suite, { role: "assistant", content: data.reply }]);
      if (data.brouillon) setBrouillon(data.brouillon);
    } catch (e) {
      setErreur(e.message);
    } finally {
      setChargement(false);
      setTimeout(() => fin.current?.scrollIntoView({ behavior: "smooth" }), 50);
    }
  }

  function ouvrirBrouillon() {
    sessionStorage.setItem(CLE_BROUILLON, JSON.stringify(brouillon));
    router.push("/factures/nouvelle");
  }

  const totalBrouillon = brouillon?.lines?.reduce((s, l) => s + Number(l.quantity) * Number(l.unitPrice), 0) || 0;

  return (
    <main>
      <Container>
        <Kicker>Collaborateur IA</Kicker>
        <h1 className="nw-h1">Assistant Finance</h1>
        <div className="nw-actions" style={{ marginBottom: 14 }}>
          <BtnLink href="/factures">← Factures</BtnLink>
        </div>

        <Glass style={{ padding: 16 }}>
          <div className="nw-chat">
            {messages.map((m, i) => (
              <div key={i} className={`nw-bulle ${m.role === "user" ? "nw-bulle-moi" : "nw-bulle-ia"}`}>
                {m.content}
              </div>
            ))}
            {chargement && <div className="nw-bulle nw-bulle-ia nw-muted">L’assistant analyse vos données…</div>}
            <div ref={fin} />
          </div>

          {brouillon && (
            <Glass style={{ padding: 14, marginTop: 14 }}>
              <div className="nw-h2">Brouillon de facture proposé</div>
              <div className="nw-muted" style={{ marginBottom: 10 }}>
                {brouillon.buyer?.name} · {brouillon.lines?.length} ligne(s) · {euros(totalBrouillon)} HT
              </div>
              <div className="nw-actions">
                <button className="nw-btn nw-btn-primaire" onClick={ouvrirBrouillon}>Vérifier et créer la facture →</button>
                <button className="nw-btn" onClick={() => setBrouillon(null)}>Ignorer</button>
              </div>
            </Glass>
          )}

          {erreur && <div className="nw-erreur" style={{ marginTop: 10 }}>{erreur}</div>}

          <div className="nw-actions" style={{ marginTop: 14 }}>
            {SUGGESTIONS.map((s) => (
              <button key={s} className="nw-btn" style={{ fontWeight: 600, fontSize: 12 }} onClick={() => envoyer(s)} disabled={chargement}>
                {s}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              envoyer();
            }}
            style={{ display: "flex", gap: 8, marginTop: 12 }}
          >
            <input
              className="nw-input"
              placeholder="Posez une question sur vos factures, votre trésorerie, la réforme…"
              value={saisie}
              onChange={(e) => setSaisie(e.target.value)}
            />
            <button className="nw-btn nw-btn-primaire" disabled={chargement || !saisie.trim()}>Envoyer</button>
          </form>
        </Glass>
      </Container>
    </main>
  );
}
