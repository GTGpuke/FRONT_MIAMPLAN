// Tests unitaires du client API des comptes administrateurs (src/api/admins.ts) : les
// mutations exigent le mot de passe de gestion dans l'en-tête x-management-password.
import { describe, expect, it } from "vitest";
import { AdminsAPI } from "../../src/api/admins";
import { BASE, dernierAppel, JETON, utiliserFetchFactice } from "./fetchFactice";

const MOT_DE_PASSE_GESTION = "secret-maitre";

utiliserFetchFactice();

describe("AdminsAPI.getAll", () => {
  it("lit la liste avec le seul jeton, sans mot de passe de gestion", async () => {
    await AdminsAPI.getAll(JETON);
    const { url, init } = dernierAppel();
    expect(url).toBe(`${BASE}/api/admins`);
    expect(init.headers.Authorization).toBe(`Bearer ${JETON}`);
    expect("x-management-password" in init.headers).toBe(false);
  });
});

describe("AdminsAPI.create", () => {
  it("poste le compte avec le jeton ET le mot de passe de gestion", async () => {
    // Sans mot de passe : le nouvel administrateur choisit le sien par le lien que crée le serveur.
    const corps = { email: "nouvel@exemple.invalid", name: "Nouvel Admin" };
    await AdminsAPI.create(JETON, corps, MOT_DE_PASSE_GESTION);
    const { url, init } = dernierAppel();
    expect(url).toBe(`${BASE}/api/admins`);
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe(`Bearer ${JETON}`);
    expect(init.headers["x-management-password"]).toBe(MOT_DE_PASSE_GESTION);
    expect(JSON.parse(init.body as string)).toEqual(corps);
  });
});

describe("AdminsAPI.update", () => {
  it("envoie un PATCH gardé par le mot de passe de gestion", async () => {
    await AdminsAPI.update(JETON, "42", { name: "Renommé" }, MOT_DE_PASSE_GESTION);
    const { url, init } = dernierAppel();
    expect(url).toBe(`${BASE}/api/admins/42`);
    expect(init.method).toBe("PATCH");
    expect(init.headers["x-management-password"]).toBe(MOT_DE_PASSE_GESTION);
    expect(JSON.parse(init.body as string)).toEqual({ name: "Renommé" });
  });
});

describe("AdminsAPI.remove", () => {
  it("envoie un DELETE gardé par le mot de passe de gestion", async () => {
    await AdminsAPI.remove(JETON, "42", MOT_DE_PASSE_GESTION);
    const { url, init } = dernierAppel();
    expect(url).toBe(`${BASE}/api/admins/42`);
    expect(init.method).toBe("DELETE");
    expect(init.headers["x-management-password"]).toBe(MOT_DE_PASSE_GESTION);
    expect(init.body).toBeUndefined();
  });
});
