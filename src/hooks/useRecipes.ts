import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "./useToast";
import { HttpError, isSessionExpired } from "../lib/http";
import { RecipesAPI } from "../api/recipes";
import type { FiltresRecettes } from "../api/recipes";
import type { RecipeDetail, RecipeSummary } from "../types/RecipeType";

interface UseRecipesReturn {
  recettes: RecipeSummary[];
  total: number;
  loading: boolean;
  error: string | null;
  fetch: (params?: FiltresRecettes) => Promise<void>;
}

/**
 * Charge la liste paginée des recettes.
 *
 * État exposé :
 *   - recettes : la page courante
 *   - total    : nombre total de recettes côté serveur, recherche et filtres compris
 *   - loading  : true pendant un appel réseau
 *   - error    : message du dernier chargement raté, null sinon. La vue le lit : une liste qui
 *                n'a pas pu être chargée ne doit pas s'afficher comme une liste vide
 *
 * Handler :
 *   - fetch(params?) : charge une page (page, limit, search et filtres)
 *
 * Les écritures passent par RecipesAPI.
 * Nécessite d'être rendu dans l'arbre AuthProvider + ToastProvider.
 */
export function useRecipes(): UseRecipesReturn {
  const [recettes, setRecettes] = useState<RecipeSummary[]>([]);
  const [total, setTotal] = useState(0);
  // Vrai dès le montage : la liste se charge aussitôt, et l'écran ne doit jamais annoncer
  // « aucune recette » avant la première réponse.
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { token } = useAuth();
  const { push } = useToast();

  /* Le numéro de la dernière demande partie : seule la réponse de la DERNIÈRE s'affiche. Une
     recherche tapée vite, ou deux filtres choisis coup sur coup, lancent deux demandes dont les
     réponses n'arrivent pas forcément dans l'ordre (useFoods). */
  const derniereDemande = useRef(0);

  const fetch = useCallback(
    async (params?: FiltresRecettes) => {
      if (!token) return;
      derniereDemande.current += 1;
      const demande = derniereDemande.current;
      const perimee = () => demande !== derniereDemande.current;
      setLoading(true);
      setError(null);
      try {
        const res = await RecipesAPI.getAll(token, params);
        if (perimee()) return;
        setRecettes(res.data);
        setTotal(res.total);
      } catch (err) {
        if (perimee()) return;
        // Un 401 ferme déjà la session (AuthContext) : pas de toast par-dessus la déconnexion.
        if (!isSessionExpired(err)) {
          const msg = "Erreur lors du chargement des recettes.";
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

  return { recettes, total, loading, error, fetch };
}

const CHARGEMENT_RATE = "Erreur lors du chargement de la recette.";

interface UseRecipeReturn {
  recette: RecipeDetail | null;
  loading: boolean;
  // Message du dernier chargement raté (panne), null sinon ; une recette absente n'en est pas une.
  error: string | null;
  // Remplace la fiche en mémoire par la réponse du serveur, après un enregistrement.
  setRecette: (recette: RecipeDetail) => void;
}

/**
 * Charge UNE recette, ses lignes et ce qu'elle contient, pour sa fiche et sa modification.
 *
 * `loading` vaut true dès le montage et jusqu'à la réponse : l'écran affiche son chargement
 * AVANT de pouvoir dire « introuvable ». Une recette absente (404), ou une adresse dont
 * l'identifiant est mal formé (400), laisse `recette` à null sans toast : c'est l'écran qui le
 * dit. Une panne (500, réseau) pose `error` : l'écran dit alors que la recette n'a pas pu être
 * chargée, et non qu'elle n'existe pas (useFood).
 */
export function useRecipe(id: string | undefined): UseRecipeReturn {
  const [recette, setRecette] = useState<RecipeDetail | null>(null);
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
        const res = await RecipesAPI.getById(token, id);
        if (!abandonne) setRecette(res);
      } catch (err) {
        if (abandonne) return;
        setRecette(null);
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

  return { recette, loading, error, setRecette };
}
