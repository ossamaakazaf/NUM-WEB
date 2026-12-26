"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Container, Kicker, Glass, BtnLink } from "../../components/Ui";
import { CLE_BROUILLON, euros, dateFr } from "../../lib/factures";
import { useSession, versConnexion } from "../../lib/compte";
import { modeleRelance } from "../../lib/finance/analyse.mjs";
import { BarresCA, BarreBalance, CourbeTresorerie } from "../../components/finance/Graphiques";
import Markdown from "../../components/finance/Markdown";
import { langueVisiteur } from "../../lib/langue";
import { lireErreur, requete, MESSAGE_RESEAU } from "../../lib/erreurs";

const ONGLETS = [
  { cle: "apercu", libelle: "Vue d’ensemble", icone: "📊" },
  { cle: "relances", libelle: "Relances", icone: "📨" },
  { cle: "tresorerie", libelle: "Trésorerie", icone: "💶" },
  { cle: "chat", libelle: "Discuter avec l’IA", icone: "💬" },
];

const SUGGESTIONS = [
  "Fais-moi une analyse de mon chiffre d’affaires et de mes meilleurs clients.",
  "Quelles factures dois-je relancer en priorité, et que dois-je leur écrire ?",
  "Comment va évoluer ma trésorerie dans les 3 prochains mois ?",
  "Quels clients me paient le plus en retard ?",
  "Prépare une facture de 3 jours de conseil à 600 € HT pour un client.",
  "Qu’est-ce qui change pour ma PME avec la facturation électronique ?",
];

const CLE_SOLDE = "numeweb.soldeBancaire";
const NIVEAUX = ["bleu", "orange", "orange", "rouge"];

function Kpi({ libelle, valeur, detail, ton }) {
  return (
    <Glass style={{ padding: 16 }} hover>
      <div className="nw-muted" style={{ fontWeight: 700 }}>{libelle}</div>
      <div className="nw-kpi-valeur" style={{ color: ton === "rouge" ? "#b91c1c" : undefined }}>{valeur}</div>
      {detail && <div className="nw-muted" style={{ marginTop: 2 }}>{detail}</div>}
    </Glass>
  );
}

function Carte({ titre, action, children }) {
  return (
    <Glass style={{ padding: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 12 }}>
        <div className="nw-h2" style={{ margin: 0 }}>{titre}</div>
        {action}
      </div>
      {children}
    </Glass>
  );
}

// --- Vue d'ensemble ---------------------------------------------------------

function Apercu({ a, allerA, demander }) {
  const k = a.indicateurs;
  const evol = a.chiffreAffaires.evolutionMoisPrecedentPct;
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div className="nw-grid4">
        <Kpi libelle={`CA HT ${k.date.slice(0, 4)}`} valeur={euros(k.caHtAnnee)} detail={evol === null ? `${k.nombreFactures} facture(s) émise(s)` : `${evol > 0 ? "+" : ""}${evol} % en ${a.chiffreAffaires.moisCompare.mois} vs ${a.chiffreAffaires.moisCompare.precedent}`} />
        <Kpi libelle="Reste à encaisser" valeur={euros(k.resteAEncaisserTtc)} detail={`Encaissé : ${euros(k.encaisseTtc)}`} />
        <Kpi libelle="En retard" valeur={euros(k.enRetardTtc)} detail={`${k.nombreEnRetard} facture(s)`} ton={k.nombreEnRetard ? "rouge" : undefined} />
        <Kpi
          libelle="Délai moyen de paiement"
          valeur={k.delaiMoyenPaiementJours === null ? "—" : `${k.delaiMoyenPaiementJours} j`}
          detail={k.tauxPaiementEnRetard === null ? "Pas encore d’encaissement" : `${k.tauxPaiementEnRetard} % payées en retard`}
        />
      </div>

      {a.pointsAttention.length > 0 && (
        <Carte titre="Points d’attention">
          <div className="nw-points">
            {a.pointsAttention.map((p) => (
              <div key={p.titre} className={`nw-point nw-point-${p.gravite}`}>
                <div style={{ fontWeight: 800 }}>{p.titre}</div>
                <div className="nw-muted" style={{ fontSize: 13.5, marginTop: 2 }}>{p.texte}</div>
                {p.onglet && (
                  <button className="nw-lien-btn" onClick={() => allerA(p.onglet)}>Voir le détail →</button>
                )}
                {p.lien && <Link className="nw-lien-btn" href={p.lien}>Ouvrir →</Link>}
              </div>
            ))}
          </div>
        </Carte>
      )}

      <Carte
        titre="Chiffre d’affaires facturé (12 mois)"
        action={<button className="nw-btn" style={{ fontSize: 12.5 }} onClick={() => demander("Analyse l’évolution de mon chiffre d’affaires sur 12 mois et donne-moi 3 recommandations.")}>✨ Analyser avec l’IA</button>}
      >
        <BarresCA mois={a.chiffreAffaires.mois} />
        <div className="nw-muted" style={{ marginTop: 6 }}>
          Moyenne des 3 derniers mois : <strong>{euros(a.chiffreAffaires.moyenneMensuelle3MoisHt)} HT</strong> par mois. Touchez une barre pour le détail.
        </div>
      </Carte>

      <div className="nw-grid2">
        <Carte titre="Meilleurs clients">
          {a.clients.clients.length === 0 && <div className="nw-muted">Aucune facture émise pour l’instant.</div>}
          <div style={{ display: "grid", gap: 10 }}>
            {a.clients.clients.map((c) => (
              <div key={c.client}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 14 }}>
                  <strong>{c.client}</strong>
                  <span className="nw-num">{euros(c.caHt)} <span className="nw-muted">· {c.partPct} %</span></span>
                </div>
                <div className="nw-jauge"><span style={{ width: `${c.partPct}%` }} /></div>
                {c.impayeTtc > 0 && <div className="nw-muted" style={{ fontSize: 12 }}>Dont {euros(c.impayeTtc)} TTC non encaissés</div>}
              </div>
            ))}
          </div>
        </Carte>
        <Carte titre="Ancienneté des créances">
          <BarreBalance tranches={a.balanceAgee.tranches} total={a.balanceAgee.totalTtc} />
        </Carte>
      </div>
    </div>
  );
}

// --- Relances ---------------------------------------------------------------

function Relance({ r, demander, vendeur }) {
  const [ouvert, setOuvert] = useState(false);
  const modele = modeleRelance(r, vendeur);
  const [objet, setObjet] = useState(modele.objet);
  const [corps, setCorps] = useState(modele.corps);
  const [copie, setCopie] = useState(false);
  const mailto = `mailto:${r.email || ""}?subject=${encodeURIComponent(objet)}&body=${encodeURIComponent(corps)}`;

  async function copier() {
    await navigator.clipboard?.writeText(`${objet}\n\n${corps}`);
    setCopie(true);
    setTimeout(() => setCopie(false), 1800);
  }

  return (
    <Glass style={{ padding: 16 }}>
      <div className="nw-relance-tete">
        <div>
          <span className={`nw-badge nw-badge-${NIVEAUX[r.niveau]}`}>{r.libelle}</span>
          <div style={{ fontWeight: 800, fontSize: 16, marginTop: 6 }}>{r.client}</div>
          <div className="nw-muted">
            <Link href={`/factures/${r.id}`} style={{ color: "inherit" }}>Facture {r.numero}</Link> · échéance {dateFr(r.echeance)} ·{" "}
            {r.joursRetard > 0 ? <strong style={{ color: "#b91c1c" }}>{r.joursRetard} j de retard</strong> : r.joursRetard === 0 ? "échéance aujourd’hui" : `dans ${-r.joursRetard} j`}
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div className="nw-kpi-valeur" style={{ fontSize: 20, marginTop: 0 }}>{euros(r.montantTtc)}</div>
          {r.penalites.total > 0 && <div className="nw-muted">+ {euros(r.penalites.total)} de pénalités exigibles</div>}
        </div>
      </div>
      <div className="nw-actions" style={{ marginTop: 12 }}>
        <button className="nw-btn nw-btn-primaire" onClick={() => setOuvert(!ouvert)}>{ouvert ? "Masquer l’e-mail" : "Préparer l’e-mail"}</button>
        <button
          className="nw-btn"
          onClick={() =>
            demander(`Rédige une relance (${r.libelle.toLowerCase()}) pour la facture ${r.numero} de ${r.client}, en retard de ${r.joursRetard} jours. Ton professionnel, personnalisé.`)
          }
        >
          ✨ Personnaliser avec l’IA
        </button>
      </div>
      {ouvert && (
        <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
          <input className="nw-input" value={objet} onChange={(e) => setObjet(e.target.value)} aria-label="Objet" />
          <textarea className="nw-textarea" rows={10} value={corps} onChange={(e) => setCorps(e.target.value)} aria-label="Message" />
          <div className="nw-actions">
            <a className="nw-btn nw-btn-primaire" href={mailto}>Ouvrir dans ma messagerie</a>
            <button className="nw-btn" onClick={copier}>{copie ? "✓ Copié" : "Copier le texte"}</button>
            {!r.email && <span className="nw-muted">Aucun e-mail enregistré pour ce client.</span>}
          </div>
        </div>
      )}
    </Glass>
  );
}

function Relances({ a, demander }) {
  const vendeur = useSession()?.organization?.seller || null;
  const total = a.relances.reduce((s, r) => s + r.montantTtc, 0);
  if (!a.relances.length) {
    return (
      <Glass style={{ padding: 22, textAlign: "center" }}>
        <div style={{ fontSize: 30 }}>🎉</div>
        <div className="nw-h2" style={{ marginTop: 6 }}>Aucune relance nécessaire</div>
        <div className="nw-muted">Toutes vos factures sont à jour. Les factures qui arrivent à échéance sous 3 jours apparaîtront ici.</div>
      </Glass>
    );
  }
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div className="nw-muted">
        <strong style={{ color: "#0f172a" }}>{a.relances.length} facture(s)</strong> à relancer pour <strong style={{ color: "#0f172a" }}>{euros(total)} TTC</strong>, de la plus urgente à la moins urgente. Le niveau de relance s’adapte au retard : rappel amiable (jusqu’à 15 j), relance ferme (jusqu’à 45 j), puis mise en demeure.
      </div>
      {a.relances.map((r) => (
        // La clé inclut le nom de l'entreprise : le modèle est recalculé une fois la session chargée
        <Relance key={`${r.id}-${vendeur?.name || ""}`} r={r} demander={demander} vendeur={vendeur} />
      ))}
    </div>
  );
}

// --- Trésorerie -------------------------------------------------------------

function Tresorerie({ a, solde, setSolde, ventes, setVentes, demander }) {
  const p = a.prevision;
  const [saisie, setSaisie] = useState(solde ? String(solde) : "");
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <Glass style={{ padding: 16 }}>
        <form
          className="nw-tresorerie-reglages"
          onSubmit={(e) => {
            e.preventDefault();
            setSolde(Number(String(saisie).replace(/\s/g, "").replace(",", ".")) || 0);
          }}
        >
          <label style={{ flex: "1 1 220px" }}>
            <span className="nw-label">Solde bancaire actuel (€)</span>
            <input className="nw-input" inputMode="decimal" placeholder="ex. 12 500" value={saisie} onChange={(e) => setSaisie(e.target.value)} />
          </label>
          <button className="nw-btn nw-btn-primaire">Mettre à jour</button>
          <label className="nw-interrupteur">
            <input type="checkbox" checked={ventes} onChange={(e) => setVentes(e.target.checked)} />
            <span>Inclure les ventes futures estimées</span>
          </label>
        </form>
        <div className="nw-muted" style={{ marginTop: 8 }}>Le solde reste dans votre navigateur. Les factures sont comptées à leur date d’échéance.</div>
      </Glass>

      <div className="nw-grid4">
        <Kpi libelle="Entrées attendues (13 sem.)" valeur={euros(p.totalEncaissements + p.totalVentesEstimees)} detail={p.totalVentesEstimees ? `dont ${euros(p.totalVentesEstimees)} estimées` : "Factures clients"} />
        <Kpi libelle="Sorties prévues" valeur={euros(p.totalDecaissements)} detail="Factures fournisseurs" />
        <Kpi libelle="Solde dans 13 semaines" valeur={euros(p.soldeFinal)} ton={p.soldeFinal < 0 ? "rouge" : undefined} />
        <Kpi
          libelle="Point le plus bas"
          valeur={euros(p.soldeMinimum.montant)}
          detail={p.soldeMinimum.semaine ? `Semaine du ${dateFr(p.soldeMinimum.du)}` : "Aujourd’hui"}
          ton={p.alerteTresorerie ? "rouge" : undefined}
        />
      </div>

      {p.alerteTresorerie && (
        <div className="nw-point nw-point-critique">
          <div style={{ fontWeight: 800 }}>⚠️ Risque de trésorerie négative</div>
          <div className="nw-muted" style={{ fontSize: 13.5 }}>
            Sans action, votre solde passerait sous zéro la semaine du {dateFr(p.soldeMinimum.du)}.
          </div>
          <button className="nw-lien-btn" onClick={() => demander("Ma trésorerie risque de passer en négatif. Que me conseilles-tu de faire concrètement ?")}>
            Demander un plan d’action à l’IA →
          </button>
        </div>
      )}

      <Carte titre="Solde projeté">
        <CourbeTresorerie semaines={p.semaines} soldeInitial={p.soldeInitial} />
        {p.nombreCreancesIncertaines > 0 && (
          <div className="nw-muted" style={{ marginTop: 6 }}>
            {p.nombreCreancesIncertaines} facture(s) en retard de plus de 60 jours ({euros(p.creancesIncertainesTtc)}) ne sont pas comptées : leur encaissement est incertain.
          </div>
        )}
      </Carte>

      <Carte titre="Détail semaine par semaine">
        <div style={{ overflowX: "auto" }}>
          <table className="nw-table">
            <thead>
              <tr>
                <th>Semaine</th>
                <th className="nw-num">Entrées</th>
                <th className="nw-num">Sorties</th>
                <th className="nw-num">Solde fin</th>
              </tr>
            </thead>
            <tbody>
              {p.semaines.map((s) => (
                <tr key={s.semaine} title={s.details.map((d) => `${d.type === "encaissement" ? "+" : "−"} ${d.libelle} : ${euros(d.montant)}`).join("\n")}>
                  <td>S{s.semaine} · {dateFr(s.du)}</td>
                  <td className="nw-num" style={{ color: s.encaissements + s.ventesEstimees ? "#15803d" : undefined }}>{euros(s.encaissements + s.ventesEstimees)}</td>
                  <td className="nw-num" style={{ color: s.decaissements ? "#b91c1c" : undefined }}>{s.decaissements ? `− ${euros(s.decaissements)}` : euros(0)}</td>
                  <td className="nw-num" style={{ fontWeight: 800, color: s.soldeFin < 0 ? "#b91c1c" : undefined }}>{euros(s.soldeFin)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Carte>
    </div>
  );
}

// --- Conversation -----------------------------------------------------------

function Chat({ messages, envoyer, chargement, erreur, brouillon, setBrouillon, solde }) {
  const router = useRouter();
  const [saisie, setSaisie] = useState("");
  const [copie, setCopie] = useState(null);
  const fin = useRef(null);

  useEffect(() => {
    fin.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, chargement]);

  function ouvrirBrouillon() {
    sessionStorage.setItem(CLE_BROUILLON, JSON.stringify(brouillon));
    router.push("/factures/nouvelle");
  }
  const totalBrouillon = brouillon?.lines?.reduce((s, l) => s + Number(l.quantity) * Number(l.unitPrice), 0) || 0;

  return (
    <Glass style={{ padding: 16 }}>
      <div className="nw-chat">
        {messages.map((m, i) => (
          <div
            key={i}
            className={`nw-bulle ${m.role === "user" ? "nw-bulle-moi" : "nw-bulle-ia nw-bulle-md"}`}
            translate={i > 0 ? "no" : undefined}
          >
            {m.role === "user" ? m.content : <Markdown texte={m.content} />}
            {m.role === "assistant" && i > 0 && (
              <button
                className="nw-copier"
                onClick={async () => {
                  await navigator.clipboard?.writeText(m.content);
                  setCopie(i);
                  setTimeout(() => setCopie(null), 1500);
                }}
              >
                {copie === i ? "✓ Copié" : "Copier"}
              </button>
            )}
          </div>
        ))}
        {chargement && (
          <div className="nw-bulle nw-bulle-ia nw-muted">
            <span className="nw-points-attente"><i /><i /><i /></span> L’assistant analyse vos données…
          </div>
        )}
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

      {messages.length <= 1 && (
        <div className="nw-suggestions">
          {SUGGESTIONS.map((s) => (
            <button key={s} className="nw-suggestion" onClick={() => envoyer(s)} disabled={chargement}>
              {s}
            </button>
          ))}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (saisie.trim()) envoyer(saisie);
          setSaisie("");
        }}
        style={{ display: "flex", gap: 8, marginTop: 12 }}
      >
        <input
          className="nw-input"
          placeholder="Posez une question sur vos chiffres…"
          value={saisie}
          onChange={(e) => setSaisie(e.target.value)}
        />
        <button className="nw-btn nw-btn-primaire" disabled={chargement || !saisie.trim()}>Envoyer</button>
      </form>
      {!solde && <div className="nw-muted" style={{ marginTop: 8 }}>Astuce : indiquez votre solde bancaire dans l’onglet Trésorerie pour des prévisions exactes.</div>}
    </Glass>
  );
}

// --- Page -------------------------------------------------------------------

export default function AssistantFinancePage() {
  const [onglet, setOnglet] = useState("apercu");
  const [analyse, setAnalyse] = useState(null);
  const [erreurAnalyse, setErreurAnalyse] = useState("");
  // Solde bancaire mémorisé dans le navigateur (jamais envoyé ailleurs qu'au calcul)
  const [solde, setSoldeEtat] = useState(() => {
    if (typeof window === "undefined") return 0;
    const s = Number(localStorage.getItem(CLE_SOLDE));
    return Number.isFinite(s) ? s : 0;
  });
  const [ventes, setVentes] = useState(false);

  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Bonjour, je suis votre assistant Finance. J’ai accès à vos factures : je peux analyser votre chiffre d’affaires, prioriser vos relances, prévoir votre trésorerie et préparer des factures conformes. Que voulez-vous savoir ?",
    },
  ]);
  const [brouillon, setBrouillon] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState("");

  const setSolde = (v) => {
    localStorage.setItem(CLE_SOLDE, String(v));
    setSoldeEtat(v);
  };

  const [essai, setEssai] = useState(0);
  const charger = () => setEssai((n) => n + 1);

  useEffect(() => {
    let annule = false;
    fetch(`/api/assistant-finance/analyse?solde=${solde}&ventes=${ventes ? 1 : 0}`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (res.status === 401) versConnexion();
        if (!res.ok) throw new Error(lireErreur(data, res.status));
        return data;
      })
      .then((data) => {
        if (annule) return;
        setAnalyse(data);
        setErreurAnalyse("");
      })
      .catch((e) => !annule && setErreurAnalyse(e instanceof TypeError ? MESSAGE_RESEAU : e.message));
    return () => {
      annule = true;
    };
  }, [solde, ventes, essai]);

  async function envoyer(texte) {
    const contenu = String(texte || "").trim();
    if (!contenu || chargement) return;
    setOnglet("chat");
    const suite = [...messages, { role: "user", content: contenu }];
    setMessages(suite);
    setErreur("");
    setChargement(true);
    try {
      const res = await requete("/api/assistant-finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: suite, soldeInitial: solde || null, langue: langueVisiteur() }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) versConnexion();
      if (!res.ok) throw new Error(data.error || lireErreur(data, res.status));
      setMessages([...suite, { role: "assistant", content: data.reply }]);
      if (data.brouillon) setBrouillon(data.brouillon);
    } catch (e) {
      setErreur(e.message);
    } finally {
      setChargement(false);
    }
  }

  const nbRelances = analyse?.relances?.length || 0;

  return (
    <main>
      <Container>
        <div className="nw-entete-finance">
          <div>
            <Kicker>Collaborateur IA</Kicker>
            <h1 className="nw-h1" style={{ marginBottom: 6 }}>Assistant Finance</h1>
            <div className="nw-muted" style={{ fontSize: 15 }}>Vos chiffres, vos relances et votre trésorerie, analysés à partir de vos factures.</div>
          </div>
          <div className="nw-actions">
            <BtnLink href="/factures">← Factures</BtnLink>
          </div>
        </div>

        <div className="nw-onglets" role="tablist">
          {ONGLETS.map((o) => (
            <button
              key={o.cle}
              role="tab"
              aria-selected={onglet === o.cle}
              className={`nw-onglet ${onglet === o.cle ? "actif" : ""}`}
              onClick={() => setOnglet(o.cle)}
            >
              <span aria-hidden>{o.icone}</span> {o.libelle}
              {o.cle === "relances" && nbRelances > 0 && <span className="nw-compteur">{nbRelances}</span>}
            </button>
          ))}
        </div>

        {onglet !== "chat" && erreurAnalyse && (
          <Glass style={{ padding: 18 }}>
            <div className="nw-erreur">Impossible de charger vos données : {erreurAnalyse}</div>
            <div className="nw-muted" style={{ margin: "6px 0 10px" }}>Le serveur de facturation se réveille parfois lentement (offre gratuite). Réessayez dans quelques secondes.</div>
            <button className="nw-btn" onClick={charger}>Réessayer</button>
          </Glass>
        )}
        {onglet !== "chat" && !erreurAnalyse && !analyse && (
          <div className="nw-grid4">
            {[0, 1, 2, 3].map((i) => <div key={i} className="nw-squelette" />)}
          </div>
        )}
        {onglet !== "chat" && analyse && analyse.nombreFactures === 0 && (
          <Glass style={{ padding: 22, textAlign: "center" }}>
            <div className="nw-h2">Pas encore de factures</div>
            <div className="nw-muted" style={{ marginBottom: 12 }}>Créez votre première facture : l’assistant analysera automatiquement vos chiffres.</div>
            <BtnLink href="/factures/nouvelle">Créer une facture →</BtnLink>
          </Glass>
        )}
        {analyse && analyse.nombreFactures > 0 && onglet === "apercu" && <Apercu a={analyse} allerA={setOnglet} demander={envoyer} />}
        {analyse && analyse.nombreFactures > 0 && onglet === "relances" && <Relances a={analyse} demander={envoyer} />}
        {analyse && analyse.nombreFactures > 0 && onglet === "tresorerie" && (
          <Tresorerie a={analyse} solde={solde} setSolde={setSolde} ventes={ventes} setVentes={setVentes} demander={envoyer} />
        )}
        {onglet === "chat" && (
          <Chat
            messages={messages}
            envoyer={envoyer}
            chargement={chargement}
            erreur={erreur}
            brouillon={brouillon}
            setBrouillon={setBrouillon}
            solde={solde}
          />
        )}
      </Container>
    </main>
  );
}
