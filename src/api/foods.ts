import { auth, http } from "../lib/http";
import type {
  CorpsAliment,
  CorpsConversion,
  FoodConversion,
  FoodDetail,
  PageFoods,
  Regime,
  ValeursAliment,
} from "../types/FoodType";

/* Le module d'API des aliments : une fonction par route du serveur (/api/foods), typée, sans
   aucune logique. */

// Ce qu'une modification peut écrire. Un aliment Ciqual n'accepte que ses allergènes et son régime.
type CorpsModification = Partial<{ name: string } & ValeursAliment & Regime>;

const fiche = (id: string) => `/api/foods/${encodeURIComponent(id)}`;
const conversion = (id: string, conversionId: string) =>
  `${fiche(id)}/conversions/${encodeURIComponent(conversionId)}`;

export const FoodsAPI = {
  async getAll(
    token: string,
    params: { page?: number; limit?: number; search?: string } = {}
  ): Promise<PageFoods> {
    const query = new URLSearchParams();
    // Un paramètre absent n'est pas envoyé vide : le schéma du serveur le refuserait.
    for (const [nom, valeur] of Object.entries(params)) {
      if (valeur !== undefined && valeur !== "") query.set(nom, String(valeur));
    }
    const requete = query.toString();
    return http(`/api/foods${requete ? `?${requete}` : ""}`, { headers: auth(token) });
  },

  async getById(token: string, id: string): Promise<FoodDetail> {
    return http(fiche(id), { headers: auth(token) });
  },

  async create(token: string, body: CorpsAliment): Promise<FoodDetail> {
    return http("/api/foods", { method: "POST", headers: auth(token), body });
  },

  async update(token: string, id: string, body: CorpsModification): Promise<FoodDetail> {
    return http(fiche(id), { method: "PATCH", headers: auth(token), body });
  },

  async createConversion(token: string, id: string, body: CorpsConversion): Promise<FoodConversion> {
    return http(`${fiche(id)}/conversions`, { method: "POST", headers: auth(token), body });
  },

  async updateConversion(
    token: string,
    id: string,
    conversionId: string,
    body: { grams: number }
  ): Promise<FoodConversion> {
    return http(conversion(id, conversionId), { method: "PATCH", headers: auth(token), body });
  },

  async removeConversion(token: string, id: string, conversionId: string): Promise<null> {
    return http(conversion(id, conversionId), { method: "DELETE", headers: auth(token) });
  },
};
