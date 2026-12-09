import { auth, http } from "../lib/http";
import type { CorpsRecette, PageRecipes, RecipeDetail, TypeDePlat } from "../types/RecipeType";

/* Le module d'API des recettes : une fonction par route du serveur (/api/recipes), typée, sans
   aucune logique. */

export interface FiltresRecettes {
  page?: number;
  limit?: number;
  search?: string;
  // Un ou plusieurs types : la recette est de l'un d'eux.
  dish_type?: TypeDePlat[];
  freezable?: boolean;
  // Préparation et cuisson réunies, au plus.
  max_minutes?: number;
}

const fiche = (id: string) => `/api/recipes/${encodeURIComponent(id)}`;

export const RecipesAPI = {
  async getAll(token: string, params: FiltresRecettes = {}): Promise<PageRecipes> {
    const query = new URLSearchParams();
    // Un paramètre absent n'est pas envoyé vide : le schéma du serveur le refuserait.
    for (const [nom, valeur] of Object.entries(params)) {
      if (Array.isArray(valeur)) for (const element of valeur) query.append(nom, element);
      else if (valeur !== undefined && valeur !== "") query.set(nom, String(valeur));
    }
    const requete = query.toString();
    return http(`/api/recipes${requete ? `?${requete}` : ""}`, { headers: auth(token) });
  },

  async getById(token: string, id: string): Promise<RecipeDetail> {
    return http(fiche(id), { headers: auth(token) });
  },

  async create(token: string, body: CorpsRecette): Promise<RecipeDetail> {
    return http("/api/recipes", { method: "POST", headers: auth(token), body });
  },

  async update(token: string, id: string, body: CorpsRecette): Promise<RecipeDetail> {
    return http(fiche(id), { method: "PATCH", headers: auth(token), body });
  },
};
