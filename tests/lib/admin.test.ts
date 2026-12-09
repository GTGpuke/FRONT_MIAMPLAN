// Tests unitaires des règles de saisie d'un administrateur (src/lib/admin.ts), partagées par les
// fenêtres de création et de modification, et de la lecture des refus du mot de passe de gestion.
import { describe, expect, it } from "vitest";
import {
  erreurPoste,
  erreursServeurAdmin,
  managementError,
  POSTE_MAX,
  posteEnvoye,
  validerAdmin,
} from "../../src/lib/admin";
import { HttpError } from "../../src/lib/http";

describe("posteEnvoye", () => {
  it("envoie le poste sans ses espaces de bord", () => {
    expect(posteEnvoye("  Comptabilité ")).toBe("Comptabilité");
  });

  it("envoie un poste vide comme absent", () => {
    expect(posteEnvoye("")).toBeNull();
    expect(posteEnvoye("   ")).toBeNull();
  });
});

describe("erreurPoste", () => {
  it("accepte un poste vide, et un poste à la longueur de la colonne", () => {
    expect(erreurPoste("")).toBeUndefined();
    expect(erreurPoste("x".repeat(POSTE_MAX))).toBeUndefined();
  });

  it("refuse un caractère de trop", () => {
    expect(erreurPoste("x".repeat(POSTE_MAX + 1))).toBe("100 caractères au plus.");
  });

  it("ne compte pas les espaces de bord, qui ne partent pas", () => {
    expect(erreurPoste(` ${"x".repeat(POSTE_MAX)} `)).toBeUndefined();
  });
});

describe("managementError", () => {
  it.each([
    [403, "Mot de passe de gestion invalide."],
    [429, "Trop de tentatives sur le mot de passe de gestion. Réessaie dans quelques minutes."],
    [503, "La gestion des administrateurs n'est pas configurée."],
  ])("dit le refus %i du mot de passe de gestion", (statut, message) => {
    expect(managementError(new HttpError(statut, "refus"))).toBe(message);
  });

  it("laisse tout autre échec à l'appelant", () => {
    expect(managementError(new HttpError(409, "conflit"))).toBeNull();
    expect(managementError(new HttpError(500, "panne"))).toBeNull();
    expect(managementError(new Error("réseau"))).toBeNull();
  });
});

describe("validerAdmin", () => {
  const complete = { name: "Camille Rousseau", email: "camille@test.fr", jobTitle: "", motDePasseGestion: "secret" };

  it("ne dit rien d'une saisie complète", () => {
    expect(validerAdmin(complete)).toEqual({});
  });

  it("dit chaque champ en défaut, sous sa clé", () => {
    expect(validerAdmin({ name: "  ", email: "camille", jobTitle: "x".repeat(POSTE_MAX + 1), motDePasseGestion: "" })).toEqual({
      name: "Saisis le nom de l'administrateur.",
      email: "Saisis une adresse email valide.",
      job_title: `${POSTE_MAX} caractères au plus.`,
      motDePasseGestion: "Saisis le mot de passe de gestion.",
    });
  });

  it("ne dit que le champ en défaut", () => {
    expect(validerAdmin({ ...complete, motDePasseGestion: "" })).toEqual({ motDePasseGestion: "Saisis le mot de passe de gestion." });
  });
});

describe("erreursServeurAdmin", () => {
  it("met une adresse déjà prise (409) sous l'adresse", () => {
    expect(erreursServeurAdmin(new HttpError(409, "conflit"))).toEqual({
      email: "Un administrateur avec cet email existe déjà.",
    });
  });

  it("met un refus du mot de passe de gestion sous son champ", () => {
    expect(erreursServeurAdmin(new HttpError(403, "refus"))).toEqual({ motDePasseGestion: "Mot de passe de gestion invalide." });
  });

  it("laisse tout autre échec à l'appelant", () => {
    expect(erreursServeurAdmin(new HttpError(500, "panne"))).toBeNull();
    expect(erreursServeurAdmin(new Error("réseau"))).toBeNull();
  });
});
