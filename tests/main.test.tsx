import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

/* Test du point de montage de l'application (src/main.tsx).

   Ce fichier ne contient « que » le montage, et il est pourtant mesuré comme les autres : c'est
   le seul endroit qui relie l'application à la page réelle. Un identifiant d'ancre changé dans
   index.html, un défaut d'export d'App, et l'application ne s'affiche pas du tout, sans
   qu'aucun autre test ne s'en aperçoive (tous montent App eux-mêmes). Il porte aussi le mode
   strict de React, qui double les rendus en développement et révèle les effets non idempotents. */

const pageDEntree = readFileSync(resolve(process.cwd(), "index.html"), "utf8");

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  window.history.pushState({}, "", "/");
  // Même ancre que index.html : main.tsx la cherche par cet identifiant exact.
  const racine = document.createElement("div");
  racine.id = "root";
  document.body.appendChild(racine);
});

afterEach(() => {
  document.getElementById("root")?.remove();
});

describe("point de montage", () => {
  // Les deux bouts du raccord : l'ancre que main.tsx cherche, et le script qui charge main.tsx.
  it("la page d'entrée porte l'ancre #root et charge le point de montage", () => {
    expect(pageDEntree).toContain('<div id="root"></div>');
    expect(pageDEntree).toContain('<script type="module" src="/src/main.tsx"></script>');
    expect(pageDEntree).toContain('<html lang="fr">');
  });

  it("monte l'application dans l'élément #root de la page, sans session", async () => {
    await import("../src/main");

    // Sans session, l'application aboutit à l'écran de connexion : la chaîne complète
    // (createRoot, mode strict, App, fournisseurs, routeur) a donc bien tourné.
    expect(await screen.findByRole("heading", { name: "Connexion" })).toBeInTheDocument();
    const racine = document.getElementById("root") as HTMLElement;
    expect(racine.childElementCount).toBeGreaterThan(0);
    // L'écran est bien monté DANS l'ancre, pas à côté.
    expect(racine).toContainElement(screen.getByRole("heading", { name: "Connexion" }));
  });
});
