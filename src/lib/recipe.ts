import { LIBELLE_ALLERGENE, LIBELLE_TAILLE, NOM_UNITE, NUTRIMENTS } from "./food";
import { toNumberOrNull } from "./numberInput";
import type { Taille, Unite } from "../types/FoodType";
import type {
  AllergeneRecette,
  CorpsRecette,
  NutritionRecette,
  Recipe,
  RecipeDetail,
  RecipeIngredient,
  RecipeSummary,
  RegimeRecette,
  TypeDePlat,
  UniteRecette,
} from "../types/RecipeType";

/* LES RECETTES : leurs listes de référence avec leurs libellés, leur affichage (quantités, durées,
 * calories) et la saisie d'une recette entière, ses ingrédients et ses étapes compris.
 *
 * Module PUR, partagé par la liste, la fiche et le formulaire. Les mêmes règles vivent côté serveur
 * (recipe.routes et recipe.controller) : l'écran évite l'aller-retour, le serveur tranche.
 */

// Les bornes de la saisie, comme côté serveur (services/recettes/listes-recette.service).
export const TITRE_MAX = 255;
export const DESCRIPTION_MAX = 2000;
export const NOTE_MAX = 255;
export const ETAPE_MAX = 2000;
export const ETIQUETTE_MAX = 32;
export const ETIQUETTES_MAX = 12;
export const INGREDIENTS_MAX = 60;
export const ETAPES_MAX = 40;
export const PORTIONS_MAX = 100;
export const MINUTES_MAX = 2880;
export const JOURS_FRIGO_MAX = 30;
export const JOURS_CONGELATEUR_MAX = 365;
export const QUANTITE_MAX = 1000000;

// Le temps d'une recette « rapide » : préparation et cuisson réunies, au plus (« ≤ 30 min »).
export const MINUTES_RAPIDE = 30;

const NOMBRE = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });

/* Les libellés, dans l'ordre de référence du serveur : l'ordre des clés EST celui des listes
   ci-dessous. Un type qui gagne une valeur sans libellé ne compile plus. */
export const LIBELLE_TYPE_DE_PLAT: Record<TypeDePlat, string> = {
  starter: "Entrée",
  salad: "Salade",
  main: "Plat",
  side: "Accompagnement",
  dessert: "Dessert",
  breakfast: "Petit-déjeuner",
  snack: "Collation",
  base: "Base",
};

export const TYPES_DE_PLAT = Object.keys(LIBELLE_TYPE_DE_PLAT) as TypeDePlat[];

// Le nom de l'unité, en entier : celui du choix d'une unité. Les masses et les volumes d'abord.
export const NOM_UNITE_RECETTE: Record<UniteRecette, string> = {
  g: "Gramme",
  kg: "Kilogramme",
  cl: "Centilitre",
  l: "Litre",
  ...NOM_UNITE,
};

export const UNITES_RECETTE = Object.keys(NOM_UNITE_RECETTE) as UniteRecette[];

// L'unité après une quantité, au singulier puis au pluriel : « 1 tranche », « 4 tranches ».
const ABREGE_UNITE: Record<UniteRecette, readonly [string, string]> = {
  g: ["g", "g"],
  kg: ["kg", "kg"],
  cl: ["cl", "cl"],
  l: ["l", "l"],
  ml: ["ml", "ml"],
  tsp: ["c. à c.", "c. à c."],
  tbsp: ["c. à s.", "c. à s."],
  piece: ["pièce", "pièces"],
  slice: ["tranche", "tranches"],
  bunch: ["botte", "bottes"],
  can: ["boîte", "boîtes"],
  packet: ["paquet", "paquets"],
  sachet: ["sachet", "sachets"],
  pinch: ["pincée", "pincées"],
  drizzle: ["filet", "filets"],
  handful: ["poignée", "poignées"],
};

// ── Les familles de plats ─────────────────────────────────────────

/* Les puces de la liste, comme la maquette : une famille réunit un ou plusieurs types (« Entrées &
   salades »). Chaque type est dans une seule famille. */
export type Famille =
  | "plats"
  | "entrees"
  | "accompagnements"
  | "desserts"
  | "petits-dejeuners"
  | "collations"
  | "bases";

export const FAMILLES: Array<{ cle: Famille; libelle: string; types: TypeDePlat[] }> = [
  { cle: "plats", libelle: "Plats", types: ["main"] },
  { cle: "entrees", libelle: "Entrées & salades", types: ["starter", "salad"] },
  { cle: "accompagnements", libelle: "Accompagnements", types: ["side"] },
  { cle: "desserts", libelle: "Desserts", types: ["dessert"] },
  { cle: "petits-dejeuners", libelle: "Petits-déjeuners", types: ["breakfast"] },
  { cle: "collations", libelle: "Collations", types: ["snack"] },
  { cle: "bases", libelle: "Bases", types: ["base"] },
];

// Une famille lue dans l'adresse ; null pour une valeur inconnue (adresse recopiée de travers).
export function lireFamille(valeur: string | null): Famille | null {
  return FAMILLES.find(({ cle }) => cle === valeur)?.cle ?? null;
}

export function typesDeLaFamille(famille: Famille): TypeDePlat[] {
  return FAMILLES.find(({ cle }) => cle === famille)?.types ?? [];
}

/* La teinte de la vignette d'une recette, comme la maquette : le potiron pour un plat, la menthe
   pour une entrée, le maïs pour ce qui accompagne, le rose pour ce qui est sucré. */
export type Teinte = "plat" | "entree" | "accompagnement" | "sucre";

const TEINTE: Record<TypeDePlat, Teinte> = {
  starter: "entree",
  salad: "entree",
  main: "plat",
  side: "accompagnement",
  dessert: "sucre",
  breakfast: "sucre",
  snack: "sucre",
  base: "accompagnement",
};

export function teinteDe(type: TypeDePlat): Teinte {
  return TEINTE[type];
}

// ── L'affichage ───────────────────────────────────────────────────

// Une durée en minutes : « 25 min », « 1 h », « 1 h 05 ».
export function formatDuree(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const heures = Math.floor(minutes / 60);
  const reste = minutes % 60;
  return reste ? `${heures} h ${String(reste).padStart(2, "0")}` : `${heures} h`;
}

/* Le temps d'une recette : sa préparation et sa cuisson réunies, comme le filtre du serveur ; null
   quand aucun des deux n'est connu. */
export function dureeTotale(recette: Pick<Recipe, "prep_minutes" | "cook_minutes">): number | null {
  if (recette.prep_minutes === null && recette.cook_minutes === null) return null;
  return (recette.prep_minutes ?? 0) + (recette.cook_minutes ?? 0);
}

// Ce qui précise le temps d'une recette, sous son chiffre : « dont 10 min actives, plus 2 h de repos ».
export function precisionDuree(recette: Pick<Recipe, "active_minutes" | "rest_minutes">): string {
  const parties: string[] = [];
  if (recette.active_minutes !== null) parties.push(`dont ${formatDuree(recette.active_minutes)} actives`);
  if (recette.rest_minutes) parties.push(`plus ${formatDuree(recette.rest_minutes)} de repos`);
  return parties.length > 0 ? parties.join(", ") : "préparation et cuisson";
}

// Une conservation en jours : « 3 j », et en mois quand elle tombe juste (« 3 mois » pour 90 jours).
export function formatConservation(jours: number): string {
  return jours >= 30 && jours % 30 === 0 ? `${jours / 30} mois` : `${jours} j`;
}

/* L'énergie d'une portion, sans son unité : « 540 », ou « ≥ 540 » quand un ingrédient n'est pas
   compté (sans poids, ou d'énergie inconnue) : elle est alors un minimum. */
export function chiffreKcal(kcal: number, complete: boolean): string {
  return `${complete ? "" : "≥ "}${NOMBRE.format(Math.round(kcal))}`;
}

/* L'énergie d'une portion sur la fiche, selon la même règle que la liste (recipe.controller du
   serveur) : null quand aucun ingrédient n'a de poids connu, une recette sans ingrédient comprise. */
export function energieDeLaFiche(recette: RecipeDetail): { kcal: number | null; complete: boolean } {
  const { nutrition } = recette;
  if (nutrition.missing_grams === recette.ingredients.length) return { kcal: null, complete: false };
  return {
    kcal: nutrition.per_serving.kcal_100g,
    complete: nutrition.missing_grams === 0 && !nutrition.unknown.includes("kcal_100g"),
  };
}

// La ligne sous le titre d'une carte : « 540 kcal · 25 min · congelable ».
export function resumeRecette(recette: RecipeSummary): string {
  const duree = dureeTotale(recette);
  return [
    recette.kcal_per_serving === null
      ? null
      : `${chiffreKcal(recette.kcal_per_serving, recette.kcal_complete)} kcal`,
    duree === null ? null : formatDuree(duree),
    recette.freezable ? "congelable" : null,
  ]
    .filter((partie) => partie !== null)
    .join(" · ");
}

/* Le compte au-dessus du titre de la liste : « 1 recette », « 48 recettes », ou celui d'une
   recherche ou d'un filtre (« 0 recette trouvée » : zéro s'accorde au singulier). */
export function compteRecettes(total: number, filtree: boolean): string {
  const pluriel = total > 1 ? "s" : "";
  const suite = filtree ? ` trouvée${pluriel}` : "";
  return `${NOMBRE.format(total)} recette${pluriel}${suite}`;
}

/* Le titre en deux temps, comme la maquette : ce qui suit la première virgule passe en italique
   (« Velouté de potimarron, *tartine chèvre-miel* »). */
export function titreEnDeuxTemps(titre: string): { debut: string; suite: string | null } {
  const virgule = titre.indexOf(", ");
  if (virgule < 0) return { debut: titre, suite: null };
  return { debut: titre.slice(0, virgule + 1), suite: titre.slice(virgule + 2) };
}

// ── Les quantités ─────────────────────────────────────────────────

const MESURES: readonly UniteRecette[] = ["g", "kg", "cl", "l", "ml"];
const FRACTIONS: Record<string, string> = { "0.25": "¼", "0.5": "½", "0.75": "¾" };

/* La quantité telle qu'elle se lit : une mesure au gramme près (au dixième sous 10), en kilos ou en
   litres au centième ; un compte (des pièces, des cuillères) au quart près, comme en cuisine. */
function arrondir(quantite: number, unite: UniteRecette): number {
  if (unite === "kg" || unite === "l") return Math.round(quantite * 100) / 100;
  if (MESURES.includes(unite)) {
    return quantite >= 10 ? Math.round(quantite) : Math.round(quantite * 10) / 10;
  }
  const quarts = Math.round(quantite * 4) / 4;
  // Moins d'un huitième : le quart l'exagérerait, il garde ses décimales.
  return quarts === 0 ? Math.round(quantite * 100) / 100 : quarts;
}

// Un compte en fractions : « ½ », « 1 ¾ ».
function ecrireCompte(valeur: number): string {
  const entier = Math.floor(valeur);
  const fraction = FRACTIONS[String(valeur - entier)];
  if (!fraction) return NOMBRE.format(valeur);
  return entier === 0 ? fraction : `${NOMBRE.format(entier)} ${fraction}`;
}

// « Petite » et « grosse » se placent avant le nom, « moyenne » après, comme on le dit.
const TAILLES_AVANT_LE_NOM: readonly Taille[] = ["small", "large"];

/* Une quantité et son unité : « 120 g », « 2 c. à s. », « 1 ½ botte ». Une pièce sans taille se
   lit seule (« 2 oignons » : le nom de l'aliment suffit), une pièce d'une taille la dit
   (« 2 pièces moyennes », « 1 grosse pièce »). */
export function formatQuantite(ligne: { quantity: number; unit: UniteRecette; size: Taille | null }): string {
  const valeur = arrondir(ligne.quantity, ligne.unit);
  const nombre = MESURES.includes(ligne.unit) ? NOMBRE.format(valeur) : ecrireCompte(valeur);
  const pluriel = valeur >= 2;
  if (ligne.unit === "piece") {
    if (!ligne.size) return nombre;
    const taille = `${LIBELLE_TAILLE[ligne.size]}${pluriel ? "s" : ""}`;
    const piece = pluriel ? "pièces" : "pièce";
    return TAILLES_AVANT_LE_NOM.includes(ligne.size)
      ? `${nombre} ${taille} ${piece}`
      : `${nombre} ${piece} ${taille}`;
  }
  const [singulier, plurielDeLUnite] = ABREGE_UNITE[ligne.unit];
  return `${nombre} ${pluriel ? plurielDeLUnite : singulier}`;
}

// La quantité d'une ligne pour un autre nombre de portions que celui de la recette.
export function quantitePour(quantite: number, servings: number, portions: number): number {
  return (quantite * portions) / servings;
}

/* La conversion qui manque pour peser une ligne, à demander sur la fiche de son aliment
   (nutrition-recette.service du serveur) : la densité (« ml ») pour un volume, l'unité elle-même
   sinon, avec sa taille pour une pièce. Une masse n'en demande aucune. */
export function conversionAttendue(
  ligne: Pick<RecipeIngredient, "unit" | "size">
): { unit: Unite; size: Taille | null } | null {
  if (ligne.unit === "g" || ligne.unit === "kg") return null;
  if (ligne.unit === "cl" || ligne.unit === "l") return { unit: "ml", size: null };
  return { unit: ligne.unit, size: ligne.unit === "piece" ? ligne.size : null };
}

// ── Ce que contient une recette ───────────────────────────────────

// Les macronutriments d'une portion, sous les grands chiffres de la fiche (« 22 g protéines »).
export const MACROS: Array<{ colonne: "protein_100g" | "carbs_100g" | "fat_100g" | "fiber_100g"; libelle: string }> = [
  { colonne: "protein_100g", libelle: "protéines" },
  { colonne: "carbs_100g", libelle: "glucides" },
  { colonne: "fat_100g", libelle: "lipides" },
  { colonne: "fiber_100g", libelle: "fibres" },
];

export function formatGrammesArrondis(grammes: number): string {
  return `${NOMBRE.format(Math.round(grammes))} g`;
}

/* Ce qui manque aux valeurs d'une recette, en clair ; null quand tout est compté. Un ingrédient
   sans poids ne compte pour rien ; une valeur inconnue d'un aliment compte pour zéro. */
export function avertissementNutrition(nutrition: NutritionRecette): string | null {
  const phrases: string[] = [];
  if (nutrition.missing_grams > 0) {
    const n = nutrition.missing_grams;
    phrases.push(
      n > 1
        ? `${n} ingrédients sans poids connu ne sont pas comptés.`
        : "1 ingrédient sans poids connu n'est pas compté."
    );
  }
  if (nutrition.unknown.length > 0) {
    const libelles = NUTRIMENTS.filter(({ colonne }) => nutrition.unknown.includes(colonne)).map(
      ({ libelle }) => libelle.toLowerCase()
    );
    phrases.push(`Valeurs inconnues d'un ingrédient au moins, comptées pour zéro : ${libelles.join(", ")}.`);
  }
  return phrases.length > 0 ? phrases.join(" ") : null;
}

/* Les régimes de la recette, en pastilles : le plus strict seulement (une recette végane est aussi
   végétarienne et sans porc). Aucun pour une recette sans ingrédient, qui les aurait tous. */
export function libellesRegime(diet: RegimeRecette, nombreDIngredients: number): string[] {
  if (nombreDIngredients === 0) return [];
  if (diet.vegan) return ["Végane"];
  if (diet.vegetarian) return ["Végétarienne"];
  return diet.pork_free ? ["Sans porc"] : [];
}

// Un allergène et ce qui l'apporte : « Lait (crème légère, chèvre frais) ».
export function libelleAllergene(allergene: AllergeneRecette): string {
  return `${LIBELLE_ALLERGENE[allergene.allergen]} (${allergene.via.join(", ")})`;
}

// ── La saisie d'une recette ───────────────────────────────────────

/* Chaque ligne porte une clé à elle, qui la suit quand elle monte ou descend : la clé de rendu de
   React, et celle de ses erreurs. */
let derniereCle = 0;
function nouvelleCle(): string {
  derniereCle += 1;
  return `ligne-${derniereCle}`;
}

// Les champs du formulaire : des chaînes, comme les champs de saisie ; les nombres se convertissent à l'envoi.
export interface SaisieIngredient {
  cle: string;
  id_food: string;
  // Le nom de l'aliment, pour l'afficher : il ne part pas au serveur.
  food_name: string;
  quantity: string;
  unit: UniteRecette;
  size: Taille | "";
  note: string;
}

export interface SaisieEtape {
  cle: string;
  text: string;
  timer_minutes: string;
}

export interface SaisieRecette {
  title: string;
  description: string;
  dish_type: TypeDePlat;
  servings: string;
  prep_minutes: string;
  cook_minutes: string;
  rest_minutes: string;
  active_minutes: string;
  fridge_days: string;
  freezable: boolean;
  freezer_days: string;
  tags: string[];
  ingredients: SaisieIngredient[];
  steps: SaisieEtape[];
}

export type ChampDeDuree = "prep_minutes" | "cook_minutes" | "rest_minutes" | "active_minutes";

/* Une erreur par champ, affichée sous lui. Celle d'une ligne porte le nom du champ et la clé de la
   ligne (cleDErreur) ; celle d'une liste entière, le nom de la liste. */
export type ErreursRecette = Record<string, string>;

export function cleDErreur(champ: string, cle: string): string {
  return `${champ}:${cle}`;
}

// Un plat pour quatre : le cas le plus courant, que la saisie change d'un geste.
export const SAISIE_VIDE: SaisieRecette = {
  title: "",
  description: "",
  dish_type: "main",
  servings: "4",
  prep_minutes: "",
  cook_minutes: "",
  rest_minutes: "",
  active_minutes: "",
  fridge_days: "",
  freezable: false,
  freezer_days: "",
  tags: [],
  ingredients: [],
  steps: [],
};

const texteDe = (valeur: number | null) => (valeur === null ? "" : String(valeur));

// La saisie d'une recette existante, pour l'ouvrir en modification.
export function saisieDepuis(recette: RecipeDetail): SaisieRecette {
  return {
    title: recette.title,
    description: recette.description ?? "",
    dish_type: recette.dish_type,
    servings: String(recette.servings),
    prep_minutes: texteDe(recette.prep_minutes),
    cook_minutes: texteDe(recette.cook_minutes),
    rest_minutes: texteDe(recette.rest_minutes),
    active_minutes: texteDe(recette.active_minutes),
    fridge_days: texteDe(recette.fridge_days),
    freezable: recette.freezable,
    freezer_days: texteDe(recette.freezer_days),
    tags: [...recette.tags],
    ingredients: recette.ingredients.map((ligne) => ({
      cle: ligne.id,
      id_food: ligne.id_food,
      food_name: ligne.food.name,
      quantity: String(ligne.quantity),
      unit: ligne.unit,
      size: ligne.size ?? "",
      note: ligne.note ?? "",
    })),
    steps: recette.steps.map((etape) => ({
      cle: etape.id,
      text: etape.text,
      timer_minutes: texteDe(etape.timer_minutes),
    })),
  };
}

// Une ligne neuve pour l'aliment choisi : en grammes, la quantité à saisir.
export function ingredientDepuis(aliment: { id: string; name: string }): SaisieIngredient {
  return {
    cle: nouvelleCle(),
    id_food: aliment.id,
    food_name: aliment.name,
    quantity: "",
    unit: "g",
    size: "",
    note: "",
  };
}

export function etapeVide(): SaisieEtape {
  return { cle: nouvelleCle(), text: "", timer_minutes: "" };
}

// Une ligne d'une liste, montée (-1) ou descendue (1) d'un rang ; la liste telle quelle au bord.
export function deplacer<T>(liste: readonly T[], index: number, sens: -1 | 1): T[] {
  const cible = index + sens;
  if (cible < 0 || cible >= liste.length) return [...liste];
  const suivante = [...liste];
  [suivante[index], suivante[cible]] = [suivante[cible], suivante[index]];
  return suivante;
}

/* Une étiquette ajoutée à la liste, sans espaces de bord ; ou le motif de son refus. Une étiquette
   déjà posée, à la casse près, n'est pas ajoutée deux fois (le serveur l'écarterait aussi). */
export function ajouterEtiquette(
  etiquettes: readonly string[],
  saisie: string
): { etiquettes: string[] } | { erreur: string } {
  const etiquette = saisie.trim();
  const minuscule = etiquette.toLocaleLowerCase("fr");
  if (!etiquette) return { erreur: "Saisis une étiquette." };
  if (etiquette.length > ETIQUETTE_MAX) return { erreur: `${ETIQUETTE_MAX} caractères au plus.` };
  if (etiquettes.some((e) => e.toLocaleLowerCase("fr") === minuscule)) {
    return { erreur: "Cette étiquette est déjà posée." };
  }
  if (etiquettes.length >= ETIQUETTES_MAX) return { erreur: `${ETIQUETTES_MAX} étiquettes au plus.` };
  return { etiquettes: [...etiquettes, etiquette] };
}

// Un nombre entier saisi entre deux bornes ; null pour une saisie vide ou fautive.
function entierEntre(texte: string, minimum: number, maximum: number): number | null {
  const valeur = toNumberOrNull(texte);
  if (valeur === null || !Number.isInteger(valeur) || valeur < minimum || valeur > maximum) return null;
  return valeur;
}

// Le message d'un nombre entier facultatif hors de ses bornes ; undefined quand il est bon ou vide.
function controlerEntier(texte: string, minimum: number, maximum: number, unite: string): string | undefined {
  if (!texte.trim() || entierEntre(texte, minimum, maximum) !== null) return undefined;
  return `Un nombre entier de ${unite}, de ${NOMBRE.format(minimum)} à ${NOMBRE.format(maximum)}.`;
}

function controlerLongueur(texte: string, maximum: number): string | undefined {
  return texte.trim().length > maximum ? `${NOMBRE.format(maximum)} caractères au plus.` : undefined;
}

// Les erreurs de la saisie ; un objet vide quand tout est bon.
export function validerSaisie(saisie: SaisieRecette): ErreursRecette {
  const erreurs: ErreursRecette = {};
  const poser = (cle: string, message: string | undefined) => {
    if (message) erreurs[cle] = message;
  };

  poser("title", saisie.title.trim() ? controlerLongueur(saisie.title, TITRE_MAX) : "Saisis un titre.");
  poser("description", controlerLongueur(saisie.description, DESCRIPTION_MAX));
  poser(
    "servings",
    saisie.servings.trim()
      ? controlerEntier(saisie.servings, 1, PORTIONS_MAX, "portions")
      : "Saisis un nombre de portions."
  );
  for (const champ of ["prep_minutes", "cook_minutes", "rest_minutes", "active_minutes"] as const) {
    poser(champ, controlerEntier(saisie[champ], 0, MINUTES_MAX, "minutes"));
  }
  // Le temps actif se passe en préparation ou en cuisson : il ne dépasse pas les deux réunies.
  const actif = entierEntre(saisie.active_minutes, 0, MINUTES_MAX);
  const preparation = entierEntre(saisie.prep_minutes, 0, MINUTES_MAX) ?? 0;
  const cuisson = entierEntre(saisie.cook_minutes, 0, MINUTES_MAX) ?? 0;
  if (actif !== null && actif > preparation + cuisson) {
    erreurs.active_minutes = "Le temps actif ne peut pas dépasser la préparation et la cuisson réunies.";
  }
  poser("fridge_days", controlerEntier(saisie.fridge_days, 0, JOURS_FRIGO_MAX, "jours"));
  if (saisie.freezable) {
    poser("freezer_days", controlerEntier(saisie.freezer_days, 0, JOURS_CONGELATEUR_MAX, "jours"));
  }

  if (saisie.ingredients.length > INGREDIENTS_MAX) {
    erreurs.ingredients = `${INGREDIENTS_MAX} ingrédients au plus.`;
  }
  for (const ligne of saisie.ingredients) {
    const quantite = toNumberOrNull(ligne.quantity);
    let message: string | undefined;
    if (!ligne.quantity.trim()) message = "Saisis une quantité.";
    else if (quantite === null) message = "Saisis un nombre.";
    else if (quantite <= 0) message = "La quantité doit être supérieure à zéro.";
    else if (quantite > QUANTITE_MAX) message = `${NOMBRE.format(QUANTITE_MAX)} au plus.`;
    poser(cleDErreur("quantity", ligne.cle), message);
    poser(cleDErreur("note", ligne.cle), controlerLongueur(ligne.note, NOTE_MAX));
  }

  if (saisie.steps.length > ETAPES_MAX) erreurs.steps = `${ETAPES_MAX} étapes au plus.`;
  for (const etape of saisie.steps) {
    poser(
      cleDErreur("text", etape.cle),
      etape.text.trim() ? controlerLongueur(etape.text, ETAPE_MAX) : "Décris l'étape."
    );
    poser(cleDErreur("timer_minutes", etape.cle), controlerEntier(etape.timer_minutes, 1, MINUTES_MAX, "minutes"));
  }
  return erreurs;
}

const texteOuNull = (texte: string) => texte.trim() || null;

/* Ce qui part au serveur : la recette entière, ses deux listes dans l'ordre de la saisie. La taille
   n'accompagne qu'une pièce, la durée au congélateur qu'une recette congelable. Appelé sur une
   saisie validée. */
export function corpsDepuis(saisie: SaisieRecette): CorpsRecette {
  return {
    title: saisie.title.trim(),
    description: texteOuNull(saisie.description),
    dish_type: saisie.dish_type,
    servings: toNumberOrNull(saisie.servings) as number,
    prep_minutes: toNumberOrNull(saisie.prep_minutes),
    cook_minutes: toNumberOrNull(saisie.cook_minutes),
    rest_minutes: toNumberOrNull(saisie.rest_minutes),
    active_minutes: toNumberOrNull(saisie.active_minutes),
    fridge_days: toNumberOrNull(saisie.fridge_days),
    freezable: saisie.freezable,
    freezer_days: saisie.freezable ? toNumberOrNull(saisie.freezer_days) : null,
    tags: saisie.tags,
    ingredients: saisie.ingredients.map((ligne) => ({
      id_food: ligne.id_food,
      quantity: toNumberOrNull(ligne.quantity) as number,
      unit: ligne.unit,
      size: ligne.unit === "piece" && ligne.size ? ligne.size : null,
      note: texteOuNull(ligne.note),
    })),
    steps: saisie.steps.map((etape) => ({
      text: etape.text.trim(),
      timer_minutes: toNumberOrNull(etape.timer_minutes),
    })),
  };
}
