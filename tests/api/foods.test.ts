// Tests unitaires du client API des aliments (src/api/foods.ts) : une fonction par route du
// serveur, le jeton en en-tête, les identifiants encodés dans le chemin, rien d'envoyé à vide.
import { describe, expect, it } from "vitest";
import { FoodsAPI } from "../../src/api/foods";
import { BASE, dernierAppel, fetchFactice, JETON, reponse, utiliserFetchFactice } from "./fetchFactice";

utiliserFetchFactice();

const corpsEnvoye = () => JSON.parse(dernierAppel().init.body as string);

describe("FoodsAPI.getAll", () => {
  it("lit la liste sans paramètre quand aucun n'est donné", async () => {
    const page = { data: [], total: 0, page: 1, limit: 25 };
    fetchFactice.mockResolvedValueOnce(reponse(200, page));

    await expect(FoodsAPI.getAll(JETON)).resolves.toEqual(page);

    const { url, init } = dernierAppel();
    expect(url).toBe(`${BASE}/api/foods`);
    expect(init.method).toBeUndefined();
    expect(init.headers.Authorization).toBe(`Bearer ${JETON}`);
  });

  it("transmet la page, la taille de page et la recherche, sans rien de vide", async () => {
    await FoodsAPI.getAll(JETON, { page: 2, limit: 25, search: "crème fraîche" });
    expect(dernierAppel().url).toBe(`${BASE}/api/foods?page=2&limit=25&search=cr%C3%A8me+fra%C3%AEche`);

    await FoodsAPI.getAll(JETON, { page: 1, limit: undefined, search: "" });
    expect(dernierAppel().url).toBe(`${BASE}/api/foods?page=1`);
  });
});

describe("FoodsAPI : la fiche", () => {
  it("lit la fiche demandée, l'identifiant encodé", async () => {
    const fiche = { id: "a1", name: "Abricot, cru", conversions: [] };
    fetchFactice.mockResolvedValueOnce(reponse(200, fiche));

    await expect(FoodsAPI.getById(JETON, "a1")).resolves.toEqual(fiche);
    expect(dernierAppel().url).toBe(`${BASE}/api/foods/a1`);

    await FoodsAPI.getById(JETON, "a 1/2");
    expect(dernierAppel().url).toBe(`${BASE}/api/foods/a%201%2F2`);
  });

  it("crée un aliment par un POST de son corps", async () => {
    const corps = {
      name: "Pâte à tartiner maison",
      kcal_100g: 540,
      protein_100g: null,
      carbs_100g: null,
      sugars_100g: null,
      fat_100g: null,
      saturated_fat_100g: null,
      fiber_100g: null,
      salt_100g: null,
      allergens: ["milk" as const, "nuts" as const],
      diet_markers: [],
    };

    await FoodsAPI.create(JETON, corps);

    const { url, init } = dernierAppel();
    expect(url).toBe(`${BASE}/api/foods`);
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe(`Bearer ${JETON}`);
    expect(corpsEnvoye()).toEqual(corps);
  });

  it("modifie un aliment par un PATCH de ses seuls champs envoyés", async () => {
    await FoodsAPI.update(JETON, "a1", { allergens: ["gluten"], diet_markers: [] });

    const { url, init } = dernierAppel();
    expect(url).toBe(`${BASE}/api/foods/a1`);
    expect(init.method).toBe("PATCH");
    expect(corpsEnvoye()).toEqual({ allergens: ["gluten"], diet_markers: [] });
  });
});

describe("FoodsAPI : les conversions", () => {
  it("ajoute une conversion sous l'aliment", async () => {
    await FoodsAPI.createConversion(JETON, "a1", { unit: "piece", size: "medium", grams: 120 });

    const { url, init } = dernierAppel();
    expect(url).toBe(`${BASE}/api/foods/a1/conversions`);
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe(`Bearer ${JETON}`);
    expect(corpsEnvoye()).toEqual({ unit: "piece", size: "medium", grams: 120 });
  });

  it("modifie le poids d'une conversion, les deux identifiants encodés", async () => {
    await FoodsAPI.updateConversion(JETON, "a 1", "c/2", { grams: 13 });

    const { url, init } = dernierAppel();
    expect(url).toBe(`${BASE}/api/foods/a%201/conversions/c%2F2`);
    expect(init.method).toBe("PATCH");
    expect(corpsEnvoye()).toEqual({ grams: 13 });
  });

  it("supprime une conversion, sans corps", async () => {
    fetchFactice.mockResolvedValueOnce(reponse(204, null));

    await FoodsAPI.removeConversion(JETON, "a1", "c2");

    const { url, init } = dernierAppel();
    expect(url).toBe(`${BASE}/api/foods/a1/conversions/c2`);
    expect(init.method).toBe("DELETE");
    expect(init.headers.Authorization).toBe(`Bearer ${JETON}`);
    expect(init.body).toBeUndefined();
  });
});
