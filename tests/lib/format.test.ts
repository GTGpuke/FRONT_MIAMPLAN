// Tests unitaires des formatages d'affichage partagés (src/lib/format.ts).
import { describe, expect, it } from "vitest";
import { formatPrice, formatPriceOrDash } from "../../src/lib/format";

// toLocaleString("fr-FR") sépare les milliers par une espace insécable étroite (U+202F)
// et utilise la virgule décimale : on compare après normalisation des espaces.
function normaliserEspaces(s: string): string {
  return s.replace(/[\u202f\u00a0]/g, " ");
}

describe("formatPrice", () => {
  it("affiche deux décimales et le symbole euro", () => {
    expect(normaliserEspaces(formatPrice(10))).toBe("10,00 €");
    expect(normaliserEspaces(formatPrice(3.5))).toBe("3,50 €");
  });

  it("sépare les milliers à la française", () => {
    expect(normaliserEspaces(formatPrice(1234.5))).toBe("1 234,50 €");
  });

  it("borne à deux décimales en arrondissant", () => {
    expect(normaliserEspaces(formatPrice(2.999))).toBe("3,00 €");
  });

  it("conserve les centimes même sur un montant rond", () => {
    expect(normaliserEspaces(formatPrice(164))).toBe("164,00 €");
  });
});

describe("formatPriceOrDash", () => {
  it("affiche le tiret d'une valeur absente quand rien n'est renseigné", () => {
    expect(formatPriceOrDash(null)).toBe("—");
    expect(formatPriceOrDash(undefined)).toBe("—");
  });

  it("formate la valeur comme un prix quand elle est renseignée", () => {
    expect(normaliserEspaces(formatPriceOrDash(163.5))).toBe("163,50 €");
  });

  it("traite zéro comme une valeur renseignée, pas comme une absence", () => {
    expect(normaliserEspaces(formatPriceOrDash(0))).toBe("0,00 €");
  });
});
