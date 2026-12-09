// Tests unitaires du rappel des filtres et du tri actifs (src/components/table/ActiveFiltersRow.tsx) :
// ce qui restreint un tableau se lit sous sa barre d'outils, et se retire d'un clic là où il s'affiche.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ActiveFiltersRow } from "../../../src/components/table/ActiveFiltersRow";
import type { FiltreActif } from "../../../src/components/table/ActiveFiltersRow";

const FILTRES: FiltreActif[] = [
  { cle: "actif", libelle: "Actif", variant: "success" },
  { cle: "sans-prix", libelle: "Sans prix", icone: null },
];

describe("ActiveFiltersRow", () => {
  /* La ligne décrit une restriction : sans filtre ni tri, elle disparaît entièrement. Une ligne
     vide au-dessus d'un tableau ne dit rien. */
  it("ne rend rien quand il n'y a ni filtre ni tri", () => {
    const { container, rerender } = render(<ActiveFiltersRow />);
    expect(container).toBeEmptyDOMElement();

    rerender(<ActiveFiltersRow filtres={[]} tri={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("montre chaque filtre en pastille, introduit par « Filtres »", () => {
    const { container } = render(<ActiveFiltersRow filtres={FILTRES} />);

    expect(screen.getByText("Filtres :")).toHaveClass("filtres-actifs__label");
    expect(screen.getByRole("button", { name: "Retirer le filtre Actif" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retirer le filtre Sans prix" })).toBeInTheDocument();
    expect(container.querySelectorAll(".filtres-actifs__tag")).toHaveLength(2);
    // Sans tri, ni mot « Tri » ni séparateur.
    expect(screen.queryByText("Tri :")).toBeNull();
    expect(container.querySelector(".filtres-actifs__sep")).toBeNull();
  });

  it("teinte la pastille selon la variante du filtre, neutre par défaut", () => {
    render(<ActiveFiltersRow filtres={FILTRES} />);

    expect(screen.getByText("Actif").closest(".badge")).toHaveClass("badge--success");
    expect(screen.getByText("Sans prix").closest(".badge")).toHaveClass("badge--default");
  });

  // Une icône nulle donne une pastille SANS icône ; ne rien passer garde celle de la variante.
  it("retire l'icône d'une pastille quand on la demande nulle", () => {
    render(<ActiveFiltersRow filtres={FILTRES} />);

    const avecIcone = screen.getByText("Actif").closest(".badge") as HTMLElement;
    const sansIcone = screen.getByText("Sans prix").closest(".badge") as HTMLElement;
    expect(avecIcone.querySelector(".badge__icon svg")).not.toBeNull();
    expect(sansIcone.querySelector(".badge__icon svg")).toBeNull();
  });

  it("accepte un autre mot d'introduction quand les pastilles ne portent qu'une dimension", () => {
    render(<ActiveFiltersRow filtres={[FILTRES[0]]} libelleFiltres="Statut" />);

    expect(screen.getByText("Statut :")).toBeInTheDocument();
    expect(screen.queryByText("Filtres :")).toBeNull();
  });

  it("rend à l'appelant la clé du filtre retiré, jamais son libellé", async () => {
    const onRetirerFiltre = vi.fn();
    render(<ActiveFiltersRow filtres={FILTRES} onRetirerFiltre={onRetirerFiltre} />);

    await userEvent.click(screen.getByRole("button", { name: "Retirer le filtre Sans prix" }));
    expect(onRetirerFiltre).toHaveBeenCalledTimes(1);
    expect(onRetirerFiltre).toHaveBeenCalledWith("sans-prix");
  });

  it("supporte un clic sur une pastille sans rappel de retrait", async () => {
    render(<ActiveFiltersRow filtres={FILTRES} />);

    await userEvent.click(screen.getByRole("button", { name: "Retirer le filtre Actif" }));
    expect(screen.getByRole("button", { name: "Retirer le filtre Actif" })).toBeInTheDocument();
  });

  it("montre le tri seul, avec son sens, sans séparateur", () => {
    const { container } = render(
      <ActiveFiltersRow tri={{ libelle: "Nom", direction: "asc" }} />
    );

    expect(screen.getByText("Tri :")).toBeInTheDocument();
    const bouton = screen.getByRole("button", { name: "Réinitialiser le tri" });
    expect(bouton).toHaveTextContent("Nom");
    expect(container.querySelector(".filtres-actifs__tri-sens")).toHaveTextContent("↑");
    expect(container.querySelector(".filtres-actifs__tri-croix")).toHaveAttribute(
      "aria-hidden",
      "true"
    );
    expect(screen.queryByText("Filtres :")).toBeNull();
    expect(container.querySelector(".filtres-actifs__sep")).toBeNull();
  });

  it("montre un tri décroissant par une flèche vers le bas", () => {
    const { container } = render(
      <ActiveFiltersRow tri={{ libelle: <strong>Prix</strong>, direction: "desc" }} />
    );

    expect(container.querySelector(".filtres-actifs__tri-sens")).toHaveTextContent("↓");
    expect(screen.getByText("Prix").tagName).toBe("STRONG");
  });

  it("sépare les filtres du tri quand les deux sont actifs", () => {
    const { container } = render(
      <ActiveFiltersRow filtres={FILTRES} tri={{ libelle: "Nom", direction: "asc" }} />
    );

    const separateur = container.querySelector(".filtres-actifs__sep");
    expect(separateur).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByText("Filtres :")).toBeInTheDocument();
    expect(screen.getByText("Tri :")).toBeInTheDocument();
  });

  it("réinitialise le tri d'un clic", async () => {
    const onRetirerTri = vi.fn();
    render(
      <ActiveFiltersRow tri={{ libelle: "Nom", direction: "asc" }} onRetirerTri={onRetirerTri} />
    );

    await userEvent.click(screen.getByRole("button", { name: "Réinitialiser le tri" }));
    expect(onRetirerTri).toHaveBeenCalledTimes(1);
  });
});
