import type { Admin } from "../../src/types/AdminType";
import type { Article, PageArticles } from "../../src/types/ArticleType";
import type { Food, FoodConversion, FoodDetail, PageFoods } from "../../src/types/FoodType";
import type { EntreeHistorique, PageHistorique } from "../../src/types/HistoriqueType";

/* Gabarits de données des tests d'intégration : les noms de champs sont ceux des SCHÉMAS DE
   RÉPONSE du serveur (types/*.ts côté front), jamais des noms inventés, et les identifiants sont
   de vrais UUID, comme en base (le serveur refuse par son schéma un identifiant qui n'en est pas
   un). Chaque fabrique accepte une surcharge partielle pour ne décrire dans le test que ce qu'il
   éprouve. */

export const ID_ARTICLE = "3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b";
export const ID_AUTRE_ARTICLE = "b4c1d2e3-6f70-4a81-8b92-0d1e2f3a4b5c";
export const ID_ADMIN = "9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d";
export const ID_ALIMENT = "3b2f6c1e-8d4a-4f1b-9c2e-5a6b7c8d9e0f";
export const ID_AUTRE_ALIMENT = "5e4d3c2b-1a0f-4e9d-8c7b-6a5f4e3d2c1b";
export const ID_CONVERSION = "6d5c4b3a-2f1e-4d0c-8b9a-7f6e5d4c3b2a";
export const ID_AUTRE_CONVERSION = "8f7e6d5c-4b3a-4c2d-9e1f-0a9b8c7d6e5f";

// L'article de référence.
export function unArticle(surcharge: Partial<Article> = {}): Article {
  return {
    id: ID_ARTICLE,
    reference: "REF-001",
    name: "Stylo bille bleu",
    price: 1.5,
    comment: null,
    is_active: true,
    ...surcharge,
  };
}

// Une page de la liste des articles : { data, total, page, limit }, la forme des listes paginées.
export function unePageDArticles(
  articles: Article[] = [unArticle()],
  surcharge: Partial<Omit<PageArticles, "data">> = {}
): PageArticles {
  return { data: articles, total: articles.length, page: 1, limit: 10, ...surcharge };
}

// Un aliment de la table Ciqual, tel que la liste le rend : allergènes proposés, à vérifier.
export function unAliment(surcharge: Partial<Food> = {}): Food {
  return {
    id: ID_ALIMENT,
    name: "Abricot, cru",
    source: "ciqual",
    source_code: "13000",
    source_version: "2025-11-03",
    kcal_100g: 42.2,
    protein_100g: 0.81,
    carbs_100g: 9.01,
    sugars_100g: 7.6,
    fat_100g: 0.1,
    saturated_fat_100g: 0.006,
    fiber_100g: null,
    salt_100g: 0,
    allergens: [],
    diet_markers: [],
    allergens_checked_at: null,
    created_at: "2026-12-01T10:00:00.000Z",
    updated_at: "2026-12-01T10:00:00.000Z",
    ...surcharge,
  };
}

// La fiche d'un aliment : l'aliment et ses conversions (aucune par défaut).
export function uneFicheDAliment(surcharge: Partial<FoodDetail> = {}): FoodDetail {
  return { ...unAliment(), conversions: [], ...surcharge };
}

export function uneConversion(surcharge: Partial<FoodConversion> = {}): FoodConversion {
  return {
    id: ID_CONVERSION,
    unit: "tbsp",
    size: null,
    grams: 13,
    created_at: "2026-12-06T10:00:00.000Z",
    updated_at: "2026-12-06T10:00:00.000Z",
    ...surcharge,
  };
}

export function unePageDAliments(
  aliments: Food[] = [unAliment()],
  surcharge: Partial<Omit<PageFoods, "data">> = {}
): PageFoods {
  return { data: aliments, total: aliments.length, page: 1, limit: 25, ...surcharge };
}

// Un administrateur AUTRE que le compte connecté (PROFIL_ADMIN du serveur factice).
export function unAdmin(surcharge: Partial<Admin> = {}): Admin {
  return {
    id: ID_ADMIN,
    email: "dominique.martin@exemple.invalid",
    name: "Dominique Martin",
    job_title: null,
    ...surcharge,
  };
}

// Une entrée d'historique, telle que la route de lecture la rend.
export function uneEntreeDHistorique(surcharge: Partial<EntreeHistorique> = {}): EntreeHistorique {
  return {
    id: 1,
    action: "updated",
    changes: { name: { avant: "Stylo bille", apres: "Stylo bille bleu" } },
    author_type: "admin",
    author_label: "Camille Rousseau",
    operation_id: null,
    occurred_at: "2026-03-12T08:05:00.000Z",
    ...surcharge,
  };
}

export function unePageDHistorique(
  entrees: EntreeHistorique[] = [uneEntreeDHistorique()],
  surcharge: Partial<Omit<PageHistorique, "entries">> = {}
): PageHistorique {
  return { entries: entrees, has_more: false, total: entrees.length, ...surcharge };
}

/* Promesse pilotée par le test : sert à figer une réponse serveur EN VOL, le temps de vérifier
   qu'aucune confirmation n'est affichée avant elle (règle du projet), puis à la livrer ou à la
   faire échouer au moment choisi. */
export function reponseRetenue<T>(): {
  promesse: Promise<T>;
  livrer: (valeur: T) => void;
  rejeter: (raison: unknown) => void;
} {
  let livrer!: (valeur: T) => void;
  let rejeter!: (raison: unknown) => void;
  const promesse = new Promise<T>((resoudre, refuser) => {
    livrer = resoudre;
    rejeter = refuser;
  });
  return { promesse, livrer, rejeter };
}

/* Tiret cadratin de PONCTUATION dans les textes visibles (interdit par les règles du projet) : le tiret
   isolé « — » qui remplace une valeur absente reste licite, seul l'usage au milieu d'une phrase
   est traqué. */
export function tiretsCadratinsDePonctuation(racine: HTMLElement): string[] {
  const texte = racine.textContent ?? "";
  return texte.match(/\S+\s—\s\S+/g) ?? [];
}
