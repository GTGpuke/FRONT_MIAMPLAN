// Tests unitaires de la règle d'adresse email (src/lib/email.ts), commune à tous les écrans.
import { describe, expect, it } from "vitest";
import { adresseValide, memeAdresse } from "../../src/lib/email";

describe("adresseValide", () => {
  it.each(["camille@test.fr", "  camille@test.fr  ", "c.rousseau@sous.domaine.fr"])(
    "accepte « %s »",
    (adresse) => {
      expect(adresseValide(adresse)).toBe(true);
    }
  );

  // Deux arobases, ou une espace au milieu, ne font pas une adresse.
  it.each(["", "   ", "camille", "camille@test", "@test.fr", "a@b@test.fr", "cam ille@test.fr"])(
    "refuse « %s »",
    (adresse) => {
      expect(adresseValide(adresse)).toBe(false);
    }
  );
});

describe("memeAdresse", () => {
  it("tient pour la même une adresse qui ne diffère que par la casse ou les espaces de bord", () => {
    expect(memeAdresse(" Camille@Test.fr ", "camille@test.fr")).toBe(true);
  });

  it("distingue deux adresses différentes", () => {
    expect(memeAdresse("camille@test.fr", "camille@test.com")).toBe(false);
  });
});
