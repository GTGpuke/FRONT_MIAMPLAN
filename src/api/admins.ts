import { auth, http } from "../lib/http";
import type { Admin } from "../types/AdminType";

// Les mutations exigent, en plus du token, le mot de passe de gestion (secret maître),
// transmis dans l'en-tête x-management-password (vérifié côté backend).
const withManagement = (token: string, managementPassword: string) => ({
  ...auth(token),
  "x-management-password": managementPassword,
});

export const AdminsAPI = {
  async getAll(token: string): Promise<{ data: Admin[]; total: number }> {
    return http("/api/admins", { headers: auth(token) });
  },

  // Sans mot de passe : le nouvel administrateur choisit le sien par le lien que crée le serveur.
  async create(
    token: string,
    body: { email: string; name: string; job_title?: string | null },
    managementPassword: string
  ): Promise<Admin> {
    return http("/api/admins", {
      method: "POST",
      headers: withManagement(token, managementPassword),
      body,
    });
  },

  async update(
    token: string,
    id: string,
    body: { email?: string; name?: string; job_title?: string | null },
    managementPassword: string
  ): Promise<Admin> {
    return http(`/api/admins/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: withManagement(token, managementPassword),
      body,
    });
  },

  async remove(token: string, id: string, managementPassword: string): Promise<null> {
    return http(`/api/admins/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: withManagement(token, managementPassword),
    });
  },
};
