// Un article, tel que le serveur le rend.
export interface Article {
  id: string;
  // Référence métier, unique : c'est elle que l'on cite, jamais l'identifiant.
  reference: string;
  name: string;
  price: number | null;
  comment: string | null;
  is_active: boolean;
}

// Ce qu'une création ou une modification envoie au serveur.
export interface CorpsArticle {
  reference: string;
  name: string;
  price: number | null;
  comment: string | null;
  is_active: boolean;
}

// Une page de la liste : { data, total, page, limit }, la forme de toutes les listes paginées.
export interface PageArticles {
  data: Article[];
  total: number;
  page: number;
  limit: number;
}
