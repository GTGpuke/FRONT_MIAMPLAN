// Tests unitaires de l'étoile « modifications non enregistrées » (src/components/ui/UnsavedIndicator.tsx).
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { UnsavedIndicator } from "../../../src/components/ui/UnsavedIndicator";

describe("UnsavedIndicator", () => {
  it("ne rend rien quand aucune modification n'est en attente", () => {
    const { container } = render(<UnsavedIndicator changes={[]} />);
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByLabelText("Modifications non enregistrées")).not.toBeInTheDocument();
  });

  it("affiche l'étoile avec son libellé accessible", () => {
    render(<UnsavedIndicator changes={["Nom"]} />);
    const etoile = screen.getByLabelText("Modifications non enregistrées");
    expect(etoile).toHaveClass("unsaved-star");
    expect(etoile).toHaveTextContent("*");
  });

  it("liste les modifications en puces dans l'infobulle au survol", async () => {
    render(<UnsavedIndicator changes={["Nom", "Adresse"]} />);
    await userEvent.hover(screen.getByLabelText("Modifications non enregistrées"));
    const infobulle = screen.getByRole("tooltip");
    expect(infobulle.textContent).toBe("Modifications non enregistrées :\n• Nom\n• Adresse");
  });

  it("place l'infobulle en bas et borne sa largeur", async () => {
    render(<UnsavedIndicator changes={["Nom"]} />);
    await userEvent.hover(screen.getByLabelText("Modifications non enregistrées"));
    const infobulle = screen.getByRole("tooltip");
    expect(infobulle).toHaveClass("tooltip--bottom");
    expect(infobulle).toHaveStyle({ maxWidth: "340px" });
  });

  it("masque l'infobulle quand le pointeur quitte l'étoile", async () => {
    render(<UnsavedIndicator changes={["Nom"]} />);
    const etoile = screen.getByLabelText("Modifications non enregistrées");
    await userEvent.hover(etoile);
    expect(screen.getByRole("tooltip")).toBeInTheDocument();
    await userEvent.unhover(etoile);
    // La bulle attend un instant avant de partir : le pointeur peut aller la lire.
    await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());
  });
});
