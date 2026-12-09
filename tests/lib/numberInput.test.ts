// Tests unitaires des conversions de saisies numériques (src/lib/numberInput.ts).
import { describe, expect, it } from "vitest";
import { toAmountString, toNumberOrNull } from "../../src/lib/numberInput";

describe("toNumberOrNull", () => {
  it("retourne null pour une saisie vide ou composée d'espaces", () => {
    expect(toNumberOrNull("")).toBeNull();
    expect(toNumberOrNull("   ")).toBeNull();
  });

  it("convertit une saisie avec un point décimal", () => {
    expect(toNumberOrNull("3.5")).toBe(3.5);
    expect(toNumberOrNull("42")).toBe(42);
  });

  it("accepte la virgule décimale à la française", () => {
    expect(toNumberOrNull("3,5")).toBe(3.5);
    expect(toNumberOrNull("0,01")).toBe(0.01);
  });

  it("tolère les espaces autour de la saisie", () => {
    expect(toNumberOrNull(" 42 ")).toBe(42);
  });

  it("retourne null pour une saisie non numérique", () => {
    expect(toNumberOrNull("abc")).toBeNull();
    expect(toNumberOrNull("3,5,7")).toBeNull();
  });

  it("rejette l'infini : seule une valeur finie est retournée", () => {
    expect(toNumberOrNull("Infinity")).toBeNull();
  });

  it("ne remplace que la première virgule : un séparateur de milliers rend la saisie invalide", () => {
    // Comportement réel : replace(",", ".") ne touche que la première occurrence.
    expect(toNumberOrNull("1,234,5")).toBeNull();
  });

  it("accepte les nombres négatifs", () => {
    expect(toNumberOrNull("-2,5")).toBe(-2.5);
  });
});

describe("toAmountString", () => {
  it("formate une valeur à deux décimales avec un point", () => {
    expect(toAmountString(4)).toBe("4.00");
    expect(toAmountString(3.456)).toBe("3.46");
  });

  it("retourne une chaîne vide quand la valeur est absente", () => {
    expect(toAmountString(null)).toBe("");
    expect(toAmountString(undefined)).toBe("");
  });

  it("traite zéro comme une valeur présente", () => {
    expect(toAmountString(0)).toBe("0.00");
  });
});
