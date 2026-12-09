import { useAuth } from "../contexts/AuthContext";
import { AuthAPI } from "../api/auth";
import type { Admin } from "../types/AdminType";

export function useAdmin() {
  const { token, login: storeToken } = useAuth();

  const loadMe = async (): Promise<Admin | null> => {
    if (!token) return null;
    return await AuthAPI.me(token);
  };

  const login = async (email: string, password: string, remember: boolean): Promise<void> => {
    const { token: newToken } = await AuthAPI.login(email, password, remember);
    storeToken(newToken, remember);
  };

  return { loadMe, login };
}
