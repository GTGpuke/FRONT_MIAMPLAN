import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { UNAUTHORIZED_EVENT } from "../lib/http";
import { CLE_JETON } from "../lib/identite";

interface AuthContextType {
  token: string | null;
  // Vrai quand la session a été fermée automatiquement après un 401 (token expiré).
  sessionExpired: boolean;
  // remember = true → token conservé après fermeture (localStorage) ; false → effacé à la fermeture (sessionStorage).
  login: (token: string, remember: boolean) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  // Au démarrage, le token peut provenir de localStorage (« se souvenir de moi ») ou de sessionStorage.
  const [token, setToken] = useState<string | null>(
    () => localStorage.getItem(CLE_JETON) ?? sessionStorage.getItem(CLE_JETON)
  );
  const [sessionExpired, setSessionExpired] = useState(false);

  /* Intercepteur global : un 401 du backend pendant une session active signifie que le token
     a expiré → purge du stockage et retour à l'écran de connexion avec un message explicatif.
     Sans session active (ex. échec de connexion), le 401 est ignoré. */
  useEffect(() => {
    if (!token) return;
    const onUnauthorized = () => {
      localStorage.removeItem(CLE_JETON);
      sessionStorage.removeItem(CLE_JETON);
      setToken(null);
      setSessionExpired(true);
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, [token]);

  const login = (newToken: string, remember: boolean) => {
    if (remember) {
      localStorage.setItem(CLE_JETON, newToken);
      sessionStorage.removeItem(CLE_JETON);
    } else {
      sessionStorage.setItem(CLE_JETON, newToken);
      localStorage.removeItem(CLE_JETON);
    }
    setSessionExpired(false);
    setToken(newToken);
  };

  const logout = () => {
    localStorage.removeItem(CLE_JETON);
    sessionStorage.removeItem(CLE_JETON);
    setToken(null);
  };

  return (
    <AuthContext.Provider value={{ token, sessionExpired, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

// Le hook se range avec son fournisseur : la règle écartée ne sert que le rechargement à chaud.
// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth doit être utilisé dans AuthProvider");
  return context;
};
