"use client";

// Tableau de bord de l'espace client : activité de facturation, alertes des
// collaborateurs IA, dernières factures et raccourcis.

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Container, Kicker } from "../../components/Ui";
import { useSession, deconnecter } from "../../lib/compte";
import { api, euros, dateFr, Badge } from "../../lib/factures";

const moisCourt = (m) =>
  new Date(`${m}-01T00:00:00Z`).toLocaleDateString("fr-FR", { month: "short", timeZone: "UTC" }).replace(".", "");
const moisLong = (m) =>
  new Date(`${m}-01T00:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });

// Montant arrondi pour les graduations : 12 k€, 1,5 k€, 800 €
const eurosCourt = (n) =>
  n >= 1000
    ? `${(n / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} k€`
    : `${Math.round(n).toLocaleString("fr-FR")} €`;

// Borne haute « ronde » de l'axe
function borneHaute(max) {
  if (max <= 0) return 1000;
  const p = 10 ** Math.floor(Math.log10(max));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= max) return m * p;
  return 10 * p;
}

function Tuile({ titre, valeur, detail, ton, href }) {
  const contenu = (
    <>
      <div className="nw-tdb-tuile-titre">{titre}</div>
      <div className={`nw-tdb-tuile-valeur${ton ? ` ${ton}` : ""}`}>{valeur}</div>
      {detail && <div className="nw-tdb-tuile-detail">{detail}</div>}
    </>
  );
  return href ? (
    <Link href={href} className="nw-tdb-tuile lien">
      {contenu}
    </Link>
  ) : (
    <div className="nw-tdb-tuile">{contenu}</div>
  );
}

// Facturé et encaissé (TTC) sur six mois : barres groupées, info-bulle au survol,
// et une vue en tableau pour l'accessibilité.
function Graphique({ donnees }) {
  const [actif, setActif] = useState(null);
  const [tableau, setTableau] = useState(false);
  const haut = borneHaute(Math.max(...donnees.flatMap((d) => [d.facture, d.encaisse])));
  const vide = donnees.every((d) => !d.facture && !d.encaisse);

  return (
    <div className="nw-tdb-carte">
      <div className="nw-tdb-carte-tete">
        <div>
          <h2>Facturé et encaissé</h2>
          <div className="nw-tdb-sous">6 derniers mois, montants TTC</div>
        </div>
        <div className="nw-tdb-legende">
          <span><i style={{ background: "var(--nw-serie-1)" }} />Facturé</span>
          <span><i style={{ background: "var(--nw-serie-2)" }} />Encaissé</span>
          <button type="button" className="nw-tdb-bascule" onClick={() => setTableau(!tableau)}>
            {tableau ? "Voir le graphique" : "Voir en tableau"}
          </button>
        </div>
      </div>

      {tableau ? (
        <table className="nw-table" style={{ marginTop: 8 }}>
          <thead>
            <tr>
              <th>Mois</th>
              <th style={{ textAlign: "right" }}>Facturé TTC</th>
              <th style={{ textAlign: "right" }}>Encaissé TTC</th>
            </tr>
          </thead>
          <tbody>
            {donnees.map((d) => (
              <tr key={d.mois}>
                <td style={{ textTransform: "capitalize" }}>{moisLong(d.mois)}</td>
                <td style={{ textAlign: "right" }}>{euros(d.facture)}</td>
                <td style={{ textAlign: "right" }}>{euros(d.encaisse)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="nw-tdb-graph" onMouseLeave={() => setActif(null)}>
          <div className="nw-tdb-axe" aria-hidden="true">
            {[1, 0.5, 0].map((f) => (
              <div key={f} className="nw-tdb-graduation" style={{ bottom: `${f * 100}%` }}>
                <span>{eurosCourt(haut * f)}</span>
              </div>
            ))}
          </div>
          <div className="nw-tdb-barres">
            {donnees.map((d, i) => (
              <div
                key={d.mois}
                className={`nw-tdb-groupe${actif === i ? " actif" : ""}`}
                tabIndex={0}
                aria-label={`${moisLong(d.mois)} : facturé ${euros(d.facture)}, encaissé ${euros(d.encaisse)}`}
                onMouseEnter={() => setActif(i)}
                onFocus={() => setActif(i)}
                onBlur={() => setActif(null)}
              >
                <div className="nw-tdb-paire">
                  <div className="nw-tdb-barre s1" style={{ height: `${(d.facture / haut) * 100}%` }} />
                  <div className="nw-tdb-barre s2" style={{ height: `${(d.encaisse / haut) * 100}%` }} />
                </div>
                <div className="nw-tdb-mois">{moisCourt(d.mois)}</div>
                {actif === i && (
                  <div className={`nw-tdb-bulle${i >= donnees.length - 2 ? " gauche" : ""}`} role="status">
                    <strong>{moisLong(d.mois)}</strong>
                    <span><i style={{ background: "var(--nw-serie-1)" }} />Facturé <b>{euros(d.facture)}</b></span>
                    <span><i style={{ background: "var(--nw-serie-2)" }} />Encaissé <b>{euros(d.encaisse)}</b></span>
                  </div>
                )}
              </div>
            ))}
          </div>
          {vide && <div className="nw-tdb-vide">Vos factures émises apparaîtront ici.</div>}
        </div>
      )}
    </div>
  );
}

// Ce que Camille (facturation électronique) a repéré dans les factures
function alertesCamille(r) {
  const a = [];
  if (r.enRetard.nombre)
    a.push({
      ton: "orange",
      texte: `${r.enRetard.nombre} facture${r.enRetard.nombre > 1 ? "s" : ""} en retard de paiement (${euros(r.enRetard.montant)})`,
      href: "/factures",
      action: "Relancer",
    });
  if (r.aEnvoyer)
    a.push({
      texte: `${r.aEnvoyer} facture${r.aEnvoyer > 1 ? "s" : ""} émise${r.aEnvoyer > 1 ? "s" : ""} à envoyer via la plateforme agréée`,
      href: "/factures",
      action: "Envoyer",
    });
  if (r.brouillons)
    a.push({
      texte: `${r.brouillons} brouillon${r.brouillons > 1 ? "s" : ""} à vérifier et émettre`,
      href: "/factures",
      action: "Voir",
    });
  if (r.aPayer.nombre)
    a.push({
      texte: `${r.aPayer.nombre} facture${r.aPayer.nombre > 1 ? "s" : ""} fournisseur à traiter (${euros(r.aPayer.montant)})`,
      href: "/factures",
      action: "Traiter",
    });
  return a;
}

export default function EspacePage() {
  const session = useSession();
  const [resume, setResume] = useState(null);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    api("invoices/summary")
      .then(setResume)
      .catch((e) => setErreur(e.message));
  }, []);

  const org = session?.organization;
  const fiche = org?.seller || {};
  const ficheIncomplete = org && (!org.logo || !fiche.address?.line1);
  const alertes = resume ? alertesCamille(resume) : [];
  const prenom = session?.user?.name?.split(" ")[0];
  const abo = org?.subscription;

  return (
    <main>
      <Container>
        <div className="nw-tdb-entete">
          <div>
            <Kicker>Tableau de bord</Kicker>
            <h1 className="nw-h1" style={{ margin: "4px 0 2px" }}>
              {prenom ? `Bonjour ${prenom}` : "Bonjour"}
            </h1>
            {org && (
              <div className="nw-tdb-sous">
                <span translate="no">{org.name}</span> · {org.siren ? `SIREN ${org.siren}` : org.registrationNumber}
              </div>
            )}
          </div>
          <div className="nw-actions">
            <Link href="/factures/nouvelle" className="nw-btn nw-btn-primaire">
              + Nouvelle facture
            </Link>
            <button type="button" className="nw-btn" onClick={deconnecter}>
              Se déconnecter
            </button>
          </div>
        </div>

        {abo && !abo.active && (
          <Link href="/abonnements" className="nw-tdb-abo">
            <span>
              <strong>{abo.status === "canceled" ? "Votre abonnement est terminé" : "Activez votre abonnement NUMEWEB"}</strong>
              <span>Essentiel dès 24 € HT/mois ou Pro avec les 22 collaborateurs IA. Paiement sécurisé par Stripe.</span>
            </span>
            <em>Voir les offres →</em>
          </Link>
        )}
        {abo?.status === "past_due" && (
          <Link href="/compte#abonnement" className="nw-tdb-abo alerte">
            <span>
              <strong>Le dernier paiement de votre abonnement n’est pas passé</strong>
              <span>Mettez à jour votre moyen de paiement pour garder l’accès à NUMEWEB.</span>
            </span>
            <em>Régulariser →</em>
          </Link>
        )}

        {ficheIncomplete && (
          <Link href="/compte" className="nw-tdb-rappel">
            <span aria-hidden="true">🏢</span>
            <span>
              <strong>Complétez la fiche de votre entreprise</strong>
              {!org.logo && !fiche.address?.line1
                ? " : ajoutez votre logo et votre adresse, ils apparaîtront sur vos factures."
                : !org.logo
                  ? " : importez votre logo, il apparaîtra en haut de vos factures."
                  : " : ajoutez votre adresse, elle est obligatoire sur vos factures."}
            </span>
            <b aria-hidden="true">→</b>
          </Link>
        )}

        {erreur && <div className="nw-erreur">{erreur}</div>}

        <div className="nw-tdb-tuiles">
          <Tuile
            titre="Facturé ce mois (HT)"
            valeur={resume ? euros(resume.caMois) : "…"}
            detail={resume && `${euros(resume.caAnnee)} depuis janvier`}
          />
          <Tuile
            titre="À encaisser"
            valeur={resume ? euros(resume.aEncaisser.montant) : "…"}
            detail={resume && `${resume.aEncaisser.nombre} facture${resume.aEncaisser.nombre > 1 ? "s" : ""} en attente`}
            href="/factures"
          />
          <Tuile
            titre="En retard"
            valeur={resume ? euros(resume.enRetard.montant) : "…"}
            ton={resume?.enRetard.nombre ? "orange" : ""}
            detail={
              resume && (resume.enRetard.nombre ? `${resume.enRetard.nombre} facture${resume.enRetard.nombre > 1 ? "s" : ""} à relancer` : "Aucun retard 👍")
            }
            href="/factures"
          />
          <Tuile
            titre="Fournisseurs à payer"
            valeur={resume ? euros(resume.aPayer.montant) : "…"}
            detail={resume && `${resume.aPayer.nombre} facture${resume.aPayer.nombre > 1 ? "s" : ""} reçue${resume.aPayer.nombre > 1 ? "s" : ""}`}
            href="/factures"
          />
        </div>

        <div className="nw-tdb-grille">
          {resume ? <Graphique donnees={resume.parMois} /> : <div className="nw-tdb-carte nw-tdb-chargement">Chargement…</div>}

          <div className="nw-tdb-carte">
            <div className="nw-tdb-carte-tete">
              <div>
                <h2>Vos collaborateurs IA</h2>
                <div className="nw-tdb-sous">Ce qu’ils ont repéré pour vous</div>
              </div>
            </div>
            <div className="nw-tdb-collab">
              <Image src="/profiles/camille-photo-profil.png" alt="" width={44} height={66} />
              <div style={{ flex: 1 }}>
                <div className="nw-tdb-collab-nom">
                  Camille <span>Facturation électronique</span>
                </div>
                {resume && alertes.length === 0 && <div className="nw-tdb-ok">Tout est à jour : rien à signaler.</div>}
                {alertes.map((a) => (
                  <Link key={a.texte} href={a.href} className={`nw-tdb-alerte${a.ton ? ` ${a.ton}` : ""}`}>
                    <span>{a.texte}</span>
                    <b>{a.action} →</b>
                  </Link>
                ))}
              </div>
            </div>
            <div className="nw-tdb-collab">
              <Image src="/profiles/lucas-photo-profil.png" alt="" width={44} height={66} />
              <div style={{ flex: 1 }}>
                <div className="nw-tdb-collab-nom">
                  Lucas <span>Assistant Finance</span>
                </div>
                <Link href="/assistant-finance" className="nw-tdb-alerte">
                  <span>« Qui ne m’a pas encore payé ? » Posez vos questions sur vos chiffres.</span>
                  <b>Demander →</b>
                </Link>
              </div>
            </div>
            <Link href="/services" className="nw-tdb-lien">
              Découvrir les autres pôles de collaborateurs IA →
            </Link>
          </div>
        </div>

        <div className="nw-tdb-grille">
          <div className="nw-tdb-carte">
            <div className="nw-tdb-carte-tete">
              <h2>Dernières factures</h2>
              <Link href="/factures" className="nw-tdb-lien" style={{ margin: 0 }}>
                Toutes les factures →
              </Link>
            </div>
            {resume && resume.recentes.length === 0 && (
              <div className="nw-tdb-vide-liste">
                Aucune facture pour l’instant.{" "}
                <Link href="/factures/nouvelle" style={{ color: "#2563eb", fontWeight: 700 }}>
                  Créer votre première facture →
                </Link>
              </div>
            )}
            <div className="nw-tdb-liste">
              {resume?.recentes.map((f) => (
                <Link key={f.id} href={`/factures/${f.id}`} className="nw-tdb-ligne">
                  <span className="nw-tdb-ligne-num">{f.number || "Brouillon"}</span>
                  <span className="nw-tdb-ligne-qui">
                    <span translate="no">{f.direction === "incoming" ? f.seller?.name : f.buyer?.name}</span>
                    <small>{f.direction === "incoming" ? "Reçue" : "Émise"} · échéance {dateFr(f.dueDate)}</small>
                  </span>
                  <Badge f={f} />
                  <b>{euros(f.totalTtc)}</b>
                </Link>
              ))}
            </div>
          </div>

          <div className="nw-tdb-carte">
            <div className="nw-tdb-carte-tete">
              <h2>Raccourcis</h2>
            </div>
            <div className="nw-tdb-raccourcis">
              {[
                ["✍️", "Nouvelle facture", "/factures/nouvelle"],
                ["📤", "E-reporting", "/factures/e-reporting"],
                ["🌐", "Créer votre site IA", "/interface/site-web"],
                ["👤", "Mon compte et logo", "/compte"],
              ].map(([icone, label, href]) => (
                <Link key={href} href={href} className="nw-tdb-raccourci">
                  <span aria-hidden="true">{icone}</span>
                  {label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </Container>
    </main>
  );
}
