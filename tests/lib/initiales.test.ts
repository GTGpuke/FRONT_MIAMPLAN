// Tests unitaires des initiales d'une personne (src/lib/initiales.ts), telles qu'elles s'affichent
// dans une pastille ronde : l'avatar de la barre de navigation et le bandeau du profil lisent la
// même règle.
import { describe, expect, it } from "vitest";
import { initiales } from "../../src/lib/initiales";

describe("initiales", () => {
  it("prend la première lettre du prénom et du nom, en capitales", () => {
    expect(initiales("Camille Rousseau")).toBe("CR");
    expect(initiales("camille rousseau")).toBe("CR");
  });

  it("n'en donne qu'une pour un prénom seul", () => {
    expect(initiales("Camille")).toBe("C");
  });

  // Deux lettres au plus : au-delà, la pastille ne les contient plus.
  it("s'arrête aux deux premières pour un nom composé", () => {
    expect(initiales("Camille de la Rousseau")).toBe("CD");
  });

  it("met aussi en capitales une initiale accentuée", () => {
    expect(initiales("élodie étienne")).toBe("ÉÉ");
  });

  // Une espace en trop ne doit ni décaler ni faire échouer le monogramme.
  it("ignore les espaces en trop", () => {
    expect(initiales("Camille  Rousseau")).toBe("CR");
    expect(initiales(" Camille Rousseau")).toBe("CR");
  });

  it("rend une chaîne vide pour un nom vide", () => {
    expect(initiales("")).toBe("");
  });
});
