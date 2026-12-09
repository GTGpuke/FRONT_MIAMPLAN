import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect } from "vitest";
import {
  avatarDuCompte,
  choisirDansLeCompte,
  itIntegration,
  lienDeLaBarre,
  monterApplication,
  reinitialiserNavigateur,
} from "./banc";
import { creerServeur, type ServeurFactice } from "./serveurFactice";
import { tiretsCadratinsDePonctuation, unePageDeRecettes } from "./gabarits";

// Tests d'INTÉGRATION de l'accueil, « Aujourd'hui » (src/views/Accueil.tsx), et de la coquille de
// l'application (src/App.tsx) : la barre de navigation et le menu du compte, autour des pages.

let serveur: ServeurFactice;

beforeEach(() => {
  serveur = creerServeur();
});

afterEach(() => {
  reinitialiserNavigateur();
});

describe("page d'accueil", () => {
  itIntegration("salue le compte connecté, sans rien demander d'autre au serveur", async () => {
    monterApplication({ url: "/" });

    expect(
      await screen.findByRole("heading", { name: "Aujourd'hui", level: 1 })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Bonjour Camille Rousseau", level: 2 })
    ).toBeInTheDocument();
    expect(screen.getByText(/Bienvenue dans MiamPlan\./)).toBeInTheDocument();
    // Seul le profil est lu : l'accueil ne charge aucune donnée.
    expect(serveur.appels).toHaveLength(1);
    expect(serveur.appels[0].url).toContain("/api/auth/me");
  });

  itIntegration("salue par le nom que porte le profil", async () => {
    serveur.get("/api/auth/me", {
      id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      email: "dominique.martin@exemple.invalid",
      name: "Dominique Martin",
    });
    monterApplication({ url: "/" });

    expect(
      await screen.findByRole("heading", { name: "Bonjour Dominique Martin", level: 2 })
    ).toBeInTheDocument();
  });

  itIntegration("mène aux recettes", async () => {
    serveur.get(/\/api\/recipes(\?|$)/, unePageDeRecettes());
    monterApplication({ url: "/" });

    await userEvent.click(await screen.findByRole("button", { name: "Voir les recettes" }));

    expect(
      await screen.findByRole("heading", { name: "Mes recettes", level: 1 })
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe("/recettes");
    expect(await screen.findByText("Dahl de lentilles corail, au lait de coco")).toBeInTheDocument();
  });

  itIntegration("mène à la gestion des administrateurs", async () => {
    serveur.get(/\/api\/admins$/, { data: [], total: 0 });
    monterApplication({ url: "/" });

    await userEvent.click(
      await screen.findByRole("button", { name: "Gérer les administrateurs" })
    );

    expect(
      await screen.findByRole("heading", { name: "Gestion Admin", level: 1 })
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe("/gestion-admin");
  });

  // L'accueil est la tête de tout chemin : rien derrière lui, donc ni fil ni « Retour ».
  itIntegration("n'affiche ni fil des pages précédentes ni bouton de retour", async () => {
    monterApplication({ url: "/" });

    await screen.findByRole("heading", { name: "Aujourd'hui", level: 1 });
    expect(screen.queryByRole("navigation", { name: "Pages précédentes" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Retour" })).toBeNull();
  });

  itIntegration("n'écrit aucun tiret cadratin de ponctuation dans ses textes", async () => {
    const { container } = monterApplication({ url: "/" });

    await screen.findByRole("heading", { name: "Aujourd'hui", level: 1 });
    expect(tiretsCadratinsDePonctuation(container)).toEqual([]);
  });
});

describe("coquille de l'application", () => {
  itIntegration("entoure chaque page de la barre de navigation, « Aujourd'hui » marqué actif", async () => {
    monterApplication({ url: "/" });

    const titre = await screen.findByRole("heading", { name: "Aujourd'hui", level: 1 });
    expect(lienDeLaBarre("Aujourd'hui")).toHaveClass("active");
    expect(lienDeLaBarre("Aujourd'hui")).toHaveAttribute("aria-current", "page");
    expect(lienDeLaBarre("Recettes")).not.toHaveClass("active");
    expect(avatarDuCompte()).toHaveAccessibleName("Compte de Camille Rousseau");
    expect(avatarDuCompte()).toHaveTextContent("CR");
    /* La barre en tête puis la page, dans la même zone qui défile. L'en-tête de page porte aussi
       une balise « header » : la barre se cherche par sa classe. */
    const zone = document.querySelector(".app-content") as HTMLElement;
    expect(zone.firstElementChild).toHaveClass("barre-nav");
    expect(zone).toContainElement(screen.getByRole("main"));
    expect(screen.getByRole("main")).toContainElement(titre);
  });

  itIntegration("un onglet mène à sa page et s'y marque actif", async () => {
    serveur.get(/\/api\/recipes(\?|$)/, unePageDeRecettes());
    monterApplication({ url: "/" });
    await screen.findByRole("heading", { name: "Aujourd'hui", level: 1 });

    await userEvent.click(lienDeLaBarre("Recettes"));

    expect(
      await screen.findByRole("heading", { name: "Mes recettes", level: 1 })
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe("/recettes");
    expect(lienDeLaBarre("Recettes")).toHaveClass("active");
    expect(lienDeLaBarre("Aujourd'hui")).not.toHaveClass("active");
  });

  itIntegration("le logotype de la barre ramène à « Aujourd'hui »", async () => {
    serveur.get(/\/api\/admins$/, { data: [], total: 0 });
    monterApplication({ url: "/gestion-admin" });
    await screen.findByRole("heading", { name: "Gestion Admin", level: 1 });

    await userEvent.click(screen.getByRole("link", { name: "MiamPlan" }));

    expect(
      await screen.findByRole("heading", { name: "Aujourd'hui", level: 1 })
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe("/");
  });

  itIntegration("le menu du compte ouvre le profil, sans marquer d'onglet", async () => {
    monterApplication({ url: "/" });
    await screen.findByRole("heading", { name: "Aujourd'hui", level: 1 });

    await choisirDansLeCompte("Mon profil");

    expect(
      await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 })
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe("/profile");
    // Le profil n'est pas un onglet : aucun n'y est marqué actif.
    expect(document.querySelectorAll(".barre-nav__onglet.active")).toHaveLength(0);
  });
});
