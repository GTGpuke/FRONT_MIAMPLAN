import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { CarteRecette } from "../../../src/components/recipes/CarteRecette";
import type { RecipeSummary } from "../../../src/types/RecipeType";
import { ID_RECETTE, uneRecette } from "../../integration/gabarits";

/* Carte d'une recette dans la liste (src/components/recipes/CarteRecette.tsx) : un seul lien, celui
   du titre, qui ouvre la fiche ; une vignette décorative teintée selon la famille du plat ; la
   ligne de résumé et les étiquettes. Le passage d'une carte à la fiche est éprouvé de bout en bout
   par l'intégration (recettes-liste). */

function rendre(recette: RecipeSummary = uneRecette()) {
  return render(
    <MemoryRouter>
      <CarteRecette recette={recette} />
    </MemoryRouter>
  );
}

function vignette(container: HTMLElement): HTMLElement {
  return container.querySelector(".carte-recette__vignette") as HTMLElement;
}

describe("CarteRecette", () => {
  // Un seul arrêt au clavier par carte, qui ne dit que le titre au lecteur d'écran.
  it("est un article dont le seul lien est le titre, vers la fiche de la recette", () => {
    rendre();

    const carte = screen.getByRole("article");
    const liens = within(carte).getAllByRole("link");
    expect(liens).toHaveLength(1);
    expect(liens[0]).toHaveAccessibleName("Dahl de lentilles corail, au lait de coco");
    expect(liens[0]).toHaveAttribute("href", `/recettes/${ID_RECETTE}`);
    expect(
      within(carte).getByRole("heading", { level: 2, name: "Dahl de lentilles corail, au lait de coco" })
    ).toContainElement(liens[0]);
  });

  it("résume l'énergie d'une portion, le temps et la congélation sur une ligne", () => {
    rendre();

    expect(screen.getByText("540 kcal · 40 min · congelable")).toBeInTheDocument();
  });

  // Une énergie incomplète est un minimum : la carte le dit, comme la fiche.
  it("dit qu'une énergie incomplète est un minimum", () => {
    rendre(uneRecette({ kcal_complete: false, freezable: false }));

    expect(screen.getByText("≥ 540 kcal · 40 min")).toBeInTheDocument();
  });

  it("n'écrit pas de ligne de résumé quand il n'y a rien à résumer", () => {
    const { container } = rendre(
      uneRecette({ kcal_per_serving: null, prep_minutes: null, cook_minutes: null, freezable: false })
    );

    expect(container.querySelector(".carte-recette__resume")).toBeNull();
  });

  it("liste les étiquettes en pastilles", () => {
    rendre(uneRecette({ tags: ["hiver", "batch"] }));

    const etiquettes = screen.getByRole("list", { name: "Étiquettes" });
    expect(within(etiquettes).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "hiver",
      "batch",
    ]);
  });

  it("n'affiche aucune liste d'étiquettes quand il n'y en a pas", () => {
    rendre(uneRecette({ tags: [] }));

    expect(screen.queryByRole("list", { name: "Étiquettes" })).toBeNull();
  });

  // La vignette n'apprend rien à un lecteur d'écran : elle est masquée, et sa teinte suit la famille.
  it.each([
    ["main", "plat"],
    ["salad", "entree"],
    ["side", "accompagnement"],
    ["dessert", "sucre"],
  ] as const)("teinte la vignette d'un plat de type %s en « %s »", (type, teinte) => {
    const { container } = rendre(uneRecette({ dish_type: type }));

    expect(vignette(container)).toHaveClass(`carte-recette__vignette--${teinte}`);
    expect(vignette(container)).toHaveAttribute("aria-hidden", "true");
    expect(vignette(container).querySelector("svg")).toBeInTheDocument();
  });
});
