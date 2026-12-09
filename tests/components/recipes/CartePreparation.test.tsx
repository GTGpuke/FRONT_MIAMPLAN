import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CartePreparation } from "../../../src/components/recipes/CartePreparation";
import { uneEtape } from "../../integration/gabarits";

/* La préparation d'une recette sur sa fiche (src/components/recipes/CartePreparation.tsx) : une
   liste ORDONNÉE, qui dit déjà le rang au lecteur d'écran ; le grand numéro n'est qu'un décor. */

describe("CartePreparation", () => {
  it("numérote les étapes dans une liste ordonnée, le grand numéro masqué aux lecteurs d'écran", () => {
    render(
      <CartePreparation
        steps={[
          uneEtape({ id: "e-1", text: "Rincer les lentilles." }),
          uneEtape({ id: "e-2", text: "Cuire dans le lait de coco." }),
        ]}
      />
    );

    expect(screen.getByRole("heading", { level: 2, name: "Préparation" })).toBeInTheDocument();
    const etapes = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(screen.getByRole("list").tagName).toBe("OL");
    expect(etapes).toHaveLength(2);
    expect(within(etapes[0]).getByText("Rincer les lentilles.")).toBeInTheDocument();
    const numero = within(etapes[1]).getByText("2");
    expect(numero).toHaveAttribute("aria-hidden", "true");
  });

  it("donne sa durée au minuteur d'une étape, et rien à celle qui n'en a pas", () => {
    render(
      <CartePreparation
        steps={[
          uneEtape({ id: "e-1", text: "Rincer.", timer_minutes: null }),
          uneEtape({ id: "e-2", text: "Mijoter.", timer_minutes: 65 }),
        ]}
      />
    );

    const etapes = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(etapes[0].textContent).toBe("1Rincer.");
    expect(within(etapes[1]).getByText("1 h 05")).toBeInTheDocument();
  });

  it("invite à ajouter les étapes quand la recette n'en a aucune", () => {
    render(<CartePreparation steps={[]} />);

    expect(
      screen.getByText("Aucune étape pour l'instant : ajoute-les en modifiant la recette.")
    ).toBeInTheDocument();
    expect(screen.queryByRole("list")).toBeNull();
  });
});
