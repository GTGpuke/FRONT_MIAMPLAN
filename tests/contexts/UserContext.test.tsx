import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthAPI } from "../../src/api/auth";
import { AuthProvider, useAuth } from "../../src/contexts/AuthContext";
import { UserProvider, useUserContext } from "../../src/contexts/UserContext";
import { HttpError } from "../../src/lib/http";
import { CLE_JETON } from "../../src/lib/identite";
import type { Admin } from "../../src/types/AdminType";

/* Tests unitaires du contexte utilisateur (src/contexts/UserContext.tsx) : provider réel,
   écrans lourds (chargement, erreur serveur, connexion) remplacés par des gabarits légers
   et API d'authentification mockée. */

vi.mock("../../src/api/auth", () => ({
  AuthAPI: {
    login: vi.fn(),
    me: vi.fn(),
  },
}));

vi.mock("../../src/components/system/LoadingScreen", () => ({
  default: () => <div data-testid="ecran-chargement" />,
}));

vi.mock("../../src/components/system/ServerError", () => ({
  default: () => <div data-testid="ecran-erreur-serveur" />,
}));

vi.mock("../../src/views/login/Login", () => ({
  default: () => <div data-testid="ecran-connexion" />,
}));

const admin = { id: "1", email: "camille@exemple.invalid", name: "Camille Rousseau" } as Admin;

// Composant sonde : affiche l'utilisateur du contexte et permet de le mettre à jour.
function Sonde() {
  const { user, setUser } = useUserContext();
  return (
    <div>
      <span data-testid="nom">{user.name}</span>
      <button type="button" onClick={() => setUser({ ...user, name: "Renommé" })}>
        renommer
      </button>
    </div>
  );
}

function rendreProvider() {
  return render(
    <AuthProvider>
      <UserProvider>
        <Sonde />
      </UserProvider>
    </AuthProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

describe("sans jeton", () => {
  it("affiche l'écran de connexion sans charger de profil", () => {
    rendreProvider();
    expect(screen.getByTestId("ecran-connexion")).toBeInTheDocument();
    expect(AuthAPI.me).not.toHaveBeenCalled();
  });
});

describe("avec jeton", () => {
  it("affiche l'écran de chargement pendant la lecture du profil", () => {
    localStorage.setItem(CLE_JETON, "jeton-test");
    vi.mocked(AuthAPI.me).mockReturnValueOnce(new Promise(() => {}));
    rendreProvider();
    expect(screen.getByTestId("ecran-chargement")).toBeInTheDocument();
  });

  it("rend les enfants avec l'utilisateur chargé", async () => {
    localStorage.setItem(CLE_JETON, "jeton-test");
    vi.mocked(AuthAPI.me).mockResolvedValueOnce(admin);
    rendreProvider();
    expect(await screen.findByTestId("nom")).toHaveTextContent("Camille Rousseau");
    expect(AuthAPI.me).toHaveBeenCalledWith("jeton-test");
  });

  it("setUser met à jour le profil en mémoire après une modification", async () => {
    localStorage.setItem(CLE_JETON, "jeton-test");
    vi.mocked(AuthAPI.me).mockResolvedValueOnce(admin);
    rendreProvider();
    await screen.findByTestId("nom");
    act(() => {
      screen.getByRole("button", { name: "renommer" }).click();
    });
    expect(screen.getByTestId("nom")).toHaveTextContent("Renommé");
  });

  it("affiche l'écran d'erreur serveur sur un échec autre que 401, sans déconnecter", async () => {
    localStorage.setItem(CLE_JETON, "jeton-test");
    vi.mocked(AuthAPI.me).mockRejectedValueOnce(new HttpError(500, "boom"));
    rendreProvider();
    expect(await screen.findByTestId("ecran-erreur-serveur")).toBeInTheDocument();
    // Le jeton n'est pas purgé : on propose un retry, pas une déconnexion.
    expect(localStorage.getItem(CLE_JETON)).toBe("jeton-test");
  });

  it("sur un 401, ne montre pas l'erreur serveur : la déconnexion est gérée globalement", async () => {
    localStorage.setItem(CLE_JETON, "jeton-test");
    vi.mocked(AuthAPI.me).mockRejectedValueOnce(new HttpError(401, "401"));
    rendreProvider();
    // Sans utilisateur chargé, le provider retombe sur l'écran de connexion.
    expect(await screen.findByTestId("ecran-connexion")).toBeInTheDocument();
    expect(screen.queryByTestId("ecran-erreur-serveur")).toBeNull();
  });

  /* Un compte supprimé garde un jeton valable : /me répond 404. La session se ferme, au lieu d'un
     « service indisponible » qu'aucun réessai ne lèverait. */
  it("ferme la session quand le compte n'existe plus (404)", async () => {
    localStorage.setItem(CLE_JETON, "jeton-test");
    vi.mocked(AuthAPI.me).mockRejectedValueOnce(new HttpError(404, "404"));
    rendreProvider();

    expect(await screen.findByTestId("ecran-connexion")).toBeInTheDocument();
    expect(screen.queryByTestId("ecran-erreur-serveur")).toBeNull();
    expect(localStorage.getItem(CLE_JETON)).toBeNull();
  });

  /* Après une déconnexion, la connexion suivante ne monte jamais l'application au nom de l'ancien
     compte, pas même le temps d'un rendu : un rendu éphémère suffirait à lancer les chargements
     de la page. Le témoin note chaque rendu de l'application, que l'écran final ne montre plus. */
  it("oublie l'ancien compte dès qu'un nouveau jeton arrive", async () => {
    localStorage.setItem(CLE_JETON, "jeton-test");
    vi.mocked(AuthAPI.me).mockResolvedValueOnce(admin);
    const rendus: string[] = [];
    function Temoin() {
      const { user } = useUserContext();
      rendus.push(user.name);
      return <span data-testid="nom">{user.name}</span>;
    }
    function Commandes() {
      const { login, logout } = useAuth();
      return (
        <>
          <button type="button" onClick={logout}>
            déconnecter
          </button>
          <button type="button" onClick={() => login("jeton-autre", true)}>
            reconnecter
          </button>
        </>
      );
    }
    render(
      <AuthProvider>
        <Commandes />
        <UserProvider>
          <Temoin />
        </UserProvider>
      </AuthProvider>
    );
    expect(await screen.findByTestId("nom")).toHaveTextContent("Camille Rousseau");

    act(() => screen.getByRole("button", { name: "déconnecter" }).click());
    const avantReconnexion = rendus.length;
    vi.mocked(AuthAPI.me).mockReturnValueOnce(new Promise(() => {}));
    act(() => screen.getByRole("button", { name: "reconnecter" }).click());

    expect(rendus.slice(avantReconnexion)).toEqual([]);
    expect(screen.getByTestId("ecran-chargement")).toBeInTheDocument();
    expect(AuthAPI.me).toHaveBeenLastCalledWith("jeton-autre");
  });

  it("un profil vide renvoyé par le serveur ramène à la connexion, sans monter les enfants", () => {
    // Réponse sans corps : le provider ne doit pas écrire un profil vide dans le contexte,
    // que les enfants lisent sans garde (user.name).
    localStorage.setItem(CLE_JETON, "jeton-test");
    vi.mocked(AuthAPI.me).mockResolvedValueOnce(null as unknown as Admin);
    rendreProvider();

    return screen.findByTestId("ecran-connexion").then((ecran) => {
      expect(ecran).toBeInTheDocument();
      expect(screen.queryByTestId("nom")).toBeNull();
    });
  });
});

describe("useUserContext hors provider", () => {
  it("échoue avec un message explicite", () => {
    const silence = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(() => render(<Sonde />)).toThrow(
        "useUserContext doit être utilisé dans UserProvider"
      );
    } finally {
      silence.mockRestore();
    }
  });
});
