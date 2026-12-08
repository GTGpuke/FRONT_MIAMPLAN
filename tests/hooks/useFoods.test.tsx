// Tests unitaires des hooks des aliments (src/hooks/useFoods.ts) : la liste paginée (useFoods) et
// la fiche (useFood), avec le vrai AuthProvider et l'API remplacée. Ils suivent ceux des articles.
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FoodsAPI } from "../../src/api/foods";
import { AuthProvider } from "../../src/contexts/AuthContext";
import { ToastContext } from "../../src/contexts/toastContextDef";
import { useFood, useFoods } from "../../src/hooks/useFoods";
import { HttpError } from "../../src/lib/http";
import { CLE_JETON } from "../../src/lib/identite";
import type { FoodDetail, PageFoods } from "../../src/types/FoodType";
import {
  ID_ALIMENT,
  ID_AUTRE_ALIMENT,
  reponseRetenue,
  unAliment,
  uneFicheDAliment,
  unePageDAliments,
} from "../integration/gabarits";

vi.mock("../../src/api/foods", () => ({
  FoodsAPI: {
    getAll: vi.fn(),
    getById: vi.fn(),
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

describe("useFoods", () => {
  // Vrai dès le montage : le tableau ne doit jamais annoncer « aucun aliment » avant la réponse.
  it("s'annonce en chargement dès le montage, puis charge la page demandée", async () => {
    vi.mocked(FoodsAPI.getAll).mockResolvedValueOnce(unePageDAliments([unAliment()], { total: 3484 }));
    const { result } = renderHook(() => useFoods(), { wrapper: creerEnveloppe() });
    expect(result.current.loading).toBe(true);
    expect(result.current.aliments).toEqual([]);

    await act(async () => {
      await result.current.fetch({ page: 2, limit: 25, search: "abricot" });
    });

    expect(FoodsAPI.getAll).toHaveBeenCalledWith("jeton-test", { page: 2, limit: 25, search: "abricot" });
    expect(result.current.aliments).toEqual([unAliment()]);
    expect(result.current.total).toBe(3484);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("pose l'erreur et pousse un toast en cas d'échec", async () => {
    vi.mocked(FoodsAPI.getAll).mockRejectedValueOnce(new HttpError(500, "boom"));
    const { result } = renderHook(() => useFoods(), { wrapper: creerEnveloppe() });

    await act(async () => {
      await result.current.fetch();
    });

    expect(result.current.error).toBe("Erreur lors du chargement des aliments.");
    expect(result.current.loading).toBe(false);
    expect(pushFactice).toHaveBeenCalledWith({
      variant: "error",
      message: "Erreur lors du chargement des aliments.",
    });
  });

  // Un 401 ferme déjà la session : pas de toast par-dessus la déconnexion.
  it("reste silencieux sur une session expirée", async () => {
    vi.mocked(FoodsAPI.getAll).mockRejectedValueOnce(new HttpError(401, "401"));
    const { result } = renderHook(() => useFoods(), { wrapper: creerEnveloppe() });

    await act(async () => {
      await result.current.fetch();
    });

    expect(result.current.error).toBeNull();
    expect(pushFactice).not.toHaveBeenCalled();
  });

  it("ne fait aucun appel sans jeton", async () => {
    const { result } = renderHook(() => useFoods(), { wrapper: creerEnveloppe({ avecToken: false }) });

    await act(async () => {
      await result.current.fetch();
    });

    expect(FoodsAPI.getAll).not.toHaveBeenCalled();
  });
});

describe("useFoods : demandes qui se croisent", () => {
  // Seule la réponse de la DERNIÈRE demande s'affiche : une recherche tapée vite en lance deux.
  function deuxDemandes() {
    const premiere = reponseRetenue<PageFoods>();
    const seconde = reponseRetenue<PageFoods>();
    vi.mocked(FoodsAPI.getAll)
      .mockReturnValueOnce(premiere.promesse)
      .mockReturnValueOnce(seconde.promesse);
    const { result } = renderHook(() => useFoods(), { wrapper: creerEnveloppe() });
    let appels!: [Promise<void>, Promise<void>];
    act(() => {
      appels = [result.current.fetch({ search: "abr" }), result.current.fetch({ search: "abricot" })];
    });
    return { premiere, seconde, result, appels };
  }

  it("n'affiche que la dernière réponse, et reste en chargement jusqu'à elle", async () => {
    const { premiere, seconde, result, appels } = deuxDemandes();

    await act(async () => {
      premiere.livrer(unePageDAliments([unAliment({ name: "Abricot sec" })]));
      await appels[0];
    });
    expect(result.current.aliments).toEqual([]);
    expect(result.current.loading).toBe(true);

    await act(async () => {
      seconde.livrer(unePageDAliments([unAliment()]));
      await appels[1];
    });
    expect(result.current.aliments.map((a) => a.name)).toEqual(["Abricot, cru"]);
    expect(result.current.loading).toBe(false);
  });

  it("ignore l'échec d'une demande dépassée : ni erreur, ni toast", async () => {
    const { premiere, seconde, result, appels } = deuxDemandes();

    await act(async () => {
      seconde.livrer(unePageDAliments());
      await appels[1];
    });
    await act(async () => {
      premiere.rejeter(new HttpError(500, "boom"));
      await appels[0];
    });

    expect(result.current.error).toBeNull();
    expect(pushFactice).not.toHaveBeenCalled();
    expect(result.current.aliments).toHaveLength(1);
  });
});

describe("useFood", () => {
  it("s'annonce en chargement jusqu'à la réponse, puis rend la fiche", async () => {
    const reponse = reponseRetenue<FoodDetail>();
    vi.mocked(FoodsAPI.getById).mockReturnValueOnce(reponse.promesse);
    const { result } = renderHook(() => useFood(ID_ALIMENT), { wrapper: creerEnveloppe() });

    expect(result.current.loading).toBe(true);
    expect(result.current.aliment).toBeNull();
    expect(FoodsAPI.getById).toHaveBeenCalledWith("jeton-test", ID_ALIMENT);

    await act(async () => {
      reponse.livrer(uneFicheDAliment());
      await reponse.promesse;
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.aliment).toEqual(uneFicheDAliment());
  });

  // Un aliment absent, ou un identifiant mal formé : c'est la fiche qui dit « introuvable ».
  it.each([404, 400])("rend une fiche introuvable sans toast sur un %i", async (statut) => {
    vi.mocked(FoodsAPI.getById).mockRejectedValueOnce(new HttpError(statut, String(statut)));
    const { result } = renderHook(() => useFood(ID_ALIMENT), { wrapper: creerEnveloppe() });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.aliment).toBeNull();
    expect(result.current.error).toBeNull();
    expect(pushFactice).not.toHaveBeenCalled();
  });

  // Une panne n'est pas un aliment absent : elle se dit par un toast ET par l'erreur du hook.
  it("signale une panne par un toast et par son erreur", async () => {
    vi.mocked(FoodsAPI.getById).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const { result } = renderHook(() => useFood(ID_ALIMENT), { wrapper: creerEnveloppe() });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.error).toBe("Erreur lors du chargement de l'aliment.");
    expect(pushFactice).toHaveBeenCalledWith({
      variant: "error",
      message: "Erreur lors du chargement de l'aliment.",
    });
  });

  it("reste silencieux sur une session expirée", async () => {
    vi.mocked(FoodsAPI.getById).mockRejectedValueOnce(new HttpError(401, "401"));
    const { result } = renderHook(() => useFood(ID_ALIMENT), { wrapper: creerEnveloppe() });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.error).toBeNull();
    expect(pushFactice).not.toHaveBeenCalled();
  });

  it("remplace la fiche en mémoire sans rien redemander", async () => {
    vi.mocked(FoodsAPI.getById).mockResolvedValueOnce(uneFicheDAliment());
    const { result } = renderHook(() => useFood(ID_ALIMENT), { wrapper: creerEnveloppe() });
    await waitFor(() => {
      expect(result.current.aliment).not.toBeNull();
    });

    act(() => {
      result.current.setAliment(uneFicheDAliment({ allergens: ["nuts"] }));
    });

    expect(result.current.aliment?.allergens).toEqual(["nuts"]);
    expect(FoodsAPI.getById).toHaveBeenCalledTimes(1);
  });

  // Une réponse arrivée après un changement de fiche ne doit pas écraser la suivante.
  it("ignore la réponse ou l'échec d'une fiche qu'on a quittée entre-temps", async () => {
    const lente = reponseRetenue<FoodDetail>();
    const ratee = reponseRetenue<FoodDetail>();
    vi.mocked(FoodsAPI.getById)
      .mockReturnValueOnce(lente.promesse)
      .mockReturnValueOnce(ratee.promesse)
      .mockResolvedValueOnce(uneFicheDAliment({ id: ID_AUTRE_ALIMENT, name: "Amande" }));
    const { result, rerender } = renderHook(({ id }) => useFood(id), {
      wrapper: creerEnveloppe(),
      initialProps: { id: ID_ALIMENT },
    });

    rerender({ id: "a-quitter" });
    rerender({ id: ID_AUTRE_ALIMENT });
    await waitFor(() => {
      expect(result.current.aliment?.name).toBe("Amande");
    });

    await act(async () => {
      lente.livrer(uneFicheDAliment());
      ratee.rejeter(new HttpError(500, "boom"));
      await lente.promesse;
      await ratee.promesse.catch(() => {});
    });

    expect(result.current.aliment?.name).toBe("Amande");
    expect(result.current.loading).toBe(false);
    expect(pushFactice).not.toHaveBeenCalled();
  });

  it("ne fait aucun appel sans identifiant ni sans jeton", () => {
    renderHook(() => useFood(undefined), { wrapper: creerEnveloppe() });
    localStorage.clear();
    renderHook(() => useFood(ID_ALIMENT), { wrapper: creerEnveloppe({ avecToken: false }) });

    expect(FoodsAPI.getById).not.toHaveBeenCalled();
  });
});
