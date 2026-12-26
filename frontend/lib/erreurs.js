// Messages d'erreur lisibles pour le visiteur : jamais de code ni de message
// technique. Ils sont traduits dans sa langue comme le reste du site.

export const MESSAGE_RESEAU =
  "Impossible de joindre NUMÉWEB : vérifiez votre connexion Internet puis réessayez.";

export function messageStatut(status) {
  if (status === 400) return "Certaines informations ne sont pas valides. Vérifiez le formulaire puis réessayez.";
  if (status === 401) return "Votre session a expiré. Reconnectez-vous pour continuer.";
  if (status === 403) return "Vous n’avez pas l’autorisation d’effectuer cette action.";
  if (status === 404) return "L’élément demandé est introuvable.";
  if (status === 409) return "Cette action n’est plus possible dans l’état actuel.";
  if (status === 413) return "Le contenu envoyé est trop volumineux.";
  if (status === 429) return "Trop de demandes en peu de temps. Patientez une minute puis réessayez.";
  if (status === 502 || status === 503 || status === 504)
    return "Le service NUMÉWEB est momentanément indisponible. Réessayez dans quelques instants.";
  return "Une erreur est survenue. Réessayez dans quelques instants ; si le problème continue, écrivez-nous à contact@numeweb.com.";
}

// Message à afficher pour une réponse en erreur de l'API
export const lireErreur = (data, status) =>
  data?.validation?.body?.message || data?.error || messageStatut(status);

// fetch qui transforme une panne réseau en message lisible
export async function requete(url, options) {
  try {
    return await fetch(url, options);
  } catch {
    throw new Error(MESSAGE_RESEAU);
  }
}
