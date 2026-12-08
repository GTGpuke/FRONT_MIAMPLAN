// Tests unitaires du client API des articles (src/api/articles.ts) : une fonction par route du
// serveur, le jeton en en-tête, et rien d'envoyé à vide.
import { describe, expect, it } from "vitest";
import { ArticlesAPI } from "../../src/api/articles";
import { BASE, dernierAppel, fetchFactice, JETON, reponse, utiliserFetchFactice } from "./fetchFactice";

utiliserFetchFactice();

describe("ArticlesAPI.getAll", () => {
  it("lit la liste sans paramètre quand aucun n'est donné", async () => {
    const page = { data: [], total: 0, page: 1, limit: 25 };
    fetchFactice.mockResolvedValueOnce(reponse(200, page));

    await expect(ArticlesAPI.getAll(JETON)).resolves.toEqual(page);

    const { url, init } = dernierAppel();
    expect(url).toBe(`${BASE}/api/articles`);
    expect(init.method).toBeUndefined();
    expect(init.headers.Authorization).toBe(`Bearer ${JETON}`);
  });

  it("transmet la page, la taille de page et la recherche", async () => {
    await ArticlesAPI.getAll(JETON, { page: 3, limit: 10, search: "stylo bille" });

    expect(dernierAppel().url).toBe(`${BASE}/api/articles?page=3&limit=10&search=stylo+bille`);
  });

  /* Un paramètre absent ou vide n'est pas envoyé : le schéma du serveur refuserait une recherche
     vide, là où l'absence veut dire « tout ». */
  it("n'envoie ni la recherche vide ni un paramètre absent", async () => {
    await ArticlesAPI.getAll(JETON, { page: 1, limit: undefined, search: "" });

    expect(dernierAppel().url).toBe(`${BASE}/api/articles?page=1`);
  });
});

describe("ArticlesAPI.getById", () => {
  it("lit la fiche demandée", async () => {
    const article = { id: "a1", reference: "REF-001", name: "Stylo bille bleu" };
    fetchFactice.mockResolvedValueOnce(reponse(200, article));

    await expect(ArticlesAPI.getById(JETON, "a1")).resolves.toEqual(article);

    const { url, init } = dernierAppel();
    expect(url).toBe(`${BASE}/api/articles/a1`);
    expect(init.headers.Authorization).toBe(`Bearer ${JETON}`);
  });

  // L'identifiant voyage dans le chemin : sans encodage, une barre oblique changerait de route.
  it("encode l'identifiant dans le chemin", async () => {
    await ArticlesAPI.getById(JETON, "a 1/2");

    expect(dernierAppel().url).toBe(`${BASE}/api/articles/a%201%2F2`);
  });
});

describe("ArticlesAPI.create", () => {
  it("poste le corps de l'article en JSON", async () => {
    const corps = {
      reference: "REF-002",
      name: "Cahier ligné",
      price: 4.5,
      comment: null,
      is_active: true,
    };
    await ArticlesAPI.create(JETON, corps);

    const { url, init } = dernierAppel();
    expect(url).toBe(`${BASE}/api/articles`);
    expect(init.method).toBe("POST");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(init.headers.Authorization).toBe(`Bearer ${JETON}`);
    expect(JSON.parse(init.body as string)).toEqual(corps);
  });
});

describe("ArticlesAPI.update", () => {
  it("envoie en PATCH les seuls champs donnés, sur la fiche encodée", async () => {
    await ArticlesAPI.update(JETON, "a/1", { price: null });

    const { url, init } = dernierAppel();
    expect(url).toBe(`${BASE}/api/articles/a%2F1`);
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(init.body as string)).toEqual({ price: null });
  });
});

describe("ArticlesAPI.remove", () => {
  it("supprime la fiche et rend null sur une réponse sans contenu", async () => {
    fetchFactice.mockResolvedValueOnce(reponse(204, null));

    await expect(ArticlesAPI.remove(JETON, "a 1")).resolves.toBeNull();

    const { url, init } = dernierAppel();
    expect(url).toBe(`${BASE}/api/articles/a%201`);
    expect(init.method).toBe("DELETE");
    expect(init.headers.Authorization).toBe(`Bearer ${JETON}`);
    // Aucun corps : pas d'en-tête de contenu JSON à annoncer.
    expect("Content-Type" in init.headers).toBe(false);
  });
});
