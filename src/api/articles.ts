import { auth, http } from "../lib/http";
import type { Article, CorpsArticle, PageArticles } from "../types/ArticleType";

/* Un module d'API par ressource : une fonction par route du serveur, typée, sans aucune logique.
   Il ne connaît ni l'état de l'écran ni les messages : les hooks et les vues s'en chargent. */
export const ArticlesAPI = {
  async getAll(
    token: string,
    params: { page?: number; limit?: number; search?: string } = {}
  ): Promise<PageArticles> {
    const query = new URLSearchParams();
    // Un paramètre absent n'est pas envoyé vide : le schéma du serveur le refuserait.
    for (const [nom, valeur] of Object.entries(params)) {
      if (valeur !== undefined && valeur !== "") query.set(nom, String(valeur));
    }
    const requete = query.toString();
    return http(`/api/articles${requete ? `?${requete}` : ""}`, { headers: auth(token) });
  },

  async getById(token: string, id: string): Promise<Article> {
    return http(`/api/articles/${encodeURIComponent(id)}`, { headers: auth(token) });
  },

  async create(token: string, body: CorpsArticle): Promise<Article> {
    return http("/api/articles", { method: "POST", headers: auth(token), body });
  },

  async update(token: string, id: string, body: Partial<CorpsArticle>): Promise<Article> {
    return http(`/api/articles/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: auth(token),
      body,
    });
  },

  async remove(token: string, id: string): Promise<null> {
    return http(`/api/articles/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: auth(token),
    });
  },
};
