// Tests unitaires des hooks des recettes (src/hooks/useRecipes.ts) : la liste paginée
// (useRecipes) et la fiche (useRecipe), avec le vrai AuthProvider et l'API remplacée.
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RecipesAPI } from "../../src/api/recipes";
import { AuthProvider } from "../../src/contexts/AuthContext";
import { ToastContext } from "../../src/contexts/toastContextDef";
import { useRecipe, useRecipes } from "../../src/hooks/useRecipes";
import { HttpError } from "../../src/lib/http";
import { CLE_JETON } from "../../src/lib/identite";
import type { PageRecipes, Recipe, RecipeDetail, RecipeSummary } from "../../src/types/RecipeType";
import { reponseRetenue } from "../integration/gabarits";

vi.mock("../../src/api/recipes", () => ({
  RecipesAPI: {
    getAll: vi.fn(),
    getById: vi.fn(),
  },
}));

const ID_RECETTE = "3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b";
const ID_AUTRE_RECETTE = "b4c1d2e3-6f70-4a81-8b92-0d1e2f3a4b5c";

function champsDeRecette(surcharge: Partial<Recipe> = {}): Recipe {
  return {
    id: ID_RECETTE,
    title: "Dahl de lentilles corail, au lait de coco",
    description: null,
    dish_type: "main",
    servings: 4,
    prep_minutes: 15,
    cook_minutes: 25,
    rest_minutes: null,
    active_minutes: null,
    fridge_days: 3,
    freezable: true,
    freezer_days: 90,
    tags: [],
    created_at: "2026-12-08T10:00:00.000Z",
    updated_at: "2026-12-08T10:00:00.000Z",
    ...surcharge,
  };
}

function uneRecette(surcharge: Partial<Recipe> = {}): RecipeSummary {
  return { ...champsDeRecette(surcharge), kcal_per_serving: 540, kcal_complete: true };
}

function unePage(recettes: RecipeSummary[] = [uneRecette()], total = recettes.length): PageRecipes {
  return { data: recettes, total, page: 1, limit: 48 };
}

const VALEURS = {
  kcal_100g: 0,
  protein_100g: 0,
  carbs_100g: 0,
  sugars_100g: 0,
  fat_100g: 0,
  saturated_fat_100g: 0,
  fiber_100g: 0,
  salt_100g: 0,
};

function uneFiche(surcharge: Partial<Recipe> = {}): RecipeDetail {
  return {
    ...champsDeRecette(surcharge),
    ingredients: [],
    steps: [],
    nutrition: { total: VALEURS, per_serving: VALEURS, missing_grams: 0, unknown: [] },
    allergens: [],
    diet: { vegetarian: true, vegan: true, pork_free: true },
    allergens_to_check: [],
  };
}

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

describe("useRecipes", () => {
  // Vrai dès le montage : la liste ne doit jamais annoncer « aucune recette » avant la réponse.
  it("s'annonce en chargement dès le montage, puis charge la page demandée", async () => {
    vi.mocked(RecipesAPI.getAll).mockResolvedValueOnce(unePage([uneRecette()], 120));
    const { result } = renderHook(() => useRecipes(), { wrapper: creerEnveloppe() });
    expect(result.current.loading).toBe(true);
    expect(result.current.recettes).toEqual([]);
    expect(result.current.total).toBe(0);

    await act(async () => {
      await result.current.fetch({ page: 2, limit: 48, search: "dahl", dish_type: ["starter", "salad"] });
    });

    expect(RecipesAPI.getAll).toHaveBeenCalledWith("jeton-test", {
      page: 2,
      limit: 48,
      search: "dahl",
      dish_type: ["starter", "salad"],
    });
    expect(result.current.recettes).toEqual([uneRecette()]);
    expect(result.current.total).toBe(120);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("pose l'erreur et pousse un toast en cas d'échec", async () => {
    vi.mocked(RecipesAPI.getAll).mockRejectedValueOnce(new HttpError(500, "boom"));
    const { result } = renderHook(() => useRecipes(), { wrapper: creerEnveloppe() });

    await act(async () => {
      await result.current.fetch();
    });

    expect(result.current.error).toBe("Erreur lors du chargement des recettes.");
    expect(result.current.loading).toBe(false);
    expect(pushFactice).toHaveBeenCalledWith({
      variant: "error",
      message: "Erreur lors du chargement des recettes.",
    });
  });

  // Une nouvelle demande efface l'échec de la précédente : la liste se recharge, elle n'est plus en panne.
  it("efface l'erreur à la demande suivante", async () => {
    vi.mocked(RecipesAPI.getAll)
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(unePage());
    const { result } = renderHook(() => useRecipes(), { wrapper: creerEnveloppe() });

    await act(async () => {
      await result.current.fetch();
    });
    expect(result.current.error).not.toBeNull();

    await act(async () => {
      await result.current.fetch();
    });
    expect(result.current.error).toBeNull();
    expect(result.current.recettes).toHaveLength(1);
  });

  // Un 401 ferme déjà la session : pas de toast par-dessus la déconnexion.
  it("reste silencieux sur une session expirée", async () => {
    vi.mocked(RecipesAPI.getAll).mockRejectedValueOnce(new HttpError(401, "401"));
    const { result } = renderHook(() => useRecipes(), { wrapper: creerEnveloppe() });

    await act(async () => {
      await result.current.fetch();
    });

    expect(result.current.error).toBeNull();
    expect(result.current.loading).toBe(false);
    expect(pushFactice).not.toHaveBeenCalled();
  });

  it("ne fait aucun appel sans jeton", async () => {
    const { result } = renderHook(() => useRecipes(), { wrapper: creerEnveloppe({ avecToken: false }) });

    await act(async () => {
      await result.current.fetch();
    });

    expect(RecipesAPI.getAll).not.toHaveBeenCalled();
  });
});

describe("useRecipes : demandes qui se croisent", () => {
  // Seule la réponse de la DERNIÈRE demande s'affiche : deux filtres choisis coup sur coup en lancent deux.
  function deuxDemandes() {
    const premiere = reponseRetenue<PageRecipes>();
    const seconde = reponseRetenue<PageRecipes>();
    vi.mocked(RecipesAPI.getAll)
      .mockReturnValueOnce(premiere.promesse)
      .mockReturnValueOnce(seconde.promesse);
    const { result } = renderHook(() => useRecipes(), { wrapper: creerEnveloppe() });
    let appels!: [Promise<void>, Promise<void>];
    act(() => {
      appels = [result.current.fetch({ dish_type: ["main"] }), result.current.fetch({ freezable: true })];
    });
    return { premiere, seconde, result, appels };
  }

  it("n'affiche que la dernière réponse, et reste en chargement jusqu'à elle", async () => {
    const { premiere, seconde, result, appels } = deuxDemandes();

    await act(async () => {
      premiere.livrer(unePage([uneRecette({ title: "Gratin dauphinois" })]));
      await appels[0];
    });
    expect(result.current.recettes).toEqual([]);
    expect(result.current.loading).toBe(true);

    await act(async () => {
      seconde.livrer(unePage([uneRecette()]));
      await appels[1];
    });
    expect(result.current.recettes.map((r) => r.title)).toEqual(["Dahl de lentilles corail, au lait de coco"]);
    expect(result.current.loading).toBe(false);
  });

  it("ignore la réponse ou l'échec d'une demande dépassée : ni données, ni erreur, ni toast", async () => {
    const { premiere, seconde, result, appels } = deuxDemandes();

    await act(async () => {
      seconde.livrer(unePage([uneRecette()]));
      await appels[1];
    });
    await act(async () => {
      premiere.rejeter(new HttpError(500, "boom"));
      await appels[0];
    });

    expect(result.current.error).toBeNull();
    expect(pushFactice).not.toHaveBeenCalled();
    expect(result.current.recettes).toHaveLength(1);
    expect(result.current.loading).toBe(false);
  });
});

describe("useRecipe", () => {
  it("s'annonce en chargement jusqu'à la réponse, puis rend la fiche", async () => {
    const reponse = reponseRetenue<RecipeDetail>();
    vi.mocked(RecipesAPI.getById).mockReturnValueOnce(reponse.promesse);
    const { result } = renderHook(() => useRecipe(ID_RECETTE), { wrapper: creerEnveloppe() });

    expect(result.current.loading).toBe(true);
    expect(result.current.recette).toBeNull();
    expect(RecipesAPI.getById).toHaveBeenCalledWith("jeton-test", ID_RECETTE);

    await act(async () => {
      reponse.livrer(uneFiche());
      await reponse.promesse;
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.recette).toEqual(uneFiche());
    expect(result.current.error).toBeNull();
  });

  // Une recette absente, ou un identifiant mal formé : c'est la fiche qui dit « introuvable ».
  it.each([404, 400])("rend une recette introuvable sans toast sur un %i", async (statut) => {
    vi.mocked(RecipesAPI.getById).mockRejectedValueOnce(new HttpError(statut, String(statut)));
    const { result } = renderHook(() => useRecipe(ID_RECETTE), { wrapper: creerEnveloppe() });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.recette).toBeNull();
    expect(result.current.error).toBeNull();
    expect(pushFactice).not.toHaveBeenCalled();
  });

  // Une panne n'est pas une recette absente : elle se dit par un toast ET par l'erreur du hook.
  it.each([
    ["une erreur du serveur", new HttpError(500, "boom")],
    ["une coupure du réseau", new TypeError("Failed to fetch")],
  ])("signale %s par un toast et par son erreur", async (_cas, erreur) => {
    vi.mocked(RecipesAPI.getById).mockRejectedValueOnce(erreur);
    const { result } = renderHook(() => useRecipe(ID_RECETTE), { wrapper: creerEnveloppe() });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.recette).toBeNull();
    expect(result.current.error).toBe("Erreur lors du chargement de la recette.");
    expect(pushFactice).toHaveBeenCalledWith({
      variant: "error",
      message: "Erreur lors du chargement de la recette.",
    });
  });

  it("reste silencieux sur une session expirée", async () => {
    vi.mocked(RecipesAPI.getById).mockRejectedValueOnce(new HttpError(401, "401"));
    const { result } = renderHook(() => useRecipe(ID_RECETTE), { wrapper: creerEnveloppe() });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.error).toBeNull();
    expect(pushFactice).not.toHaveBeenCalled();
  });

  // Après un enregistrement, la fiche en mémoire est la réponse du serveur, sans nouvel appel.
  it("remplace la fiche en mémoire sans rien redemander", async () => {
    vi.mocked(RecipesAPI.getById).mockResolvedValueOnce(uneFiche());
    const { result } = renderHook(() => useRecipe(ID_RECETTE), { wrapper: creerEnveloppe() });
    await waitFor(() => {
      expect(result.current.recette).not.toBeNull();
    });

    act(() => {
      result.current.setRecette(uneFiche({ servings: 6 }));
    });

    expect(result.current.recette?.servings).toBe(6);
    expect(RecipesAPI.getById).toHaveBeenCalledTimes(1);
  });

  // Une réponse arrivée après un changement de fiche ne doit pas écraser la suivante.
  it("ignore la réponse ou l'échec d'une fiche qu'on a quittée entre-temps", async () => {
    const lente = reponseRetenue<RecipeDetail>();
    const ratee = reponseRetenue<RecipeDetail>();
    vi.mocked(RecipesAPI.getById)
      .mockReturnValueOnce(lente.promesse)
      .mockReturnValueOnce(ratee.promesse)
      .mockResolvedValueOnce(uneFiche({ id: ID_AUTRE_RECETTE, title: "Gratin dauphinois" }));
    const { result, rerender } = renderHook(({ id }) => useRecipe(id), {
      wrapper: creerEnveloppe(),
      initialProps: { id: ID_RECETTE },
    });

    rerender({ id: "a-quitter" });
    rerender({ id: ID_AUTRE_RECETTE });
    await waitFor(() => {
      expect(result.current.recette?.title).toBe("Gratin dauphinois");
    });

    await act(async () => {
      lente.livrer(uneFiche());
      ratee.rejeter(new HttpError(500, "boom"));
      await lente.promesse;
      await ratee.promesse.catch(() => {});
    });

    expect(result.current.recette?.title).toBe("Gratin dauphinois");
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(pushFactice).not.toHaveBeenCalled();
  });

  // Le démontage abandonne la demande en vol : sa réponse n'écrit plus rien.
  it("n'écrit plus rien après le démontage", async () => {
    const reponse = reponseRetenue<RecipeDetail>();
    vi.mocked(RecipesAPI.getById).mockReturnValueOnce(reponse.promesse);
    const { result, unmount } = renderHook(() => useRecipe(ID_RECETTE), { wrapper: creerEnveloppe() });

    unmount();
    await act(async () => {
      reponse.rejeter(new HttpError(500, "boom"));
      await reponse.promesse.catch(() => {});
    });

    expect(result.current.recette).toBeNull();
    expect(pushFactice).not.toHaveBeenCalled();
  });

  it("ne fait aucun appel sans identifiant ni sans jeton", () => {
    renderHook(() => useRecipe(undefined), { wrapper: creerEnveloppe() });
    localStorage.clear();
    renderHook(() => useRecipe(ID_RECETTE), { wrapper: creerEnveloppe({ avecToken: false }) });

    expect(RecipesAPI.getById).not.toHaveBeenCalled();
  });
});
