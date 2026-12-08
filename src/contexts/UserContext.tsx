import { createContext, useContext, useState, useEffect } from "react";
import type { ReactNode } from "react";
import { useAuth } from "./AuthContext";
import { useAdmin } from "../hooks/useAdmin";
import { HttpError, isSessionExpired } from "../lib/http";
import type { Admin } from "../types/AdminType";
import LoadingScreen from "../components/system/LoadingScreen";
import ServerError from "../components/system/ServerError";
import Login from "../views/login/Login";

interface UserContextType {
  user: Admin;
  // Met à jour le profil en mémoire après une modification (profil mis à jour côté serveur).
  setUser: (user: Admin) => void;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

export const UserProvider = ({ children }: { children: ReactNode }) => {
  const { token, logout } = useAuth();
  const { loadMe } = useAdmin();
  const [user, setUser] = useState<Admin | null>(null);
  const [loading, setLoading] = useState(() => !!token);
  const [loadError, setLoadError] = useState(false);

  /* LE COMPTE SUIT LE JETON. Au changement de jeton (déconnexion, nouvelle connexion), le compte
     en mémoire s'oublie PENDANT LE RENDU, avant que les enfants ne se montent : sans cela, le
     premier rendu après une reconnexion monterait l'application au nom de l'ancien compte, et ses
     pages lanceraient leurs chargements pour rien. */
  const [jetonCharge, setJetonCharge] = useState(token);
  if (token !== jetonCharge) {
    setJetonCharge(token);
    setUser(null);
    setLoading(!!token);
    setLoadError(false);
  }

  useEffect(() => {
    if (!token) return;
    // Une réponse arrivée après un changement de jeton ne doit pas écrire l'ancien compte.
    let abandonne = false;
    const load = async () => {
      setLoading(true);
      setLoadError(false);
      try {
        const userData = await loadMe();
        if (!abandonne && userData) setUser(userData);
      } catch (err: unknown) {
        if (abandonne) return;
        /* 401 : l'intercepteur global d'AuthContext a déjà purgé la session (retour au login).
           404 : le compte n'existe plus, mais son jeton vaut encore ; la session se ferme, au lieu
           d'un « service indisponible » qu'aucun réessai ne lèverait.
           500, réseau : la session reste, l'écran propose de réessayer. */
        if (err instanceof HttpError && err.status === 404) logout();
        else if (!isSessionExpired(err)) setLoadError(true);
      } finally {
        if (!abandonne) setLoading(false);
      }
    };
    void load();
    return () => {
      abandonne = true;
    };
  /* Le jeton seul relance le chargement : loadMe est recréée à chaque rendu (useAdmin), et la
     citer ici relancerait l'effet après chacun de ses propres rendus, sans fin. */
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  if (loading) return <LoadingScreen />;

  if (loadError) {
    return (
      <ServerError
        onRetry={() => window.location.reload()}
        onLogout={() => { logout(); window.location.reload(); }}
      />
    );
  }

  if (!user || !token) return <Login />;

  return (
    <UserContext.Provider value={{ user, setUser }}>
      {children}
    </UserContext.Provider>
  );
};

// Le hook se range avec son fournisseur : la règle écartée ne sert que le rechargement à chaud.
// eslint-disable-next-line react-refresh/only-export-components
export const useUserContext = () => {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error("useUserContext doit être utilisé dans UserProvider");
  }
  return context;
};
