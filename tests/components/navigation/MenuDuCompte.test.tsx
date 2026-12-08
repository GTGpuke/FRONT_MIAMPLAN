import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MenuDuCompte from "../../../src/components/navigation/MenuDuCompte";
import { AuthProvider } from "../../../src/contexts/AuthContext";
import { RACINE_DU_FIL } from "../../../src/lib/filAriane";
import { CLE_JETON } from "../../../src/lib/identite";
import type { Admin } from "../../../src/types/AdminType";

/* Tests unitaires du menu du compte (src/components/navigation/MenuDuCompte.tsx) : navigation
   réelle dans un MemoryRouter, profil injecté par une doublure du contexte utilisateur, session
   portée par le vrai AuthProvider (la déconnexion purge réellement le stockage). */

let profil: Admin;

vi.mock("../../../src/contexts/UserContext", () => ({
  useUserContext: () => ({ user: profil, setUser: vi.fn() }),
}));

const CONSEQUENCE = "Ta session se ferme : il faudra te reconnecter pour revenir dans l'application.";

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

function rendre(route = "/articles") {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <AuthProvider>
        <MenuDuCompte />
        <Emplacement />
      </AuthProvider>
    </MemoryRouter>
  );
}

function avatar() {
  return screen.getByRole("button", { name: /^Compte de / });
}

async function choisir(entree: string) {
  await userEvent.click(avatar());
  await userEvent.click(await screen.findByRole("menuitem", { name: entree }));
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem(CLE_JETON, "jeton-test");
  profil = {
    id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
    email: "camille.rousseau@exemple.invalid",
    name: "Camille Rousseau",
    job_title: null,
  };
});

describe("avatar", () => {
  it("porte les initiales du compte et se nomme par lui", () => {
    rendre();
    const bouton = screen.getByRole("button", { name: "Compte de Camille Rousseau" });
    expect(bouton).toHaveTextContent("CR");
    expect(bouton).toHaveAttribute("aria-haspopup", "menu");
    expect(bouton.querySelector(".menu-du-compte__avatar")).toHaveAttribute("aria-hidden", "true");
  });

  it("réduit les initiales à deux lettres et accepte un prénom seul", () => {
    profil = { ...profil, name: "Camille Anne Rousseau" };
    const { unmount } = rendre();
    expect(avatar()).toHaveTextContent("CA");
    unmount();
    profil = { ...profil, name: "camille" };
    rendre();
    expect(avatar()).toHaveTextContent("C");
  });
});

describe("entrées", () => {
  it("propose les aliments, puis le profil et la gestion des administrateurs, puis la déconnexion", async () => {
    rendre();
    await userEvent.click(avatar());
    const entrees = await screen.findAllByRole("menuitem");
    expect(entrees.map((entree) => entree.textContent)).toEqual([
      "Aliments",
      "Mon profil",
      "Gestion Admin",
      "Déconnexion",
    ]);
    // Chaque entrée porte son icône ; un trait sépare le compte des aliments, un autre la déconnexion.
    for (const entree of entrees) {
      expect(entree.querySelector(".action-menu__icon svg")).toBeInTheDocument();
    }
    const separateurs = screen.getAllByRole("separator");
    expect(separateurs).toHaveLength(2);
    expect(separateurs[0].parentElement).toContainElement(entrees[1]);
    expect(separateurs[1].parentElement).toContainElement(entrees[3]);
  });

  // Comme un onglet, chaque destination fait repartir de zéro la frise des pages précédentes.
  it.each([
    ["Aliments", "/aliments"],
    ["Mon profil", "/profile"],
    ["Gestion Admin", "/gestion-admin"],
  ])("« %s » ouvre %s comme un nouveau chemin", async (entree, chemin) => {
    rendre();
    await choisir(entree);
    expect(screen.getByTestId("chemin")).toHaveTextContent(chemin);
    expect(screen.getByTestId("etat")).toHaveTextContent(JSON.stringify(RACINE_DU_FIL));
    expect(screen.queryByRole("menu")).toBeNull();
  });
});

describe("déconnexion", () => {
  it("ne montre aucune confirmation tant qu'on ne la demande pas", () => {
    rendre();
    expect(screen.queryByText(CONSEQUENCE)).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("demande confirmation avant de fermer la session", async () => {
    rendre();
    await choisir("Déconnexion");
    expect(await screen.findByText(CONSEQUENCE)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Déconnexion" })).toBeInTheDocument();
    // Le bouton qui ferme la session est celui d'une action sans retour.
    expect(screen.getByRole("button", { name: "Se déconnecter" })).toHaveClass("btn--danger");

    await userEvent.click(screen.getByRole("button", { name: "Annuler" }));
    await waitFor(() => {
      expect(screen.queryByText(CONSEQUENCE)).not.toBeInTheDocument();
    });
    expect(localStorage.getItem(CLE_JETON)).toBe("jeton-test");
    // Demander la déconnexion ne mène nulle part : la question se pose par-dessus la page.
    expect(screen.getByTestId("chemin")).toHaveTextContent("/articles");
  });

  it("purge la session à la confirmation, où qu'elle ait été gardée", async () => {
    sessionStorage.setItem(CLE_JETON, "jeton-d-onglet");
    rendre();
    await choisir("Déconnexion");
    await userEvent.click(await screen.findByRole("button", { name: "Se déconnecter" }));
    expect(localStorage.getItem(CLE_JETON)).toBeNull();
    expect(sessionStorage.getItem(CLE_JETON)).toBeNull();
  });
});
