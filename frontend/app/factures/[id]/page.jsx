"use client";

import { use, useCallback, useEffect, useState } from "react";
import { Container, Kicker, Glass, BtnLink } from "../../../components/Ui";
import { api, euros, dateFr, Badge, CATEGORIES } from "../../../lib/factures";
import Apercu from "../../../components/factures/Apercu";
import { nomPays } from "../../../lib/pays";

const STATUTS_ACHETEUR = [
  { code: 204, label: "Prise en charge" },
  { code: 205, label: "Approuver" },
  { code: 207, label: "Mettre en litige" },
  { code: 211, label: "Paiement transmis" },
  { code: 210, label: "Refuser", danger: true },
];

export default function FacturePage({ params }) {
  const { id } = use(params);
  const [f, setF] = useState(null);
  const [evenements, setEvenements] = useState([]);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [apercu, setApercu] = useState(false);
  const fermerApercu = useCallback(() => setApercu(false), []);

  const charger = useCallback(async () => {
    try {
      const [a, b] = await Promise.all([api(`invoices/${id}`), api(`invoices/${id}/events`)]);
      setF(a.invoice);
      setEvenements(b.items);
    } catch (e) {
      setErreur(e.message);
    }
  }, [id]);

  useEffect(() => {
    let actif = true;
    Promise.all([api(`invoices/${id}`), api(`invoices/${id}/events`)])
      .then(([a, b]) => {
        if (!actif) return;
        setF(a.invoice);
        setEvenements(b.items);
      })
      .catch((e) => actif && setErreur(e.message));
    return () => {
      actif = false;
    };
  }, [id]);

  async function action(chemin, body, succes) {
    setOccupe(true);
    setErreur("");
    setMessage("");
    try {
      await api(`invoices/${id}/${chemin}`, { method: "POST", body: body ?? {} });
      setMessage(succes);
      await charger();
    } catch (e) {
      setErreur(e.message);
    } finally {
      setOccupe(false);
    }
  }

  function poserStatut(s) {
    let motif = null;
    if (s.code === 210 || s.code === 207) {
      motif = window.prompt(s.code === 210 ? "Motif du refus (obligatoire) :" : "Motif du litige :");
      if (s.code === 210 && !motif) return;
    }
    action("status", { code: s.code, message: motif }, `Statut « ${s.label} » transmis.`);
  }

  if (!f) {
    return (
      <main>
        <Container>
          {erreur ? <div className="nw-erreur">{erreur}</div> : <div className="nw-muted">Chargement…</div>}
        </Container>
      </main>
    );
  }

  const recue = f.direction === "incoming";
  const autre = recue ? f.seller : f.buyer;
  // Client établi hors de France : pas de plateforme agréée, PDF envoyé directement
  const clientEtranger = !recue && !f.buyer?.siren;

  return (
    <main>
      <Container>
        <Kicker>{recue ? "Facture fournisseur" : "Facture client"}</Kicker>
        <h1 className="nw-h1" style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          {f.number || "Brouillon"} <Badge f={f} />
        </h1>

        <div className="nw-actions" style={{ marginBottom: 14 }}>
          <BtnLink href="/factures">← Factures</BtnLink>
          {f.status === "draft" && (
            <button className="nw-btn" disabled={occupe} onClick={() => setApercu(true)}>
              👁 Aperçu
            </button>
          )}
          {f.status === "draft" && (
            <button className="nw-btn nw-btn-primaire" disabled={occupe} onClick={() => action("issue", null, "Facture émise : son numéro est définitif.")}>
              Émettre la facture
            </button>
          )}
          {!recue && f.status === "issued" && !f.platformId && (
            <button className="nw-btn" disabled={occupe} onClick={() => setApercu(true)}>
              👁 Voir avant l’envoi
            </button>
          )}
          {!recue && !clientEtranger && f.status === "issued" && !f.platformId && (
            <button className="nw-btn nw-btn-primaire" disabled={occupe} onClick={() => action("send", null, "Facture déposée sur la plateforme agréée.")}>
              Envoyer via la plateforme agréée
            </button>
          )}
          {!recue && f.status === "issued" && !f.paidAt && (
            <button className="nw-btn" disabled={occupe} onClick={() => action("paid", {}, "Encaissement enregistré.")}>
              Marquer comme encaissée
            </button>
          )}
          {f.status !== "draft" && !recue && (
            <a className="nw-btn" href={`/api/factures/invoices/${id}/facturx.pdf`} target="_blank" rel="noreferrer">
              Télécharger le PDF Factur-X
            </a>
          )}
          {f.status !== "draft" && (
            <a className="nw-btn" href={`/api/factures/invoices/${id}/cii.xml`}>
              Télécharger le XML
            </a>
          )}
        </div>

        {recue && (
          <div className="nw-actions" style={{ marginBottom: 14 }}>
            {STATUTS_ACHETEUR.map((s) => (
              <button key={s.code} className={`nw-btn ${s.danger ? "nw-btn-danger" : ""}`} disabled={occupe} onClick={() => poserStatut(s)}>
                {s.label}
              </button>
            ))}
          </div>
        )}
        {clientEtranger && f.status === "issued" && (
          <div className="nw-muted" style={{ marginBottom: 10, fontSize: 14 }}>
            Client établi hors de France : cette facture ne passe pas par la plateforme agréée. Téléchargez le PDF Factur-X et envoyez-le à votre client ; la vente figure déjà dans votre e-reporting (opération internationale).
          </div>
        )}
        {message && <div className="nw-succes" style={{ marginBottom: 10 }}>{message}</div>}
        {erreur && <div className="nw-erreur" style={{ marginBottom: 10 }}>{erreur}</div>}

        <div className="nw-grid2" style={{ marginBottom: 14 }}>
          <Glass style={{ padding: 16 }}>
            <div className="nw-h2">{recue ? "Fournisseur" : "Client"}</div>
            <div style={{ fontWeight: 800 }} translate="no">{autre?.name}</div>
            <div className="nw-muted" translate="no">
              {autre?.address?.line1}
              <br />
              {autre?.address?.postalCode} {autre?.address?.city}
              {autre?.address?.country && autre.address.country !== "FR" ? ` (${nomPays(autre.address.country)})` : ""}
              <br />
              {autre?.siren ? `SIREN ${autre.siren}` : autre?.registrationNumber ? `N° d’immatriculation ${autre.registrationNumber}` : ""}
              {autre?.vatNumber ? ` · TVA ${autre.vatNumber}` : ""}
            </div>
          </Glass>
          <Glass style={{ padding: 16 }}>
            <div className="nw-h2">Informations</div>
            <div className="nw-muted" style={{ lineHeight: 1.8 }}>
              Date d’émission : {dateFr(f.issueDate)}
              <br />
              Échéance : {dateFr(f.dueDate)}
              {f.operationCategory && (<><br />Nature : {CATEGORIES[f.operationCategory]}</>)}
              {f.vatOnDebits && (<><br />TVA sur les débits</>)}
              {f.paidAt && (<><br />Encaissée le {dateFr(f.paidAt)}</>)}
              {f.platformId && (<><br />Plateforme : {f.platform} · {f.platformId}</>)}
            </div>
          </Glass>
        </div>

        <Glass style={{ padding: 12, overflowX: "auto", marginBottom: 14 }}>
          <table className="nw-table">
            <thead>
              <tr>
                <th>Désignation</th>
                <th className="nw-num">Qté</th>
                <th className="nw-num">PU HT</th>
                <th className="nw-num">TVA</th>
                <th className="nw-num">Total HT</th>
              </tr>
            </thead>
            <tbody>
              {(f.lines || []).map((l, i) => (
                <tr key={i}>
                  <td translate="no">{l.description}</td>
                  <td className="nw-num">{l.quantity}</td>
                  <td className="nw-num">{euros(l.unitPrice)}</td>
                  <td className="nw-num">{String(l.vatRate).replace(".", ",")} %</td>
                  <td className="nw-num">{euros(l.totalHt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ textAlign: "right", marginTop: 10, lineHeight: 1.8 }}>
            <div>Total HT : <b>{euros(f.totalHt)}</b></div>
            {(f.vatBreakdown || []).map((v) => (
              <div key={v.rate} className="nw-muted">TVA {String(v.rate).replace(".", ",")} % sur {euros(v.baseHt)} : {euros(v.vatAmount)}</div>
            ))}
            <div style={{ fontSize: 18 }}>Total TTC : <b>{euros(f.totalTtc)}</b></div>
          </div>
        </Glass>

        <Glass style={{ padding: 16 }}>
          <div className="nw-h2">Historique</div>
          {evenements.length === 0 ? (
            <div className="nw-muted">Aucun échange avec la plateforme pour l’instant.</div>
          ) : (
            <table className="nw-table">
              <tbody>
                {evenements.map((e, i) => (
                  <tr key={i}>
                    <td style={{ width: 170 }}>{new Date(e.createdAt).toLocaleString("fr-FR")}</td>
                    <td><b>{e.label}</b>{e.message ? ` : ${e.message}` : ""}</td>
                    <td className="nw-muted">{e.source === "user" ? "Vous" : e.source === "platform" ? "Plateforme" : "NUMEWEB"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Glass>
        {apercu && (
          <Apercu
            url={f.status === "draft" ? `/api/factures/invoices/${id}/preview.pdf` : `/api/factures/invoices/${id}/facturx.pdf`}
            titre={f.status === "draft" ? "Aperçu du brouillon" : `Facture ${f.number}`}
            onClose={fermerApercu}
            actions={
              <>
                <button type="button" className="nw-btn" onClick={fermerApercu}>
                  Fermer
                </button>
                {f.status === "draft" ? (
                  <button
                    type="button"
                    className="nw-btn nw-btn-primaire"
                    disabled={occupe}
                    onClick={() => {
                      fermerApercu();
                      action("issue", null, "Facture émise : son numéro est définitif.");
                    }}
                  >
                    Émettre la facture
                  </button>
                ) : clientEtranger ? (
                  <a className="nw-btn nw-btn-primaire" href={`/api/factures/invoices/${id}/facturx.pdf`} download>
                    Télécharger le PDF à envoyer au client
                  </a>
                ) : (
                  <button
                    type="button"
                    className="nw-btn nw-btn-primaire"
                    disabled={occupe}
                    onClick={() => {
                      fermerApercu();
                      action("send", null, "Facture déposée sur la plateforme agréée.");
                    }}
                  >
                    Envoyer via la plateforme agréée
                  </button>
                )}
              </>
            }
          />
        )}
      </Container>
    </main>
  );
}
