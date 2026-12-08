import { auth, http } from "../lib/http";
import type { Admin } from "../types/AdminType";

export const AuthAPI = {
  // remember → le backend signe un token longue durée (« Se souvenir de moi »).
  async login(email: string, password: string, remember: boolean): Promise<{ token: string }> {
    return http("/api/auth/login", {
      method: "POST",
      body: { email, password, remember },
    });
  },

  async me(token: string): Promise<Admin> {
    return http("/api/auth/me", { headers: auth(token) });
  },

  // Met à jour le nom et/ou l'email de l'administrateur connecté. Le mot de passe actuel
  // (current_password) est exigé par le serveur pour changer d'adresse de connexion.
  async updateProfile(
    token: string,
    body: { name?: string; email?: string; current_password?: string }
  ): Promise<Admin> {
    return http("/api/auth/me", {
      method: "PATCH",
      headers: auth(token),
      body,
    });
  },

  // Change le mot de passe de l'administrateur connecté (ancien mot de passe requis).
  async changePassword(token: string, oldPassword: string, newPassword: string): Promise<void> {
    await http("/api/auth/me/password", {
      method: "PATCH",
      headers: auth(token),
      body: { old_password: oldPassword, new_password: newPassword },
    });
  },

  /* Un lien « choisir mon mot de passe » est-il encore bon (non expiré, pas déjà servi) ? La page
     le demande à son ouverture, avant la saisie ; la réponse donne l'adresse du compte. */
  async checkResetToken(resetToken: string): Promise<{ valid: boolean; email: string }> {
    return http("/api/auth/forgot-password/check", {
      method: "POST",
      body: { reset_token: resetToken },
    });
  },

  async resetPassword(resetToken: string, newPassword: string): Promise<{ message: string }> {
    return http("/api/auth/forgot-password/reset", {
      method: "POST",
      body: { reset_token: resetToken, new_password: newPassword },
    });
  },
};
