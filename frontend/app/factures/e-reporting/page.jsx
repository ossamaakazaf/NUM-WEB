"use client";

import { useCallback, useEffect, useState } from "react";
import { Container, Kicker, Glass, BtnLink } from "../../../components/Ui";
import { api, euros, dateFr, CATEGORIES, TAUX_TVA, chargerVendeur } from "../../../lib/factures";

const TYPES = {
  b2c_sale: "Vente à un particulier (B2C)",
  international_sale: "Opération internationale",
  payment: "Encaissement (prestations de services)",
};

const premierDuMois = () => new Date().toISOString().slice(0, 8) + "01";
const aujourdhui = () => new Date().toISOString().slice(0, 10);

export default function EReportingPage() {
  const [siren, setSiren] = useState("");
  const [operation, setOperation] = useState({
    kind: "b2c_sale",
    operationDate: aujourdhui(),
    operationCategory: "biens",
    vatRate: 20,
    amountHt: "",
    country: "",
    description: "",
  });
  const [periode, setPeriode] = useState({ periodStart: premierDuMois(), periodEnd: aujourdhui() });
  const [operations, setOperations] = useState([]);
  const [declarations, setDeclarations] = useState([]);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");

  const charger = useCallback(
    () =>
      Promise.all([api("ereporting/entries?limit=100"), api("ereporting/reports")])
        .then(([a, b]) => {
          setOperations(a.items);
          setDeclarations(b.items);
        })
        .catch((e) => setErreur(e.message)),
    []
  );

  useEffect(() => {
    charger();
  }, [charger]);

  // Le SIREN mémorisé n'est lisible qu'après le montage (localStorage)
  useEffect(() => {
    const v = chargerVendeur();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (v?.siren) setSiren(v.siren);
  }, []);

  async function ajouter(e) {
    e.preventDefault();
    setErreur("");
    setMessage("");
    try {
      await api("ereporting/entries", {
        method: "POST",
        body: {
          ...operation,
          sellerSiren: siren,
          vatRate: Number(operation.vatRate),
          amountHt: Number(operation.amountHt),
          country: operation.kind === "international_sale" && operation.country ? operation.country : undefined,
          description: operation.description || null,
        },
      });
      setOperation({ ...operation, amountHt: "", description: "" });
      setMessage("Opération enregistrée.");
      await charger();
    } catch (err) {
      setErreur(err.message);
    }
  }

  async function declarer() {
    setErreur("");
    setMessage("");
    try {
      const r = await api("ereporting/reports", { method: "POST", body: { ...periode, sellerSiren: siren } });
      setMessage(`Déclaration transmise (${r.report.platform_id}).`);
      await charger();
    } catch (err) {
      setErreur(err.message);
    }
  }

  const set = (k) => (e) => setOperation({ ...operation, [k]: e.target.value });

  return (
    <main>
      <Container>
        <Kicker>Facturation électronique</Kicker>
        <h1 className="nw-h1">E-reporting</h1>
        <p className="nw-muted" style={{ maxWidth: 820, lineHeight: 1.6 }}>
          Les opérations qui ne donnent pas lieu à une facture électronique (ventes aux particuliers,
          opérations avec l’étranger) et certains encaissements doivent être déclarés à
          l’administration via votre plateforme agréée. Enregistrez-les ici, puis transmettez la
          déclaration de la période.
        </p>
        <div className="nw-actions" style={{ marginBottom: 14 }}>
          <BtnLink href="/factures">← Factures</BtnLink>
        </div>
        {message && <div className="nw-succes" style={{ marginBottom: 10 }}>{message}</div>}
        {erreur && <div className="nw-erreur" style={{ marginBottom: 10 }}>{erreur}</div>}

        <div className="nw-grid2" style={{ marginBottom: 14 }}>
          <Glass style={{ padding: 16 }}>
            <div className="nw-h2">Nouvelle opération</div>
            <form className="nw-form" onSubmit={ajouter}>
              <div>
                <label className="nw-label">SIREN de votre entreprise *</label>
                <input className="nw-input" value={siren} onChange={(e) => setSiren(e.target.value)} required />
              </div>
              <div className="nw-grid2">
                <div>
                  <label className="nw-label">Type *</label>
                  <select className="nw-select" value={operation.kind} onChange={set("kind")}>
                    {Object.entries(TYPES).map(([k, v]) => (<option key={k} value={k}>{v}</option>))}
                  </select>
                </div>
                <div>
                  <label className="nw-label">Date *</label>
                  <input className="nw-input" type="date" value={operation.operationDate} onChange={set("operationDate")} required />
                </div>
                <div>
                  <label className="nw-label">Nature *</label>
                  <select className="nw-select" value={operation.operationCategory} onChange={set("operationCategory")}>
                    {Object.entries(CATEGORIES).map(([k, v]) => (<option key={k} value={k}>{v}</option>))}
                  </select>
                </div>
                <div>
                  <label className="nw-label">Taux de TVA *</label>
                  <select className="nw-select" value={operation.vatRate} onChange={set("vatRate")}>
                    {TAUX_TVA.map((t) => (<option key={t} value={t}>{String(t).replace(".", ",")} %</option>))}
                  </select>
                </div>
                <div>
                  <label className="nw-label">Montant HT (€) *</label>
                  <input className="nw-input" type="number" step="0.01" value={operation.amountHt} onChange={set("amountHt")} required />
                </div>
                {operation.kind === "international_sale" && (
                  <div>
                    <label className="nw-label">Pays (code ISO, ex. DE)</label>
                    <input className="nw-input" maxLength={2} value={operation.country} onChange={set("country")} />
                  </div>
                )}
              </div>
              <div>
                <label className="nw-label">Description</label>
                <input className="nw-input" value={operation.description} onChange={set("description")} placeholder="Ex. ventes du jour en boutique" />
              </div>
              <button className="nw-btn nw-btn-primaire">Enregistrer l’opération</button>
            </form>
          </Glass>

          <Glass style={{ padding: 16 }}>
            <div className="nw-h2">Transmettre une déclaration</div>
            <div className="nw-grid2">
              <div>
                <label className="nw-label">Début de période</label>
                <input className="nw-input" type="date" value={periode.periodStart} onChange={(e) => setPeriode({ ...periode, periodStart: e.target.value })} />
              </div>
              <div>
                <label className="nw-label">Fin de période</label>
                <input className="nw-input" type="date" value={periode.periodEnd} onChange={(e) => setPeriode({ ...periode, periodEnd: e.target.value })} />
              </div>
            </div>
            <div className="nw-actions" style={{ marginTop: 12 }}>
              <button className="nw-btn nw-btn-primaire" onClick={declarer} disabled={!siren}>Transmettre via la plateforme</button>
            </div>
            <div className="nw-h2" style={{ marginTop: 18 }}>Déclarations envoyées</div>
            {declarations.length === 0 ? (
              <div className="nw-muted">Aucune déclaration pour l’instant.</div>
            ) : (
              <table className="nw-table">
                <tbody>
                  {declarations.map((d) => (
                    <tr key={d.id}>
                      <td>{dateFr(d.period_start)} → {dateFr(d.period_end)}</td>
                      <td className="nw-num">{d.payload.transactions.length + d.payload.payments.length} ligne(s)</td>
                      <td className="nw-muted">{d.platform_id}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Glass>
        </div>

        <Glass style={{ padding: 12, overflowX: "auto" }}>
          <div className="nw-h2" style={{ padding: 4 }}>Opérations enregistrées</div>
          <table className="nw-table">
            <thead>
              <tr><th>Date</th><th>Type</th><th>Nature</th><th className="nw-num">TVA</th><th className="nw-num">HT</th><th className="nw-num">Montant TVA</th><th>Déclarée</th></tr>
            </thead>
            <tbody>
              {operations.map((o) => (
                <tr key={o.id}>
                  <td>{dateFr(o.operation_date)}</td>
                  <td>{TYPES[o.kind]}</td>
                  <td>{CATEGORIES[o.operation_category]}</td>
                  <td className="nw-num">{String(Number(o.vat_rate)).replace(".", ",")} %</td>
                  <td className="nw-num">{euros(o.amount_ht)}</td>
                  <td className="nw-num">{euros(o.amount_vat)}</td>
                  <td>{o.report_id ? "Oui" : "Non"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Glass>
      </Container>
    </main>
  );
}
