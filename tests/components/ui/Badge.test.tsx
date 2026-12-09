// Tests unitaires de la pastille de statut du design system (src/components/ui/Badge.tsx).
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Badge from "../../../src/components/ui/Badge";

function icone(container: HTMLElement) {
  return container.querySelector(".badge__icon svg");
}

describe("Badge", () => {
  it("affiche le libellé et la variante par défaut avec son horloge", () => {
    const { container } = render(<Badge label="En attente" />);
    expect(container.firstElementChild).toHaveClass("badge", "badge--default");
    expect(screen.getByText("En attente")).toHaveClass("badge__label");
    expect(icone(container)?.querySelectorAll("circle")).toHaveLength(1);
    expect(icone(container)?.querySelectorAll("polyline")).toHaveLength(1);
  });

  // Un libellé composé, dont une partie peut s'effacer selon la place.
  it("accepte un libellé composé, rendu tel quel dans le libellé", () => {
    const { container } = render(
      <Badge label={<>Contrôle<span className="facultatif"> demandé</span></>} variant="warning" />,
    );
    const libelle = container.querySelector(".badge__label");
    expect(libelle?.textContent).toBe("Contrôle demandé");
    expect(libelle?.querySelector(".facultatif")?.textContent).toBe(" demandé");
  });

  it("affiche un sablier pour la variante warning", () => {
    const { container } = render(<Badge label="En cours" variant="warning" />);
    expect(container.firstElementChild).toHaveClass("badge--warning");
    expect(icone(container)?.querySelectorAll("path")).toHaveLength(4);
  });

  it("affiche une coche pour la variante success", () => {
    const { container } = render(<Badge label="Validé" variant="success" />);
    expect(container.firstElementChild).toHaveClass("badge--success");
    expect(icone(container)?.querySelectorAll("polyline")).toHaveLength(1);
    expect(icone(container)?.querySelectorAll("circle")).toHaveLength(0);
  });

  it("affiche une croix pour la variante danger", () => {
    const { container } = render(<Badge label="Refusé" variant="danger" />);
    expect(container.firstElementChild).toHaveClass("badge--danger");
    expect(icone(container)?.querySelectorAll("line")).toHaveLength(2);
  });

  it("remplace l'icône par défaut par celle fournie", () => {
    const { container } = render(
      <Badge label="Spécial" variant="success" icon={<span data-testid="icone-perso" />} />,
    );
    expect(screen.getByTestId("icone-perso")).toBeInTheDocument();
    expect(icone(container)).toBeNull();
  });

  it("n'affiche AUCUNE icône quand on en demande explicitement aucune", () => {
    /* Une pastille qui ne porte pas un statut, une référence par exemple, n'a pas d'icône
       qui veuille dire quelque chose : l'horloge de la variante par défaut y était absurde.
       Ne rien passer, en revanche, garde bien cette icône (test précédent). */
    const { container } = render(<Badge label="CD07" icon={null} />);
    expect(container.querySelector(".badge__icon")?.children).toHaveLength(0);
    expect(screen.getByText("CD07")).toBeInTheDocument();
  });

  it("n'affiche pas de libellé vide, tout en gardant l'icône", () => {
    const { container } = render(<Badge label="" variant="danger" />);
    expect(container.querySelector(".badge__label")).not.toBeInTheDocument();
    expect(icone(container)).toBeInTheDocument();
  });

  // Une pastille sans texte a un nom : sans lui, elle ne dirait rien au lecteur d'écran.
  it("donne un nom à une pastille sans texte", () => {
    render(<Badge label="" variant="success" ariaLabel="Actif" />);
    expect(screen.getByRole("img", { name: "Actif" })).toBeInTheDocument();
  });

  it("ne pose aucun rôle sur une pastille qui porte son texte", () => {
    const { container } = render(<Badge label="Actif" />);
    expect(container.querySelector(".badge")).not.toHaveAttribute("role");
  });
});
