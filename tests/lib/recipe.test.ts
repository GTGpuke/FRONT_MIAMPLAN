// Tests unitaires de src/lib/recipe.ts : les listes de référence des recettes et leurs libellés,
// l'affichage (durées, calories, quantités) et la saisie d'une recette entière. Les mêmes règles
// vivent côté serveur (recipe.routes et recipe.controller).
import { describe, expect, it } from "vitest";
import {
  ajouterEtiquette,
  chiffreKcal,
  cleDErreur,
  compteRecettes,
  conversionAttendue,
  corpsDepuis,
  deplacer,
  dureeTotale,
  energieDeLaFiche,
  etapeVide,
  FAMILLES,
  formatConservation,
  formatDuree,
  formatGrammesArrondis,
  formatQuantite,
  ingredientDepuis,
  lireFamille,
  libelleAllergene,
  libellesRegime,
  LIBELLE_TYPE_DE_PLAT,
  MACROS,
  NOM_UNITE_RECETTE,
  precisionDuree,
  quantitePour,
  resumeRecette,
  SAISIE_VIDE,
  saisieDepuis,
  teinteDe,
  titreEnDeuxTemps,
  TYPES_DE_PLAT,
  typesDeLaFamille,
  UNITES_RECETTE,
  validerSaisie,
  avertissementNutrition,
  type Famille,
  type SaisieEtape,
  type SaisieIngredient,
  type SaisieRecette,
} from "../../src/lib/recipe";
import type {
  NutritionRecette,
  Recipe,
  RecipeDetail,
  RecipeSummary,
  ValeursRecette,
} from "../../src/types/RecipeType";

// Les milliers s'écrivent avec l'espace fine du français : la même mise en forme que l'écran.
const nombre = (n: number) => new Intl.NumberFormat("fr-FR").format(n);

function valeurs(kcal: number): ValeursRecette {
  return {
    kcal_100g: kcal,
    protein_100g: 20,
    carbs_100g: 60,
    sugars_100g: 5,
    fat_100g: 12,
    saturated_fat_100g: 6,
    fiber_100g: 9,
    salt_100g: 1,
  };
}

function nutrition(surcharge: Partial<NutritionRecette> = {}): NutritionRecette {
  return { total: valeurs(2160), per_serving: valeurs(540), missing_grams: 0, unknown: [], ...surcharge };
}

// Ce que la liste et la fiche ont en commun.
function champsDeRecette(): Recipe {
  return {
    id: "3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b",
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

function uneFiche(surcharge: Partial<RecipeDetail> = {}): RecipeDetail {
  return {
    ...champsDeRecette(),
    ingredients: [
      {
        id: "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
        id_food: "3b2f6c1e-8d4a-4f1b-9c2e-5a6b7c8d9e0f",
        food: { id: "3b2f6c1e-8d4a-4f1b-9c2e-5a6b7c8d9e0f", name: "Lentille corail, sèche", source: "ciqual" },
        quantity: 200,
        unit: "g",
        size: null,
        note: null,
        grams: 200,
      },
    ],
    steps: [{ id: "2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e", text: "Rincer les lentilles.", timer_minutes: null }],
    nutrition: nutrition(),
    allergens: [],
    diet: { vegetarian: true, vegan: true, pork_free: true },
    allergens_to_check: [],
    ...surcharge,
  };
}

function uneRecette(surcharge: Partial<RecipeSummary> = {}): RecipeSummary {
  return { ...champsDeRecette(), kcal_per_serving: 540, kcal_complete: true, ...surcharge };
}

function ligne(surcharge: Partial<SaisieIngredient> = {}): SaisieIngredient {
  return {
    cle: "ligne-a",
    id_food: "3b2f6c1e-8d4a-4f1b-9c2e-5a6b7c8d9e0f",
    food_name: "Lentille corail, sèche",
    quantity: "200",
    unit: "g",
    size: "",
    note: "",
    ...surcharge,
  };
}

function etape(surcharge: Partial<SaisieEtape> = {}): SaisieEtape {
  return { cle: "etape-a", text: "Rincer les lentilles.", timer_minutes: "", ...surcharge };
}

// Une saisie juste : le plat pour quatre de départ, avec un titre.
function saisie(surcharge: Partial<SaisieRecette> = {}): SaisieRecette {
  return { ...SAISIE_VIDE, title: "Dahl de lentilles", ...surcharge };
}

describe("les listes de référence", () => {
  it("garde l'ordre des types de plat du serveur, chacun avec son libellé", () => {
    expect(TYPES_DE_PLAT).toEqual(["starter", "salad", "main", "side", "dessert", "breakfast", "snack", "base"]);
    expect(LIBELLE_TYPE_DE_PLAT.breakfast).toBe("Petit-déjeuner");
  });

  it("propose les masses et les volumes avant les unités propres à un aliment", () => {
    expect(UNITES_RECETTE.slice(0, 5)).toEqual(["g", "kg", "cl", "l", "ml"]);
    expect(UNITES_RECETTE).toHaveLength(16);
    expect(NOM_UNITE_RECETTE.kg).toBe("Kilogramme");
    expect(NOM_UNITE_RECETTE.tbsp).toBe("Cuillère à soupe");
  });

  // Une puce de la liste réunit des types ; un type sans famille n'aurait aucune puce.
  it("range chaque type de plat dans une famille, et une seule", () => {
    const ranges = FAMILLES.flatMap((famille) => famille.types);
    expect([...ranges].sort()).toEqual([...TYPES_DE_PLAT].sort());
  });

  it("donne aux macronutriments de la fiche leur libellé", () => {
    expect(MACROS.map((macro) => macro.libelle)).toEqual(["protéines", "glucides", "lipides", "fibres"]);
  });
});

describe("les familles de plats", () => {
  it("lit une famille dans l'adresse, et rien pour une valeur inconnue ou absente", () => {
    expect(lireFamille("entrees")).toBe("entrees");
    expect(lireFamille("bases")).toBe("bases");
    expect(lireFamille("Entrees")).toBeNull();
    expect(lireFamille("inconnue")).toBeNull();
    expect(lireFamille(null)).toBeNull();
  });

  it("donne les types d'une famille", () => {
    expect(typesDeLaFamille("entrees")).toEqual(["starter", "salad"]);
    expect(typesDeLaFamille("plats")).toEqual(["main"]);
  });

  // Une famille qui ne serait pas passée par lireFamille ne filtre sur rien plutôt que de casser.
  it("ne donne aucun type pour une famille inconnue", () => {
    expect(typesDeLaFamille("inconnue" as Famille)).toEqual([]);
  });

  it("teinte la vignette selon le type de plat", () => {
    expect(teinteDe("main")).toBe("plat");
    expect(teinteDe("starter")).toBe("entree");
    expect(teinteDe("salad")).toBe("entree");
    expect(teinteDe("side")).toBe("accompagnement");
    expect(teinteDe("base")).toBe("accompagnement");
    expect(teinteDe("dessert")).toBe("sucre");
    expect(teinteDe("breakfast")).toBe("sucre");
    expect(teinteDe("snack")).toBe("sucre");
  });
});

describe("les durées", () => {
  it("écrit les minutes, puis les heures avec leurs minutes sur deux chiffres", () => {
    expect(formatDuree(0)).toBe("0 min");
    expect(formatDuree(59)).toBe("59 min");
    expect(formatDuree(60)).toBe("1 h");
    expect(formatDuree(65)).toBe("1 h 05");
    expect(formatDuree(150)).toBe("2 h 30");
    expect(formatDuree(2880)).toBe("48 h");
  });

  it("réunit préparation et cuisson, et ne dit rien quand aucune n'est connue", () => {
    expect(dureeTotale({ prep_minutes: 15, cook_minutes: 25 })).toBe(40);
    expect(dureeTotale({ prep_minutes: 15, cook_minutes: null })).toBe(15);
    expect(dureeTotale({ prep_minutes: null, cook_minutes: 25 })).toBe(25);
    expect(dureeTotale({ prep_minutes: 0, cook_minutes: 0 })).toBe(0);
    expect(dureeTotale({ prep_minutes: null, cook_minutes: null })).toBeNull();
  });

  it("précise le temps actif et le repos, ou rappelle ce que le chiffre réunit", () => {
    expect(precisionDuree({ active_minutes: null, rest_minutes: null })).toBe("préparation et cuisson");
    expect(precisionDuree({ active_minutes: 10, rest_minutes: null })).toBe("dont 10 min actives");
    expect(precisionDuree({ active_minutes: null, rest_minutes: 120 })).toBe("plus 2 h de repos");
    expect(precisionDuree({ active_minutes: 10, rest_minutes: 120 })).toBe(
      "dont 10 min actives, plus 2 h de repos"
    );
  });

  // Zéro minute active est une valeur (tout est passif) ; zéro minute de repos, une absence.
  it("dit un temps actif nul, mais tait un repos nul", () => {
    expect(precisionDuree({ active_minutes: 0, rest_minutes: 0 })).toBe("dont 0 min actives");
  });

  it("écrit une conservation en jours, et en mois quand elle tombe juste", () => {
    expect(formatConservation(0)).toBe("0 j");
    expect(formatConservation(3)).toBe("3 j");
    expect(formatConservation(30)).toBe("1 mois");
    expect(formatConservation(45)).toBe("45 j");
    expect(formatConservation(90)).toBe("3 mois");
    expect(formatConservation(365)).toBe("365 j");
  });
});

describe("l'énergie", () => {
  it("arrondit l'énergie d'une portion, et la donne pour un minimum quand elle est incomplète", () => {
    expect(chiffreKcal(539.6, true)).toBe("540");
    expect(chiffreKcal(540, false)).toBe("≥ 540");
    expect(chiffreKcal(1234.4, true)).toBe(nombre(1234));
  });

  it("lit l'énergie de la fiche quand chaque ingrédient est pesé et connu", () => {
    expect(energieDeLaFiche(uneFiche())).toEqual({ kcal: 540, complete: true });
  });

  it("la donne pour un minimum quand un ingrédient manque de poids ou d'énergie", () => {
    const deuxLignes = uneFiche().ingredients.concat(uneFiche().ingredients);
    expect(
      energieDeLaFiche(uneFiche({ ingredients: deuxLignes, nutrition: nutrition({ missing_grams: 1 }) }))
    ).toEqual({ kcal: 540, complete: false });
    expect(energieDeLaFiche(uneFiche({ nutrition: nutrition({ unknown: ["kcal_100g"] }) }))).toEqual({
      kcal: 540,
      complete: false,
    });
    // Une autre valeur inconnue ne touche pas l'énergie.
    expect(energieDeLaFiche(uneFiche({ nutrition: nutrition({ unknown: ["fiber_100g"] }) }))).toEqual({
      kcal: 540,
      complete: true,
    });
  });

  // Comme la liste : rien de pesé, rien à dire ; une recette sans ingrédient comprise.
  it("ne chiffre rien quand aucun ingrédient n'a de poids, ni pour une recette vide", () => {
    expect(energieDeLaFiche(uneFiche({ nutrition: nutrition({ missing_grams: 1 }) }))).toEqual({
      kcal: null,
      complete: false,
    });
    expect(energieDeLaFiche(uneFiche({ ingredients: [] }))).toEqual({ kcal: null, complete: false });
  });

  it("résume une carte : énergie, temps, congélation", () => {
    expect(resumeRecette(uneRecette())).toBe("540 kcal · 40 min · congelable");
    expect(resumeRecette(uneRecette({ kcal_complete: false, freezable: false }))).toBe("≥ 540 kcal · 40 min");
  });

  it("tait dans le résumé ce qui n'est pas connu", () => {
    expect(
      resumeRecette(
        uneRecette({ kcal_per_serving: null, prep_minutes: null, cook_minutes: null, freezable: false })
      )
    ).toBe("");
    expect(resumeRecette(uneRecette({ kcal_per_serving: null, freezable: false }))).toBe("40 min");
  });
});

describe("la liste et le titre", () => {
  // Zéro s'accorde au singulier : « 0 recette ».
  it("compte les recettes, au singulier jusqu'à un", () => {
    expect(compteRecettes(0, false)).toBe("0 recette");
    expect(compteRecettes(1, false)).toBe("1 recette");
    expect(compteRecettes(48, false)).toBe("48 recettes");
    expect(compteRecettes(1234, false)).toBe(`${nombre(1234)} recettes`);
  });

  it("dit « trouvée » sous une recherche ou un filtre", () => {
    expect(compteRecettes(0, true)).toBe("0 recette trouvée");
    expect(compteRecettes(1, true)).toBe("1 recette trouvée");
    expect(compteRecettes(2, true)).toBe("2 recettes trouvées");
  });

  it("coupe le titre à la première virgule suivie d'une espace, la virgule restant au début", () => {
    expect(titreEnDeuxTemps("Velouté de potimarron, tartine chèvre-miel")).toEqual({
      debut: "Velouté de potimarron,",
      suite: "tartine chèvre-miel",
    });
    expect(titreEnDeuxTemps("Salade, feta, olives")).toEqual({ debut: "Salade,", suite: "feta, olives" });
  });

  it("laisse entier un titre sans virgule, ou dont la virgule n'est pas suivie d'une espace", () => {
    expect(titreEnDeuxTemps("Dahl de lentilles")).toEqual({ debut: "Dahl de lentilles", suite: null });
    expect(titreEnDeuxTemps("Pâte 1,5 kg")).toEqual({ debut: "Pâte 1,5 kg", suite: null });
  });
});

describe("les quantités", () => {
  it("écrit une mesure au gramme près, au dixième sous dix", () => {
    expect(formatQuantite({ quantity: 120, unit: "g", size: null })).toBe("120 g");
    expect(formatQuantite({ quantity: 120.4, unit: "g", size: null })).toBe("120 g");
    expect(formatQuantite({ quantity: 7.46, unit: "g", size: null })).toBe("7,5 g");
    expect(formatQuantite({ quantity: 250, unit: "ml", size: null })).toBe("250 ml");
    expect(formatQuantite({ quantity: 33.3, unit: "cl", size: null })).toBe("33 cl");
    expect(formatQuantite({ quantity: 1500, unit: "g", size: null })).toBe(`${nombre(1500)} g`);
  });

  it("écrit les kilos et les litres au centième", () => {
    expect(formatQuantite({ quantity: 1.234, unit: "kg", size: null })).toBe("1,23 kg");
    expect(formatQuantite({ quantity: 0.5, unit: "l", size: null })).toBe("0,5 l");
  });

  it("écrit un compte au quart près, en fractions, et accorde l'unité à partir de deux", () => {
    expect(formatQuantite({ quantity: 1, unit: "tbsp", size: null })).toBe("1 c. à s.");
    expect(formatQuantite({ quantity: 2, unit: "tsp", size: null })).toBe("2 c. à c.");
    expect(formatQuantite({ quantity: 0.5, unit: "bunch", size: null })).toBe("½ botte");
    expect(formatQuantite({ quantity: 1.75, unit: "bunch", size: null })).toBe("1 ¾ botte");
    expect(formatQuantite({ quantity: 2.25, unit: "slice", size: null })).toBe("2 ¼ tranches");
    expect(formatQuantite({ quantity: 1.3, unit: "can", size: null })).toBe("1 ¼ boîte");
    expect(formatQuantite({ quantity: 4, unit: "packet", size: null })).toBe("4 paquets");
    expect(formatQuantite({ quantity: 1, unit: "sachet", size: null })).toBe("1 sachet");
    expect(formatQuantite({ quantity: 3, unit: "handful", size: null })).toBe("3 poignées");
    expect(formatQuantite({ quantity: 1, unit: "drizzle", size: null })).toBe("1 filet");
  });

  // Moins d'un huitième : le quart l'exagérerait, la quantité garde ses décimales.
  it("garde ses décimales à un compte trop petit pour un quart", () => {
    expect(formatQuantite({ quantity: 0.1, unit: "pinch", size: null })).toBe("0,1 pincée");
  });

  it("écrit une pièce sans taille par son seul nombre", () => {
    expect(formatQuantite({ quantity: 2, unit: "piece", size: null })).toBe("2");
    expect(formatQuantite({ quantity: 0.5, unit: "piece", size: null })).toBe("½");
  });

  it("écrit une pièce d'une taille avec sa taille, accordée", () => {
    expect(formatQuantite({ quantity: 2, unit: "piece", size: "medium" })).toBe("2 pièces moyennes");
    expect(formatQuantite({ quantity: 1, unit: "piece", size: "large" })).toBe("1 grosse pièce");
    expect(formatQuantite({ quantity: 1.5, unit: "piece", size: "small" })).toBe("1 ½ petite pièce");
  });

  it("met une quantité à l'échelle d'un autre nombre de portions", () => {
    expect(quantitePour(200, 4, 2)).toBe(100);
    expect(quantitePour(3, 4, 6)).toBe(4.5);
    expect(quantitePour(1, 3, 3)).toBe(1);
  });

  it("demande la conversion qui manque pour peser une ligne", () => {
    expect(conversionAttendue({ unit: "g", size: null })).toBeNull();
    expect(conversionAttendue({ unit: "kg", size: null })).toBeNull();
    // Un volume se pèse par la densité de l'aliment.
    expect(conversionAttendue({ unit: "cl", size: null })).toEqual({ unit: "ml", size: null });
    expect(conversionAttendue({ unit: "l", size: null })).toEqual({ unit: "ml", size: null });
    expect(conversionAttendue({ unit: "ml", size: null })).toEqual({ unit: "ml", size: null });
    expect(conversionAttendue({ unit: "tbsp", size: null })).toEqual({ unit: "tbsp", size: null });
    expect(conversionAttendue({ unit: "piece", size: "medium" })).toEqual({ unit: "piece", size: "medium" });
    expect(conversionAttendue({ unit: "piece", size: null })).toEqual({ unit: "piece", size: null });
  });

  // Seule une pièce a une taille : une taille égarée sur une autre unité n'est pas demandée.
  it("ne demande de taille que pour une pièce", () => {
    expect(conversionAttendue({ unit: "slice", size: "large" })).toEqual({ unit: "slice", size: null });
  });
});

describe("ce que contient une recette", () => {
  it("arrondit les grammes d'une portion", () => {
    expect(formatGrammesArrondis(22.6)).toBe("23 g");
    expect(formatGrammesArrondis(0.4)).toBe("0 g");
    expect(formatGrammesArrondis(1234)).toBe(`${nombre(1234)} g`);
  });

  it("ne dit rien quand tout est compté", () => {
    expect(avertissementNutrition(nutrition())).toBeNull();
  });

  it("compte les ingrédients sans poids, au singulier et au pluriel", () => {
    expect(avertissementNutrition(nutrition({ missing_grams: 1 }))).toBe(
      "1 ingrédient sans poids connu n'est pas compté."
    );
    expect(avertissementNutrition(nutrition({ missing_grams: 3 }))).toBe(
      "3 ingrédients sans poids connu ne sont pas comptés."
    );
  });

  // Les valeurs inconnues se nomment dans l'ordre de la fiche d'un aliment, pas dans celui reçu.
  it("nomme les valeurs inconnues dans l'ordre des nutriments, après les poids manquants", () => {
    expect(avertissementNutrition(nutrition({ unknown: ["fiber_100g", "kcal_100g"] }))).toBe(
      "Valeurs inconnues d'un ingrédient au moins, comptées pour zéro : énergie, fibres."
    );
    expect(avertissementNutrition(nutrition({ missing_grams: 1, unknown: ["salt_100g"] }))).toBe(
      "1 ingrédient sans poids connu n'est pas compté. Valeurs inconnues d'un ingrédient au moins, comptées pour zéro : sel."
    );
  });

  it("ne garde que le régime le plus strict", () => {
    expect(libellesRegime({ vegan: true, vegetarian: true, pork_free: true }, 3)).toEqual(["Végane"]);
    expect(libellesRegime({ vegan: false, vegetarian: true, pork_free: true }, 3)).toEqual(["Végétarienne"]);
    expect(libellesRegime({ vegan: false, vegetarian: false, pork_free: true }, 3)).toEqual(["Sans porc"]);
    expect(libellesRegime({ vegan: false, vegetarian: false, pork_free: false }, 3)).toEqual([]);
  });

  // Une recette vide a tous les régimes : les afficher ne voudrait rien dire.
  it("n'affiche aucun régime pour une recette sans ingrédient", () => {
    expect(libellesRegime({ vegan: true, vegetarian: true, pork_free: true }, 0)).toEqual([]);
  });

  it("nomme un allergène et les aliments qui l'apportent", () => {
    expect(libelleAllergene({ allergen: "milk", via: ["Crème légère", "Chèvre frais"] })).toBe(
      "Lait (Crème légère, Chèvre frais)"
    );
  });
});

describe("la saisie : les lignes", () => {
  it("compose la clé d'erreur d'une ligne de son champ et de sa clé", () => {
    expect(cleDErreur("quantity", "ligne-3")).toBe("quantity:ligne-3");
  });

  it("ouvre une ligne neuve en grammes, quantité à saisir, chacune avec sa clé", () => {
    const premiere = ingredientDepuis({ id: "a1", name: "Oignon" });
    const seconde = ingredientDepuis({ id: "a1", name: "Oignon" });
    expect(premiere).toEqual({
      cle: premiere.cle,
      id_food: "a1",
      food_name: "Oignon",
      quantity: "",
      unit: "g",
      size: "",
      note: "",
    });
    expect(premiere.cle).toMatch(/^ligne-\d+$/);
    expect(seconde.cle).not.toBe(premiere.cle);
  });

  it("ouvre une étape vide, avec sa clé à elle", () => {
    const premiere = etapeVide();
    const seconde = etapeVide();
    expect(premiere).toEqual({ cle: premiere.cle, text: "", timer_minutes: "" });
    expect(seconde.cle).not.toBe(premiere.cle);
  });

  it("monte et descend une ligne d'un rang, sans toucher la liste reçue", () => {
    const liste = ["a", "b", "c"];
    expect(deplacer(liste, 1, -1)).toEqual(["b", "a", "c"]);
    expect(deplacer(liste, 1, 1)).toEqual(["a", "c", "b"]);
    expect(liste).toEqual(["a", "b", "c"]);
  });

  it("rend une copie inchangée au bord de la liste", () => {
    const liste = ["a", "b"];
    const enHaut = deplacer(liste, 0, -1);
    expect(enHaut).toEqual(["a", "b"]);
    expect(enHaut).not.toBe(liste);
    expect(deplacer(liste, 1, 1)).toEqual(["a", "b"]);
  });
});

describe("la saisie : les étiquettes", () => {
  it("ajoute une étiquette sans ses espaces de bord", () => {
    expect(ajouterEtiquette(["hiver"], "  rapide ")).toEqual({ etiquettes: ["hiver", "rapide"] });
  });

  it("refuse une étiquette vide", () => {
    expect(ajouterEtiquette([], "   ")).toEqual({ erreur: "Saisis une étiquette." });
  });

  it("refuse une étiquette trop longue, et accepte la longueur limite", () => {
    expect(ajouterEtiquette([], "a".repeat(33))).toEqual({ erreur: "32 caractères au plus." });
    expect(ajouterEtiquette([], "a".repeat(32))).toEqual({ etiquettes: ["a".repeat(32)] });
  });

  // Le serveur l'écarterait de même : à la casse près, c'est la même étiquette.
  it("refuse une étiquette déjà posée, à la casse près", () => {
    expect(ajouterEtiquette(["Hiver"], "hiver")).toEqual({ erreur: "Cette étiquette est déjà posée." });
  });

  it("refuse une treizième étiquette", () => {
    const douze = Array.from({ length: 12 }, (_, i) => `etiquette ${i}`);
    expect(ajouterEtiquette(douze, "une de trop")).toEqual({ erreur: "12 étiquettes au plus." });
    expect(ajouterEtiquette(douze.slice(1), "la douzième")).toEqual({
      etiquettes: [...douze.slice(1), "la douzième"],
    });
  });
});

describe("la saisie : ouvrir une recette existante", () => {
  it("met chaque champ en texte, une valeur absente en champ vide", () => {
    const fiche = uneFiche({
      description: "Un plat d'hiver.",
      rest_minutes: null,
      active_minutes: 10,
      fridge_days: null,
      ingredients: [
        {
          ...uneFiche().ingredients[0],
          quantity: 2,
          unit: "piece",
          size: "medium",
          note: "émincés",
        },
        { ...uneFiche().ingredients[0], id: "autre-ligne", size: null, note: null },
      ],
      steps: [
        { id: "etape-1", text: "Rincer.", timer_minutes: null },
        { id: "etape-2", text: "Cuire.", timer_minutes: 20 },
      ],
    });

    const lue = saisieDepuis(fiche);

    expect(lue).toEqual({
      title: "Dahl de lentilles corail, au lait de coco",
      description: "Un plat d'hiver.",
      dish_type: "main",
      servings: "4",
      prep_minutes: "15",
      cook_minutes: "25",
      rest_minutes: "",
      active_minutes: "10",
      fridge_days: "",
      freezable: true,
      freezer_days: "90",
      tags: ["hiver"],
      ingredients: [
        {
          cle: "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
          id_food: "3b2f6c1e-8d4a-4f1b-9c2e-5a6b7c8d9e0f",
          food_name: "Lentille corail, sèche",
          quantity: "2",
          unit: "piece",
          size: "medium",
          note: "émincés",
        },
        {
          cle: "autre-ligne",
          id_food: "3b2f6c1e-8d4a-4f1b-9c2e-5a6b7c8d9e0f",
          food_name: "Lentille corail, sèche",
          quantity: "200",
          unit: "g",
          size: "",
          note: "",
        },
      ],
      steps: [
        { cle: "etape-1", text: "Rincer.", timer_minutes: "" },
        { cle: "etape-2", text: "Cuire.", timer_minutes: "20" },
      ],
    });
    // Les étiquettes sont une copie : la saisie ne modifie pas la fiche en mémoire.
    expect(lue.tags).not.toBe(fiche.tags);
  });

  it("met une description absente en champ vide", () => {
    expect(saisieDepuis(uneFiche({ description: null })).description).toBe("");
  });
});

describe("validerSaisie : la recette", () => {
  it("accepte une recette qui n'a qu'un titre", () => {
    expect(validerSaisie(saisie())).toEqual({});
  });

  it("demande un titre, et le borne", () => {
    expect(validerSaisie(SAISIE_VIDE)).toEqual({ title: "Saisis un titre." });
    expect(validerSaisie(saisie({ title: "   " }))).toEqual({ title: "Saisis un titre." });
    expect(validerSaisie(saisie({ title: "a".repeat(256) }))).toEqual({ title: "255 caractères au plus." });
    expect(validerSaisie(saisie({ title: "a".repeat(255) }))).toEqual({});
  });

  it("borne la description", () => {
    expect(validerSaisie(saisie({ description: "a".repeat(2001) }))).toEqual({
      description: `${nombre(2000)} caractères au plus.`,
    });
    expect(validerSaisie(saisie({ description: "a".repeat(2000) }))).toEqual({});
  });

  it("demande un nombre entier de portions, de 1 à 100", () => {
    const horsBornes = "Un nombre entier de portions, de 1 à 100.";
    expect(validerSaisie(saisie({ servings: "" }))).toEqual({ servings: "Saisis un nombre de portions." });
    expect(validerSaisie(saisie({ servings: "0" }))).toEqual({ servings: horsBornes });
    expect(validerSaisie(saisie({ servings: "101" }))).toEqual({ servings: horsBornes });
    expect(validerSaisie(saisie({ servings: "2,5" }))).toEqual({ servings: horsBornes });
    expect(validerSaisie(saisie({ servings: "beaucoup" }))).toEqual({ servings: horsBornes });
    expect(validerSaisie(saisie({ servings: "100" }))).toEqual({});
    expect(validerSaisie(saisie({ servings: "1" }))).toEqual({});
  });

  it("borne chaque durée de 0 à 2 880 minutes, et accepte une durée vide", () => {
    const horsBornes = `Un nombre entier de minutes, de 0 à ${nombre(2880)}.`;
    expect(validerSaisie(saisie({ prep_minutes: "-1" }))).toEqual({ prep_minutes: horsBornes });
    expect(validerSaisie(saisie({ cook_minutes: "2881" }))).toEqual({ cook_minutes: horsBornes });
    expect(validerSaisie(saisie({ rest_minutes: "1,5" }))).toEqual({ rest_minutes: horsBornes });
    expect(validerSaisie(saisie({ prep_minutes: "2880", cook_minutes: "0", rest_minutes: "0" }))).toEqual({});
  });

  // Le temps actif se passe en préparation ou en cuisson : il ne dépasse pas les deux réunies.
  it("refuse un temps actif plus long que la préparation et la cuisson réunies", () => {
    const tropLong = "Le temps actif ne peut pas dépasser la préparation et la cuisson réunies.";
    expect(validerSaisie(saisie({ prep_minutes: "10", cook_minutes: "15", active_minutes: "26" }))).toEqual({
      active_minutes: tropLong,
    });
    expect(validerSaisie(saisie({ prep_minutes: "10", cook_minutes: "15", active_minutes: "25" }))).toEqual({});
    expect(validerSaisie(saisie({ active_minutes: "5" }))).toEqual({ active_minutes: tropLong });
    expect(validerSaisie(saisie({ active_minutes: "0" }))).toEqual({});
  });

  it("compte pour zéro une préparation fautive, qui a sa propre erreur", () => {
    expect(validerSaisie(saisie({ prep_minutes: "dix", cook_minutes: "5", active_minutes: "10" }))).toEqual({
      prep_minutes: `Un nombre entier de minutes, de 0 à ${nombre(2880)}.`,
      active_minutes: "Le temps actif ne peut pas dépasser la préparation et la cuisson réunies.",
    });
  });

  it("dit seulement la borne d'un temps actif fautif", () => {
    expect(validerSaisie(saisie({ active_minutes: "3000" }))).toEqual({
      active_minutes: `Un nombre entier de minutes, de 0 à ${nombre(2880)}.`,
    });
  });

  it("borne les jours au frigo de 0 à 30", () => {
    expect(validerSaisie(saisie({ fridge_days: "31" }))).toEqual({
      fridge_days: "Un nombre entier de jours, de 0 à 30.",
    });
    expect(validerSaisie(saisie({ fridge_days: "30" }))).toEqual({});
  });

  // Une durée au congélateur n'a de sens que pour une recette congelable : sinon elle ne part pas.
  it("ne borne les jours au congélateur que pour une recette congelable", () => {
    expect(validerSaisie(saisie({ freezable: true, freezer_days: "366" }))).toEqual({
      freezer_days: "Un nombre entier de jours, de 0 à 365.",
    });
    expect(validerSaisie(saisie({ freezable: true, freezer_days: "365" }))).toEqual({});
    expect(validerSaisie(saisie({ freezable: false, freezer_days: "366" }))).toEqual({});
  });
});

describe("validerSaisie : les ingrédients", () => {
  function erreursDe(quantite: string) {
    return validerSaisie(saisie({ ingredients: [ligne({ quantity: quantite })] }));
  }

  it("accepte une quantité positive, décimale à la virgule", () => {
    expect(erreursDe("1,5")).toEqual({});
    expect(erreursDe("1000000")).toEqual({});
  });

  it("met chaque refus de quantité sous sa ligne", () => {
    expect(erreursDe(" ")).toEqual({ "quantity:ligne-a": "Saisis une quantité." });
    expect(erreursDe("un peu")).toEqual({ "quantity:ligne-a": "Saisis un nombre." });
    expect(erreursDe("0")).toEqual({ "quantity:ligne-a": "La quantité doit être supérieure à zéro." });
    expect(erreursDe("-2")).toEqual({ "quantity:ligne-a": "La quantité doit être supérieure à zéro." });
    expect(erreursDe("1000001")).toEqual({ "quantity:ligne-a": `${nombre(1000000)} au plus.` });
  });

  it("borne la précision d'une ligne", () => {
    expect(validerSaisie(saisie({ ingredients: [ligne({ note: "a".repeat(256) })] }))).toEqual({
      "note:ligne-a": "255 caractères au plus.",
    });
  });

  it("distingue les erreurs de deux lignes par leur clé", () => {
    const erreurs = validerSaisie(
      saisie({ ingredients: [ligne({ cle: "l1", quantity: "" }), ligne({ cle: "l2", quantity: "0" })] })
    );
    expect(Object.keys(erreurs)).toEqual(["quantity:l1", "quantity:l2"]);
  });

  it("refuse plus de soixante ingrédients", () => {
    const lignes = (n: number) => Array.from({ length: n }, (_, i) => ligne({ cle: `l${i}` }));
    expect(validerSaisie(saisie({ ingredients: lignes(61) }))).toEqual({
      ingredients: "60 ingrédients au plus.",
    });
    expect(validerSaisie(saisie({ ingredients: lignes(60) }))).toEqual({});
  });
});

describe("validerSaisie : les étapes", () => {
  it("demande le texte de chaque étape, et le borne", () => {
    expect(validerSaisie(saisie({ steps: [etape({ text: "  " })] }))).toEqual({
      "text:etape-a": "Décris l'étape.",
    });
    expect(validerSaisie(saisie({ steps: [etape({ text: "a".repeat(2001) })] }))).toEqual({
      "text:etape-a": `${nombre(2000)} caractères au plus.`,
    });
  });

  // Un minuteur de zéro minute ne sonnerait jamais : il part de une minute.
  it("borne le minuteur de 1 à 2 880 minutes, et le laisse facultatif", () => {
    const horsBornes = `Un nombre entier de minutes, de 1 à ${nombre(2880)}.`;
    expect(validerSaisie(saisie({ steps: [etape({ timer_minutes: "0" })] }))).toEqual({
      "timer_minutes:etape-a": horsBornes,
    });
    expect(validerSaisie(saisie({ steps: [etape({ timer_minutes: "2881" })] }))).toEqual({
      "timer_minutes:etape-a": horsBornes,
    });
    expect(validerSaisie(saisie({ steps: [etape({ timer_minutes: "20" })] }))).toEqual({});
    expect(validerSaisie(saisie({ steps: [etape()] }))).toEqual({});
  });

  it("refuse plus de quarante étapes", () => {
    const etapes = (n: number) => Array.from({ length: n }, (_, i) => etape({ cle: `e${i}` }));
    expect(validerSaisie(saisie({ steps: etapes(41) }))).toEqual({ steps: "40 étapes au plus." });
    expect(validerSaisie(saisie({ steps: etapes(40) }))).toEqual({});
  });
});

describe("corpsDepuis", () => {
  it("envoie la recette entière, nombres convertis et textes sans espaces de bord", () => {
    const corps = corpsDepuis(
      saisie({
        title: "  Dahl de lentilles  ",
        description: "  Un plat d'hiver. ",
        dish_type: "starter",
        servings: "6",
        prep_minutes: "15",
        cook_minutes: "",
        rest_minutes: "0",
        active_minutes: "10",
        fridge_days: "3",
        freezable: true,
        freezer_days: "90",
        tags: ["hiver"],
        ingredients: [
          ligne({ quantity: "1,5", unit: "kg", note: "  rincées " }),
          ligne({ cle: "l2", quantity: "2", unit: "piece", size: "medium" }),
        ],
        steps: [etape({ text: "  Rincer.  ", timer_minutes: "5" }), etape({ cle: "e2", text: "Cuire." })],
      })
    );

    expect(corps).toEqual({
      title: "Dahl de lentilles",
      description: "Un plat d'hiver.",
      dish_type: "starter",
      servings: 6,
      prep_minutes: 15,
      cook_minutes: null,
      rest_minutes: 0,
      active_minutes: 10,
      fridge_days: 3,
      freezable: true,
      freezer_days: 90,
      tags: ["hiver"],
      ingredients: [
        {
          id_food: "3b2f6c1e-8d4a-4f1b-9c2e-5a6b7c8d9e0f",
          quantity: 1.5,
          unit: "kg",
          size: null,
          note: "rincées",
        },
        {
          id_food: "3b2f6c1e-8d4a-4f1b-9c2e-5a6b7c8d9e0f",
          quantity: 2,
          unit: "piece",
          size: "medium",
          note: null,
        },
      ],
      steps: [
        { text: "Rincer.", timer_minutes: 5 },
        { text: "Cuire.", timer_minutes: null },
      ],
    });
  });

  it("envoie une description vide comme absente", () => {
    expect(corpsDepuis(saisie({ description: "   " })).description).toBeNull();
  });

  // Une taille restée choisie avant un changement d'unité ne part pas : seule une pièce en a une.
  it("n'envoie la taille que pour une pièce qui en a une", () => {
    const corps = corpsDepuis(
      saisie({
        ingredients: [
          ligne({ unit: "slice", size: "large" }),
          ligne({ cle: "l2", unit: "piece", size: "" }),
        ],
      })
    );
    expect(corps.ingredients.map((l) => l.size)).toEqual([null, null]);
  });

  // La durée au congélateur ne vaut que pour une recette congelable.
  it("n'envoie pas de durée au congélateur pour une recette qui ne se congèle pas", () => {
    expect(corpsDepuis(saisie({ freezable: false, freezer_days: "90" })).freezer_days).toBeNull();
  });
});
