// Tests unitaires du client API de l'historique (src/api/historique.ts).
import { describe, expect, it } from "vitest";
import { HistoriqueAPI } from "../../src/api/historique";
import { BASE, fetchFactice, JETON, reponseJson, utiliserFetchFactice } from "./fetchFactice";

utiliserFetchFactice({ entries: [], has_more: false, total: 0 });

function urlAppelee() {
  return fetchFactice.mock.calls[0][0] as string;
}

describe("HistoriqueAPI.get", () => {
  it("interroge la fiche demandée, sans paramètre superflu", async () => {
    await HistoriqueAPI.get(JETON, "article", "4871");

    expect(urlAppelee()).toBe(`${BASE}/api/history/article/4871`);
    const options = fetchFactice.mock.calls[0][1] as {
      method?: string;
      headers: Record<string, string>;
    };
    expect(options.headers.Authorization).toBe(`Bearer ${JETON}`);
    // Lecture seule : la table est en ajout seul, aucune écriture ne part d'ici.
    expect(options.method).toBeUndefined();
  });

  it("transmet la taille de page et le curseur", async () => {
    await HistoriqueAPI.get(JETON, "article", "abc", { limit: 25, cursor: 42 });

    expect(urlAppelee()).toBe(`${BASE}/api/history/article/abc?limit=25&cursor=42`);
  });

  it("transmet les filtres, la recherche et le sens de lecture", async () => {
    await HistoriqueAPI.get(JETON, "article", "4871", {
      action: "deleted",
      author: "systeme",
      search: "stylo",
      order: "oldest",
    });

    expect(urlAppelee()).toBe(
      `${BASE}/api/history/article/4871?action=deleted&author=systeme&search=stylo&order=oldest`
    );
  });

  /* Un filtre VIDE n'est pas envoyé : une chaîne vide serait un filtre sur rien, que le schéma
     du serveur refuserait, là où l'absence veut dire « tout ». */
  it("n'envoie pas les filtres laissés vides", async () => {
    await HistoriqueAPI.get(JETON, "article", "4871", {
      action: "",
      author: "",
      search: "",
      cursor: undefined,
    });

    expect(urlAppelee()).toBe(`${BASE}/api/history/article/4871`);
  });

  /* Une clé primaire peut contenir n'importe quoi, et l'identifiant voyage dans le CHEMIN : sans
     encodage, une barre oblique changerait de route. */
  it("encode l'identifiant dans le chemin", async () => {
    await HistoriqueAPI.get(JETON, "article", "A 00/01");

    expect(urlAppelee()).toBe(`${BASE}/api/history/article/A%2000%2F01`);
  });

  it("rend la page telle que le serveur l'envoie", async () => {
    const page = { entries: [{ id: 9 }], has_more: true, total: 134 };
    fetchFactice.mockResolvedValue(reponseJson(page));

    await expect(HistoriqueAPI.get(JETON, "article", "1")).resolves.toEqual(page);
  });
});
