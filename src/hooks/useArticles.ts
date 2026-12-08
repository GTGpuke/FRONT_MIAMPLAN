import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "./useToast";
import { HttpError, isSessionExpired } from "../lib/http";
import { ArticlesAPI } from "../api/articles";
import type { Article } from "../types/ArticleType";

interface ArticlesParams {
  page?: number;
  limit?: number;
  search?: string;
}

interface UseArticlesReturn {
  articles: Article[];
  total: number;
  loading: boolean;
  error: string | null;
  fetch: (params?: ArticlesParams) => Promise<void>;
}

/**
 * Charge la liste paginée des articles.
 *
 * État exposé :
 *   - articles : la page courante
 *   - total    : nombre total d'articles côté serveur, filtres compris
 *   - loading  : true pendant un appel réseau
 *   - error    : message du dernier chargement raté, null sinon. La vue le lit : une liste qui
 *                n'a pas pu être chargée ne doit pas s'afficher comme une liste vide
 *
 * Handler :
 *   - fetch(params?) : charge une page (page, limit, search)
 *
 * Les écritures (création, modification, suppression) passent par ArticlesAPI.
 * Nécessite d'être rendu dans l'arbre AuthProvider + ToastProvider.
 */
export function useArticles(): UseArticlesReturn {
  const [articles, setArticles] = useState<Article[]>([]);
  const [total, setTotal] = useState(0);
  // Vrai dès le montage : la liste se charge aussitôt, et le tableau ne doit jamais annoncer
  // « aucun article » avant la première réponse.
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { token } = useAuth();
  const { push } = useToast();

  /* Le numéro de la dernière demande partie. Deux demandes se suivent de près (une recherche
     tapée vite, deux pages feuilletées) et leurs réponses n'arrivent pas forcément dans l'ordre :
     seule la réponse de la DERNIÈRE demande s'affiche. Sans cette garde, le tableau montrerait
     les résultats d'une recherche que le champ ne porte plus. */
  const derniereDemande = useRef(0);

  const fetch = useCallback(
    async (params?: ArticlesParams) => {
      if (!token) return;
      derniereDemande.current += 1;
      const demande = derniereDemande.current;
      const perimee = () => demande !== derniereDemande.current;
      setLoading(true);
      setError(null);
      try {
        const res = await ArticlesAPI.getAll(token, params);
        if (perimee()) return;
        setArticles(res.data);
        setTotal(res.total);
      } catch (err) {
        if (perimee()) return;
        // Un 401 ferme déjà la session (AuthContext) : pas de toast par-dessus la déconnexion.
        if (!isSessionExpired(err)) {
          const msg = "Erreur lors du chargement des articles.";
          setError(msg);
          push({ variant: "error", message: msg });
        }
      } finally {
        // Le chargement reste affiché tant que la dernière demande n'a pas répondu.
        if (!perimee()) setLoading(false);
      }
    },
    [token, push]
  );

  return { articles, total, loading, error, fetch };
}

const CHARGEMENT_RATE = "Erreur lors du chargement de l'article.";

interface UseArticleReturn {
  article: Article | null;
  loading: boolean;
  // Message du dernier chargement raté (panne), null sinon ; un article absent n'en est pas un.
  error: string | null;
  // Remplace la fiche en mémoire par la réponse du serveur, après un enregistrement.
  setArticle: (article: Article) => void;
}

/**
 * Charge UN article, pour sa fiche.
 *
 * `loading` vaut true dès le montage et jusqu'à la réponse : la fiche affiche son chargement
 * AVANT de pouvoir dire « introuvable ». Un article absent (404), ou une adresse dont
 * l'identifiant est mal formé (400), laisse `article` à null sans toast : c'est la fiche qui le
 * dit. Une panne (500, réseau) pose `error` : la fiche dit alors que l'article n'a pas pu être
 * chargé, et non qu'il n'existe pas.
 */
export function useArticle(id: string | undefined): UseArticleReturn {
  const [article, setArticle] = useState<Article | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { token } = useAuth();
  const { push } = useToast();

  useEffect(() => {
    if (!token || !id) return;
    let abandonne = false;
    const charger = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await ArticlesAPI.getById(token, id);
        if (!abandonne) setArticle(res);
      } catch (err) {
        if (abandonne) return;
        setArticle(null);
        const introuvable = err instanceof HttpError && (err.status === 404 || err.status === 400);
        if (!introuvable && !isSessionExpired(err)) {
          setError(CHARGEMENT_RATE);
          push({ variant: "error", message: CHARGEMENT_RATE });
        }
      } finally {
        if (!abandonne) setLoading(false);
      }
    };
    void charger();
    // Une réponse arrivée après un changement de fiche ne doit pas écraser la suivante.
    return () => {
      abandonne = true;
    };
  }, [token, id, push]);

  return { article, loading, error, setArticle };
}
