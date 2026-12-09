import type { Allergene, SourceAliment, Taille, Unite, ValeursAliment } from "./FoodType";

/* Les valeurs que le serveur connaît, dans son ordre de référence (back :
   services/recettes/listes-recette.service.ts). En ajouter une se fait des DEUX côtés ; un
   invariant les compare. Leurs libellés vivent dans lib/recipe.ts. */

// Le type de plat : entrée, salade, plat, accompagnement, dessert, petit-déjeuner, collation, base.
export type TypeDePlat =
  | "starter"
  | "salad"
  | "main"
  | "side"
  | "dessert"
  | "breakfast"
  | "snack"
  | "base";

// L'unité d'un ingrédient : les masses et les volumes, puis les unités propres à un aliment.
export type UniteRecette = "g" | "kg" | "cl" | "l" | Unite;

// Une recette, telle que la liste et la fiche la rendent.
export interface Recipe {
  id: string;
  title: string;
  description: string | null;
  dish_type: TypeDePlat;
  servings: number;
  // Les temps en minutes et les durées de conservation en jours, null quand ils ne sont pas connus.
  prep_minutes: number | null;
  cook_minutes: number | null;
  rest_minutes: number | null;
  active_minutes: number | null;
  fridge_days: number | null;
  freezable: boolean;
  freezer_days: number | null;
  tags: string[];
  created_at: string;
  updated_at: string;
}

// Une recette dans la liste, avec l'énergie d'une portion.
export interface RecipeSummary extends Recipe {
  // Null quand aucun ingrédient n'a de poids connu, une recette sans ingrédient comprise.
  kcal_per_serving: number | null;
  // Vrai quand chaque ingrédient a son poids et son énergie : sinon, l'énergie est un minimum.
  kcal_complete: boolean;
}

export interface RecipeIngredient {
  id: string;
  id_food: string;
  food: { id: string; name: string; source: SourceAliment };
  quantity: number;
  unit: UniteRecette;
  // Seule une pièce a une taille.
  size: Taille | null;
  note: string | null;
  // Le poids de la ligne ; null quand l'aliment n'a pas la conversion de cette unité.
  grams: number | null;
}

export interface RecipeStep {
  id: string;
  text: string;
  timer_minutes: number | null;
}

// Les valeurs d'une recette, toutes chiffrées : ce qu'un ingrédient ne connaît pas compte pour 0.
export type ValeursRecette = Record<keyof ValeursAliment, number>;

export interface NutritionRecette {
  total: ValeursRecette;
  per_serving: ValeursRecette;
  // Le nombre d'ingrédients sans poids connu : ils ne comptent pas dans les totaux.
  missing_grams: number;
  // Les valeurs qu'au moins un ingrédient pesé ne connaît pas : elles sont des minimums.
  unknown: Array<keyof ValeursAliment>;
}

// Un allergène de la recette, et les aliments qui l'apportent (leur nom).
export interface AllergeneRecette {
  allergen: Allergene;
  via: string[];
}

// Les régimes, déduits des marqueurs des aliments.
export interface RegimeRecette {
  vegetarian: boolean;
  vegan: boolean;
  pork_free: boolean;
}

// La fiche : la recette, ses lignes, et ce qu'elle contient, calculé par le serveur.
export interface RecipeDetail extends Recipe {
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  nutrition: NutritionRecette;
  allergens: AllergeneRecette[];
  diet: RegimeRecette;
  // Le nom des aliments dont les allergènes et le régime restent à vérifier.
  allergens_to_check: string[];
}

export interface CorpsIngredient {
  id_food: string;
  quantity: number;
  unit: UniteRecette;
  size: Taille | null;
  note: string | null;
}

export interface CorpsEtape {
  text: string;
  timer_minutes: number | null;
}

// Ce qu'une création ou une modification envoie : la recette entière, ses deux listes comprises.
export interface CorpsRecette {
  title: string;
  description: string | null;
  dish_type: TypeDePlat;
  servings: number;
  prep_minutes: number | null;
  cook_minutes: number | null;
  rest_minutes: number | null;
  active_minutes: number | null;
  fridge_days: number | null;
  freezable: boolean;
  freezer_days: number | null;
  tags: string[];
  ingredients: CorpsIngredient[];
  steps: CorpsEtape[];
}

// Une page de la liste : { data, total, page, limit }, la forme de toutes les listes paginées.
export interface PageRecipes {
  data: RecipeSummary[];
  total: number;
  page: number;
  limit: number;
}
