import { auth, http } from "../lib/http";
import type { EntiteSuivie, PageHistorique } from "../types/HistoriqueType";

/* Lecture seule, et c'est tout ce qu'il y a. La table d'historique est en AJOUT SEUL côté
   serveur : aucune route ne permet d'y toucher, donc aucun appel ici non plus. Une trace qu'on
   peut retoucher ne prouve rien. */
export const HistoriqueAPI = {
  /* Une page d'historique, filtrée et triée PAR LE SERVEUR : filtrer la page déjà reçue aurait
     affiché « aucun résultat » alors que la réponse se trouvait dans la suivante.
     `cursor` est l'identifiant de la dernière entrée reçue, et non un décalage : la table
     grossit par la tête, et un décalage ferait sauter ou répéter des lignes en feuilletant. */
  async get(
    token: string,
    entite: EntiteSuivie,
    id: string,
    options: {
      limit?: number;
      cursor?: number;
      action?: string;
      author?: string;
      search?: string;
      order?: "newest" | "oldest";
    } = {}
  ): Promise<PageHistorique> {
    const parametres = new URLSearchParams();
    /* Les paramètres absents ne sont pas envoyés VIDES : une chaîne vide serait un filtre sur
       rien, que le schéma refuserait, là où l'absence veut dire « tout ». */
    for (const [nom, valeur] of Object.entries(options)) {
      if (valeur !== undefined && valeur !== "") parametres.set(nom, String(valeur));
    }
    const requete = parametres.toString();
    return http(
      `/api/history/${entite}/${encodeURIComponent(id)}${requete ? `?${requete}` : ""}`,
      { headers: auth(token) }
    );
  },
};
