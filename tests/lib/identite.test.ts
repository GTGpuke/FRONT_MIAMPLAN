// Tests unitaires de l'identité de l'application (src/lib/identite.ts), écrite une seule fois.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CLE_JETON, NOM_APPLICATION, NOM_MARQUE } from "../../src/lib/identite";

describe("identité de l'application", () => {
  it("nomme l'application et la marque", () => {
    expect(NOM_APPLICATION).toBe("MiamPlan");
    expect(NOM_MARQUE).toBe("MiamPlan");
  });

  /* Le nom s'écrit à deux endroits qui ne peuvent pas s'importer l'un l'autre : ce module et le
     <title> de index.html. Changer l'un sans l'autre laisserait l'onglet du navigateur sous
     l'ancien nom. */
  it("porte le même nom que le titre de la page", () => {
    const page = readFileSync(resolve(process.cwd(), "index.html"), "utf8");
    expect(page).toContain(`<title>${NOM_APPLICATION}</title>`);
  });

  /* La clé du jeton est propre à l'application : deux applications servies sur la même origine
     ne doivent pas partager leur session. La changer déconnecterait aussi tout le monde. */
  it("range le jeton de session sous une clé propre à l'application", () => {
    expect(CLE_JETON).toBe("miamplan_token");
  });
});
