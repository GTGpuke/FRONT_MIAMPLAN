import { describe, expect, it } from "vitest";
import { AuthAPI } from "../../src/api/auth";
import { BASE, dernierAppel, fetchFactice, JETON, reponseJson, utiliserFetchFactice } from "./fetchFactice";

// Tests unitaires du client API d'authentification (src/api/auth.ts).

utiliserFetchFactice();

describe("AuthAPI.login", () => {
  it("poste email, mot de passe et remember sans en-tête d'autorisation", async () => {
    fetchFactice.mockResolvedValueOnce(reponseJson({ token: "nouveau-jeton" }));
    const resultat = await AuthAPI.login("camille@exemple.invalid", "secret", true);
    const { url, init } = dernierAppel();
    expect(url).toBe(`${BASE}/api/auth/login`);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({
      email: "camille@exemple.invalid",
      password: "secret",
      remember: true,
    });
    expect("Authorization" in init.headers).toBe(false);
    expect(resultat).toEqual({ token: "nouveau-jeton" });
  });
});

describe("AuthAPI.me", () => {
  it("lit le profil de l'administrateur connecté", async () => {
    await AuthAPI.me(JETON);
    const { url, init } = dernierAppel();
    expect(url).toBe(`${BASE}/api/auth/me`);
    expect(init.method).toBeUndefined();
    expect(init.headers.Authorization).toBe(`Bearer ${JETON}`);
  });
});

describe("AuthAPI.updateProfile", () => {
  it("envoie un PATCH sur le profil avec les champs modifiés", async () => {
    await AuthAPI.updateProfile(JETON, { name: "Nouveau Nom" });
    const { url, init } = dernierAppel();
    expect(url).toBe(`${BASE}/api/auth/me`);
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(init.body as string)).toEqual({ name: "Nouveau Nom" });
  });
});

describe("AuthAPI.changePassword", () => {
  it("envoie l'ancien et le nouveau mot de passe en PATCH", async () => {
    await AuthAPI.changePassword(JETON, "ancien", "nouveau");
    const { url, init } = dernierAppel();
    expect(url).toBe(`${BASE}/api/auth/me/password`);
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(init.body as string)).toEqual({
      old_password: "ancien",
      new_password: "nouveau",
    });
  });
});

describe("lien « choisir mon mot de passe »", () => {
  it("checkResetToken poste le jeton du lien, sans session", async () => {
    await AuthAPI.checkResetToken("jeton-du-lien");
    const { url, init } = dernierAppel();
    expect(url).toBe(`${BASE}/api/auth/forgot-password/check`);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ reset_token: "jeton-du-lien" });
    expect("Authorization" in init.headers).toBe(false);
  });

  it("resetPassword poste le jeton de réinitialisation et le nouveau mot de passe", async () => {
    await AuthAPI.resetPassword("jeton-reset", "nouveau-mdp");
    const { url, init } = dernierAppel();
    expect(url).toBe(`${BASE}/api/auth/forgot-password/reset`);
    expect(JSON.parse(init.body as string)).toEqual({
      reset_token: "jeton-reset",
      new_password: "nouveau-mdp",
    });
  });
});
