import PageLegale, { Mention } from "../../components/legal/PageLegale";
import { EDITEUR, SOUS_TRAITANTS } from "../../lib/legal";

export const metadata = {
  title: "Politique de confidentialité et cookies · NUMEWEB",
  description: "Données personnelles traitées par NUMEWEB, finalités, durées de conservation, droits et cookies.",
};

const TRAITEMENTS = [
  {
    finalite: "Créer et gérer votre compte, vous connecter, gérer les membres de l’entreprise",
    donnees: "Nom, adresse e-mail, mot de passe (enregistré sous forme protégée, jamais en clair), rôle, entreprise",
    base: "Exécution du contrat (art. 6.1.b RGPD)",
    duree: "Pendant la vie du compte ; supprimées à sa suppression",
  },
  {
    finalite: "Fournir le service : collaborateurs IA, factures, espace client",
    donnees: "Contenus et documents que vous saisissez, échanges avec les collaborateurs IA",
    base: "Exécution du contrat (art. 6.1.b RGPD)",
    duree: "Pendant la vie du compte ; supprimées à sa suppression",
  },
  {
    finalite: "Gérer l’abonnement, le paiement et la facturation",
    donnees: "Entreprise, adresse de facturation, n° de TVA, historique des paiements (les numéros de carte sont traités par Stripe, jamais par NUMEWEB)",
    base: "Exécution du contrat et obligation légale (art. 6.1.b et 6.1.c RGPD)",
    duree: "Factures et pièces comptables : 10 ans (Code de commerce, art. L123-22)",
  },
  {
    finalite: "Envoyer les e-mails du service (invitations, réinitialisation du mot de passe, informations sur le contrat)",
    donnees: "Nom, adresse e-mail",
    base: "Exécution du contrat (art. 6.1.b RGPD)",
    duree: "Lien de réinitialisation : 1 heure ; invitation : jusqu’à son expiration",
  },
  {
    finalite: "Sécuriser la Plateforme, prévenir les abus et la fraude",
    donnees: "Adresse IP, date et heure des connexions, journaux techniques",
    base: "Intérêt légitime à protéger le service (art. 6.1.f RGPD) et obligation légale",
    duree: "12 mois",
  },
  {
    finalite: "Afficher le site dans votre langue",
    donnees: "Langue du navigateur ou langue choisie ; textes du site envoyés au service de traduction (pas vos données personnelles)",
    base: "Intérêt légitime à rendre le site compréhensible (art. 6.1.f RGPD)",
    duree: "Choix de langue : dans votre navigateur, jusqu’à ce que vous l’effaciez",
  },
  {
    finalite: "Répondre à vos demandes (contact, exercice de vos droits)",
    donnees: "Nom, adresse e-mail, contenu de la demande",
    base: "Intérêt légitime (art. 6.1.f RGPD) ou obligation légale",
    duree: "3 ans après le dernier échange ; justificatifs d’exercice des droits : 5 ans",
  },
];

export default function Confidentialite() {
  const e = EDITEUR;
  const contact = <a href={`mailto:${e.email}`}>{e.email}</a>;
  return (
    <PageLegale
      titre="Politique de confidentialité"
      intro="Cette politique explique quelles données personnelles NUMEWEB traite, pourquoi, combien de temps, avec qui, et comment exercer vos droits, conformément au règlement (UE) 2016/679 (RGPD) et à la loi Informatique et Libertés."
    >
      <h2>1. Responsable du traitement</h2>
      <p>
        <Mention v={e.raisonSociale} />, <Mention v={e.adresse} /> (« NUMEWEB »), pour les données des visiteurs du
        site et des utilisateurs de la Plateforme. Contact pour toute question sur vos données : {contact}.
      </p>
      <p>
        Lorsqu’une entreprise cliente confie à NUMEWEB les données de ses propres clients ou contacts (par exemple
        sur ses factures), c’est elle qui est responsable de ces traitements ; NUMEWEB agit alors comme
        sous-traitant, dans les conditions de l’article 11 des <a href="/conditions-generales">conditions
        générales</a>.
      </p>

      <h2>2. Données traitées, finalités, bases légales et durées</h2>
      <div className="nw-legal-tableau">
        <table>
          <thead>
            <tr>
              <th>Pourquoi</th>
              <th>Quelles données</th>
              <th>Base légale</th>
              <th>Combien de temps</th>
            </tr>
          </thead>
          <tbody>
            {TRAITEMENTS.map((t) => (
              <tr key={t.finalite}>
                <td>{t.finalite}</td>
                <td>{t.donnees}</td>
                <td>{t.base}</td>
                <td>{t.duree}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Les champs obligatoires sont signalés dans les formulaires : sans eux, le compte ne peut pas être créé ou
        le service ne peut pas être fourni. NUMEWEB ne vend pas vos données, ne fait pas de publicité ciblée et ne
        prend aucune décision produisant des effets juridiques à votre égard sur le seul fondement d’un traitement
        automatisé.
      </p>

      <h2>3. Intelligence artificielle</h2>
      <p>
        Les messages et documents que vous adressez aux collaborateurs IA sont transmis à notre fournisseur
        d’intelligence artificielle (OpenAI) pour produire les réponses. Selon ses conditions applicables à son
        interface de programmation, ces données ne sont pas utilisées pour entraîner ses modèles et sont
        conservées au plus 30 jours pour la détection des abus, sauf obligation légale. N’y transmettez pas de
        données sensibles (santé, opinions, données bancaires complètes…) sans nécessité.
      </p>

      <h2>4. Destinataires et sous-traitants</h2>
      <p>
        Vos données sont accessibles aux seules personnes habilitées de NUMEWEB et, pour les données de votre
        entreprise, aux membres de son compte. Elles sont aussi traitées par les prestataires suivants, qui
        agissent sur instruction de NUMEWEB et sont tenus contractuellement à la sécurité et à la
        confidentialité :
      </p>
      <div className="nw-legal-tableau">
        <table>
          <thead>
            <tr>
              <th>Prestataire</th>
              <th>Rôle</th>
              <th>Lieu de traitement</th>
            </tr>
          </thead>
          <tbody>
            {SOUS_TRAITANTS.map((s) => (
              <tr key={s.nom}>
                <td translate="no">{s.nom}</td>
                <td>{s.objet}</td>
                <td>{s.pays}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Les données peuvent aussi être communiquées aux autorités qui en font la demande dans le cadre de la loi.
      </p>

      <h2>5. Transferts hors de l’Union européenne</h2>
      <p>
        Certains prestataires sont établis aux États-Unis ou à Singapour. Ces transferts sont encadrés par la
        décision d’adéquation de la Commission européenne relative au cadre de protection des données UE–États-Unis
        (« Data Privacy Framework ») pour les entreprises certifiées, ou par les clauses contractuelles types
        adoptées par la Commission européenne, complétées si nécessaire de mesures de sécurité supplémentaires. Vous
        pouvez en obtenir une copie en écrivant à {contact}.
      </p>

      <h2>6. Sécurité</h2>
      <p>
        Les échanges sont chiffrés (HTTPS). Les mots de passe sont enregistrés sous une forme irréversible
        (algorithme scrypt). Les sessions sont protégées par un cookie inaccessible aux scripts. L’accès aux
        données est limité aux membres du compte de l’entreprise et aux personnes habilitées de NUMEWEB. En cas de
        violation de données présentant un risque pour vos droits, NUMEWEB prévient la CNIL dans les 72 heures et,
        si le risque est élevé, les personnes concernées.
      </p>

      <h2>7. Vos droits</h2>
      <p>
        Vous disposez d’un droit d’accès, de rectification, d’effacement, de limitation, de portabilité et
        d’opposition (pour les traitements fondés sur l’intérêt légitime), ainsi que du droit de définir des
        directives sur le sort de vos données après votre décès. Vous pouvez modifier vos informations et
        supprimer votre compte depuis « Mon compte », ou écrire à {contact}. Une réponse vous est apportée dans un
        délai d’un mois ; une preuve d’identité peut être demandée en cas de doute raisonnable.
      </p>
      <p>
        Si vous estimez que vos droits ne sont pas respectés, vous pouvez adresser une réclamation à la Commission
        nationale de l’informatique et des libertés (CNIL), 3 place de Fontenoy, TSA 80715, 75334 Paris Cedex 07,{" "}
        <a href="https://www.cnil.fr" rel="noopener noreferrer" target="_blank">www.cnil.fr</a>, ou à l’autorité de
        protection des données de votre pays de résidence.
      </p>

      <h2 id="cookies">8. Cookies et stockage dans votre navigateur</h2>
      <p>
        NUMEWEB n’utilise ni cookie publicitaire, ni outil de mesure d’audience, ni réseau social intégré. Seuls
        sont utilisés des traceurs strictement nécessaires au service que vous demandez, qui ne requièrent pas de
        consentement (article 82 de la loi Informatique et Libertés et lignes directrices de la CNIL) :
      </p>
      <div className="nw-legal-tableau">
        <table>
          <thead>
            <tr>
              <th>Nom</th>
              <th>Rôle</th>
              <th>Durée</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td translate="no">Cookie de session</td>
              <td>Vous garder connecté à votre compte en toute sécurité (cookie HttpOnly, envoyé uniquement à NUMEWEB)</td>
              <td>Jusqu’à la déconnexion, et au plus la durée de la session</td>
            </tr>
            <tr>
              <td>Choix de la langue (stockage local)</td>
              <td>Mémoriser la langue que vous avez choisie</td>
              <td>Jusqu’à ce que vous l’effaciez</td>
            </tr>
            <tr>
              <td>Traductions (stockage local)</td>
              <td>Garder les textes du site déjà traduits pour afficher les pages plus vite</td>
              <td>Jusqu’à ce que vous l’effaciez</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Lors du paiement d’un abonnement, la page de paiement de Stripe dépose ses propres cookies, nécessaires à la
        sécurité du paiement et à la lutte contre la fraude. Vous pouvez supprimer cookies et stockage local depuis
        les réglages de votre navigateur ; la connexion à votre compte ne fonctionnera alors plus jusqu’à la
        prochaine connexion. Si NUMEWEB ajoutait un jour des traceurs non nécessaires, votre consentement serait
        demandé au préalable.
      </p>

      <h2>9. Modifications</h2>
      <p>
        Cette politique peut évoluer. La date de la version en vigueur figure en haut de la page ; en cas de
        changement important, les utilisateurs sont prévenus par e-mail ou dans leur espace.
      </p>
    </PageLegale>
  );
}
