// Page des offres. Les paramètres de l'adresse (offre choisie avant l'inscription,
// paiement annulé) sont lus ici pour afficher tout de suite la bonne période.
import Offres from "./Offres";

export const metadata = {
  title: "Abonnements | NUMEWEB",
  description:
    "Offres NUMEWEB : collaborateurs IA et facturation électronique. Essentiel, Pro ou Premium.",
};

export default async function AbonnementsPage({ searchParams }) {
  const q = await searchParams;
  const plan = q?.offre;
  const demande =
    plan === "essentiel" || plan === "pro"
      ? { plan, periode: q.periode === "annuel" ? "annuel" : "mensuel", annule: q.annule === "1" }
      : null;
  return <Offres demande={demande} />;
}
