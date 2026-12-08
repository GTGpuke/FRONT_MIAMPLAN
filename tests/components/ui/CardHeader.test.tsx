// Tests unitaires de l'en-tête de carte partagé (src/components/ui/CardHeader.tsx).
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import CardHeader from "../../../src/components/ui/CardHeader";

describe("CardHeader", () => {
  it("rend le titre en en-tête de niveau 2", () => {
    render(<CardHeader title="Liste des articles" />);

    expect(
      screen.getByRole("heading", { level: 2, name: "Liste des articles" })
    ).toBeInTheDocument();
  });

  /* ⚠ LA RECHERCHE DOIT RESTER UN ENFANT DIRECT. Toute la mise en page tient à ce point : la
     feuille vise « .card-header > .field » pour donner au champ sa largeur élastique, sa base
     de 220 px et son filet gauche. L'envelopper dans un div, par confort d'écriture, casserait
     les trois d'un coup et sans erreur visible au typage. C'est ce que ce cas interdit. */
  it("place la recherche en enfant direct de la rangée, sans l'envelopper", () => {
    render(
      <CardHeader
        title="Catalogue produit"
        search={<div className="field" data-testid="recherche" />}
      />
    );

    const champ = screen.getByTestId("recherche");
    expect(champ.parentElement).toHaveClass("card-header");
  });

  it("groupe les actions dans leur propre conteneur", () => {
    render(
      <CardHeader
        title="Liste des administrateurs"
        actions={
          <>
            <button type="button">Filtrer</button>
            <button type="button">Ajouter un administrateur</button>
          </>
        }
      />
    );

    const groupe = screen.getByRole("button", { name: "Filtrer" }).parentElement;
    expect(groupe).toHaveClass("card-header__actions");
    expect(groupe?.children).toHaveLength(2);
  });

  /* Sans actions, pas de conteneur vide : un div sans enfant porte quand même l'intervalle de la
     rangée et décalerait la recherche sans que rien ne s'affiche. */
  it("n'ajoute pas de conteneur d'actions quand il n'y en a pas", () => {
    const { container } = render(<CardHeader title="Statistiques générales" />);

    expect(container.querySelector(".card-header__actions")).toBeNull();
    expect(container.querySelector(".card-header")?.children).toHaveLength(1);
  });
});
