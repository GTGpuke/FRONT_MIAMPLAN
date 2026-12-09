// Tests unitaires du hook useAdmin (src/hooks/useAdmin.ts) : connexion, profil et stockage
// du jeton via le vrai AuthProvider.
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthAPI } from "../../src/api/auth";
import { AuthProvider } from "../../src/contexts/AuthContext";
import { useAdmin } from "../../src/hooks/useAdmin";
import { CLE_JETON } from "../../src/lib/identite";
import type { Admin } from "../../src/types/AdminType";

vi.mock("../../src/api/auth", () => ({
  AuthAPI: {
    login: vi.fn(),
    me: vi.fn(),
  },
}));

function creerEnveloppe({ avecToken = true }: { avecToken?: boolean } = {}) {
  if (avecToken) localStorage.setItem(CLE_JETON, "jeton-test");
  return function Enveloppe({ children }: { children: ReactNode }) {
    return <AuthProvider>{children}</AuthProvider>;
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

describe("loadMe", () => {
  it("retourne le profil de l'administrateur connecté", async () => {
    const admin = { id: "1", email: "camille@exemple.invalid", name: "Camille Rousseau" } as Admin;
    vi.mocked(AuthAPI.me).mockResolvedValueOnce(admin);
    const { result } = renderHook(() => useAdmin(), { wrapper: creerEnveloppe() });
    await act(async () => {
      await expect(result.current.loadMe()).resolves.toEqual(admin);
    });
    expect(AuthAPI.me).toHaveBeenCalledWith("jeton-test");
  });

  it("retourne null sans jeton, sans appel réseau", async () => {
    const { result } = renderHook(() => useAdmin(), {
      wrapper: creerEnveloppe({ avecToken: false }),
    });
    await act(async () => {
      await expect(result.current.loadMe()).resolves.toBeNull();
    });
    expect(AuthAPI.me).not.toHaveBeenCalled();
  });
});

describe("login", () => {
  it("avec « se souvenir de moi », conserve le jeton en localStorage", async () => {
    vi.mocked(AuthAPI.login).mockResolvedValueOnce({ token: "nouveau-jeton" });
    const { result } = renderHook(() => useAdmin(), {
      wrapper: creerEnveloppe({ avecToken: false }),
    });
    await act(async () => {
      await result.current.login("camille@exemple.invalid", "secret", true);
    });
    expect(AuthAPI.login).toHaveBeenCalledWith("camille@exemple.invalid", "secret", true);
    expect(localStorage.getItem(CLE_JETON)).toBe("nouveau-jeton");
    expect(sessionStorage.getItem(CLE_JETON)).toBeNull();
  });

  it("sans « se souvenir de moi », conserve le jeton en sessionStorage seulement", async () => {
    vi.mocked(AuthAPI.login).mockResolvedValueOnce({ token: "jeton-session" });
    const { result } = renderHook(() => useAdmin(), {
      wrapper: creerEnveloppe({ avecToken: false }),
    });
    await act(async () => {
      await result.current.login("camille@exemple.invalid", "secret", false);
    });
    expect(sessionStorage.getItem(CLE_JETON)).toBe("jeton-session");
    expect(localStorage.getItem(CLE_JETON)).toBeNull();
  });

  it("laisse remonter l'échec de connexion (identifiants invalides)", async () => {
    vi.mocked(AuthAPI.login).mockRejectedValueOnce(new Error("401"));
    const { result } = renderHook(() => useAdmin(), {
      wrapper: creerEnveloppe({ avecToken: false }),
    });
    await act(async () => {
      await expect(result.current.login("camille@exemple.invalid", "faux", false)).rejects.toThrow("401");
    });
    expect(localStorage.getItem(CLE_JETON)).toBeNull();
    expect(sessionStorage.getItem(CLE_JETON)).toBeNull();
  });
});
