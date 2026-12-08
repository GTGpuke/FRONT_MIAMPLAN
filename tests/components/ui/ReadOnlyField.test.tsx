// Tests unitaires du champ en lecture seule du design system (src/components/ui/ReadOnlyField.tsx).
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ReadOnlyField } from "../../../src/components/ui/ReadOnlyField";

describe("ReadOnlyField", () => {
  it("reprend la géométrie d'un champ rempli, en lecture seule", () => {
    const { container } = render(<ReadOnlyField label="Nom">Rousseau</ReadOnlyField>);
    expect(container.firstElementChild).toHaveClass("field", "field--filled", "field--readonly");
    const libelle = container.querySelector(".field__label");
    expect(libelle).toHaveTextContent("Nom");
    expect(libelle?.tagName).toBe("SPAN");
  });

  it("affiche la valeur dans la zone de saisie en lecture seule", () => {
    const { container } = render(<ReadOnlyField label="Nom">Rousseau</ReadOnlyField>);
    const valeur = container.querySelector(".field__input--readonly");
    expect(valeur).toHaveClass("field__input");
    expect(valeur).toHaveTextContent("Rousseau");
  });

  it("accepte des nœuds React comme valeur", () => {
    const { container } = render(
      <ReadOnlyField label="Code-barres">
        <span>3401</span>
        <button type="button">Historique</button>
      </ReadOnlyField>,
    );
    const valeur = container.querySelector(".field__input--readonly");
    expect(valeur).toContainElement(screen.getByRole("button", { name: "Historique" }));
    expect(valeur).toHaveTextContent("3401");
  });

  it("réserve une zone de message vide pour ne pas décaler la fiche en édition", () => {
    const { container } = render(<ReadOnlyField label="Nom">Rousseau</ReadOnlyField>);
    const message = container.querySelector(".field__message");
    expect(message).toBeInTheDocument();
    expect(message).toBeEmptyDOMElement();
  });
});
