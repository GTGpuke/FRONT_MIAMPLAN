// Tests unitaires de l'encart d'alerte du design system (src/components/ui/Alert.tsx).
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import Alert from "../../../src/components/ui/Alert";

// L'icône n'a pas de rôle accessible : elle se lit par sa forme, dans son conteneur dédié.
function icone(container: HTMLElement) {
  return container.querySelector(".alert__icon svg");
}

describe("Alert", () => {
  it("annonce le message et porte la classe de sa variante", () => {
    const { container } = render(<Alert variant="success" message="Opération réussie" />);
    const encart = screen.getByRole("alert");
    expect(encart).toHaveClass("alert", "alert--success");
    expect(container.querySelector(".alert__message")).toHaveTextContent("Opération réussie");
  });

  it("affiche une coche pour la variante succès", () => {
    const { container } = render(<Alert variant="success" message="ok" />);
    expect(icone(container)?.querySelectorAll("polyline")).toHaveLength(1);
    expect(icone(container)?.querySelectorAll("line")).toHaveLength(0);
  });

  it("affiche une croix pour la variante erreur", () => {
    const { container } = render(<Alert variant="error" message="ko" />);
    expect(icone(container)?.querySelectorAll("line")).toHaveLength(2);
    expect(icone(container)?.querySelectorAll("circle")).toHaveLength(0);
  });

  it("affiche un cercle d'information pour la variante warning", () => {
    const { container } = render(<Alert variant="warning" message="attention" />);
    expect(icone(container)?.querySelectorAll("circle")).toHaveLength(1);
    expect(icone(container)?.querySelectorAll("line")).toHaveLength(2);
    expect(icone(container)?.querySelectorAll("path")).toHaveLength(0);
  });

  it.each(["caution", "danger"] as const)(
    "affiche un triangle d'alerte pour la variante %s",
    (variante) => {
      const { container } = render(<Alert variant={variante} message="prudence" />);
      expect(icone(container)?.querySelectorAll("path")).toHaveLength(1);
      expect(icone(container)?.querySelectorAll("line")).toHaveLength(2);
      expect(screen.getByRole("alert")).toHaveClass(`alert--${variante}`);
    },
  );

  it("affiche trois points pour la variante progress", () => {
    const { container } = render(<Alert variant="progress" message="analyse" />);
    expect(icone(container)?.querySelectorAll("circle")).toHaveLength(3);
  });

  // Sans icône, la place vide de la variante info décalait le texte.
  it("affiche un « i » cerclé pour la variante info", () => {
    const { container } = render(<Alert variant="info" message="pour information" />);
    expect(icone(container)).not.toBeNull();
    expect(container.querySelector(".alert__icon circle")).toBeInTheDocument();
  });

  it("n'affiche le bouton de fermeture que si onClose est fourni", () => {
    const { container, rerender } = render(<Alert variant="info" message="texte" />);
    expect(container.querySelector(".alert__close")).not.toBeInTheDocument();
    rerender(<Alert variant="info" message="texte" onClose={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Fermer" })).toBeInTheDocument();
  });

  it("appelle onClose au clic sur le bouton de fermeture", async () => {
    const onClose = vi.fn();
    render(<Alert variant="error" message="texte" onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: "Fermer" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("accepte un message composé de nœuds React", () => {
    render(
      <Alert
        variant="danger"
        message={
          <>
            Action <strong>définitive</strong>
          </>
        }
      />,
    );
    expect(screen.getByText("définitive").tagName).toBe("STRONG");
    expect(screen.getByRole("alert")).toHaveTextContent("Action définitive");
  });
});
