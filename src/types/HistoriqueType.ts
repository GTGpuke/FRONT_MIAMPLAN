// Historique des actions subies par une fiche. Ce que le serveur rend, tel quel.

// Les entités suivies par le serveur (models/EntityHistory.ts du back) : à tenir alignées.
export type EntiteSuivie = "article";

export type ActionHistorique = "created" | "updated" | "deleted";

// « systeme » n'est pas un repli : c'est ce qui n'est rattaché à aucune requête authentifiée,
// un import, une tâche de fond. Personne n'a cliqué, et la fiche doit le dire.
export type AuteurHistorique = "admin" | "systeme";

/* Un champ qui a bougé. Les DEUX valeurs à null ont un sens précis : le champ est un SECRET,
   il a changé, et son contenu est volontairement retenu (mot de passe). Ce n'est donc pas
   « rien n'a changé », c'est « on ne vous dira pas quoi ». */
export interface ChangementChamp {
  avant: unknown;
  apres: unknown;
}

export interface EntreeHistorique {
  id: number;
  action: ActionHistorique;
  changes: Record<string, ChangementChamp> | null;
  author_type: AuteurHistorique;
  // Nom de l'auteur, lu dans son compte par le serveur à chaque lecture ; null pour le système.
  author_label: string | null;
  /* Présent quand l'entrée appartient à un geste tenu en plusieurs requêtes. L'écran replie en
     une les entrées d'un même geste. */
  operation_id: string | null;
  occurred_at: string;
}

export interface PageHistorique {
  entries: EntreeHistorique[];
  // Vrai s'il reste des entrées à demander dans le sens du tri.
  has_more: boolean;
  /* Nombre d'entrées correspondant aux FILTRES, toutes pages confondues. Sans lui, l'écran ne
     pourrait pas annoncer « 7 événements » : il ne connaîtrait que sa page. */
  total: number;
}
