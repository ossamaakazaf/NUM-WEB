"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Container, Kicker, Glass, BtnLink } from "../../components/Ui";
import { useSession, appelCompte, rafraichirSession, deconnecter } from "../../lib/compte";
import { dateFr } from "../../lib/factures";
import { OFFRES_NOMS, STATUTS, ouvrirPortail } from "../../lib/abonnement";
import { nomPays } from "../../lib/pays";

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

// Suppression du compte (droit à l'effacement) : un membre supprime son compte,
// l'administrateur celui de toute l'entreprise
function Suppression({ user, organization }) {
  const [ouvert, setOuvert] = useState(false);
  const [mdp, setMdp] = useState("");
  const [executer, retour] = useRetour();
  const admin = user.role === "owner";
  return (
    <Glass style={{ padding: 16 }}>
      <div className="nw-h2">{admin ? "Supprimer le compte de l’entreprise" : "Supprimer mon compte"}</div>
      <p className="nw-muted" style={{ margin: "0 0 10px", fontSize: 14, lineHeight: 1.6 }}>
        {admin ? (
          <>
            La suppression est définitive : le compte de <strong>{organization.name}</strong>, ses membres, ses
            factures et ses déclarations sont effacés. Exportez d’abord les factures que vous devez conserver
            (en France, dix ans). Un abonnement en cours doit être résilié au préalable.
          </>
        ) : (
          "Votre compte personnel est effacé ; les données de l’entreprise restent à sa disposition."
        )}
      </p>
      {!ouvert ? (
        <button type="button" className="nw-btn" onClick={() => setOuvert(true)}>
          {admin ? "Supprimer le compte de l’entreprise…" : "Supprimer mon compte…"}
        </button>
      ) : (
        <form
          className="nw-form"
          onSubmit={(e) => {
            e.preventDefault();
            executer(async () => {
              await appelCompte("/api/compte/me/delete", { method: "POST", body: { password: mdp } });
              await fetch("/api/auth/deconnexion", { method: "POST" }).catch(() => {});
              window.location.assign("/?compte=supprime");
            }, "Compte supprimé.");
          }}
        >
          <Champ label="Confirmez avec votre mot de passe">
            <input className="nw-input" type="password" autoComplete="current-password" value={mdp} onChange={(e) => setMdp(e.target.value)} required />
          </Champ>
          {retour}
          <div className="nw-actions">
            <button className="nw-btn nw-btn-danger">Supprimer définitivement</button>
            <button type="button" className="nw-btn" onClick={() => setOuvert(false)}>Annuler</button>
          </div>
        </form>
      )}
    </Glass>
  );
}

// Fiche de l'entreprise : reprise comme vendeur sur les factures
// Prépare l'image pour la facture : PNG ou JPEG de 500 Ko au plus.
// Une image trop grande ou dans un autre format (SVG, WebP…) est redessinée en PNG.
const LOGO_MAX = 500 * 1024;

function lireFichier(fichier) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error("Ce fichier ne peut pas être lu : choisissez une autre image."));
    r.readAsDataURL(fichier);
  });
}

async function preparerLogo(fichier) {
  const dataUrl = await lireFichier(fichier);
  const img = await new Promise((resolve, reject) => {
    const i = new window.Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error("Cette image est illisible : choisissez un fichier PNG ou JPEG."));
    i.src = dataUrl;
  });
  const formatOk = ["image/png", "image/jpeg"].includes(fichier.type);
  if (formatOk && fichier.size <= LOGO_MAX && img.width <= 1200 && img.height <= 1200) return dataUrl;
  const echelle = Math.min(1, 1200 / img.width, 1200 / img.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.width * echelle));
  canvas.height = Math.max(1, Math.round(img.height * echelle));
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  let sortie = canvas.toDataURL("image/png");
  if (sortie.length * 0.75 > LOGO_MAX) sortie = canvas.toDataURL("image/jpeg", 0.88);
  if (sortie.length * 0.75 > LOGO_MAX) throw new Error("Ce logo est trop lourd : choisissez une image plus petite.");
  return sortie;
}

function Logo({ organization, modifiable }) {
  const [executer, retour] = useRetour();
  const [envoi, setEnvoi] = useState(false);

  async function choisir(e) {
    const fichier = e.target.files?.[0];
    e.target.value = "";
    if (!fichier) return;
    setEnvoi(true);
    await executer(async () => {
      const image = await preparerLogo(fichier);
      await appelCompte("/api/compte/organization/logo", { method: "PUT", body: { image } });
      await rafraichirSession();
    }, "Logo enregistré : il apparaîtra sur vos prochaines factures.");
    setEnvoi(false);
  }

  function retirer() {
    executer(async () => {
      await appelCompte("/api/compte/organization/logo", { method: "DELETE" });
      await rafraichirSession();
    }, "Logo retiré. Les factures déjà émises gardent leur logo.");
  }

  return (
    <div className="nw-logo-bloc">
      <div className="nw-logo-apercu">
        {organization.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/compte/organization/logo?v=${organization.logo}`} alt={`Logo de ${organization.name}`} />
        ) : (
          <span>Aucun logo</span>
        )}
      </div>
      <div style={{ display: "grid", gap: 8 }}>
        <div style={{ fontWeight: 700 }}>Logo de l’entreprise</div>
        <div className="nw-muted" style={{ fontSize: 13.5 }}>
          Il s’affiche en haut de vos factures. PNG ou JPEG, de préférence sur fond transparent ou blanc.
        </div>
        {modifiable && (
          <div className="nw-actions">
            <label className={`nw-btn nw-btn-primaire${envoi ? " desactive" : ""}`}>
              {envoi ? "Envoi…" : organization.logo ? "Changer le logo" : "Importer un logo"}
              <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={choisir} disabled={envoi} hidden />
            </label>
            {organization.logo && (
              <button type="button" className="nw-btn" onClick={retirer} disabled={envoi}>
                Retirer
              </button>
            )}
          </div>
        )}
        {retour}
      </div>
    </div>
  );
}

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
    address: { ...adresseVide, country: organization.country || "FR", ...(p.address || {}) },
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
      <Logo organization={organization} modifiable={modifiable} />
      <form className="nw-form" onSubmit={enregistrer}>
        <div className="nw-grid2">
          <Champ label="Raison sociale *">
            <input className="nw-input" value={f.name} onChange={set("name")} readOnly={ro} required />
          </Champ>
          {organization.siren ? (
            <>
              <Champ label="SIREN">
                <input className="nw-input" value={organization.siren} readOnly />
              </Champ>
              <Champ label="SIRET (siège)">
                <input className="nw-input" value={f.siret} onChange={set("siret")} readOnly={ro} placeholder="14 chiffres" />
              </Champ>
            </>
          ) : (
            <>
              <Champ label="Pays">
                <input className="nw-input" value={nomPays(organization.country)} readOnly translate="no" />
              </Champ>
              <Champ label="N° d’immatriculation">
                <input className="nw-input" value={organization.registrationNumber || ""} readOnly />
              </Champ>
            </>
          )}
          <Champ label="N° TVA intracommunautaire">
            <input className="nw-input" value={f.vatNumber} onChange={set("vatNumber")} readOnly={ro} placeholder={organization.siren ? "Calculé si vide" : ""} />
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
              <td><span translate="no">{m.name}</span>{m.id === user.id && <span className="nw-muted"> (vous)</span>}</td>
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

// Abonnement de l'entreprise : offre, statut, échéance ; gestion via le portail Stripe
function Abonnement({ organization, modifiable }) {
  const params = useSearchParams();
  const [executer, retour] = useRetour();
  const [attente, setAttente] = useState(false);
  const [confirme, setConfirme] = useState(false);
  const sessionId = params.get("abonnement") === "ok" ? params.get("session_id") : null;

  // Retour de la page de paiement : on enregistre l'abonnement sans attendre Stripe,
  // puis on retire l'identifiant du paiement de l'adresse
  useEffect(() => {
    if (!sessionId) return;
    appelCompte("/api/abonnement/sync", { method: "POST", body: { sessionId } })
      .then(() => rafraichirSession())
      .catch(() => {})
      .finally(() => {
        setConfirme(true);
        window.history.replaceState(null, "", "/compte#abonnement");
      });
  }, [sessionId]);

  const a = organization.subscription || {};
  const statut = STATUTS[a.status];
  const aGerer = a.plan && a.status && a.status !== "incomplete_expired";

  function gerer() {
    setAttente(true);
    executer(ouvrirPortail).finally(() => setAttente(false));
  }

  return (
    <Glass id="abonnement" style={{ padding: 16, scrollMarginTop: 90 }}>
      <div className="nw-h2">Abonnement</div>
      {confirme && a.active && (
        <div className="nw-succes" style={{ marginBottom: 12 }}>
          Merci ! Votre abonnement {OFFRES_NOMS[a.plan] || ""} est actif. Vos factures sont disponibles dans « Gérer mon abonnement ».
        </div>
      )}
      {aGerer ? (
        <div className="nw-abo">
          <div>
            <div className="nw-abo-offre">
              Offre {OFFRES_NOMS[a.plan] || a.plan}
              {a.periode && <span className="nw-muted"> · {a.periode === "annuel" ? "facturée chaque année" : "facturée chaque mois"}</span>}
            </div>
            <div className="nw-abo-ligne">
              {statut && <span className={`nw-abo-statut ${statut.ton}`}>{statut.texte}</span>}
              {a.currentPeriodEnd && a.status !== "canceled" && (
                <span className="nw-muted">
                  {a.cancelAtPeriodEnd ? "Se termine le " : "Prochain renouvellement le "}
                  {dateFr(a.currentPeriodEnd)}
                </span>
              )}
            </div>
            {a.status === "past_due" && (
              <div className="nw-erreur" style={{ marginTop: 10 }}>
                Le dernier paiement n’est pas passé. Mettez à jour votre moyen de paiement pour garder l’accès.
              </div>
            )}
          </div>
          <div className="nw-actions">
            {a.status === "canceled" ? (
              <BtnLink href="/abonnements">Choisir une offre →</BtnLink>
            ) : modifiable ? (
              <button type="button" className="nw-btn nw-btn-primaire" onClick={gerer} disabled={attente}>
                {attente ? "Ouverture…" : "Gérer mon abonnement"}
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="nw-abo">
          <div className="nw-muted">
            {sessionId && !confirme
              ? "Enregistrement de votre paiement…"
              : confirme
              ? "Votre paiement est en cours de validation par Stripe : actualisez la page dans un instant."
              : "Aucun abonnement pour le moment. Choisissez l’offre qui correspond à votre entreprise."}
          </div>
          <div className="nw-actions">
            <BtnLink href="/abonnements">Voir les offres →</BtnLink>
          </div>
        </div>
      )}
      {aGerer && modifiable && a.status !== "canceled" && (
        <p className="nw-muted" style={{ fontSize: 13, margin: "10px 0 0" }}>
          Depuis « Gérer mon abonnement » : changer d’offre ou de période, mettre à jour la carte, télécharger vos
          factures ou résilier. Paiement sécurisé par Stripe.
        </p>
      )}
      {!modifiable && <p className="nw-muted" style={{ fontSize: 13, margin: "10px 0 0" }}>Seul l’administrateur du compte gère l’abonnement.</p>}
      {retour}
    </Glass>
  );
}

function Bienvenue() {
  if (useSearchParams().get("bienvenue") !== "1") return null;
  return (
    <div className="nw-succes" style={{ marginBottom: 14 }}>
      Bienvenue sur NUMEWEB ! Complétez la fiche de votre entreprise : elle sera reprise sur toutes vos factures.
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
            <Suspense fallback={null}>
              <Abonnement organization={session.organization} modifiable={session.user.role === "owner"} />
            </Suspense>
            <div className="nw-grid2">
              <Profil user={session.user} />
              <MotDePasse />
            </div>
            <Equipe user={session.user} />
            <Suppression user={session.user} organization={session.organization} />
          </div>
        )}
      </Container>
    </main>
  );
}
