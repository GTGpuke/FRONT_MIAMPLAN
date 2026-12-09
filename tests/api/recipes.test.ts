// Tests unitaires du client API des recettes (src/api/recipes.ts) : une fonction par route du
// serveur, le jeton et la clé applicative en en-tête, l'identifiant encodé dans le chemin, les
// types de plat répétés, et rien d'envoyé à vide.
import { describe, expect, it } from "vitest";
import { RecipesAPI } from "../../src/api/recipes";
import type { CorpsRecette } from "../../src/types/RecipeType";
import { BASE, dernierAppel, fetchFactice, JETON, reponse, utiliserFetchFactice } from "./fetchFactice";

utiliserFetchFactice();

const corpsEnvoye = () => JSON.parse(dernierAppel().init.body as string);

const CORPS: CorpsRecette = {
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
  ingredients: [
    { id_food: "3b2f6c1e-8d4a-4f1b-9c2e-5a6b7c8d9e0f", quantity: 200, unit: "g", size: null, note: null },
  ],
  steps: [{ text: "Rincer les lentilles.", timer_minutes: null }],
};

describe("RecipesAPI.getAll", () => {
  it("lit la liste sans paramètre quand aucun n'est donné, jeton et clé applicative en tête", async () => {
    const page = { data: [], total: 0, page: 1, limit: 48 };
    fetchFactice.mockResolvedValueOnce(reponse(200, page));

    await expect(RecipesAPI.getAll(JETON)).resolves.toEqual(page);

    const { url, init } = dernierAppel();
    expect(url).toBe(`${BASE}/api/recipes`);
    expect(init.method).toBeUndefined();
    expect(init.headers.Authorization).toBe(`Bearer ${JETON}`);
    expect("X-App-Key" in init.headers).toBe(true);
  });

  it("transmet la page, la taille de page, la recherche et les filtres", async () => {
    await RecipesAPI.getAll(JETON, {
      page: 2,
      limit: 48,
      search: "crème fraîche",
      freezable: true,
      max_minutes: 30,
    });

    expect(dernierAppel().url).toBe(
      `${BASE}/api/recipes?page=2&limit=48&search=cr%C3%A8me+fra%C3%AEche&freezable=true&max_minutes=30`
    );
  });

  // Une famille de l'écran (« Entrées & salades ») réunit deux types : le paramètre se répète.
  it("répète le type de plat pour chaque type demandé", async () => {
    await RecipesAPI.getAll(JETON, { dish_type: ["starter", "salad"] });
    expect(dernierAppel().url).toBe(`${BASE}/api/recipes?dish_type=starter&dish_type=salad`);

    await RecipesAPI.getAll(JETON, { dish_type: ["main"] });
    expect(dernierAppel().url).toBe(`${BASE}/api/recipes?dish_type=main`);
  });

  // Le schéma du serveur refuserait un paramètre vide : un filtre absent ne part pas.
  it("n'envoie ni paramètre vide ni liste vide", async () => {
    await RecipesAPI.getAll(JETON, { page: 1, limit: undefined, search: "", dish_type: [] });
    expect(dernierAppel().url).toBe(`${BASE}/api/recipes?page=1`);
  });

  // « Non congelable » est un filtre comme un autre : false part, il n'est pas pris pour une absence.
  it("envoie un filtre faux, qui n'est pas une absence", async () => {
    await RecipesAPI.getAll(JETON, { freezable: false });
    expect(dernierAppel().url).toBe(`${BASE}/api/recipes?freezable=false`);
  });
});

describe("RecipesAPI : la fiche", () => {
  it("lit la fiche demandée, l'identifiant encodé", async () => {
    const fiche = { id: "r1", title: "Dahl de lentilles" };
    fetchFactice.mockResolvedValueOnce(reponse(200, fiche));

    await expect(RecipesAPI.getById(JETON, "r1")).resolves.toEqual(fiche);
    const { url, init } = dernierAppel();
    expect(url).toBe(`${BASE}/api/recipes/r1`);
    expect(init.method).toBeUndefined();
    expect(init.headers.Authorization).toBe(`Bearer ${JETON}`);

    await RecipesAPI.getById(JETON, "r 1/2");
    expect(dernierAppel().url).toBe(`${BASE}/api/recipes/r%201%2F2`);
  });

  it("crée une recette par un POST de la recette entière", async () => {
    const creee = { id: "r1", ...CORPS };
    fetchFactice.mockResolvedValueOnce(reponse(201, creee));

    await expect(RecipesAPI.create(JETON, CORPS)).resolves.toEqual(creee);

    const { url, init } = dernierAppel();
    expect(url).toBe(`${BASE}/api/recipes`);
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe(`Bearer ${JETON}`);
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(corpsEnvoye()).toEqual(CORPS);
  });

  // L'écran renvoie toute la recette, ses deux listes comprises : le serveur ne réécrit que ce qui change.
  it("modifie une recette par un PATCH de la recette entière, l'identifiant encodé", async () => {
    await RecipesAPI.update(JETON, "r 1", CORPS);

    const { url, init } = dernierAppel();
    expect(url).toBe(`${BASE}/api/recipes/r%201`);
    expect(init.method).toBe("PATCH");
    expect(init.headers.Authorization).toBe(`Bearer ${JETON}`);
    expect(corpsEnvoye()).toEqual(CORPS);
  });

  it("laisse remonter le refus du serveur", async () => {
    fetchFactice.mockResolvedValueOnce(reponse(404, { error: "Recette introuvable." }));

    await expect(RecipesAPI.getById(JETON, "r1")).rejects.toMatchObject({
      status: 404,
      detail: "Recette introuvable.",
    });
  });
});
