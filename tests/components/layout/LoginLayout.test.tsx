import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LoginLayout } from "../../../src/components/layout/LoginLayout";
import { NOM_MARQUE } from "../../../src/lib/identite";

/* Tests unitaires du gabarit commun des écrans d'accès (src/components/layout/LoginLayout.tsx) :
   connexion, mot de passe oublié et choix d'un mot de passe depuis un lien le partagent, pour ne
   pas pouvoir diverger d'une page à l'autre. */

describe("LoginLayout", () => {
  it("place le formulaire reçu dans la carte, à droite", () => {
    const { container } = render(
      <LoginLayout>
        <h2>Connexion</h2>
      </LoginLayout>
    );

    const carte = container.querySelector(".login-panel-right .login-card") as HTMLElement;
    expect(carte).toContainElement(screen.getByRole("heading", { name: "Connexion" }));
    expect(container.querySelector(".login-panel-left")).not.toContainElement(
      screen.getByRole("heading", { name: "Connexion" })
    );
  });

  // Le nom de la marque ne s'y écrit plus deux fois : le logotype le porte, l'accroche suit.
  it("porte le logotype en clair et l'accroche dans le panneau de gauche", () => {
    const { container } = render(<LoginLayout>contenu</LoginLayout>);

    const panneau = container.querySelector(".login-panel-left") as HTMLElement;
    const logo = within(panneau).getByRole("img", { name: NOM_MARQUE });
    expect(logo).toHaveAttribute("src", "/logo-clair.svg");
    expect(logo).toHaveClass("login-panel-left__logo");
    expect(panneau).toHaveTextContent(/^De la recette à l'assiette\.$/);
  });

  /* Le logotype au-dessus de la carte sert là où le panneau de gauche disparaît (tablette,
     téléphone) : la feuille de style l'y montre, et le masque ailleurs. */
  it("garde au-dessus de la carte le logotype, nommé par la marque", () => {
    const { container } = render(<LoginLayout>contenu</LoginLayout>);

    const droite = container.querySelector(".login-panel-right") as HTMLElement;
    const logo = within(droite).getByRole("img", { name: NOM_MARQUE });
    expect(logo).toHaveAttribute("src", "/logo.svg");
    expect(logo).toHaveClass("login-logo");
  });

  it("garde la même enveloppe quel que soit le contenu", () => {
    const { container, rerender } = render(<LoginLayout>premier écran</LoginLayout>);
    const enveloppe = container.querySelector(".login-layout");
    expect(enveloppe?.children).toHaveLength(2);

    rerender(
      <LoginLayout>
        <p>second écran</p>
      </LoginLayout>
    );
    expect(container.querySelector(".login-layout")).toBe(enveloppe);
    expect(screen.getByText("second écran")).toBeInTheDocument();
    expect(screen.queryByText("premier écran")).toBeNull();
  });
});
