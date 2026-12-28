"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Container, Kicker, Glass, BtnLink } from "../../../components/Ui";
import { api, euros, CATEGORIES, TAUX_TVA, CLE_BROUILLON, normaliserTva, tvaDepuisSiren } from "../../../lib/factures";
import { useSession, appelCompte, rafraichirSession, versConnexion } from "../../../lib/compte";
import Apercu from "../../../components/factures/Apercu";
import { lireErreur, requete } from "../../../lib/erreurs";
import { EXEMPLE_TVA, estUE, listePays } from "../../../lib/pays";

// Régimes de TVA pour un client établi hors de France (voir backend/invoicing/regimes.js)
const REGIMES = {
  autoliquidation: {
    titre: "Autoliquidation – prestation de services à un professionnel de l’UE",
    mention: "Autoliquidation : TVA due par le preneur (article 283-2 du CGI ; article 196 de la directive 2006/112/CE).",
    ue: true,
    operations: ["services", "mixte"],
  },
  intracom: {
    titre: "Livraison intracommunautaire de biens (exonérée)",
    mention: "Exonération de TVA, article 262 ter I du CGI : livraison intracommunautaire de biens.",
    ue: true,
    operations: ["biens", "mixte"],
  },
  export: {
    titre: "Exportation de biens hors UE (exonérée)",
    mention: "Exonération de TVA, article 262 I du CGI : exportation de biens.",
    ue: false,
    operations: ["biens", "mixte"],
  },
  hors_champ: {
    titre: "Prestation de services hors UE (TVA non applicable)",
    mention: "TVA non applicable, article 259-1 du CGI : prestation de services à un preneur établi hors de l’Union européenne.",
    ue: false,
    operations: ["services", "mixte"],
  },
};
const etranger = (pays) => Boolean(pays) && pays !== "FR" && pays !== "MC";
const regimeConseille = (pays, categorie) =>
  !etranger(pays) ? "france" : estUE(pays) ? (categorie === "biens" ? "intracom" : "autoliquidation") : categorie === "biens" ? "export" : "hors_champ";

const aujourdhui = () => new Date().toISOString().slice(0, 10);
const dansJours = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const adresseVide = { line1: "", line2: "", postalCode: "", city: "", country: "FR" };
const partieVide = { name: "", siren: "", registrationNumber: "", vatNumber: "", email: "", address: { ...adresseVide } };
const ligneVide = () => ({ description: "", quantity: 1, unitPrice: 0, discount: 0, vatRate: 20 });

function nettoyer(p) {
  const out = { ...p, address: { ...p.address } };
  for (const k of ["vatNumber", "email", "siret"]) if (!out[k]) out[k] = null;
  if ("registrationNumber" in out && !out.registrationNumber) out.registrationNumber = null;
  // Client établi hors de France : pas de SIREN
  if (out.address.country && out.address.country !== "FR" && !out.siren) out.siren = null;
  if (!out.address.line2) out.address.line2 = null;
  for (const k of ["legalForm", "rcs"]) if (k in out && !out[k]) out[k] = null;
  if ("shareCapital" in out) out.shareCapital = out.shareCapital === "" || out.shareCapital == null ? null : Number(out.shareCapital);
  return out;
}

function Champ({ label, children }) {
  return (
    <div>
      <label className="nw-label">{label}</label>
      {children}
    </div>
  );
}

function Partie({ titre, valeur, onChange, vendeur, sirenFixe, pays }) {
  const set = (k, v) => onChange({ ...valeur, [k]: v });
  const setA = (k, v) => onChange({ ...valeur, address: { ...valeur.address, [k]: v } });
  const code = valeur.address.country || "FR";
  const enFrance = vendeur || code === "FR";
  return (
    <Glass style={{ padding: 16 }}>
      <div className="nw-h2">{titre}</div>
      <div className="nw-form">
        <Champ label="Raison sociale *">
          <input className="nw-input" value={valeur.name} onChange={(e) => set("name", e.target.value)} required />
        </Champ>
        {!vendeur && (
          <Champ label="Pays *">
            <select className="nw-select" value={code} onChange={(e) => setA("country", e.target.value)} translate="no">
              {(pays.length ? pays : [{ code, nom: code }]).map((p) => (
                <option key={p.code} value={p.code}>{p.nom}</option>
              ))}
            </select>
          </Champ>
        )}
        {enFrance ? (
        <div className="nw-grid2">
          <Champ label="SIREN *">
            <input
              className="nw-input"
              value={valeur.siren}
              onChange={(e) => set("siren", e.target.value)}
              placeholder="9 chiffres"
              readOnly={sirenFixe}
              title={sirenFixe ? "SIREN de votre compte" : undefined}
              required
            />
          </Champ>
          <Champ label="N° TVA intracommunautaire">
            <input
              className="nw-input"
              value={valeur.vatNumber || ""}
              onChange={(e) => set("vatNumber", e.target.value)}
              onBlur={(e) => e.target.value && set("vatNumber", normaliserTva(e.target.value))}
              placeholder={tvaDepuisSiren(valeur.siren) ? `Vide : ${tvaDepuisSiren(valeur.siren)}` : "Calculé depuis le SIREN si vide"}
              title="Laissez vide pour une entreprise française : le numéro est calculé à partir du SIREN"
            />
          </Champ>
        </div>
        ) : (
          <div className="nw-grid2">
            <Champ label="N° d’immatriculation de l’entreprise">
              <input
                className="nw-input"
                value={valeur.registrationNumber || ""}
                onChange={(e) => set("registrationNumber", e.target.value)}
                placeholder="Registre du commerce ou équivalent"
                translate="no"
              />
            </Champ>
            <Champ label={estUE(code) ? "N° de TVA intracommunautaire *" : "N° de TVA ou fiscal local"}>
              <input
                className="nw-input"
                value={valeur.vatNumber || ""}
                onChange={(e) => set("vatNumber", e.target.value)}
                placeholder={EXEMPLE_TVA[code] ? `ex. ${EXEMPLE_TVA[code]}` : ""}
                required={estUE(code)}
                translate="no"
              />
            </Champ>
          </div>
        )}
        <Champ label="Adresse *">
          <input className="nw-input" value={valeur.address.line1} onChange={(e) => setA("line1", e.target.value)} required />
        </Champ>
        <div className="nw-grid2">
          <Champ label="Code postal *">
            <input className="nw-input" value={valeur.address.postalCode} onChange={(e) => setA("postalCode", e.target.value)} required />
          </Champ>
          <Champ label="Ville *">
            <input className="nw-input" value={valeur.address.city} onChange={(e) => setA("city", e.target.value)} required />
          </Champ>
        </div>
        <Champ label="E-mail">
          <input className="nw-input" type="email" value={valeur.email || ""} onChange={(e) => set("email", e.target.value)} />
        </Champ>
        {vendeur && (
          <div className="nw-grid2">
            <Champ label="Forme juridique">
              <input className="nw-input" value={valeur.legalForm || ""} onChange={(e) => set("legalForm", e.target.value)} placeholder="SAS, SARL…" />
            </Champ>
            <Champ label="Capital social (€)">
              <input className="nw-input" type="number" min="0" value={valeur.shareCapital ?? ""} onChange={(e) => set("shareCapital", e.target.value)} />
            </Champ>
            <Champ label="RCS">
              <input className="nw-input" value={valeur.rcs || ""} onChange={(e) => set("rcs", e.target.value)} placeholder="RCS Paris" />
            </Champ>
          </div>
        )}
      </div>
    </Glass>
  );
}

export default function NouvelleFacturePage() {
  const router = useRouter();
  const [vendeur, setVendeur] = useState({ ...partieVide, legalForm: "", shareCapital: "", rcs: "" });
  const [client, setClient] = useState(partieVide);
  const [livraisonDifferente, setLivraisonDifferente] = useState(false);
  const [livraison, setLivraison] = useState({ ...adresseVide });
  const [categorie, setCategorie] = useState("services");
  const [tvaDebits, setTvaDebits] = useState(false);
  const [dateEmission, setDateEmission] = useState(aujourdhui());
  const [dateLivraison, setDateLivraison] = useState("");
  const [echeance, setEcheance] = useState(dansJours(30));
  const [lignes, setLignes] = useState([ligneVide()]);
  const [motifExoneration, setMotifExoneration] = useState("");
  const [penalites, setPenalites] = useState(12.15);
  const [notes, setNotes] = useState("");
  // Noms des pays calculés dans le navigateur (ils diffèrent parfois de ceux du serveur)
  const [pays, setPays] = useState([]);
  useEffect(() => {
    queueMicrotask(() => setPays(listePays("fr")));
  }, []);
  // Régime choisi pour un client étranger ; null = régime conseillé
  const [regimeChoisi, setRegimeChoisi] = useState(null);
  const [erreur, setErreur] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [memoriser, setMemoriser] = useState(true);
  const [apercu, setApercu] = useState(null); // adresse blob: du PDF d'aperçu

  // Vendeur : la fiche de l'entreprise du compte, reprise dès que la session est chargée
  const session = useSession();
  const [fichePrise, setFichePrise] = useState(false);
  if (session && !fichePrise) {
    setFichePrise(true);
    const v = session.organization.seller;
    setVendeur((old) => ({
      ...old,
      ...Object.fromEntries(Object.entries(v).filter(([, x]) => x != null)),
      address: { ...adresseVide, ...(v.address || {}) },
    }));
  }
  const administrateur = session?.user?.role === "owner";

  // Brouillon de l'assistant : lisible seulement après le montage
  useEffect(() => {
    try {
      const b = JSON.parse(sessionStorage.getItem(CLE_BROUILLON) || "null");
      if (b) {
        sessionStorage.removeItem(CLE_BROUILLON);
        // sessionStorage n'est lisible qu'après le montage
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (b.buyer) setClient({ ...partieVide, ...b.buyer, address: { ...adresseVide, ...(b.buyer.address || {}) } });
        if (b.lines?.length) setLignes(b.lines.map((l) => ({ ...ligneVide(), ...l })));
        if (b.operationCategory) setCategorie(b.operationCategory);
        if (b.dueDate) setEcheance(b.dueDate);
        if (b.notes) setNotes(b.notes);
        if (b.vatExemptionReason) setMotifExoneration(b.vatExemptionReason);
      }
    } catch {
      /* brouillon illisible : ignoré */
    }
  }, []);

  const totaux = useMemo(() => {
    const parTaux = {};
    let ht = 0;
    for (const l of lignes) {
      const net = Math.round(Number(l.quantity) * Math.round(Number(l.unitPrice) * 100)) - Math.round(Number(l.discount || 0) * 100);
      ht += net;
      parTaux[l.vatRate] = (parTaux[l.vatRate] || 0) + net;
    }
    const tva = Object.entries(parTaux).reduce((s, [t, b]) => s + Math.round((b * Number(t)) / 100), 0);
    return { ht: ht / 100, tva: tva / 100, ttc: (ht + tva) / 100 };
  }, [lignes]);

  const paysClient = client.address.country || "FR";
  const regimesPossibles = etranger(paysClient)
    ? Object.keys(REGIMES).filter((k) => REGIMES[k].ue === estUE(paysClient) && REGIMES[k].operations.includes(categorie))
    : [];
  const regime = !etranger(paysClient)
    ? "france"
    : regimesPossibles.includes(regimeChoisi)
      ? regimeChoisi
      : regimeConseille(paysClient, categorie);
  const sansTvaFrancaise = regime !== "france";
  // Sans TVA française, toutes les lignes sont à 0 %
  if (sansTvaFrancaise && lignes.some((l) => Number(l.vatRate) !== 0)) {
    setLignes((ls) => ls.map((l) => ({ ...l, vatRate: 0 })));
  }
  const aTauxZero = lignes.some((l) => Number(l.vatRate) === 0);
  const setLigne = (i, k, v) => setLignes((ls) => ls.map((l, j) => (j === i ? { ...l, [k]: v } : l)));

  // Vendeur : entreprise du compte, établie en France (SIREN), sans n° d'immatriculation étranger
  function vendeurPourEnvoi() {
    const { registrationNumber: _r, ...v } = nettoyer(vendeur);
    return v;
  }

  // Facture telle qu'elle sera envoyée au serveur
  function corpsFacture() {
    return {
      seller: vendeurPourEnvoi(),
      buyer: nettoyer(client),
      deliveryAddress: livraisonDifferente ? { ...livraison, line2: livraison.line2 || null } : null,
      operationCategory: categorie,
      vatOnDebits: tvaDebits,
      issueDate: dateEmission,
      deliveryDate: dateLivraison || null,
      dueDate: echeance,
      lines: lignes.map((l) => ({
        description: l.description,
        quantity: Number(l.quantity),
        unitPrice: Number(l.unitPrice),
        discount: Number(l.discount || 0),
        vatRate: Number(l.vatRate),
      })),
      vatRegime: regime,
      // Client étranger : la mention légale du régime est ajoutée par le serveur
      vatExemptionReason: !sansTvaFrancaise && aTauxZero ? motifExoneration || null : null,
      paymentTerms: { latePenaltyRate: Number(penalites), fixedRecoveryFee: 40 },
      notes: notes || null,
    };
  }

  const fermerApercu = useCallback(() => {
    setApercu((url) => {
      if (url) URL.revokeObjectURL(url);
      return null;
    });
  }, []);

  // Aperçu : le PDF de la facture, avec le logo, sans rien enregistrer
  async function voirApercu() {
    setErreur("");
    setEnvoi(true);
    try {
      const res = await requete("/api/factures/invoices/preview.pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corpsFacture()),
      });
      if (res.status === 401) return versConnexion();
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(lireErreur(data, res.status));
      }
      setApercu(URL.createObjectURL(await res.blob()));
    } catch (e) {
      setErreur(e.message);
    } finally {
      setEnvoi(false);
    }
  }

  async function enregistrer(emettre) {
    setErreur("");
    setEnvoi(true);
    try {
      const corps = corpsFacture();
      if (administrateur && memoriser) {
        const { siren: _s, ...fiche } = corps.seller;
        await appelCompte("/api/compte/organization", { method: "PUT", body: fiche });
        rafraichirSession();
      }
      const { invoice } = await api("invoices", { method: "POST", body: corps });
      if (emettre) await api(`invoices/${invoice.id}/issue`, { method: "POST" });
      router.push(`/factures/${invoice.id}`);
    } catch (e) {
      setErreur(e.message);
      setEnvoi(false);
    }
  }

  return (
    <main>
      <Container>
        <Kicker>Facturation électronique</Kicker>
        <h1 className="nw-h1">Nouvelle facture</h1>
        <div className="nw-actions" style={{ marginBottom: 14 }}>
          <BtnLink href="/factures">← Factures</BtnLink>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            enregistrer(false);
          }}
          className="nw-form"
          style={{ gap: 14 }}
        >
          <div className="nw-grid2">
            <div style={{ display: "grid", gap: 8, alignContent: "start" }}>
              <Partie titre="Votre entreprise" valeur={vendeur} onChange={setVendeur} vendeur sirenFixe />
              {administrateur && (
                <label className="nw-muted" style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14 }}>
                  <input type="checkbox" checked={memoriser} onChange={(e) => setMemoriser(e.target.checked)} />
                  Enregistrer ces informations dans la fiche de l’entreprise
                </label>
              )}
            </div>
            <Partie titre="Client" valeur={client} onChange={setClient} pays={pays} />
          </div>

          <Glass style={{ padding: 16 }}>
            <div className="nw-h2">Informations de facturation</div>
            <div className="nw-grid4">
              <Champ label="Nature des opérations *">
                <select className="nw-select" value={categorie} onChange={(e) => setCategorie(e.target.value)}>
                  {Object.entries(CATEGORIES).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </Champ>
              <Champ label="Date d’émission *">
                <input className="nw-input" type="date" value={dateEmission} onChange={(e) => setDateEmission(e.target.value)} required />
              </Champ>
              <Champ label="Date de livraison / prestation">
                <input className="nw-input" type="date" value={dateLivraison} onChange={(e) => setDateLivraison(e.target.value)} />
              </Champ>
              <Champ label="Échéance *">
                <input className="nw-input" type="date" value={echeance} onChange={(e) => setEcheance(e.target.value)} required />
              </Champ>
              <Champ label="Pénalités de retard (% annuel) *">
                <input className="nw-input" type="number" step="0.01" min="0" value={penalites} onChange={(e) => setPenalites(e.target.value)} required />
              </Champ>
            </div>
            <div className="nw-actions" style={{ marginTop: 12 }}>
              <label className="nw-muted" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input type="checkbox" checked={tvaDebits} onChange={(e) => setTvaDebits(e.target.checked)} />
                Option pour le paiement de la TVA d’après les débits
              </label>
              <label className="nw-muted" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input type="checkbox" checked={livraisonDifferente} onChange={(e) => setLivraisonDifferente(e.target.checked)} />
                Adresse de livraison différente de celle du client
              </label>
            </div>
            {livraisonDifferente && (
              <div className="nw-grid4" style={{ marginTop: 12 }}>
                <Champ label="Adresse de livraison *">
                  <input className="nw-input" value={livraison.line1} onChange={(e) => setLivraison({ ...livraison, line1: e.target.value })} required />
                </Champ>
                <Champ label="Code postal *">
                  <input className="nw-input" value={livraison.postalCode} onChange={(e) => setLivraison({ ...livraison, postalCode: e.target.value })} required />
                </Champ>
                <Champ label="Ville *">
                  <input className="nw-input" value={livraison.city} onChange={(e) => setLivraison({ ...livraison, city: e.target.value })} required />
                </Champ>
              </div>
            )}
          </Glass>

          {sansTvaFrancaise && (
            <Glass style={{ padding: 16 }}>
              <div className="nw-h2">TVA : client établi hors de France</div>
              <Champ label="Régime de TVA *">
                <select className="nw-select" value={regime} onChange={(e) => setRegimeChoisi(e.target.value)}>
                  {regimesPossibles.map((k) => (
                    <option key={k} value={k}>{REGIMES[k].titre}</option>
                  ))}
                </select>
              </Champ>
              <p className="nw-muted" style={{ margin: "10px 0 0", fontSize: 14 }}>
                Aucune TVA française n’est facturée. Mention ajoutée sur la facture : « {REGIMES[regime].mention} »
              </p>
              <p className="nw-muted" style={{ margin: "6px 0 0", fontSize: 13 }}>
                {REGIMES[regime].ue
                  ? "Vérifiez le n° de TVA du client sur le site VIES de la Commission européenne, et déclarez l’opération sur votre déclaration européenne de services ou d’échanges de biens."
                  : "Conservez la preuve que le client est une entreprise établie hors de l’Union européenne (et, pour des biens, la preuve de leur sortie de l’UE, comme la déclaration en douane)."}{" "}
                Cette facture ne passe pas par la plateforme agréée : envoyez le PDF à votre client. La vente est déclarée automatiquement dans votre e-reporting.
              </p>
            </Glass>
          )}

          <Glass style={{ padding: 16, overflowX: "auto" }}>
            <div className="nw-h2">Lignes</div>
            <table className="nw-table">
              <thead>
                <tr>
                  <th style={{ minWidth: 220 }}>Désignation</th>
                  <th>Quantité</th>
                  <th>Prix unitaire HT</th>
                  <th>Remise HT</th>
                  <th>TVA</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {lignes.map((l, i) => (
                  <tr key={i}>
                    <td><input className="nw-input" value={l.description} onChange={(e) => setLigne(i, "description", e.target.value)} required /></td>
                    <td><input className="nw-input" type="number" step="any" min="0.0001" value={l.quantity} onChange={(e) => setLigne(i, "quantity", e.target.value)} required /></td>
                    <td><input className="nw-input" type="number" step="0.01" min="0" value={l.unitPrice} onChange={(e) => setLigne(i, "unitPrice", e.target.value)} required /></td>
                    <td><input className="nw-input" type="number" step="0.01" min="0" value={l.discount} onChange={(e) => setLigne(i, "discount", e.target.value)} /></td>
                    <td>
                      <select className="nw-select" value={l.vatRate} onChange={(e) => setLigne(i, "vatRate", e.target.value)} disabled={sansTvaFrancaise}>
                        {TAUX_TVA.map((t) => (
                          <option key={t} value={t}>{String(t).replace(".", ",")} %</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <button type="button" className="nw-btn" onClick={() => setLignes((ls) => ls.filter((_, j) => j !== i))} disabled={lignes.length === 1} aria-label="Supprimer la ligne">✕</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="nw-actions" style={{ marginTop: 10, justifyContent: "space-between" }}>
              <button type="button" className="nw-btn" onClick={() => setLignes((ls) => [...ls, ligneVide()])}>+ Ajouter une ligne</button>
              <div style={{ textAlign: "right", fontSize: 14 }}>
                <div>Total HT : <b>{euros(totaux.ht)}</b></div>
                <div>TVA : <b>{euros(totaux.tva)}</b></div>
                <div style={{ fontSize: 18 }}>Total TTC : <b>{euros(totaux.ttc)}</b></div>
              </div>
            </div>
            {aTauxZero && !sansTvaFrancaise && (
              <div style={{ marginTop: 12 }}>
                <Champ label="Motif d’exonération de TVA * (ex. TVA non applicable, art. 293 B du CGI)">
                  <input className="nw-input" value={motifExoneration} onChange={(e) => setMotifExoneration(e.target.value)} required />
                </Champ>
              </div>
            )}
            <div style={{ marginTop: 12 }}>
              <Champ label="Notes (facultatif)">
                <textarea className="nw-textarea" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </Champ>
            </div>
          </Glass>

          {erreur && <div className="nw-erreur">{erreur}</div>}
          <div className="nw-actions">
            <button
              className="nw-btn nw-btn-primaire"
              type="button"
              disabled={envoi}
              onClick={(e) => {
                if (e.currentTarget.form.reportValidity()) voirApercu();
              }}
            >
              👁 Aperçu de la facture
            </button>
            <button className="nw-btn" type="submit" disabled={envoi}>Enregistrer le brouillon</button>
            <button
              className="nw-btn"
              type="button"
              disabled={envoi}
              onClick={(e) => {
                const form = e.currentTarget.form;
                if (form.reportValidity()) enregistrer(true);
              }}
            >
              Créer et émettre la facture
            </button>
          </div>
          <p className="nw-muted" style={{ margin: 0, fontSize: 13 }}>
            L’aperçu montre la facture exactement comme votre client la recevra, avec le logo de votre fiche entreprise.
            Rien n’est enregistré tant que vous ne validez pas.
          </p>
        </form>
        {apercu && (
          <Apercu
            url={apercu}
            onClose={fermerApercu}
            actions={
              <>
                <button type="button" className="nw-btn" onClick={fermerApercu}>
                  ← Modifier
                </button>
                <button
                  type="button"
                  className="nw-btn"
                  disabled={envoi}
                  onClick={() => {
                    fermerApercu();
                    enregistrer(false);
                  }}
                >
                  Enregistrer le brouillon
                </button>
                <button
                  type="button"
                  className="nw-btn nw-btn-primaire"
                  disabled={envoi}
                  onClick={() => {
                    fermerApercu();
                    enregistrer(true);
                  }}
                >
                  Valider et émettre la facture
                </button>
              </>
            }
          />
        )}
      </Container>
    </main>
  );
}
