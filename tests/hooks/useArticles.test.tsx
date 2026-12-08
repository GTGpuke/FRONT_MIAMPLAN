// Tests unitaires des hooks des articles (src/hooks/useArticles.ts) : la liste paginée
// (useArticles) et la fiche (useArticle), avec le vrai AuthProvider et l'API remplacée.
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ArticlesAPI } from "../../src/api/articles";
import { AuthProvider } from "../../src/contexts/AuthContext";
import { ToastContext } from "../../src/contexts/toastContextDef";
import { useArticle, useArticles } from "../../src/hooks/useArticles";
import { HttpError } from "../../src/lib/http";
import { CLE_JETON } from "../../src/lib/identite";
import type { Article } from "../../src/types/ArticleType";
import { reponseRetenue } from "../integration/gabarits";

vi.mock("../../src/api/articles", () => ({
  ArticlesAPI: {
    getAll: vi.fn(),
    getById: vi.fn(),
  },
}));

const pushFactice = vi.fn(() => "id-toast");

const ID = "3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b";
const AUTRE_ID = "b4c1d2e3-6f70-4a81-8b92-0d1e2f3a4b5c";

function article(surcharge: Partial<Article> = {}): Article {
  return {
    id: ID,
    reference: "REF-001",
    name: "Stylo bille bleu",
    price: 1.5,
    comment: null,
    is_active: true,
    ...surcharge,
  };
}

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

describe("useArticles", () => {
  /* Vrai dès le montage : la liste se charge aussitôt, et le tableau ne doit jamais annoncer
     « aucun article » avant la première réponse. */
  it("s'annonce en chargement dès le montage, avant tout appel", () => {
    const { result } = renderHook(() => useArticles(), { wrapper: creerEnveloppe() });

    expect(result.current.loading).toBe(true);
    expect(result.current.articles).toEqual([]);
    expect(result.current.total).toBe(0);
    expect(result.current.error).toBeNull();
    expect(ArticlesAPI.getAll).not.toHaveBeenCalled();
  });

  it("charge une page avec le jeton et les paramètres demandés", async () => {
    const page = { data: [article()], total: 37, page: 2, limit: 10 };
    vi.mocked(ArticlesAPI.getAll).mockResolvedValueOnce(page);
    const { result } = renderHook(() => useArticles(), { wrapper: creerEnveloppe() });

    await act(async () => {
      await result.current.fetch({ page: 2, limit: 10, search: "stylo" });
    });

    expect(ArticlesAPI.getAll).toHaveBeenCalledWith("jeton-test", {
      page: 2,
      limit: 10,
      search: "stylo",
    });
    expect(result.current.articles).toEqual(page.data);
    // Le total est celui du serveur, filtres compris, pas la longueur de la page.
    expect(result.current.total).toBe(37);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("charge sans paramètre quand aucun n'est donné", async () => {
    vi.mocked(ArticlesAPI.getAll).mockResolvedValueOnce({ data: [], total: 0, page: 1, limit: 25 });
    const { result } = renderHook(() => useArticles(), { wrapper: creerEnveloppe() });

    await act(async () => {
      await result.current.fetch();
    });

    expect(ArticlesAPI.getAll).toHaveBeenCalledWith("jeton-test", undefined);
    expect(result.current.loading).toBe(false);
  });

  it("repasse en chargement le temps d'un nouvel appel, la page précédente restant affichée", async () => {
    vi.mocked(ArticlesAPI.getAll).mockResolvedValueOnce({
      data: [article()],
      total: 1,
      page: 1,
      limit: 10,
    });
    const { result } = renderHook(() => useArticles(), { wrapper: creerEnveloppe() });
    await act(async () => {
      await result.current.fetch();
    });

    const suite = reponseRetenue<{ data: Article[]; total: number; page: number; limit: number }>();
    vi.mocked(ArticlesAPI.getAll).mockReturnValueOnce(suite.promesse);
    let appel!: Promise<void>;
    act(() => {
      appel = result.current.fetch({ page: 2 });
    });

    expect(result.current.loading).toBe(true);
    expect(result.current.articles).toHaveLength(1);

    await act(async () => {
      suite.livrer({ data: [], total: 1, page: 2, limit: 10 });
      await appel;
    });
    expect(result.current.loading).toBe(false);
    expect(result.current.articles).toEqual([]);
  });

  it("pose l'erreur et pousse un toast en cas d'échec", async () => {
    vi.mocked(ArticlesAPI.getAll).mockRejectedValueOnce(new HttpError(500, "boom"));
    const { result } = renderHook(() => useArticles(), { wrapper: creerEnveloppe() });

    await act(async () => {
      await result.current.fetch();
    });

    expect(result.current.error).toBe("Erreur lors du chargement des articles.");
    expect(result.current.loading).toBe(false);
    expect(pushFactice).toHaveBeenCalledTimes(1);
    expect(pushFactice).toHaveBeenCalledWith({
      variant: "error",
      message: "Erreur lors du chargement des articles.",
    });
  });

  it("traite une panne réseau comme un échec de chargement", async () => {
    vi.mocked(ArticlesAPI.getAll).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const { result } = renderHook(() => useArticles(), { wrapper: creerEnveloppe() });

    await act(async () => {
      await result.current.fetch();
    });

    expect(result.current.error).toBe("Erreur lors du chargement des articles.");
    expect(pushFactice).toHaveBeenCalledTimes(1);
  });

  it("efface l'erreur précédente au chargement suivant", async () => {
    vi.mocked(ArticlesAPI.getAll).mockRejectedValueOnce(new HttpError(500, "boom"));
    const { result } = renderHook(() => useArticles(), { wrapper: creerEnveloppe() });
    await act(async () => {
      await result.current.fetch();
    });
    expect(result.current.error).not.toBeNull();

    vi.mocked(ArticlesAPI.getAll).mockResolvedValueOnce({
      data: [article()],
      total: 1,
      page: 1,
      limit: 10,
    });
    await act(async () => {
      await result.current.fetch();
    });

    expect(result.current.error).toBeNull();
    expect(result.current.articles).toHaveLength(1);
  });

  // Un 401 ferme déjà la session (AuthContext) : pas de toast par-dessus la déconnexion.
  it("reste silencieux sur une session expirée", async () => {
    vi.mocked(ArticlesAPI.getAll).mockRejectedValueOnce(new HttpError(401, "401"));
    const { result } = renderHook(() => useArticles(), { wrapper: creerEnveloppe() });

    await act(async () => {
      await result.current.fetch();
    });

    expect(result.current.error).toBeNull();
    expect(result.current.loading).toBe(false);
    expect(pushFactice).not.toHaveBeenCalled();
  });

  it("ne fait aucun appel sans jeton", async () => {
    const { result } = renderHook(() => useArticles(), {
      wrapper: creerEnveloppe({ avecToken: false }),
    });

    await act(async () => {
      await result.current.fetch();
    });

    expect(ArticlesAPI.getAll).not.toHaveBeenCalled();
    expect(result.current.articles).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  // Une fonction stable : la vue la met en dépendance de son effet sans recharger en boucle.
  it("garde la même fonction de chargement d'un rendu à l'autre", () => {
    const { result, rerender } = renderHook(() => useArticles(), { wrapper: creerEnveloppe() });
    const premiere = result.current.fetch;

    rerender();

    expect(result.current.fetch).toBe(premiere);
  });
});

describe("useArticle", () => {
  /* `loading` vaut true dès le montage et jusqu'à la réponse : la fiche affiche son chargement
     AVANT de pouvoir dire « introuvable ». */
  it("s'annonce en chargement jusqu'à la réponse, puis rend la fiche", async () => {
    const reponse = reponseRetenue<Article>();
    vi.mocked(ArticlesAPI.getById).mockReturnValueOnce(reponse.promesse);
    const { result } = renderHook(() => useArticle(ID), { wrapper: creerEnveloppe() });

    expect(result.current.loading).toBe(true);
    expect(result.current.article).toBeNull();
    expect(ArticlesAPI.getById).toHaveBeenCalledWith("jeton-test", ID);

    await act(async () => {
      reponse.livrer(article());
      await reponse.promesse;
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.article).toEqual(article());
    expect(pushFactice).not.toHaveBeenCalled();
  });

  /* Un article absent (404), ou une adresse dont l'identifiant est mal formé (400, refusé par le
     schéma du serveur), laisse la fiche à null SANS toast : c'est la fiche qui dit « introuvable ». */
  it.each([
    [404, "un article absent"],
    [400, "un identifiant mal formé"],
  ])("rend une fiche introuvable sans toast sur un %i (%s)", async (statut) => {
    vi.mocked(ArticlesAPI.getById).mockRejectedValueOnce(new HttpError(statut, String(statut)));
    const { result } = renderHook(() => useArticle(ID), { wrapper: creerEnveloppe() });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.article).toBeNull();
    expect(pushFactice).not.toHaveBeenCalled();
  });

  // Une panne n'est pas un article absent : elle se dit par un toast ET par l'erreur du hook.
  it("signale une panne du serveur par un toast et par son erreur", async () => {
    vi.mocked(ArticlesAPI.getById).mockRejectedValueOnce(new HttpError(500, "boom"));
    const { result } = renderHook(() => useArticle(ID), { wrapper: creerEnveloppe() });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.article).toBeNull();
    expect(result.current.error).toBe("Erreur lors du chargement de l'article.");
    expect(pushFactice).toHaveBeenCalledTimes(1);
    expect(pushFactice).toHaveBeenCalledWith({
      variant: "error",
      message: "Erreur lors du chargement de l'article.",
    });
  });

  it("signale une panne réseau de la même façon", async () => {
    vi.mocked(ArticlesAPI.getById).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const { result } = renderHook(() => useArticle(ID), { wrapper: creerEnveloppe() });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.error).toBe("Erreur lors du chargement de l'article.");
    expect(pushFactice).toHaveBeenCalledWith({
      variant: "error",
      message: "Erreur lors du chargement de l'article.",
    });
  });

  it("reste silencieux sur une session expirée", async () => {
    vi.mocked(ArticlesAPI.getById).mockRejectedValueOnce(new HttpError(401, "401"));
    const { result } = renderHook(() => useArticle(ID), { wrapper: creerEnveloppe() });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.article).toBeNull();
    expect(pushFactice).not.toHaveBeenCalled();
  });

  // Après un enregistrement, la fiche en mémoire est remplacée par la réponse du serveur.
  it("remplace la fiche en mémoire sans rien redemander", async () => {
    vi.mocked(ArticlesAPI.getById).mockResolvedValueOnce(article());
    const { result } = renderHook(() => useArticle(ID), { wrapper: creerEnveloppe() });
    await waitFor(() => {
      expect(result.current.article).not.toBeNull();
    });

    act(() => {
      result.current.setArticle(article({ name: "Stylo bille noir" }));
    });

    expect(result.current.article?.name).toBe("Stylo bille noir");
    expect(ArticlesAPI.getById).toHaveBeenCalledTimes(1);
  });

  it("recharge quand la fiche demandée change", async () => {
    vi.mocked(ArticlesAPI.getById)
      .mockResolvedValueOnce(article())
      .mockResolvedValueOnce(article({ id: AUTRE_ID, name: "Cahier ligné" }));
    const { result, rerender } = renderHook(({ id }) => useArticle(id), {
      wrapper: creerEnveloppe(),
      initialProps: { id: ID },
    });
    await waitFor(() => {
      expect(result.current.article?.name).toBe("Stylo bille bleu");
    });

    rerender({ id: AUTRE_ID });

    await waitFor(() => {
      expect(result.current.article?.name).toBe("Cahier ligné");
    });
    expect(ArticlesAPI.getById).toHaveBeenLastCalledWith("jeton-test", AUTRE_ID);
    expect(result.current.loading).toBe(false);
  });

  // Une réponse arrivée après un changement de fiche ne doit pas écraser la suivante.
  it("ignore la réponse d'une fiche qu'on a quittée entre-temps", async () => {
    const lente = reponseRetenue<Article>();
    vi.mocked(ArticlesAPI.getById)
      .mockReturnValueOnce(lente.promesse)
      .mockResolvedValueOnce(article({ id: AUTRE_ID, name: "Cahier ligné" }));
    const { result, rerender } = renderHook(({ id }) => useArticle(id), {
      wrapper: creerEnveloppe(),
      initialProps: { id: ID },
    });

    rerender({ id: AUTRE_ID });
    await waitFor(() => {
      expect(result.current.article?.name).toBe("Cahier ligné");
    });

    await act(async () => {
      lente.livrer(article());
      await lente.promesse;
    });

    expect(result.current.article?.name).toBe("Cahier ligné");
    expect(result.current.loading).toBe(false);
  });

  it("ignore l'échec d'une fiche qu'on a quittée entre-temps", async () => {
    const lente = reponseRetenue<Article>();
    vi.mocked(ArticlesAPI.getById)
      .mockReturnValueOnce(lente.promesse)
      .mockResolvedValueOnce(article({ id: AUTRE_ID, name: "Cahier ligné" }));
    const { result, rerender } = renderHook(({ id }) => useArticle(id), {
      wrapper: creerEnveloppe(),
      initialProps: { id: ID },
    });

    rerender({ id: AUTRE_ID });
    await waitFor(() => {
      expect(result.current.article?.name).toBe("Cahier ligné");
    });

    await act(async () => {
      lente.rejeter(new HttpError(500, "boom"));
      await lente.promesse.catch(() => {});
    });

    // Ni fiche effacée, ni toast pour une fiche qui n'est plus affichée.
    expect(result.current.article?.name).toBe("Cahier ligné");
    expect(pushFactice).not.toHaveBeenCalled();
  });

  it("n'écrit plus rien une fois la fiche démontée", async () => {
    const lente = reponseRetenue<Article>();
    vi.mocked(ArticlesAPI.getById).mockReturnValueOnce(lente.promesse);
    const erreurs = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const { unmount } = renderHook(() => useArticle(ID), { wrapper: creerEnveloppe() });

      unmount();
      await act(async () => {
        lente.rejeter(new HttpError(500, "boom"));
        await lente.promesse.catch(() => {});
      });

      expect(pushFactice).not.toHaveBeenCalled();
      expect(erreurs).not.toHaveBeenCalled();
    } finally {
      erreurs.mockRestore();
    }
  });

  it("ne fait aucun appel sans identifiant", () => {
    renderHook(() => useArticle(undefined), { wrapper: creerEnveloppe() });

    expect(ArticlesAPI.getById).not.toHaveBeenCalled();
  });

  it("ne fait aucun appel sans jeton", () => {
    renderHook(() => useArticle(ID), { wrapper: creerEnveloppe({ avecToken: false }) });

    expect(ArticlesAPI.getById).not.toHaveBeenCalled();
  });
});

describe("useArticles : demandes qui se croisent", () => {
  type Page = { data: Article[]; total: number; page: number; limit: number };

  /* Deux demandes se suivent de près (une recherche tapée vite, deux pages feuilletées) et leurs
     réponses n'arrivent pas forcément dans l'ordre : seule la réponse de la DERNIÈRE demande
     s'affiche. Sans cette garde, le tableau montrerait les résultats d'une recherche que le champ
     ne porte plus. */
  function deuxDemandes() {
    const premiere = reponseRetenue<Page>();
    const seconde = reponseRetenue<Page>();
    vi.mocked(ArticlesAPI.getAll)
      .mockReturnValueOnce(premiere.promesse)
      .mockReturnValueOnce(seconde.promesse);
    const { result } = renderHook(() => useArticles(), { wrapper: creerEnveloppe() });
    let appels!: [Promise<void>, Promise<void>];
    act(() => {
      appels = [result.current.fetch({ search: "sty" }), result.current.fetch({ search: "stylo" })];
    });
    return { premiere, seconde, result, appels };
  }

  it("n'affiche que la réponse de la dernière demande, même si la précédente arrive après elle", async () => {
    const { premiere, seconde, result, appels } = deuxDemandes();

    await act(async () => {
      seconde.livrer({ data: [article({ name: "Stylo plume" })], total: 1, page: 1, limit: 10 });
      await appels[1];
    });
    expect(result.current.loading).toBe(false);
    expect(result.current.articles.map((a) => a.name)).toEqual(["Stylo plume"]);

    await act(async () => {
      premiere.livrer({
        data: [article(), article({ id: AUTRE_ID, name: "Styrène en plaque" })],
        total: 2,
        page: 1,
        limit: 10,
      });
      await appels[0];
    });
    expect(result.current.articles.map((a) => a.name)).toEqual(["Stylo plume"]);
    expect(result.current.total).toBe(1);
    expect(result.current.loading).toBe(false);
  });

  it("reste en chargement tant que la dernière demande n'a pas répondu", async () => {
    const { premiere, seconde, result, appels } = deuxDemandes();

    await act(async () => {
      premiere.livrer({ data: [article()], total: 1, page: 1, limit: 10 });
      await appels[0];
    });
    // La réponse dépassée ne s'affiche pas, et le chargement de la suivante continue.
    expect(result.current.articles).toEqual([]);
    expect(result.current.loading).toBe(true);

    await act(async () => {
      seconde.livrer({ data: [article({ name: "Stylo plume" })], total: 1, page: 1, limit: 10 });
      await appels[1];
    });
    expect(result.current.loading).toBe(false);
    expect(result.current.articles.map((a) => a.name)).toEqual(["Stylo plume"]);
  });

  it("ignore l'échec d'une demande dépassée : ni erreur, ni toast", async () => {
    const { premiere, seconde, result, appels } = deuxDemandes();

    await act(async () => {
      seconde.livrer({ data: [article()], total: 1, page: 1, limit: 10 });
      await appels[1];
    });
    await act(async () => {
      premiere.rejeter(new HttpError(500, "500 Error"));
      await appels[0];
    });

    expect(result.current.error).toBeNull();
    expect(pushFactice).not.toHaveBeenCalled();
    expect(result.current.articles).toHaveLength(1);
  });
});
