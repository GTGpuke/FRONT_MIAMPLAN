import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import BarreDeNavigation from "../../../src/components/navigation/BarreDeNavigation";
import { AuthProvider } from "../../../src/contexts/AuthContext";
import { RACINE_DU_FIL } from "../../../src/lib/filAriane";
import { CLE_JETON, NOM_MARQUE } from "../../../src/lib/identite";
import type { Admin } from "../../../src/types/AdminType";

/* Tests unitaires de la barre de navigation (src/components/navigation/BarreDeNavigation.tsx) :
   navigation réelle dans un MemoryRouter, profil injecté par une doublure du contexte utilisateur
   (le menu du compte le lit), session portée par le vrai AuthProvider. Le menu du compte a ses
   propres tests (MenuDuCompte.test.tsx). La place des onglets, en haut ou en bas de l'écran, est
   une affaire de feuille de style, que jsdom n'applique pas. */

const profil: Admin = {
  id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  email: "camille.rousseau@exemple.invalid",
  name: "Camille Rousseau",
  job_title: null,
};

vi.mock("../../../src/contexts/UserContext", () => ({
  useUserContext: () => ({ user: profil, setUser: vi.fn() }),
}));

// Sonde d'emplacement : la navigation se vérifie sur le chemin courant et sur l'état qu'elle porte.
function Emplacement() {
  const { pathname, state } = useLocation();
  return (
    <>
      <span data-testid="chemin">{pathname}</span>
      <span data-testid="etat">{JSON.stringify(state)}</span>
    </>
  );
}

function rendre(route = "/") {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <AuthProvider>
        <BarreDeNavigation />
        <Emplacement />
      </AuthProvider>
    </MemoryRouter>
  );
}

function onglets() {
  return within(screen.getByRole("navigation", { name: "Navigation principale" }));
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem(CLE_JETON, "jeton-test");
});

describe("onglets", () => {
  it("propose les onglets de l'application, dans l'ordre, et pas un de plus", () => {
    rendre();
    const attendus: [string, string][] = [
      ["Aujourd'hui", "/"],
      ["Recettes", "/recettes"],
      ["Aliments", "/aliments"],
    ];
    const liens = onglets().getAllByRole("link");
    expect(liens.map((lien) => [lien.textContent, lien.getAttribute("href")])).toEqual(attendus);
  });

  it("donne à chaque onglet son icône, décorative pour un lecteur d'écran", () => {
    rendre();
    for (const lien of onglets().getAllByRole("link")) {
      const icone = lien.querySelector(".barre-nav__icone") as HTMLElement;
      expect(icone).toHaveAttribute("aria-hidden", "true");
      expect(icone.querySelector("svg")).toBeInTheDocument();
    }
  });

  it("marque l'onglet courant jusque sur ses fiches, sans confondre « Aujourd'hui »", () => {
    rendre("/recettes/3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b");
    const recettes = onglets().getByRole("link", { name: "Recettes" });
    expect(recettes).toHaveClass("active");
    expect(recettes).toHaveAttribute("aria-current", "page");
    expect(onglets().getByRole("link", { name: "Aujourd'hui" })).not.toHaveClass("active");
  });

  it("marque « Aujourd'hui » sur la racine seulement", () => {
    rendre("/");
    expect(onglets().getByRole("link", { name: "Aujourd'hui" })).toHaveClass("active");
    expect(onglets().getByRole("link", { name: "Recettes" })).not.toHaveClass("active");
  });

  it.each(["/profile", "/gestion-admin"])(
    "ne marque aucun onglet sur %s, qui se rejoint par le menu du compte",
    (route) => {
      rendre(route);
      expect(document.querySelectorAll(".barre-nav__onglet.active")).toHaveLength(0);
    }
  );

  /* Chaque onglet commence un nouveau chemin : il porte la marque qui fait repartir de zéro la
     frise des pages précédentes. */
  it("mène à sa page en marquant le début d'un nouveau chemin", async () => {
    rendre();
    await userEvent.click(onglets().getByRole("link", { name: "Recettes" }));
    expect(screen.getByTestId("chemin")).toHaveTextContent("/recettes");
    expect(screen.getByTestId("etat")).toHaveTextContent(JSON.stringify(RACINE_DU_FIL));
  });
});

describe("barre", () => {
  it("ramène à « Aujourd'hui » par le logotype, comme un nouveau chemin", async () => {
    rendre("/recettes");
    const logo = screen.getByRole("link", { name: NOM_MARQUE });
    expect(logo).toHaveAttribute("href", "/");
    expect(logo.querySelector("img")).toHaveAttribute("src", "/logo.svg");
    await userEvent.click(logo);
    expect(screen.getByTestId("chemin")).toHaveTextContent("/");
    expect(screen.getByTestId("etat")).toHaveTextContent(JSON.stringify(RACINE_DU_FIL));
  });

  // L'ordre de lecture : le logotype, les onglets, l'ajout d'une recette, puis le compte.
  it("forme l'en-tête de l'application, l'ajout et le compte après les onglets", () => {
    rendre();
    const entete = screen.getByRole("banner");
    const navigation = within(entete).getByRole("navigation", { name: "Navigation principale" });
    const ajout = within(entete).getByRole("button", { name: "Ajouter une recette" });
    const compte = within(entete).getByRole("button", { name: "Compte de Camille Rousseau" });
    expect(within(entete).getByRole("link", { name: NOM_MARQUE })).toBeInTheDocument();
    expect(
      navigation.compareDocumentPosition(ajout) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(ajout.compareDocumentPosition(compte) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("ouvre l'ajout d'une recette, d'où qu'on vienne, comme un nouveau chemin", async () => {
    rendre("/aliments");
    await userEvent.click(screen.getByRole("button", { name: "Ajouter une recette" }));
    expect(screen.getByTestId("chemin")).toHaveTextContent("/recettes/nouvelle");
    expect(screen.getByTestId("etat")).toHaveTextContent(JSON.stringify(RACINE_DU_FIL));
  });
});
