// Tests unitaires de l'en-tête de page (src/components/layout/PageHeader.tsx).
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PageHeader } from "../../../src/components/layout/PageHeader";

describe("PageHeader", () => {
  it("affiche le titre dans un titre de niveau 1", () => {
    render(<PageHeader title="Statistiques" />);
    const titre = screen.getByRole("heading", { level: 1, name: "Statistiques" });
    expect(titre).toHaveClass("page-header__title");
  });

  it("place le titre dans une balise header porteuse de la classe du bloc", () => {
    const { container } = render(<PageHeader title="Articles" />);
    const entete = container.querySelector("header");
    expect(entete).toHaveClass("page-header");
    expect(entete).toContainElement(screen.getByRole("heading", { level: 1 }));
  });

  // Le mot en italique fait partie du titre : un lecteur d'écran le lit d'une traite.
  it("garde le nom entier d'un titre dont un mot est en italique", () => {
    render(
      <PageHeader
        title={
          <>
            Mes <em>aliments</em>
          </>
        }
      />
    );
    expect(screen.getByRole("heading", { level: 1, name: "Mes aliments" })).toBeInTheDocument();
  });

  // Le surtitre suit le titre dans le code, pour être lu après lui ; la feuille le remonte.
  it("lit le surtitre après le titre, et lui garde sa place tant qu'il est vide", () => {
    const { container, rerender } = render(<PageHeader title="Aliments" eyebrow="" />);
    const surtitre = container.querySelector(".page-header__surtitre");
    expect(surtitre).toBeEmptyDOMElement();
    expect(screen.getByRole("heading", { level: 1 }).nextElementSibling).toBe(surtitre);

    rerender(<PageHeader title="Aliments" eyebrow="3 aliments" />);
    expect(surtitre).toHaveTextContent("3 aliments");
  });

  it("n'a ni surtitre ni actions quand on ne lui en donne pas", () => {
    const { container } = render(<PageHeader title="Articles" />);
    expect(container.querySelector(".page-header__surtitre")).toBeNull();
    expect(container.querySelector(".page-header__actions")).toBeNull();
  });

  it("pose les actions à côté du titre", () => {
    render(<PageHeader title="Aliments" actions={<button type="button">Ajouter un aliment</button>} />);
    expect(screen.getByRole("button", { name: "Ajouter un aliment" }).parentElement).toHaveClass(
      "page-header__actions"
    );
  });
});
