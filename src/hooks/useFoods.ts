import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "./useToast";
import { HttpError, isSessionExpired } from "../lib/http";
import { FoodsAPI } from "../api/foods";
import type { Food, FoodDetail } from "../types/FoodType";

interface FoodsParams {
  page?: number;
  limit?: number;
  search?: string;
}

interface UseFoodsReturn {
  aliments: Food[];
  total: number;
  loading: boolean;
  error: string | null;
  fetch: (params?: FoodsParams) => Promise<void>;
}

/**
 * Charge la liste paginée des aliments.
 *
 * État exposé :
 *   - aliments : la page courante
 *   - total    : nombre total d'aliments côté serveur, recherche comprise
 *   - loading  : true pendant un appel réseau
 *   - error    : message du dernier chargement raté, null sinon. La vue le lit : une liste qui
 *                n'a pas pu être chargée ne doit pas s'afficher comme une liste vide
 *
 * Handler :
 *   - fetch(params?) : charge une page (page, limit, search)
 *
 * Les écritures passent par FoodsAPI.
 * Nécessite d'être rendu dans l'arbre AuthProvider + ToastProvider.
 */
export function useFoods(): UseFoodsReturn {
  const [aliments, setAliments] = useState<Food[]>([]);
  const [total, setTotal] = useState(0);
  // Vrai dès le montage : la liste se charge aussitôt, et le tableau ne doit jamais annoncer
  // « aucun aliment » avant la première réponse.
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { token } = useAuth();
  const { push } = useToast();

  /* Le numéro de la dernière demande partie : seule la réponse de la DERNIÈRE s'affiche. Une
     recherche tapée vite lance deux demandes dont les réponses n'arrivent pas forcément dans
     l'ordre (useArticles). */
  const derniereDemande = useRef(0);

  const fetch = useCallback(
    async (params?: FoodsParams) => {
      if (!token) return;
      derniereDemande.current += 1;
      const demande = derniereDemande.current;
      const perimee = () => demande !== derniereDemande.current;
      setLoading(true);
      setError(null);
      try {
        const res = await FoodsAPI.getAll(token, params);
        if (perimee()) return;
        setAliments(res.data);
        setTotal(res.total);
      } catch (err) {
        if (perimee()) return;
        // Un 401 ferme déjà la session (AuthContext) : pas de toast par-dessus la déconnexion.
        if (!isSessionExpired(err)) {
          const msg = "Erreur lors du chargement des aliments.";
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

  return { aliments, total, loading, error, fetch };
}

const CHARGEMENT_RATE = "Erreur lors du chargement de l'aliment.";

interface UseFoodReturn {
  aliment: FoodDetail | null;
  loading: boolean;
  // Message du dernier chargement raté (panne), null sinon ; un aliment absent n'en est pas un.
  error: string | null;
  // Remplace la fiche en mémoire par la réponse du serveur, après un enregistrement.
  setAliment: (aliment: FoodDetail) => void;
}

/**
 * Charge UN aliment et ses conversions, pour sa fiche.
 *
 * `loading` vaut true dès le montage et jusqu'à la réponse : la fiche affiche son chargement
 * AVANT de pouvoir dire « introuvable ». Un aliment absent (404), ou une adresse dont
 * l'identifiant est mal formé (400), laisse `aliment` à null sans toast : c'est la fiche qui le
 * dit. Une panne (500, réseau) pose `error` : la fiche dit alors que l'aliment n'a pas pu être
 * chargé, et non qu'il n'existe pas.
 */
export function useFood(id: string | undefined): UseFoodReturn {
  const [aliment, setAliment] = useState<FoodDetail | null>(null);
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
        const res = await FoodsAPI.getById(token, id);
        if (!abandonne) setAliment(res);
      } catch (err) {
        if (abandonne) return;
        setAliment(null);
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

  return { aliment, loading, error, setAliment };
}
