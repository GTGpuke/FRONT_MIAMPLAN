// Tests unitaires de la lecture d'une page et d'un tri de tableau dans l'adresse (src/lib/pageUrl.ts).
import { describe, expect, it } from "vitest";
import { lirePage, lireTri } from "../../src/lib/pageUrl";

describe("lirePage", () => {
  it("rend la page portée par l'adresse", () => {
    expect(lirePage("3")).toBe(3);
  });

  it("ramène à un entier positif ce qui n'en est pas un, au lieu de vider le tableau", () => {
    expect(lirePage(null)).toBe(1);
    expect(lirePage("")).toBe(1);
    expect(lirePage("0")).toBe(1);
    expect(lirePage("-2")).toBe(1);
    expect(lirePage("abc")).toBe(1);
    expect(lirePage("2.7")).toBe(2);
  });
});

describe("lireTri", () => {
  const COLONNES = ["name", "email"] as const;

  it("rend le tri porté par l'adresse", () => {
    expect(lireTri("name", "asc", COLONNES)).toEqual({ column: "name", direction: "asc" });
    expect(lireTri("email", "desc", COLONNES)).toEqual({ column: "email", direction: "desc" });
  });

  it("laisse l'ordre du serveur pour une colonne inconnue ou un sens invalide", () => {
    expect(lireTri(null, null, COLONNES)).toBeNull();
    expect(lireTri("job_title", "asc", COLONNES)).toBeNull();
    expect(lireTri("name", null, COLONNES)).toBeNull();
    expect(lireTri("name", "haut", COLONNES)).toBeNull();
  });
});
