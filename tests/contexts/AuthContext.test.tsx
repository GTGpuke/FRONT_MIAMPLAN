// Tests unitaires du contexte d'authentification (src/contexts/AuthContext.tsx) : provider
// réel observé par un composant sonde, stockage du jeton et interception globale du 401.
import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "../../src/contexts/AuthContext";
import { UNAUTHORIZED_EVENT } from "../../src/lib/http";
import { CLE_JETON } from "../../src/lib/identite";

// Composant sonde : expose l'état du contexte dans le DOM et ses actions sur des boutons.
function Sonde() {
  const { token, sessionExpired, login, logout } = useAuth();
  return (
    <div>
      <span data-testid="jeton">{token ?? "aucun"}</span>
      <span data-testid="expiree">{sessionExpired ? "oui" : "non"}</span>
      <button type="button" onClick={() => login("jeton-memorise", true)}>
        connexion mémorisée
      </button>
      <button type="button" onClick={() => login("jeton-session", false)}>
        connexion de session
      </button>
      <button type="button" onClick={() => logout()}>
        déconnexion
      </button>
    </div>
  );
}

function rendreSonde() {
  return render(
    <AuthProvider>
      <Sonde />
    </AuthProvider>
  );
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe("initialisation", () => {
  it("démarre sans jeton quand aucun stockage n'en porte", () => {
    rendreSonde();
    expect(screen.getByTestId("jeton")).toHaveTextContent("aucun");
    expect(screen.getByTestId("expiree")).toHaveTextContent("non");
  });

  it("reprend le jeton mémorisé en localStorage", () => {
    localStorage.setItem(CLE_JETON, "jeton-persistant");
    rendreSonde();
    expect(screen.getByTestId("jeton")).toHaveTextContent("jeton-persistant");
  });

  it("reprend le jeton de session quand le localStorage est vide", () => {
    sessionStorage.setItem(CLE_JETON, "jeton-session");
    rendreSonde();
    expect(screen.getByTestId("jeton")).toHaveTextContent("jeton-session");
  });
});

describe("login", () => {
  it("avec mémorisation : jeton en localStorage, sessionStorage purgé", () => {
    sessionStorage.setItem(CLE_JETON, "ancien");
    rendreSonde();
    act(() => {
      screen.getByRole("button", { name: "connexion mémorisée" }).click();
    });
    expect(screen.getByTestId("jeton")).toHaveTextContent("jeton-memorise");
    expect(localStorage.getItem(CLE_JETON)).toBe("jeton-memorise");
    expect(sessionStorage.getItem(CLE_JETON)).toBeNull();
  });

  it("sans mémorisation : jeton en sessionStorage, localStorage purgé", () => {
    localStorage.setItem(CLE_JETON, "ancien");
    rendreSonde();
    act(() => {
      screen.getByRole("button", { name: "connexion de session" }).click();
    });
    expect(screen.getByTestId("jeton")).toHaveTextContent("jeton-session");
    expect(sessionStorage.getItem(CLE_JETON)).toBe("jeton-session");
    expect(localStorage.getItem(CLE_JETON)).toBeNull();
  });

  it("efface l'indicateur de session expirée", () => {
    localStorage.setItem(CLE_JETON, "jeton-actif");
    rendreSonde();
    act(() => {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    });
    expect(screen.getByTestId("expiree")).toHaveTextContent("oui");
    act(() => {
      screen.getByRole("button", { name: "connexion mémorisée" }).click();
    });
    expect(screen.getByTestId("expiree")).toHaveTextContent("non");
  });
});

describe("logout", () => {
  // Le jeton est posé dans les DEUX stockages : sans quoi vérifier l'un vide ne prouverait rien.
  it("purge le jeton des deux stockages et de l'état", () => {
    localStorage.setItem(CLE_JETON, "jeton-actif");
    sessionStorage.setItem(CLE_JETON, "jeton-actif");
    rendreSonde();
    act(() => {
      screen.getByRole("button", { name: "déconnexion" }).click();
    });
    expect(screen.getByTestId("jeton")).toHaveTextContent("aucun");
    expect(localStorage.getItem(CLE_JETON)).toBeNull();
    expect(sessionStorage.getItem(CLE_JETON)).toBeNull();
  });
});

describe("interception du 401 global", () => {
  it("ferme la session en cours : stockages purgés et indicateur levé", () => {
    localStorage.setItem(CLE_JETON, "jeton-expire");
    sessionStorage.setItem(CLE_JETON, "jeton-expire");
    rendreSonde();
    act(() => {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    });
    expect(screen.getByTestId("jeton")).toHaveTextContent("aucun");
    expect(screen.getByTestId("expiree")).toHaveTextContent("oui");
    expect(localStorage.getItem(CLE_JETON)).toBeNull();
    expect(sessionStorage.getItem(CLE_JETON)).toBeNull();
  });

  it("ignore l'événement sans session active (échec de connexion par exemple)", () => {
    rendreSonde();
    act(() => {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    });
    expect(screen.getByTestId("expiree")).toHaveTextContent("non");
  });
});

describe("useAuth hors provider", () => {
  it("échoue avec un message explicite", () => {
    // React journalise l'erreur de rendu : silence temporaire pour un test propre.
    const silence = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(() => render(<Sonde />)).toThrow("useAuth doit être utilisé dans AuthProvider");
    } finally {
      silence.mockRestore();
    }
  });
});
