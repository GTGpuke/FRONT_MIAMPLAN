// Tests unitaires de la jauge de robustesse du mot de passe (src/components/ui/PasswordStrength.tsx).
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PasswordStrength from "../../../src/components/ui/PasswordStrength";

const LIBELLES = ["8 caractères", "1 majuscule", "1 minuscule", "1 caractère spécial", "1 chiffre"];

function barre(container: HTMLElement) {
  return container.querySelector(".pwd-strength__bar-fill");
}

function items(container: HTMLElement) {
  return Array.from(container.querySelectorAll(".pwd-strength__item"));
}

describe("PasswordStrength", () => {
  it("liste les cinq critères sous le titre du niveau de sécurité", () => {
    const { container } = render(<PasswordStrength password="" />);
    expect(screen.getByText("Niveau de sécurité")).toBeInTheDocument();
    expect(items(container).map((li) => li.textContent)).toEqual(LIBELLES);
  });

  it("part d'une barre vide et de critères tous en échec pour un mot de passe vide", () => {
    const { container } = render(<PasswordStrength password="" />);
    expect(barre(container)).toHaveStyle({ width: "0%" });
    expect(barre(container)).toHaveClass("pwd-strength__bar-fill--weak");
    items(container).forEach((li) => {
      expect(li).not.toHaveClass("pwd-strength__item--ok");
      expect(li.querySelectorAll("line")).toHaveLength(2);
    });
  });

  it("reste au niveau faible à deux critères satisfaits", () => {
    const { container } = render(<PasswordStrength password="abcdefgh" />);
    expect(barre(container)).toHaveStyle({ width: "40%" });
    expect(barre(container)).toHaveClass("pwd-strength__bar-fill--weak");
    const satisfaits = items(container).filter((li) =>
      li.classList.contains("pwd-strength__item--ok"),
    );
    expect(satisfaits.map((li) => li.textContent)).toEqual(["8 caractères", "1 minuscule"]);
  });

  it("passe au niveau moyen entre trois et quatre critères", () => {
    const { container, rerender } = render(<PasswordStrength password="Abcdefgh" />);
    expect(barre(container)).toHaveStyle({ width: "60%" });
    expect(barre(container)).toHaveClass("pwd-strength__bar-fill--medium");

    rerender(<PasswordStrength password="Abcdefg1" />);
    expect(barre(container)).toHaveStyle({ width: "80%" });
    expect(barre(container)).toHaveClass("pwd-strength__bar-fill--medium");
  });

  it("atteint le niveau fort quand tous les critères sont satisfaits", () => {
    const { container } = render(<PasswordStrength password="Abcdefg1!" />);
    expect(barre(container)).toHaveStyle({ width: "100%" });
    expect(barre(container)).toHaveClass("pwd-strength__bar-fill--strong");
    items(container).forEach((li) => {
      expect(li).toHaveClass("pwd-strength__item--ok");
      expect(li.querySelectorAll("polyline")).toHaveLength(1);
    });
  });
});
