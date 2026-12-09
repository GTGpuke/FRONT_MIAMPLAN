/* Les valeurs que le serveur connaît, dans son ordre de référence (back :
   services/aliments/listes-aliment.service.ts). En ajouter une se fait des DEUX côtés ; un
   invariant les compare. Leurs libellés vivent dans lib/food.ts. */

// Les quatorze allergènes à déclaration obligatoire, dans l'ordre du règlement européen (annexe II).
export type Allergene =
  | "gluten"
  | "crustaceans"
  | "eggs"
  | "fish"
  | "peanuts"
  | "soy"
  | "milk"
  | "nuts"
  | "celery"
  | "mustard"
  | "sesame"
  | "sulphites"
  | "lupin"
  | "molluscs";

export type MarqueurRegime = "meat" | "pork" | "fish" | "animal_product";

export type Unite =
  | "ml"
  | "tsp"
  | "tbsp"
  | "piece"
  | "slice"
  | "bunch"
  | "can"
  | "packet"
  | "sachet"
  | "pinch"
  | "drizzle"
  | "handful";

export type Taille = "small" | "medium" | "large";

export type SourceAliment = "ciqual" | "personal";

// Les valeurs pour 100 g, toutes facultatives : null quand elles sont inconnues.
export interface ValeursAliment {
  kcal_100g: number | null;
  protein_100g: number | null;
  carbs_100g: number | null;
  sugars_100g: number | null;
  fat_100g: number | null;
  saturated_fat_100g: number | null;
  fiber_100g: number | null;
  salt_100g: number | null;
}

// Le poids d'une unité de cet aliment (une cuillère, une pièce), tel que le serveur le rend.
export interface FoodConversion {
  id: string;
  unit: Unite;
  // Seule une pièce a une taille.
  size: Taille | null;
  grams: number;
  created_at: string;
  updated_at: string;
}

// Un aliment, tel que la liste le rend.
export interface Food extends ValeursAliment {
  id: string;
  name: string;
  source: SourceAliment;
  // Le code et la version de la table d'où il vient ; null pour un aliment personnel.
  source_code: string | null;
  source_version: string | null;
  allergens: Allergene[];
  diet_markers: MarqueurRegime[];
  // Quand ses allergènes et son régime ont été confirmés ; null tant qu'ils sont à vérifier.
  allergens_checked_at: string | null;
  created_at: string;
  updated_at: string;
}

// La fiche : l'aliment et ses conversions.
export interface FoodDetail extends Food {
  conversions: FoodConversion[];
}

// Les allergènes et le régime d'un aliment, tels qu'ils s'envoient.
export interface Regime {
  allergens: Allergene[];
  diet_markers: MarqueurRegime[];
}

// Ce qu'une création envoie au serveur.
export interface CorpsAliment extends ValeursAliment, Regime {
  name: string;
}

// Ce qu'un ajout de conversion envoie ; une modification n'envoie que `grams`.
export interface CorpsConversion {
  unit: Unite;
  size: Taille | null;
  grams: number;
}

// Une page de la liste : { data, total, page, limit }, la forme de toutes les listes paginées.
export interface PageFoods {
  data: Food[];
  total: number;
  page: number;
  limit: number;
}
