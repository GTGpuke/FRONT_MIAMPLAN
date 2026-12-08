// Tests unitaires de src/lib/food.ts : les listes de référence et leurs libellés, la saisie d'un
// aliment personnel et d'une conversion, et leur affichage. Les mêmes règles vivent côté serveur.
import { describe, expect, it } from "vitest";
import {
  ALLERGENES,
  basculer,
  compteAliments,
  corpsConversionDepuis,
  corpsDepuis,
  dateLisible,
  formatGrammes,
  formatValeur,
  GRAMMES_MAX,
  KCAL_MAX,
  LIBELLE_ALLERGENE,
  libelleConversion,
  MARQUEURS_REGIME,
  NOM_MAX,
  NOM_UNITE,
  NUTRIMENTS,
  provenance,
  SAISIE_CONVERSION_VIDE,
  SAISIE_VIDE,
  saisieDepuis,
  TAILLES,
  UNITES,
  validerConversion,
  validerSaisie,
  valeursDepuis,
  type SaisieAliment,
  type SaisieConversion,
} from "../../src/lib/food";
import type { Food } from "../../src/types/FoodType";

function aliment(surcharge: Partial<Food> = {}): Food {
  return {
    id: "a1",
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

function saisie(valeurs: Partial<SaisieAliment["valeurs"]> = {}, name = "Pâte à tartiner"): SaisieAliment {
  return { name, valeurs: { ...SAISIE_VIDE.valeurs, ...valeurs } };
}

function conversion(surcharge: Partial<SaisieConversion> = {}): SaisieConversion {
  return { unit: "tbsp", size: "", grams: "13", ...surcharge };
}

describe("listes de référence", () => {
  // L'ordre est celui du serveur : la fiche affiche les allergènes dans l'ordre du règlement.
  it("garde les valeurs du serveur, dans son ordre, chacune avec son libellé", () => {
    expect(ALLERGENES).toEqual([
      "gluten",
      "crustaceans",
      "eggs",
      "fish",
      "peanuts",
      "soy",
      "milk",
      "nuts",
      "celery",
      "mustard",
      "sesame",
      "sulphites",
      "lupin",
      "molluscs",
    ]);
    expect(MARQUEURS_REGIME).toEqual(["meat", "pork", "fish", "animal_product"]);
    expect(UNITES).toEqual([
      "ml",
      "tsp",
      "tbsp",
      "piece",
      "slice",
      "bunch",
      "can",
      "packet",
      "sachet",
      "pinch",
      "drizzle",
      "handful",
    ]);
    expect(TAILLES).toEqual(["small", "medium", "large"]);
    expect(LIBELLE_ALLERGENE.nuts).toBe("Fruits à coque");
    expect(NOM_UNITE.tbsp).toBe("Cuillère à soupe");
  });

  it("dit les huit valeurs pour 100 g dans l'ordre d'une étiquette", () => {
    expect(NUTRIMENTS.map(({ colonne }) => colonne)).toEqual([
      "kcal_100g",
      "protein_100g",
      "carbs_100g",
      "sugars_100g",
      "fat_100g",
      "saturated_fat_100g",
      "fiber_100g",
      "salt_100g",
    ]);
  });

  // Les bornes du serveur (food.routes) : les tenir égales évite un refus incompris.
  it("tient les bornes du serveur", () => {
    expect(NOM_MAX).toBe(255);
    expect(KCAL_MAX).toBe(900);
    expect(GRAMMES_MAX).toBe(100000);
  });
});

describe("saisie d'un aliment", () => {
  it("ouvre un aliment existant, une valeur inconnue en champ vide", () => {
    const ouverte = saisieDepuis(aliment());
    expect(ouverte.name).toBe("Abricot, cru");
    expect(ouverte.valeurs.kcal_100g).toBe("42.2");
    expect(ouverte.valeurs.fiber_100g).toBe("");
    expect(ouverte.valeurs.salt_100g).toBe("0");
  });

  it("accepte un nom seul, toutes les valeurs restant inconnues", () => {
    expect(validerSaisie(saisie())).toEqual({});
  });

  it("exige un nom, sans espaces de bord, et le borne", () => {
    expect(validerSaisie(saisie({}, "   "))).toEqual({ name: "Saisis un nom." });
    expect(validerSaisie(saisie({}, "a".repeat(NOM_MAX + 1)))).toEqual({
      name: "255 caractères au plus.",
    });
  });

  it("refuse une valeur illisible, négative ou au-delà du possible pour 100 g", () => {
    expect(
      validerSaisie(
        saisie({ kcal_100g: "901", protein_100g: "abc", fat_100g: "-1", salt_100g: "100.5" })
      )
    ).toEqual({
      kcal_100g: "900 kcal au plus pour 100 g.",
      protein_100g: "Saisis un nombre.",
      fat_100g: "La valeur ne peut pas être négative.",
      salt_100g: "100 g au plus pour 100 g.",
    });
    expect(validerSaisie(saisie({ kcal_100g: "900", carbs_100g: "100", sugars_100g: "0" }))).toEqual({});
  });

  it("envoie le nom sans espaces de bord, et null pour une valeur laissée vide", () => {
    const envoyee = valeursDepuis(saisie({ kcal_100g: "540", salt_100g: "0,2" }, "  Pâte  "));
    expect(envoyee).toEqual({
      name: "Pâte",
      kcal_100g: 540,
      protein_100g: null,
      carbs_100g: null,
      sugars_100g: null,
      fat_100g: null,
      saturated_fat_100g: null,
      fiber_100g: null,
      salt_100g: 0.2,
    });
  });

  it("joint les allergènes et le régime au corps d'une création", () => {
    const corps = corpsDepuis(saisie({ kcal_100g: "540" }), {
      allergens: ["milk"],
      diet_markers: ["animal_product"],
    });
    expect(corps).toMatchObject({
      name: "Pâte à tartiner",
      kcal_100g: 540,
      allergens: ["milk"],
      diet_markers: ["animal_product"],
    });
  });
});

describe("basculer", () => {
  it("ajoute ou retire une valeur, et garde l'ordre de référence", () => {
    expect(basculer(["milk"], "gluten", ALLERGENES)).toEqual(["gluten", "milk"]);
    expect(basculer(["gluten", "milk"], "gluten", ALLERGENES)).toEqual(["milk"]);
  });
});

describe("saisie d'une conversion", () => {
  it("accepte une unité et un poids positif", () => {
    expect(validerConversion(conversion())).toEqual({});
    expect(validerConversion(conversion({ grams: "100000" }))).toEqual({});
  });

  it("exige une unité et un poids", () => {
    expect(validerConversion(SAISIE_CONVERSION_VIDE)).toEqual({
      unit: "Choisis une unité.",
      grams: "Saisis un poids.",
    });
  });

  it("refuse un poids illisible, nul ou au-delà de la borne du serveur", () => {
    expect(validerConversion(conversion({ grams: "abc" }))).toEqual({ grams: "Saisis un nombre." });
    expect(validerConversion(conversion({ grams: "0" }))).toEqual({
      grams: "Le poids doit être supérieur à zéro.",
    });
    expect(validerConversion(conversion({ grams: "100001" }))).toEqual({
      // Une espace fine insécable sépare les milliers, à la française.
      grams: "100\u202f000 g au plus.",
    });
  });

  // Seule une pièce a une taille : une taille restée choisie avant de changer d'unité ne part pas.
  it("n'envoie la taille que pour une pièce", () => {
    expect(corpsConversionDepuis(conversion({ unit: "piece", size: "large", grams: "180" }))).toEqual({
      unit: "piece",
      size: "large",
      grams: 180,
    });
    expect(corpsConversionDepuis(conversion({ unit: "piece", size: "" }))).toEqual({
      unit: "piece",
      size: null,
      grams: 13,
    });
    expect(corpsConversionDepuis(conversion({ unit: "slice", size: "small", grams: "25,5" }))).toEqual({
      unit: "slice",
      size: null,
      grams: 25.5,
    });
  });
});

describe("affichage", () => {
  it("écrit une valeur à la française, « — » quand elle est inconnue", () => {
    expect(formatValeur(42.2, "kcal")).toBe("42,2 kcal");
    expect(formatValeur(0.006, "g")).toBe("0,006 g");
    expect(formatValeur(null, "g")).toBe("—");
    expect(formatGrammes(1234.5)).toBe("1\u202f234,5 g");
  });

  // Zéro s'accorde au singulier, comme en français ; une recherche dit ce qu'elle a trouvé.
  it("compte les aliments de la liste, et ceux d'une recherche", () => {
    expect(compteAliments(0, false)).toBe("0 aliment");
    expect(compteAliments(1, false)).toBe("1 aliment");
    expect(compteAliments(3186, false)).toBe("3 186 aliments");
    expect(compteAliments(0, true)).toBe("0 aliment trouvé");
    expect(compteAliments(1, true)).toBe("1 aliment trouvé");
    expect(compteAliments(2, true)).toBe("2 aliments trouvés");
  });

  it("nomme l'unité d'une conversion, avec la taille d'une pièce", () => {
    expect(libelleConversion({ unit: "tbsp", size: null })).toBe("1 c. à s.");
    expect(libelleConversion({ unit: "piece", size: "medium" })).toBe("1 pièce moyenne");
  });

  it("écrit une date en toutes lettres", () => {
    expect(dateLisible("2026-12-08T10:00:00.000Z")).toBe("8 décembre 2026");
  });

  // Cahier des charges, §17.4 : la version de la table pour Ciqual, les dates pour une saisie.
  it("dit d'où vient l'aliment", () => {
    expect(provenance(aliment())).toBe(
      "Table Ciqual de l'ANSES, version du 3 novembre 2025, code 13000"
    );
    const personnel = aliment({ source: "personal", source_code: null, source_version: null });
    expect(provenance(personnel)).toBe("Aliment personnel, créé le 1 décembre 2026");
    expect(provenance({ ...personnel, updated_at: "2026-12-08T10:00:00.000Z" })).toBe(
      "Aliment personnel, créé le 1 décembre 2026, modifié le 8 décembre 2026"
    );
  });
});
