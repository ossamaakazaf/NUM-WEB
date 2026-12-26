"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Container, Kicker, Glass, PrimaryBtnLink, BtnLink } from "../../components/Ui";
import { api, euros, dateFr, Badge, estEnRetard } from "../../lib/factures";

const ONGLETS = [
  { id: "outgoing", label: "Factures émises" },
  { id: "incoming", label: "Factures reçues" },
];

export default function FacturesPage() {
  const router = useRouter();
  const [onglet, setOnglet] = useState("outgoing");
  const [factures, setFactures] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [synchro, setSynchro] = useState(false);

  const charger = useCallback(
    () =>
      api(`invoices?limit=100&direction=${onglet}`)
        .then((data) => {
          setFactures(data.items);
          setErreur("");
        })
        .catch((e) => setErreur(e.message))
        .finally(() => setChargement(false)),
    [onglet]
  );

  useEffect(() => {
    charger();
  }, [charger]);

  function changerOnglet(id) {
    if (id === onglet) return;
    setChargement(true);
    setFactures([]);
    setOnglet(id);
  }

  async function synchroniser() {
    setSynchro(true);
    setMessage("");
    setErreur("");
    try {
      const r = await api("platform/sync", { method: "POST" });
      setMessage(
        `${r.statusesUpdated} statut(s) mis à jour, ${r.received} facture(s) reçue(s).` +
          (r.errors?.length ? ` ${r.errors.length} fichier(s) illisible(s).` : "")
      );
      await charger();
    } catch (e) {
      setErreur(e.message);
    } finally {
      setSynchro(false);
    }
  }

  const kpis = useMemo(() => {
    const emises = factures.filter((f) => f.status !== "draft");
    const somme = (l) => l.reduce((s, f) => s + Number(f.totalTtc || 0), 0);
    if (onglet === "incoming") {
      const aPayer = emises.filter((f) => ![210, 211, 212].includes(f.lifecycleCode));
      return [
        { label: "Factures reçues", valeur: emises.length },
        { label: "Montant total TTC", valeur: euros(somme(emises)) },
        { label: "À traiter / à payer", valeur: euros(somme(aPayer)) },
        { label: "En litige ou refusées", valeur: emises.filter((f) => [207, 210].includes(f.lifecycleCode)).length },
      ];
    }
    const encaissees = emises.filter((f) => f.paidAt);
    const retard = emises.filter(estEnRetard);
    return [
      { label: "Chiffre d’affaires facturé TTC", valeur: euros(somme(emises)) },
      { label: "Encaissé", valeur: euros(somme(encaissees)) },
      { label: "En attente de paiement", valeur: euros(somme(emises) - somme(encaissees)) },
      { label: "En retard", valeur: `${retard.length} · ${euros(somme(retard))}` },
    ];
  }, [factures, onglet]);

  return (
    <main>
      <Container>
        <Kicker>Facturation électronique</Kicker>
        <h1 className="nw-h1">Factures</h1>

        <div className="nw-actions" style={{ marginBottom: 16 }}>
          <PrimaryBtnLink href="/factures/nouvelle">+ Nouvelle facture</PrimaryBtnLink>
          <button className="nw-btn" onClick={synchroniser} disabled={synchro}>
            {synchro ? "Synchronisation…" : "↻ Synchroniser avec la plateforme"}
          </button>
          <BtnLink href="/factures/e-reporting">E-reporting →</BtnLink>
          <BtnLink href="/assistant-finance">Assistant Finance IA →</BtnLink>
        </div>
        {message && <div className="nw-succes" style={{ marginBottom: 10 }}>{message}</div>}

        <div className="nw-tabs">
          {ONGLETS.map((o) => (
            <button
              key={o.id}
              className={`nw-tab ${onglet === o.id ? "nw-tab-actif" : ""}`}
              onClick={() => changerOnglet(o.id)}
            >
              {o.label}
            </button>
          ))}
        </div>

        <div className="nw-grid4" style={{ marginBottom: 14 }}>
          {kpis.map((k) => (
            <Glass key={k.label} style={{ padding: 14 }}>
              <div className="nw-muted">{k.label}</div>
              <div className="nw-kpi-valeur">{k.valeur}</div>
            </Glass>
          ))}
        </div>

        <Glass style={{ padding: 10, overflowX: "auto" }}>
          {erreur && <div className="nw-erreur" style={{ padding: 8 }}>{erreur}</div>}
          {chargement ? (
            <div className="nw-muted" style={{ padding: 12 }}>Chargement…</div>
          ) : factures.length === 0 ? (
            <div className="nw-muted" style={{ padding: 12 }}>
              {onglet === "incoming"
                ? "Aucune facture reçue. Synchronisez avec la plateforme pour récupérer les factures fournisseurs."
                : "Aucune facture pour l’instant. Créez votre première facture."}
            </div>
          ) : (
            <table className="nw-table">
              <thead>
                <tr>
                  <th>Numéro</th>
                  <th>{onglet === "incoming" ? "Fournisseur" : "Client"}</th>
                  <th>Date</th>
                  <th>Échéance</th>
                  <th className="nw-num">Total TTC</th>
                  <th>État</th>
                </tr>
              </thead>
              <tbody>
                {factures.map((f) => (
                  <tr key={f.id} className="nw-clic" onClick={() => router.push(`/factures/${f.id}`)}>
                    <td style={{ fontWeight: 800 }}>{f.number || "Brouillon"}</td>
                    <td translate="no">{onglet === "incoming" ? f.seller?.name : f.buyer?.name}</td>
                    <td>{dateFr(f.issueDate)}</td>
                    <td>{dateFr(f.dueDate)}</td>
                    <td className="nw-num">{euros(f.totalTtc)}</td>
                    <td><Badge f={f} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Glass>
      </Container>
    </main>
  );
}
