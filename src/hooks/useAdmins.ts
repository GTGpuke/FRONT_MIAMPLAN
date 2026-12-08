import { useCallback, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "./useToast";
import { isSessionExpired } from "../lib/http";
import { AdminsAPI } from "../api/admins";
import type { Admin } from "../types/AdminType";

interface UseAdminsReturn {
  admins: Admin[];
  loading: boolean;
  error: string | null;
  fetch: () => Promise<void>;
}

/**
 * Charge la liste des comptes administrateurs.
 *
 * État exposé :
 *   - admins  : liste complète (volume réduit, pas de pagination serveur)
 *   - loading : true dès le montage, puis pendant chaque appel réseau
 *   - error   : message d'erreur du dernier fetch raté, null sinon
 *
 * Handler :
 *   - fetch() : (re)charge la liste
 *
 * Nécessite d'être rendu dans l'arbre AuthProvider + ToastProvider.
 */
export function useAdmins(): UseAdminsReturn {
  const [admins, setAdmins] = useState<Admin[]>([]);
  // Vrai dès le montage : la liste se charge aussitôt, et le tableau ne doit jamais annoncer
  // « aucun administrateur » avant la première réponse.
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { token } = useAuth();
  const { push } = useToast();

  const fetch = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await AdminsAPI.getAll(token);
      setAdmins(res.data);
    } catch (err) {
      if (!isSessionExpired(err)) {
        const msg = "Erreur lors du chargement des administrateurs.";
        setError(msg);
        push({ variant: "error", message: msg });
      }
    } finally {
      setLoading(false);
    }
  }, [token, push]);

  return { admins, loading, error, fetch };
}
