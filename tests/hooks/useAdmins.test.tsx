// Tests unitaires du hook useAdmins (src/hooks/useAdmins.ts).
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminsAPI } from "../../src/api/admins";
import { AuthProvider } from "../../src/contexts/AuthContext";
import { ToastContext } from "../../src/contexts/toastContextDef";
import { useAdmins } from "../../src/hooks/useAdmins";
import { HttpError } from "../../src/lib/http";
import { CLE_JETON } from "../../src/lib/identite";
import type { Admin } from "../../src/types/AdminType";

vi.mock("../../src/api/admins", () => ({
  AdminsAPI: {
    getAll: vi.fn(),
  },
}));

const pushFactice = vi.fn(() => "id-toast");

function creerEnveloppe({ avecToken = true }: { avecToken?: boolean } = {}) {
  if (avecToken) localStorage.setItem(CLE_JETON, "jeton-test");
  return function Enveloppe({ children }: { children: ReactNode }) {
    return (
      <AuthProvider>
        <ToastContext.Provider value={{ push: pushFactice, update: vi.fn(), dismiss: vi.fn() }}>
          {children}
        </ToastContext.Provider>
      </AuthProvider>
    );
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

describe("fetch", () => {
  /* Vrai dès le montage : la liste se charge aussitôt, et le tableau ne doit jamais annoncer
     « aucun administrateur » avant la première réponse. */
  it("s'annonce en chargement dès le montage, avant tout appel", () => {
    const { result } = renderHook(() => useAdmins(), { wrapper: creerEnveloppe() });

    expect(result.current.loading).toBe(true);
    expect(result.current.admins).toEqual([]);
    expect(AdminsAPI.getAll).not.toHaveBeenCalled();
  });

  it("charge la liste complète des administrateurs", async () => {
    const admins = [{ id: "1", email: "camille@exemple.invalid", name: "Camille Rousseau" } as Admin];
    vi.mocked(AdminsAPI.getAll).mockResolvedValueOnce({ data: admins, total: 1 });
    const { result } = renderHook(() => useAdmins(), { wrapper: creerEnveloppe() });
    await act(async () => {
      await result.current.fetch();
    });
    expect(AdminsAPI.getAll).toHaveBeenCalledWith("jeton-test");
    expect(result.current.admins).toEqual(admins);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("pose l'erreur et pousse un toast en cas d'échec", async () => {
    vi.mocked(AdminsAPI.getAll).mockRejectedValueOnce(new HttpError(500, "boom"));
    const { result } = renderHook(() => useAdmins(), { wrapper: creerEnveloppe() });
    await act(async () => {
      await result.current.fetch();
    });
    expect(result.current.error).toBe("Erreur lors du chargement des administrateurs.");
    expect(pushFactice).toHaveBeenCalledWith({
      variant: "error",
      message: "Erreur lors du chargement des administrateurs.",
    });
  });

  it("reste silencieux sur une session expirée", async () => {
    vi.mocked(AdminsAPI.getAll).mockRejectedValueOnce(new HttpError(401, "401"));
    const { result } = renderHook(() => useAdmins(), { wrapper: creerEnveloppe() });
    await act(async () => {
      await result.current.fetch();
    });
    expect(result.current.error).toBeNull();
    expect(pushFactice).not.toHaveBeenCalled();
  });

  it("ne fait aucun appel sans jeton", async () => {
    const { result } = renderHook(() => useAdmins(), {
      wrapper: creerEnveloppe({ avecToken: false }),
    });
    await act(async () => {
      await result.current.fetch();
    });
    /* fetch a bien tourné et rendu la main : l'état reste au repos. Si l'appel était parti,
       la doublure sans implémentation ferait échouer la lecture de la réponse et
       renseignerait l'erreur exposée. */
    expect(result.current.admins).toEqual([]);
    expect(result.current.error).toBeNull();
    expect(AdminsAPI.getAll).not.toHaveBeenCalled();
  });
});
