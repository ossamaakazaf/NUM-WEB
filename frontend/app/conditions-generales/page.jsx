import PageLegale, { Mention } from "../../components/legal/PageLegale";
import { EDITEUR } from "../../lib/legal";

export const metadata = {
  title: "Conditions générales de vente et d’utilisation · NUMEWEB",
  description: "Conditions d’abonnement et d’utilisation de la plateforme NUMEWEB, réservée aux professionnels.",
};

export default function ConditionsGenerales() {
  const e = EDITEUR;
  const contact = <a href={`mailto:${e.email}`}>{e.email}</a>;
  return (
    <PageLegale
      titre="Conditions générales de vente et d’utilisation"
      intro="Les présentes conditions (les « Conditions ») régissent l’accès à la plateforme NUMEWEB et son abonnement. Elles s’appliquent à l’exclusion de tout autre document, notamment des conditions d’achat du Client."
    >
      <h2>1. Parties et définitions</h2>
      <p>
        Le service est édité par <Mention v={e.raisonSociale} />, <Mention v={e.formeJuridique} /> au capital de{" "}
        <Mention v={e.capital} />, dont le siège est situé <Mention v={e.adresse} />, immatriculée sous le numéro{" "}
        <Mention v={e.siren} /> (<Mention v={e.rcs} />) (« NUMEWEB »).
      </p>
      <p>
        Le « Client » est l’entreprise qui crée un compte. Les « Utilisateurs » sont les personnes que le Client
        autorise à utiliser son compte. La « Plateforme » désigne le site, l’application et l’ensemble des
        fonctions proposées, dont les assistants d’intelligence artificielle (les « collaborateurs IA ») et les
        outils de facturation.
      </p>

      <h2>2. Service réservé aux professionnels</h2>
      <p>
        La Plateforme est destinée exclusivement aux professionnels (entreprises, entrepreneurs individuels,
        associations, organismes publics) agissant pour les besoins de leur activité. En créant un compte, la
        personne qui s’inscrit déclare agir au nom et pour le compte d’un professionnel et être habilitée à
        l’engager. Les dispositions du Code de la consommation réservées aux consommateurs, notamment le droit de
        rétractation, ne s’appliquent pas.
      </p>

      <h2>3. Acceptation et modification des Conditions</h2>
      <p>
        Les Conditions sont acceptées lors de la création du compte, par une case à cocher. La date et la version
        acceptées sont enregistrées. NUMEWEB peut faire évoluer les Conditions ; le Client est informé par e-mail
        ou dans son espace au moins 30 jours avant l’entrée en vigueur d’une modification substantielle. S’il la
        refuse, il peut résilier son abonnement avant cette date, sans frais.
      </p>

      <h2>4. Compte et sécurité</h2>
      <p>
        Le Client fournit des informations exactes et à jour sur son entreprise. Chaque Utilisateur dispose
        d’identifiants personnels qu’il garde confidentiels. Le Client est responsable de l’usage fait de son
        compte et informe NUMEWEB sans délai de toute utilisation non autorisée.
      </p>

      <h2>5. Description du service</h2>
      <p>
        Les fonctions de chaque offre sont décrites sur la page <a href="/abonnements">Abonnements</a> à la date
        de la souscription. NUMEWEB peut faire évoluer la Plateforme, sans réduire de manière substantielle les
        fonctions essentielles de l’offre souscrite pendant la période en cours.
      </p>
      <p>
        Certaines fonctions dépendent du pays de l’entreprise. En particulier, la transmission des factures
        électroniques à l’administration fiscale française et la conformité à la réforme française de la
        facturation électronique ne concernent que les entreprises établies en France.
      </p>

      <h2>6. Collaborateurs IA</h2>
      <p>
        Les collaborateurs IA sont des systèmes d’intelligence artificielle : ils ne sont pas des personnes et
        leurs réponses sont générées automatiquement. Ils peuvent produire des contenus inexacts, incomplets ou
        inadaptés. Le Client relit et valide tout contenu avant de l’utiliser, de le publier ou de l’envoyer, et
        reste seul responsable de cet usage, notamment au regard des droits des tiers et de la réglementation de
        la publicité. Les informations données par les collaborateurs IA dans les domaines fiscal, comptable,
        juridique ou financier sont générales : elles ne constituent pas un conseil professionnel et ne
        remplacent pas l’avis d’un expert-comptable, d’un avocat ou d’un conseiller.
      </p>
      <p>
        Le Client s’interdit d’utiliser les collaborateurs IA pour produire des contenus illicites, trompeurs,
        diffamatoires ou portant atteinte aux droits d’autrui, ou pour faire croire qu’un contenu généré
        automatiquement a été rédigé par une personne lorsque la loi impose de le signaler.
      </p>

      <h2>7. Factures émises avec la Plateforme</h2>
      <p>
        La Plateforme aide le Client à établir ses factures avec les mentions requises. Le Client reste émetteur
        de ses factures et responsable de l’exactitude des informations saisies (identité des parties, taux et
        exonérations de TVA, montants), ainsi que du respect de ses obligations fiscales et de conservation. Il
        lui appartient d’exporter et de conserver ses factures pendant les durées légales applicables
        (en France, dix ans).
      </p>
      <p>
        Pour un client établi hors de France, la Plateforme propose le régime de TVA qui correspond le plus souvent
        à la situation (autoliquidation, livraison intracommunautaire, exportation, prestation hors du champ de la
        TVA française) et ajoute la mention légale correspondante. Ce choix reste celui du Client, qui vérifie qu’il
        convient à son opération, contrôle le numéro de TVA de son client, conserve les justificatifs requis et
        accomplit ses déclarations (déclaration européenne de services, déclaration d’échanges de biens).
      </p>

      <h2>8. Prix et paiement</h2>
      <p>
        Les prix sont indiqués hors taxes sur la page Abonnements. La TVA est appliquée selon les règles en
        vigueur dans le pays du Client : TVA française pour un Client établi en France ; autoliquidation par le
        Client lorsqu’il est établi dans un autre État de l’Union européenne et communique un numéro de TVA
        intracommunautaire valide ; hors du champ de la TVA française pour un Client établi hors de l’Union
        européenne, qui acquitte le cas échéant les taxes de son pays. Le Client garantit l’exactitude du pays et
        du numéro de TVA déclarés.
      </p>
      <p>
        L’abonnement est payable d’avance, par carte bancaire ou par un autre moyen proposé par le prestataire
        de paiement Stripe. Une facture est émise à chaque échéance et reste disponible dans l’espace du Client.
        En cas de retard de paiement, des pénalités sont dues au taux de trois fois le taux d’intérêt légal, ainsi
        qu’une indemnité forfaitaire pour frais de recouvrement de 40 € (Code de commerce, art. L441-10). Aucun
        escompte n’est accordé pour paiement anticipé. Après relances restées sans effet, NUMEWEB peut suspendre
        l’accès au service jusqu’au paiement.
      </p>
      <p>
        NUMEWEB peut modifier ses prix ; le nouveau prix s’applique à la période suivante, après une information du
        Client au moins 30 jours à l’avance. Le Client qui le refuse peut résilier avant son entrée en vigueur.
      </p>

      <h2>9. Durée, renouvellement et résiliation</h2>
      <p>
        L’abonnement est conclu pour une période d’un mois ou d’un an, selon le choix du Client, et se renouvelle
        automatiquement pour une période identique. Le Client peut le résilier à tout moment depuis son espace
        (« Gérer mon abonnement ») : la résiliation prend effet à la fin de la période en cours, déjà payée, qui
        n’est pas remboursée, sauf manquement de NUMEWEB. Un changement d’offre en cours de période est calculé au
        prorata.
      </p>
      <p>
        En cas de manquement grave du Client aux Conditions (impayé persistant, usage illicite, atteinte à la
        sécurité), NUMEWEB peut suspendre ou résilier le compte après une mise en demeure restée sans effet
        pendant 15 jours, ou immédiatement en cas d’urgence ou d’obligation légale.
      </p>
      <p>
        À la fin de l’abonnement, le compte et les Données du Client restent accessibles, sans les fonctions
        payantes, jusqu’à ce que le Client supprime son compte depuis son espace (« Mon compte »). La suppression
        est définitive : le Client exporte au préalable ce qu’il doit conserver, notamment ses factures. Un
        compte sans abonnement et inutilisé depuis trois ans peut être supprimé par NUMEWEB, après en avoir
        averti le Client par e-mail 30 jours à l’avance. Les données que NUMEWEB doit conserver en vertu de la loi
        (notamment ses propres factures d’abonnement) sont gardées pendant la durée légale.
      </p>

      <h2>10. Disponibilité et assistance</h2>
      <p>
        NUMEWEB met en œuvre les moyens raisonnables pour que la Plateforme soit accessible en continu, sans
        garantie d’absence d’interruption. Des interruptions peuvent survenir pour maintenance, mise à jour ou en
        cas de défaillance d’un prestataire. L’assistance est assurée par e-mail à {contact}, les jours ouvrés.
      </p>

      <h2>11. Données du Client et protection des données personnelles</h2>
      <p>
        Le Client reste propriétaire des données et contenus qu’il saisit ou importe (les « Données du Client »).
        Il accorde à NUMEWEB le droit de les héberger et de les traiter dans la seule mesure nécessaire au
        fonctionnement du service. Les contenus produits par les collaborateurs IA pour le Client lui
        appartiennent, sous réserve des droits des tiers.
      </p>
      <p>
        Pour les données personnelles que le Client confie à la Plateforme (par exemple les coordonnées de ses
        propres clients ou contacts), le Client est responsable du traitement et NUMEWEB agit comme sous-traitant
        au sens de l’article 28 du règlement (UE) 2016/679 (RGPD). À ce titre, NUMEWEB :
      </p>
      <ul>
        <li>ne traite ces données que sur instruction du Client et pour fournir le service ;</li>
        <li>veille à ce que les personnes autorisées à les traiter soient tenues à la confidentialité ;</li>
        <li>met en œuvre des mesures de sécurité appropriées (chiffrement des échanges, mots de passe protégés,
          contrôle des accès) ;</li>
        <li>fait appel aux sous-traitants ultérieurs listés dans la <a href="/confidentialite">politique de
          confidentialité</a>, tenus aux mêmes obligations, et informe le Client de tout changement, qu’il peut
          refuser en résiliant ;</li>
        <li>encadre tout transfert hors de l’Union européenne par des garanties appropriées (décision
          d’adéquation ou clauses contractuelles types de la Commission européenne) ;</li>
        <li>aide le Client à répondre aux demandes d’exercice des droits et à remplir ses obligations de sécurité
          et d’analyse d’impact ;</li>
        <li>notifie au Client toute violation de données dans les meilleurs délais, et au plus tard 48 heures
          après en avoir eu connaissance ;</li>
        <li>supprime ou restitue les données à la fin du contrat, comme prévu à l’article 9 ;</li>
        <li>met à disposition les informations nécessaires pour démontrer le respect de ces obligations.</li>
      </ul>
      <p>
        Le traitement des données des Utilisateurs par NUMEWEB pour son propre compte est décrit dans la
        politique de confidentialité.
      </p>

      <h2>12. Confidentialité</h2>
      <p>
        Chaque partie garde confidentielles les informations non publiques de l’autre dont elle a connaissance
        dans le cadre du contrat, pendant sa durée et cinq ans après sa fin.
      </p>

      <h2>13. Propriété intellectuelle</h2>
      <p>
        NUMEWEB reste titulaire de la Plateforme, de sa marque et de son code. Le Client dispose d’un droit
        d’utilisation personnel, non exclusif et non transférable, pour la durée de l’abonnement. Il s’interdit de
        copier, revendre, décompiler la Plateforme ou d’en extraire le contenu de manière automatisée.
      </p>

      <h2>14. Responsabilité</h2>
      <p>
        NUMEWEB est tenue d’une obligation de moyens. Elle n’est pas responsable des dommages indirects (perte de
        chiffre d’affaires, de clientèle ou de données non sauvegardées par le Client), ni de l’usage que le
        Client fait des contenus générés, ni des conséquences d’informations inexactes saisies par le Client. Sauf
        faute lourde ou intentionnelle, ou dommage corporel, la responsabilité totale de NUMEWEB est limitée aux
        sommes payées par le Client au titre des douze mois précédant le fait générateur.
      </p>

      <h2>15. Force majeure</h2>
      <p>
        Aucune partie n’est responsable d’un manquement dû à un cas de force majeure au sens de l’article 1218 du
        Code civil. Si l’empêchement dure plus de 30 jours, chaque partie peut résilier le contrat par écrit.
      </p>

      <h2>16. Références</h2>
      <p>
        Sauf refus écrit du Client, NUMEWEB peut citer son nom et son logo comme référence commerciale.
      </p>

      <h2>17. Droit applicable et litiges</h2>
      <p>
        Les Conditions sont soumises au droit français. La Convention de Vienne sur la vente internationale de
        marchandises ne s’applique pas. En cas de difficulté, les parties recherchent d’abord une solution amiable
        ({contact}). À défaut, tout litige est porté devant les tribunaux compétents du ressort du siège de
        NUMEWEB, y compris en cas de pluralité de défendeurs ou d’appel en garantie.
      </p>
    </PageLegale>
  );
}
