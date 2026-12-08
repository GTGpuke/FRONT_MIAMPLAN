import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect } from "vitest";
import { itIntegration, lienDeLaBarre, monterApplication, reinitialiserNavigateur } from "./banc";
import { creerServeur, type ServeurFactice } from "./serveurFactice";
import { tiretsCadratinsDePonctuation } from "./gabarits";

// Tests d'INTÉGRATION de la page introuvable (src/views/status/NotFound.tsx) : une adresse que
// l'application ne connaît pas, avec et sans session.

let serveur: ServeurFactice;

beforeEach(() => {
  serveur = creerServeur();
});

afterEach(() => {
  reinitialiserNavigateur();
});

describe("page introuvable", () => {
  itIntegration("s'affiche à l'intérieur de l'application, session ouverte", async () => {
    monterApplication({ url: "/une-adresse-qui-n-existe-pas", session: "locale" });

    expect(
      await screen.findByRole("heading", { name: "Page introuvable", level: 1 })
    ).toBeInTheDocument();
    expect(screen.getByText("404")).toHaveClass("error-page__code");
    expect(
      screen.getByText(/La page que tu cherches n'existe pas ou a été déplacée\./)
    ).toBeInTheDocument();
    // La barre de navigation reste là : la personne n'est pas sortie de l'application.
    expect(screen.getByRole("navigation", { name: "Navigation principale" })).toBeInTheDocument();
    expect(document.querySelectorAll(".barre-nav__onglet.active")).toHaveLength(0);
    // Aucune donnée n'est demandée pour une page qui n'existe pas.
    expect(serveur.appels).toHaveLength(1);
    expect(serveur.appels[0].url).toContain("/api/auth/me");
  });

  itIntegration("ramène à l'accueil par son lien", async () => {
    monterApplication({ url: "/une-adresse-qui-n-existe-pas" });

    const lien = await screen.findByRole("link", { name: /Retour à l'accueil/ });
    expect(lien).toHaveAttribute("href", "/");
    await userEvent.click(lien);

    expect(
      await screen.findByRole("heading", { name: "Aujourd'hui", level: 1 })
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe("/");
    expect(lienDeLaBarre("Aujourd'hui")).toHaveClass("active");
  });

  // Une adresse plus profonde qu'une fiche n'est pas une fiche : elle ne charge aucun article.
  itIntegration("couvre aussi une adresse trop profonde sous une route connue", async () => {
    monterApplication({ url: "/articles/3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b/details" });

    expect(
      await screen.findByRole("heading", { name: "Page introuvable", level: 1 })
    ).toBeInTheDocument();
    expect(serveur.appelsVers("/api/articles")).toHaveLength(0);
  });

  /* Sans session, une adresse inconnue ne dit rien de l'application : c'est l'écran de connexion
     qui s'affiche, comme pour toute adresse protégée. */
  itIntegration("sans session, laisse la place à l'écran de connexion", async () => {
    monterApplication({ url: "/une-adresse-qui-n-existe-pas", session: "aucune" });

    expect(await screen.findByRole("heading", { name: "Connexion" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Page introuvable" })).toBeNull();
    expect(serveur.appels).toHaveLength(0);
  });

  // La frise des pages précédentes n'a pas de titre pour une adresse inconnue : elle ne s'y montre pas.
  itIntegration("n'affiche ni fil des pages précédentes ni tiret cadratin de ponctuation", async () => {
    const { container } = monterApplication({ url: "/une-adresse-qui-n-existe-pas" });

    await screen.findByRole("heading", { name: "Page introuvable", level: 1 });
    expect(screen.queryByRole("navigation", { name: "Pages précédentes" })).toBeNull();
    expect(tiretsCadratinsDePonctuation(container)).toEqual([]);
  });
});
