// Tests unitaires de la règle d'un mot de passe choisi (src/lib/motDePasse.ts).
import { describe, expect, it } from "vitest";
import {
  erreurMotDePasse,
  isPasswordStrong,
  MOT_DE_PASSE_FAIBLE,
  MOT_DE_PASSE_MAX,
  MOT_DE_PASSE_TROP_LONG,
} from "../../src/lib/motDePasse";

describe("isPasswordStrong", () => {
  it("valide un mot de passe qui satisfait les cinq critères", () => {
    expect(isPasswordStrong("Motdepasse1!")).toBe(true);
  });

  it.each([
    ["trop court", "Mdp1!"],
    ["sans majuscule", "motdepasse1!"],
    ["sans minuscule", "MOTDEPASSE1!"],
    ["sans caractère spécial", "Motdepasse11"],
    ["sans chiffre", "Motdepasse!!"],
    ["vide", ""],
  ])("refuse un mot de passe %s", (_cas, motDePasse) => {
    expect(isPasswordStrong(motDePasse)).toBe(false);
  });
});

describe("erreurMotDePasse", () => {
  it("n'a rien à redire à un mot de passe robuste", () => {
    expect(erreurMotDePasse("Motdepasse1!")).toBeUndefined();
  });

  it("dit qu'un mot de passe ne respecte pas les critères", () => {
    expect(erreurMotDePasse("motdepasse")).toBe(MOT_DE_PASSE_FAIBLE);
  });

  /* La borne du serveur : au-delà, il refuse l'envoi, qu'un écran prendrait pour un lien mort ou
     une session expirée. Elle prime sur les critères, que le mot de passe remplit pourtant. */
  it("dit qu'un mot de passe dépasse la borne du serveur, borne incluse", () => {
    const aLaBorne = `Aa1!${"x".repeat(MOT_DE_PASSE_MAX - 4)}`;

    expect(erreurMotDePasse(aLaBorne)).toBeUndefined();
    expect(erreurMotDePasse(`${aLaBorne}x`)).toBe(MOT_DE_PASSE_TROP_LONG);
    expect(MOT_DE_PASSE_TROP_LONG).toBe("Le mot de passe ne doit pas dépasser 128 caractères.");
  });
});
