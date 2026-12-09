import { toNumberOrNull } from "./numberInput";
import type {
  Allergene,
  CorpsAliment,
  CorpsConversion,
  Food,
  FoodConversion,
  MarqueurRegime,
  Regime,
  SourceAliment,
  Taille,
  Unite,
  ValeursAliment,
} from "../types/FoodType";

/* LES ALIMENTS : leurs listes de référence avec leurs libellés, la saisie d'un aliment personnel et
 * d'une conversion, et leur affichage.
 *
 * Module PUR, partagé par la fenêtre de création et la fiche. Les mêmes règles vivent côté serveur
 * (food.routes et food.controller) : l'écran évite l'aller-retour, le serveur tranche.
 */

// La longueur de la colonne du nom, comme côté serveur.
export const NOM_MAX = 255;
// Une énergie pour 100 g ne dépasse pas celle d'une matière grasse pure : 9 kcal par gramme.
export const KCAL_MAX = 900;
// Le poids d'une unité, au plus, comme côté serveur.
export const GRAMMES_MAX = 100000;

/* Les libellés, dans l'ordre de référence du serveur : l'ordre des clés EST celui des listes
   ci-dessous. Un type qui gagne une valeur sans libellé ne compile plus. */
export const LIBELLE_ALLERGENE: Record<Allergene, string> = {
  gluten: "Gluten",
  crustaceans: "Crustacés",
  eggs: "Œufs",
  fish: "Poissons",
  peanuts: "Arachides",
  soy: "Soja",
  milk: "Lait",
  nuts: "Fruits à coque",
  celery: "Céleri",
  mustard: "Moutarde",
  sesame: "Sésame",
  sulphites: "Sulfites",
  lupin: "Lupin",
  molluscs: "Mollusques",
};

export const LIBELLE_MARQUEUR: Record<MarqueurRegime, string> = {
  meat: "Viande",
  pork: "Porc",
  fish: "Poisson ou fruits de mer",
  animal_product: "D'origine animale",
};

// L'unité, telle qu'elle se lit après « 1 » : « 1 c. à s. », « 1 pièce ».
const LIBELLE_UNITE: Record<Unite, string> = {
  ml: "ml",
  tsp: "c. à c.",
  tbsp: "c. à s.",
  piece: "pièce",
  slice: "tranche",
  bunch: "botte",
  can: "boîte",
  packet: "paquet",
  sachet: "sachet",
  pinch: "pincée",
  drizzle: "filet",
  handful: "poignée",
};

// Le nom de l'unité, en entier : celui du choix d'une conversion.
export const NOM_UNITE: Record<Unite, string> = {
  ml: "Millilitre",
  tsp: "Cuillère à café",
  tbsp: "Cuillère à soupe",
  piece: "Pièce",
  slice: "Tranche",
  bunch: "Botte",
  can: "Boîte",
  packet: "Paquet",
  sachet: "Sachet",
  pinch: "Pincée",
  drizzle: "Filet",
  handful: "Poignée",
};

// La source d'un aliment, en un mot : sa pastille dans la liste et sur sa fiche.
export const LIBELLE_SOURCE: Record<SourceAliment, string> = {
  ciqual: "Ciqual",
  personal: "Personnel",
};

// La taille d'une pièce, accordée à « pièce ».
export const LIBELLE_TAILLE: Record<Taille, string> = {
  small: "petite",
  medium: "moyenne",
  large: "grosse",
};

export const ALLERGENES = Object.keys(LIBELLE_ALLERGENE) as Allergene[];
export const MARQUEURS_REGIME = Object.keys(LIBELLE_MARQUEUR) as MarqueurRegime[];
export const UNITES = Object.keys(LIBELLE_UNITE) as Unite[];
export const TAILLES = Object.keys(LIBELLE_TAILLE) as Taille[];

export type ColonneNutrition = keyof ValeursAliment;

// Les valeurs pour 100 g, dans l'ordre d'une étiquette nutritionnelle.
export const NUTRIMENTS: Array<{ colonne: ColonneNutrition; libelle: string; unite: "kcal" | "g" }> = [
  { colonne: "kcal_100g", libelle: "Énergie", unite: "kcal" },
  { colonne: "protein_100g", libelle: "Protéines", unite: "g" },
  { colonne: "carbs_100g", libelle: "Glucides", unite: "g" },
  { colonne: "sugars_100g", libelle: "Dont sucres", unite: "g" },
  { colonne: "fat_100g", libelle: "Lipides", unite: "g" },
  { colonne: "saturated_fat_100g", libelle: "Dont acides gras saturés", unite: "g" },
  { colonne: "fiber_100g", libelle: "Fibres", unite: "g" },
  { colonne: "salt_100g", libelle: "Sel", unite: "g" },
];

// ── Le nom et les valeurs d'un aliment personnel ──────────────────

// Les champs du formulaire : des chaînes, comme les champs de saisie ; les valeurs se convertissent à l'envoi.
export interface SaisieAliment {
  name: string;
  valeurs: Record<ColonneNutrition, string>;
}

export type ErreursAliment = Partial<Record<"name" | ColonneNutrition, string>>;

const VALEURS_VIDES = Object.fromEntries(NUTRIMENTS.map(({ colonne }) => [colonne, ""])) as Record<
  ColonneNutrition,
  string
>;

export const SAISIE_VIDE: SaisieAliment = { name: "", valeurs: VALEURS_VIDES };

// La saisie d'un aliment existant, pour l'ouvrir en modification.
export function saisieDepuis(aliment: Food): SaisieAliment {
  const valeurs = { ...VALEURS_VIDES };
  for (const { colonne } of NUTRIMENTS) {
    const valeur = aliment[colonne];
    valeurs[colonne] = valeur === null ? "" : String(valeur);
  }
  return { name: aliment.name, valeurs };
}

// Les erreurs de la saisie ; un objet vide quand tout est bon. Chaque valeur est facultative.
export function validerSaisie(saisie: SaisieAliment): ErreursAliment {
  const erreurs: ErreursAliment = {};
  const name = saisie.name.trim();
  if (!name) erreurs.name = "Saisis un nom.";
  else if (name.length > NOM_MAX) erreurs.name = `${NOM_MAX} caractères au plus.`;

  for (const { colonne, unite } of NUTRIMENTS) {
    if (!saisie.valeurs[colonne].trim()) continue;
    const valeur = toNumberOrNull(saisie.valeurs[colonne]);
    // Pour 100 g, une valeur en grammes ne dépasse pas 100 g.
    const maximum = unite === "kcal" ? KCAL_MAX : 100;
    if (valeur === null) erreurs[colonne] = "Saisis un nombre.";
    else if (valeur < 0) erreurs[colonne] = "La valeur ne peut pas être négative.";
    else if (valeur > maximum) erreurs[colonne] = `${maximum} ${unite} au plus pour 100 g.`;
  }
  return erreurs;
}

// Ce qui part au serveur pour le nom et les valeurs : un champ vide devient null (valeur inconnue).
export function valeursDepuis(saisie: SaisieAliment): { name: string } & ValeursAliment {
  const valeurs = {} as ValeursAliment;
  for (const { colonne } of NUTRIMENTS) valeurs[colonne] = toNumberOrNull(saisie.valeurs[colonne]);
  return { name: saisie.name.trim(), ...valeurs };
}

// ── Les allergènes et le régime ───────────────────────────────────

export const REGIME_VIDE: Regime = { allergens: [], diet_markers: [] };

// La création envoie tout : nom, valeurs, allergènes et régime.
export function corpsDepuis(saisie: SaisieAliment, regime: Regime): CorpsAliment {
  return { ...valeursDepuis(saisie), ...regime };
}

// Ajoute ou retire une valeur d'une liste, qui reste dans l'ordre de référence.
export function basculer<T extends string>(liste: T[], valeur: T, ordre: readonly T[]): T[] {
  const suivante = liste.includes(valeur) ? liste.filter((v) => v !== valeur) : [...liste, valeur];
  return ordre.filter((v) => suivante.includes(v));
}

// ── Une conversion ────────────────────────────────────────────────

// L'unité et la taille restent vides tant qu'on ne les a pas choisies.
export interface SaisieConversion {
  unit: Unite | "";
  size: Taille | "";
  grams: string;
}

export type ErreursConversion = Partial<Record<"unit" | "grams", string>>;

export const SAISIE_CONVERSION_VIDE: SaisieConversion = { unit: "", size: "", grams: "" };

export function validerConversion(saisie: SaisieConversion): ErreursConversion {
  const erreurs: ErreursConversion = {};
  if (!saisie.unit) erreurs.unit = "Choisis une unité.";
  const grammes = toNumberOrNull(saisie.grams);
  if (!saisie.grams.trim()) erreurs.grams = "Saisis un poids.";
  else if (grammes === null) erreurs.grams = "Saisis un nombre.";
  else if (grammes <= 0) erreurs.grams = "Le poids doit être supérieur à zéro.";
  else if (grammes > GRAMMES_MAX) erreurs.grams = `${formatGrammes(GRAMMES_MAX)} au plus.`;
  return erreurs;
}

// Ce qui part au serveur : la taille n'accompagne qu'une pièce. Appelé sur une saisie validée.
export function corpsConversionDepuis(saisie: SaisieConversion): CorpsConversion {
  return {
    unit: saisie.unit as Unite,
    size: saisie.unit === "piece" && saisie.size ? saisie.size : null,
    grams: toNumberOrNull(saisie.grams) as number,
  };
}

// ── L'affichage ───────────────────────────────────────────────────

const NOMBRE = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 });

// Une valeur pour 100 g, « — » quand elle est inconnue : « 42,2 kcal », « 0,05 g ».
export function formatValeur(valeur: number | null, unite: "kcal" | "g"): string {
  return valeur === null ? "—" : `${NOMBRE.format(valeur)} ${unite}`;
}

export function formatGrammes(grammes: number): string {
  return `${NOMBRE.format(grammes)} g`;
}

/* Le compte au-dessus du titre de la liste : « 1 aliment », « 3 186 aliments », ou celui de la
   recherche quand il y en a une (« 0 aliment trouvé » : zéro s'accorde au singulier). */
export function compteAliments(total: number, enRecherche: boolean): string {
  const pluriel = total > 1 ? "s" : "";
  const suite = enRecherche ? ` trouvé${pluriel}` : "";
  return `${NOMBRE.format(total)} aliment${pluriel}${suite}`;
}

// L'unité d'une conversion : « 1 c. à s. », « 1 pièce moyenne ».
export function libelleConversion(conversion: Pick<FoodConversion, "unit" | "size">): string {
  const taille = conversion.size ? ` ${LIBELLE_TAILLE[conversion.size]}` : "";
  return `1 ${LIBELLE_UNITE[conversion.unit]}${taille}`;
}

// Une date du jour : « 8 décembre 2026 ».
export function dateLisible(iso: string): string {
  return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

/* D'où vient l'aliment (cahier des charges, §17.4) : la version de la table pour Ciqual, les dates
   de saisie pour un aliment personnel. */
export function provenance(aliment: Food): string {
  if (aliment.source === "ciqual") {
    // L'import pose toujours la version d'un aliment Ciqual (commands/import-ciqual du serveur).
    // Midi, heure locale : une date sans heure ne glisse pas d'un jour selon le fuseau.
    const version = dateLisible(`${aliment.source_version as string}T12:00:00`);
    return `Table Ciqual de l'ANSES, version du ${version}, code ${aliment.source_code}`;
  }
  const creation = dateLisible(aliment.created_at);
  const modification = dateLisible(aliment.updated_at);
  return creation === modification
    ? `Aliment personnel, créé le ${creation}`
    : `Aliment personnel, créé le ${creation}, modifié le ${modification}`;
}
