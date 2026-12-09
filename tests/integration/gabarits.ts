import type { Admin } from "../../src/types/AdminType";
import type { Food, FoodConversion, FoodDetail, PageFoods } from "../../src/types/FoodType";
import type { EntreeHistorique, PageHistorique } from "../../src/types/HistoriqueType";
import type {
  PageRecipes,
  Recipe,
  RecipeDetail,
  RecipeIngredient,
  RecipeStep,
  RecipeSummary,
  ValeursRecette,
} from "../../src/types/RecipeType";

/* Gabarits de données des tests d'intégration : les noms de champs sont ceux des SCHÉMAS DE
   RÉPONSE du serveur (types/*.ts côté front), jamais des noms inventés, et les identifiants sont
   de vrais UUID, comme en base (le serveur refuse par son schéma un identifiant qui n'en est pas
   un). Chaque fabrique accepte une surcharge partielle pour ne décrire dans le test que ce qu'il
   éprouve. */

export const ID_RECETTE = "3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b";
export const ID_AUTRE_RECETTE = "b4c1d2e3-6f70-4a81-8b92-0d1e2f3a4b5c";
export const ID_ADMIN = "9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d";
export const ID_ALIMENT = "3b2f6c1e-8d4a-4f1b-9c2e-5a6b7c8d9e0f";
export const ID_AUTRE_ALIMENT = "5e4d3c2b-1a0f-4e9d-8c7b-6a5f4e3d2c1b";
export const ID_CONVERSION = "6d5c4b3a-2f1e-4d0c-8b9a-7f6e5d4c3b2a";
export const ID_AUTRE_CONVERSION = "8f7e6d5c-4b3a-4c2d-9e1f-0a9b8c7d6e5f";
export const ID_LIGNE = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
export const ID_ETAPE = "2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e";
export const ID_AUTRE_LIGNE = "4c5d6e7f-8a9b-4c0d-9e1f-2a3b4c5d6e7f";

// Ce que la liste et la fiche d'une recette ont en commun.
function champsDeRecette(): Recipe {
  return {
    id: ID_RECETTE,
    title: "Dahl de lentilles corail, au lait de coco",
    description: null,
    dish_type: "main",
    servings: 4,
    prep_minutes: 15,
    cook_minutes: 25,
    rest_minutes: null,
    active_minutes: null,
    fridge_days: 3,
    freezable: true,
    freezer_days: 90,
    tags: ["hiver"],
    created_at: "2026-12-08T10:00:00.000Z",
    updated_at: "2026-12-08T10:00:00.000Z",
  };
}

// La recette de référence, telle que la liste la rend : avec l'énergie d'une portion.
export function uneRecette(surcharge: Partial<RecipeSummary> = {}): RecipeSummary {
  return { ...champsDeRecette(), kcal_per_serving: 540, kcal_complete: true, ...surcharge };
}

// Une page de la liste des recettes : { data, total, page, limit }, la forme des listes paginées.
export function unePageDeRecettes(
  recettes: RecipeSummary[] = [uneRecette()],
  surcharge: Partial<Omit<PageRecipes, "data">> = {}
): PageRecipes {
  return { data: recettes, total: recettes.length, page: 1, limit: 48, ...surcharge };
}

export function unIngredient(surcharge: Partial<RecipeIngredient> = {}): RecipeIngredient {
  return {
    id: ID_LIGNE,
    id_food: ID_ALIMENT,
    food: { id: ID_ALIMENT, name: "Lentille corail, sèche", source: "ciqual" },
    quantity: 200,
    unit: "g",
    size: null,
    note: null,
    grams: 200,
    ...surcharge,
  };
}

/* Un ingrédient dont le poids manque : son aliment n'a pas encore la conversion de la pièce
   moyenne, et la ligne ne compte pas dans les calories. */
export function uneLigneSansPoids(surcharge: Partial<RecipeIngredient> = {}): RecipeIngredient {
  return unIngredient({
    id: ID_AUTRE_LIGNE,
    id_food: ID_AUTRE_ALIMENT,
    food: { id: ID_AUTRE_ALIMENT, name: "Oignon jaune, cru", source: "ciqual" },
    quantity: 2,
    unit: "piece",
    size: "medium",
    grams: null,
    ...surcharge,
  });
}

export function uneEtape(surcharge: Partial<RecipeStep> = {}): RecipeStep {
  return { id: ID_ETAPE, text: "Rincer les lentilles.", timer_minutes: null, ...surcharge };
}

// Des valeurs chiffrées, toutes à partir d'une énergie : assez pour l'affichage.
function valeurs(kcal: number): ValeursRecette {
  return {
    kcal_100g: kcal,
    protein_100g: kcal / 20,
    carbs_100g: kcal / 8,
    sugars_100g: kcal / 100,
    fat_100g: kcal / 40,
    saturated_fat_100g: kcal / 80,
    fiber_100g: kcal / 50,
    salt_100g: 1,
  };
}

// La fiche de la recette de référence : un ingrédient pesé, une étape, végane.
export function uneFicheDeRecette(surcharge: Partial<RecipeDetail> = {}): RecipeDetail {
  return {
    ...champsDeRecette(),
    ingredients: [unIngredient()],
    steps: [uneEtape()],
    nutrition: { total: valeurs(2160), per_serving: valeurs(540), missing_grams: 0, unknown: [] },
    allergens: [],
    diet: { vegetarian: true, vegan: true, pork_free: true },
    allergens_to_check: [],
    ...surcharge,
  };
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
    changes: { title: { avant: "Dahl de lentilles", apres: "Dahl de lentilles corail" } },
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
