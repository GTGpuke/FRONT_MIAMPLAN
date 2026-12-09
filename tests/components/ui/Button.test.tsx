// Tests unitaires du bouton du design system (src/components/ui/Button.tsx).
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import Button from "../../../src/components/ui/Button";

describe("Button", () => {
  it("affiche le libellé et vaut type button par défaut", () => {
    render(<Button title="Enregistrer" />);
    const bouton = screen.getByRole("button", { name: "Enregistrer" });
    expect(bouton).toHaveAttribute("type", "button");
    expect(bouton).toHaveClass("btn", "btn--primary", "btn--md");
  });

  it("respecte le type, la variante, la taille et la classe passés en props", () => {
    render(<Button title="Valider" type="submit" variant="danger" size="lg" className="ma-classe" />);
    const bouton = screen.getByRole("button", { name: "Valider" });
    expect(bouton).toHaveAttribute("type", "submit");
    expect(bouton).toHaveClass("btn--danger", "btn--lg", "ma-classe");
  });

  it("déclenche onClick au clic", async () => {
    const onClick = vi.fn();
    render(<Button title="Cliquer" onClick={onClick} />);
    await userEvent.click(screen.getByRole("button", { name: "Cliquer" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("est désactivé par disabled, isLoading ou isSuccess", () => {
    const { rerender } = render(<Button title="Action" disabled />);
    expect(screen.getByRole("button")).toBeDisabled();
    rerender(<Button title="Action" isLoading />);
    expect(screen.getByRole("button")).toBeDisabled();
    rerender(<Button title="Action" isSuccess />);
    expect(screen.getByRole("button")).toBeDisabled();
  });

  it("remplace l'icône par le spinner pendant le chargement", () => {
    const { container } = render(<Button title="Envoi" isLoading icon={<span data-testid="icone" />} />);
    expect(container.querySelector(".btn__spinner")).toBeInTheDocument();
    expect(screen.queryByTestId("icone")).not.toBeInTheDocument();
  });

  it("remplace l'icône par la coche en état de succès et pose la classe dédiée", () => {
    const { container } = render(<Button title="Envoyé" isSuccess icon={<span data-testid="icone" />} />);
    expect(container.querySelector(".btn__check")).toBeInTheDocument();
    expect(screen.queryByTestId("icone")).not.toBeInTheDocument();
    expect(screen.getByRole("button")).toHaveClass("btn--success");
  });

  it("place l'icône à gauche par défaut et à droite sur demande", () => {
    const { container, rerender } = render(<Button title="Suivant" icon={<span data-testid="icone" />} />);
    let enfants = Array.from(container.querySelector(".btn")?.children ?? []);
    expect(enfants[0]).toHaveClass("btn__icon");
    expect(enfants[1]).toHaveClass("btn__label");

    rerender(<Button title="Suivant" icon={<span data-testid="icone" />} iconPosition="right" />);
    enfants = Array.from(container.querySelector(".btn")?.children ?? []);
    expect(enfants[0]).toHaveClass("btn__label");
    expect(enfants[1]).toHaveClass("btn__icon");
  });

  it("n'affiche aucun conteneur d'icône sans icône fournie", () => {
    const { container } = render(<Button title="Simple" />);
    expect(container.querySelector(".btn__icon")).not.toBeInTheDocument();
    expect(container.querySelector(".btn__label")).toHaveTextContent("Simple");
  });

  it("en mode iconOnly, masque le libellé et le reporte en aria-label et infobulle", () => {
    const { container } = render(
      <Button title="Supprimer" iconOnly icon={<span data-testid="icone" />} />,
    );
    const bouton = screen.getByRole("button", { name: "Supprimer" });
    expect(bouton).toHaveClass("btn--icon-only");
    expect(bouton).toHaveAttribute("title", "Supprimer");
    expect(container.querySelector(".btn__label")).not.toBeInTheDocument();
    expect(container.querySelector(".btn__icon")).toContainElement(screen.getByTestId("icone"));
  });

  it("ne pose ni aria-label ni infobulle hors mode iconOnly", () => {
    render(<Button title="Normal" />);
    const bouton = screen.getByRole("button", { name: "Normal" });
    expect(bouton).not.toHaveAttribute("aria-label");
    expect(bouton).not.toHaveAttribute("title");
  });

  it("en mode iconOnly, garde le conteneur d'icône même sans icône ni état", () => {
    const { container } = render(<Button title="Vide" iconOnly />);
    const conteneur = container.querySelector(".btn__icon");
    expect(conteneur).toBeInTheDocument();
    expect(conteneur).toBeEmptyDOMElement();
  });

  it("accepte un libellé accessible distinct du titre visible", () => {
    // Utile dans un tableau : « Fiche » répété quinze fois ne distingue aucune ligne pour un
    // lecteur d'écran, « Voir la fiche de X » si.
    render(<Button title="Fiche" ariaLabel="Voir la fiche de Atelier du Port" />);

    const bouton = screen.getByRole("button", { name: "Voir la fiche de Atelier du Port" });
    expect(bouton).toHaveTextContent("Fiche");
  });

  it("sans libellé accessible, le titre visible suffit", () => {
    render(<Button title="Calculer" />);

    expect(screen.getByRole("button", { name: "Calculer" })).not.toHaveAttribute("aria-label");
  });
});

describe("variante discrète", () => {
  it("porte la classe ghost, pour les boutons qui accompagnent une ligne", () => {
    // La discrétion est une variante du design system, pas un style recopié par chaque écran.
    render(<Button title="Fiche" variant="ghost" size="sm" />);
    expect(screen.getByRole("button", { name: "Fiche" })).toHaveClass("btn--ghost", "btn--sm");
  });
});

describe("variante d'appel à l'action", () => {
  it("porte la classe cta, celle du bouton « + Recette » de la barre", () => {
    render(<Button title="Recette" variant="cta" size="sm" />);
    expect(screen.getByRole("button", { name: "Recette" })).toHaveClass("btn--cta", "btn--sm");
  });
});
