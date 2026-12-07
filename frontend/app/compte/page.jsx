"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Container, Kicker, Glass, BtnLink } from "../../components/Ui";
import { useSession, appelCompte, rafraichirSession, deconnecter } from "../../lib/compte";
import { dateFr } from "../../lib/factures";

const ROLES = { owner: "Administrateur", member: "Collaborateur" };
const adresseVide = { line1: "", line2: "", postalCode: "", city: "", country: "FR" };

function Champ({ label, children }) {
  return (
    <div>
      <label className="nw-label">{label}</label>
      {children}
    </div>
  );
}

// Retour d'une action : message de succès ou d'erreur
function useRetour() {
  const [retour, setRetour] = useState(null);
  const executer = async (fn, succes) => {
    setRetour(null);
    try {
      await fn();
      if (succes) setRetour({ ok: true, texte: succes });
    } catch (e) {
      setRetour({ ok: false, texte: e.message });
    }
  };
  const affichage = retour && <div className={retour.ok ? "nw-succes" : "nw-erreur"}>{retour.texte}</div>;
  return [executer, affichage];
}

function Profil({ user }) {
  const [nom, setNom] = useState(user.name);
  const [executer, retour] = useRetour();
  return (
    <Glass style={{ padding: 16 }}>
      <div className="nw-h2">Mon profil</div>
      <form
        className="nw-form"
        onSubmit={(e) => {
          e.preventDefault();
          executer(async () => {
            await appelCompte("/api/compte/me", { method: "PUT", body: { name: nom } });
            await rafraichirSession();
          }, "Profil enregistré.");
        }}
      >
        <Champ label="Nom">
          <input className="nw-input" value={nom} onChange={(e) => setNom(e.target.value)} required />
        </Champ>
        <Champ label="E-mail">
          <input className="nw-input" value={user.email} readOnly />
        </Champ>
        <div className="nw-muted" style={{ fontSize: 14 }}>Rôle : {ROLES[user.role]}</div>
        {retour}
        <div className="nw-actions">
          <button className="nw-btn nw-btn-primaire">Enregistrer</button>
          <button type="button" className="nw-btn" onClick={deconnecter}>Se déconnecter</button>
        </div>
      </form>
    </Glass>
  );
}

function MotDePasse() {
  const [actuel, setActuel] = useState("");
  const [nouveau, setNouveau] = useState("");
  const [executer, retour] = useRetour();
  return (
    <Glass style={{ padding: 16 }}>
      <div className="nw-h2">Mot de passe</div>
      <form
        className="nw-form"
        onSubmit={(e) => {
          e.preventDefault();
          executer(async () => {
            await appelCompte("/api/compte/password", {
              method: "PUT",
              body: { currentPassword: actuel, newPassword: nouveau },
            });
            setActuel("");
            setNouveau("");
          }, "Mot de passe modifié. Vos autres appareils ont été déconnectés.");
        }}
      >
        <Champ label="Mot de passe actuel">
          <input className="nw-input" type="password" autoComplete="current-password" value={actuel} onChange={(e) => setActuel(e.target.value)} required />
        </Champ>
        <Champ label="Nouveau mot de passe (10 caractères minimum)">
          <input className="nw-input" type="password" autoComplete="new-password" minLength={10} value={nouveau} onChange={(e) => setNouveau(e.target.value)} required />
        </Champ>
        {retour}
        <div className="nw-actions">
          <button className="nw-btn nw-btn-primaire">Changer le mot de passe</button>
        </div>
      </form>
    </Glass>
  );
}

// Fiche de l'entreprise : reprise comme vendeur sur les factures
function FicheEntreprise({ organization, modifiable }) {
  const p = organization.profile || {};
  const [f, setF] = useState({
    name: p.name || organization.name,
    siret: p.siret || "",
    vatNumber: p.vatNumber || "",
    email: p.email || "",
    legalForm: p.legalForm || "",
    shareCapital: p.shareCapital ?? "",
    rcs: p.rcs || "",
    address: { ...adresseVide, ...(p.address || {}) },
  });
  const [executer, retour] = useRetour();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setA = (k) => (e) => setF({ ...f, address: { ...f.address, [k]: e.target.value } });
  const vide = (v) => (v === "" ? null : v);

  function enregistrer(e) {
    e.preventDefault();
    const a = f.address;
    const adresse = a.line1 || a.postalCode || a.city ? { ...a, line2: vide(a.line2) } : null;
    executer(async () => {
      await appelCompte("/api/compte/organization", {
        method: "PUT",
        body: {
          name: f.name,
          siret: vide(f.siret.replace(/\s/g, "")),
          vatNumber: vide(f.vatNumber),
          email: vide(f.email),
          legalForm: vide(f.legalForm),
          shareCapital: f.shareCapital === "" ? null : Number(f.shareCapital),
          rcs: vide(f.rcs),
          address: adresse,
        },
      });
      await rafraichirSession();
    }, "Fiche de l’entreprise enregistrée.");
  }

  const ro = !modifiable;
  return (
    <Glass style={{ padding: 16 }}>
      <div className="nw-h2">Fiche de l’entreprise</div>
      <p className="nw-muted" style={{ marginTop: 0, fontSize: 14 }}>
        Ces informations sont reprises automatiquement sur vos factures (mentions obligatoires).
        {ro && " Seul l’administrateur du compte peut les modifier."}
      </p>
      <form className="nw-form" onSubmit={enregistrer}>
        <div className="nw-grid2">
          <Champ label="Raison sociale *">
            <input className="nw-input" value={f.name} onChange={set("name")} readOnly={ro} required />
          </Champ>
          <Champ label="SIREN">
            <input className="nw-input" value={organization.siren} readOnly />
          </Champ>
          <Champ label="SIRET (siège)">
            <input className="nw-input" value={f.siret} onChange={set("siret")} readOnly={ro} placeholder="14 chiffres" />
          </Champ>
          <Champ label="N° TVA intracommunautaire">
            <input className="nw-input" value={f.vatNumber} onChange={set("vatNumber")} readOnly={ro} placeholder="Calculé si vide" />
          </Champ>
        </div>
        <Champ label="Adresse">
          <input className="nw-input" value={f.address.line1} onChange={setA("line1")} readOnly={ro} />
        </Champ>
        <div className="nw-grid2">
          <Champ label="Code postal">
            <input className="nw-input" value={f.address.postalCode} onChange={setA("postalCode")} readOnly={ro} />
          </Champ>
          <Champ label="Ville">
            <input className="nw-input" value={f.address.city} onChange={setA("city")} readOnly={ro} />
          </Champ>
        </div>
        <div className="nw-grid2">
          <Champ label="E-mail de facturation">
            <input className="nw-input" type="email" value={f.email} onChange={set("email")} readOnly={ro} />
          </Champ>
          <Champ label="Forme juridique">
            <input className="nw-input" value={f.legalForm} onChange={set("legalForm")} readOnly={ro} placeholder="SAS, SARL…" />
          </Champ>
          <Champ label="Capital social (€)">
            <input className="nw-input" type="number" min="0" value={f.shareCapital} onChange={set("shareCapital")} readOnly={ro} />
          </Champ>
          <Champ label="RCS">
            <input className="nw-input" value={f.rcs} onChange={set("rcs")} readOnly={ro} placeholder="RCS Paris" />
          </Champ>
        </div>
        {retour}
        {modifiable && (
          <div className="nw-actions">
            <button className="nw-btn nw-btn-primaire">Enregistrer la fiche</button>
          </div>
        )}
      </form>
    </Glass>
  );
}

function Equipe({ user }) {
  const administrateur = user.role === "owner";
  const [membres, setMembres] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [email, setEmail] = useState("");
  const [lien, setLien] = useState(null);
  const [executer, retour] = useRetour();

  const charger = useCallback(async () => {
    const m = await appelCompte("/api/compte/members");
    setMembres(m.items);
    if (administrateur) setInvitations((await appelCompte("/api/compte/invitations")).items);
  }, [administrateur]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    charger().catch(() => {});
  }, [charger]);

  function inviter(e) {
    e.preventDefault();
    executer(async () => {
      const r = await appelCompte("/api/compte/invitations", { method: "POST", body: { email } });
      setLien({
        email: r.invitation.email,
        url: `${window.location.origin}/invitation?jeton=${r.token}`,
        envoye: r.emailSent,
      });
      setEmail("");
      await charger();
    });
  }

  return (
    <Glass style={{ padding: 16 }}>
      <div className="nw-h2">Équipe</div>
      <table className="nw-table">
        <thead>
          <tr>
            <th>Nom</th>
            <th>E-mail</th>
            <th>Rôle</th>
            <th>Dernière connexion</th>
            {administrateur && <th />}
          </tr>
        </thead>
        <tbody>
          {membres.map((m) => (
            <tr key={m.id}>
              <td>{m.name}{m.id === user.id && <span className="nw-muted"> (vous)</span>}</td>
              <td>{m.email}</td>
              <td>{ROLES[m.role]}</td>
              <td>{m.lastLoginAt ? dateFr(m.lastLoginAt) : "—"}</td>
              {administrateur && (
                <td style={{ textAlign: "right" }}>
                  {m.id !== user.id && (
                    <button
                      type="button"
                      className="nw-btn nw-btn-danger"
                      onClick={() => {
                        if (!window.confirm(`Retirer ${m.name} de l’entreprise ? Son accès sera coupé immédiatement.`)) return;
                        executer(async () => {
                          await appelCompte(`/api/compte/members/${m.id}`, { method: "DELETE" });
                          await charger();
                        }, `${m.name} a été retiré(e).`);
                      }}
                    >
                      Retirer
                    </button>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>

      {administrateur && (
        <>
          <form className="nw-form" onSubmit={inviter} style={{ marginTop: 16 }}>
            <Champ label="Inviter un collaborateur (e-mail)">
              <div style={{ display: "flex", gap: 8 }}>
                <input className="nw-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                <button className="nw-btn nw-btn-primaire">Inviter</button>
              </div>
            </Champ>
          </form>
          {lien && (
            <div className="nw-succes" style={{ marginTop: 10, wordBreak: "break-all" }}>
              {lien.envoye
                ? `Invitation envoyée par e-mail à ${lien.email}. Vous pouvez aussi lui transmettre ce lien (valable 7 jours, utilisable une seule fois) :`
                : `Transmettez ce lien à ${lien.email} (valable 7 jours, utilisable une seule fois) :`}
              <br />
              <code>{lien.url}</code>{" "}
              <button type="button" className="nw-btn" onClick={() => navigator.clipboard?.writeText(lien.url)}>
                Copier
              </button>
            </div>
          )}
          {invitations.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <div className="nw-label">Invitations en attente</div>
              {invitations.map((i) => (
                <div key={i.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, padding: "6px 0" }}>
                  <span>
                    {i.email} <span className="nw-muted">· expire le {dateFr(i.expiresAt)}</span>
                  </span>
                  <button
                    type="button"
                    className="nw-btn"
                    onClick={() =>
                      executer(async () => {
                        await appelCompte(`/api/compte/invitations/${i.id}`, { method: "DELETE" });
                        await charger();
                      }, "Invitation annulée.")
                    }
                  >
                    Annuler
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
      <div style={{ marginTop: 10 }}>{retour}</div>
    </Glass>
  );
}

function Bienvenue() {
  if (useSearchParams().get("bienvenue") !== "1") return null;
  return (
    <div className="nw-succes" style={{ marginBottom: 14 }}>
      Bienvenue sur NUMÉWEB ! Complétez la fiche de votre entreprise : elle sera reprise sur toutes vos factures.
    </div>
  );
}

export default function ComptePage() {
  const session = useSession();

  return (
    <main>
      <Container>
        <Kicker>Espace de gestion</Kicker>
        <h1 className="nw-h1">Mon compte</h1>
        <div className="nw-actions" style={{ marginBottom: 14 }}>
          <BtnLink href="/factures">← Factures</BtnLink>
        </div>
        <Suspense fallback={null}>
          <Bienvenue />
        </Suspense>
        {session === undefined && <div className="nw-muted">Chargement…</div>}
        {session === null && <div className="nw-erreur">Session expirée : reconnectez-vous.</div>}
        {session && (
          <div style={{ display: "grid", gap: 14 }}>
            <FicheEntreprise
              organization={session.organization}
              modifiable={session.user.role === "owner"}
            />
            <div className="nw-grid2">
              <Profil user={session.user} />
              <MotDePasse />
            </div>
            <Equipe user={session.user} />
          </div>
        )}
      </Container>
    </main>
  );
}
