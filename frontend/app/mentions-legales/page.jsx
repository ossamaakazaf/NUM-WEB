import PageLegale, { Mention } from "../../components/legal/PageLegale";
import { EDITEUR, HEBERGEURS } from "../../lib/legal";

export const metadata = {
  title: "Mentions légales · NUMEWEB",
  description: "Éditeur, directeur de la publication et hébergeurs du site NUMEWEB.",
};

export default function MentionsLegales() {
  const e = EDITEUR;
  return (
    <PageLegale titre="Mentions légales" intro="Informations prévues par l’article 6 III de la loi n° 2004-575 du 21 juin 2004 pour la confiance dans l’économie numérique.">
      <h2>Éditeur du site</h2>
      <dl className="nw-legal-fiche">
        <dt>Raison sociale</dt>
        <dd><Mention v={e.raisonSociale} /></dd>
        <dt>Forme juridique</dt>
        <dd><Mention v={e.formeJuridique} /></dd>
        <dt>Capital social</dt>
        <dd><Mention v={e.capital} /></dd>
        <dt>Siège social</dt>
        <dd><Mention v={e.adresse} /></dd>
        <dt>SIREN</dt>
        <dd><Mention v={e.siren} /></dd>
        <dt>Immatriculation</dt>
        <dd><Mention v={e.rcs} /></dd>
        <dt>N° de TVA intracommunautaire</dt>
        <dd><Mention v={e.tva} /></dd>
        <dt>Directeur de la publication</dt>
        <dd><Mention v={e.directeurPublication} /></dd>
        <dt>Contact</dt>
        <dd>
          <a href={`mailto:${e.email}`}>{e.email}</a> · <Mention v={e.telephone} />
        </dd>
      </dl>

      <h2>Hébergement</h2>
      {HEBERGEURS.map((h) => (
        <p key={h.nom}>
          <strong translate="no">{h.nom}</strong> — {h.role}
          <br />
          {h.adresse} · <a href={h.site} rel="noopener noreferrer" target="_blank">{h.site.replace("https://", "")}</a>
        </p>
      ))}

      <h2>Propriété intellectuelle</h2>
      <p>
        La marque NUMEWEB, le logo, les textes, les visuels et le code du site sont la propriété de l’éditeur, sauf
        mention contraire. Toute reproduction ou représentation, totale ou partielle, sans autorisation écrite est
        interdite (Code de la propriété intellectuelle, art. L122-4). Les noms et logos des services tiers cités
        (par exemple Gmail ou Stripe) appartiennent à leurs titulaires et ne sont utilisés que pour désigner ces
        services.
      </p>

      <h2>Intelligence artificielle</h2>
      <p>
        Les « collaborateurs IA » de NUMEWEB sont des assistants fondés sur des systèmes d’intelligence
        artificielle. Les personnes qui échangent avec eux interagissent avec une machine, et non avec un être
        humain. Les contenus qu’ils produisent sont générés automatiquement et doivent être relus avant usage.
      </p>

      <h2>Données personnelles</h2>
      <p>
        Le traitement des données personnelles est décrit dans la <a href="/confidentialite">politique de
        confidentialité</a>. Pour exercer vos droits, écrivez à <a href={`mailto:${e.email}`}>{e.email}</a>.
      </p>

      <h2>Signalement d’un contenu</h2>
      <p>
        Pour signaler un contenu illicite présent sur le site, écrivez à <a href={`mailto:${e.email}`}>{e.email}</a>{" "}
        en précisant l’adresse de la page, le contenu en cause et les raisons du signalement.
      </p>
    </PageLegale>
  );
}
