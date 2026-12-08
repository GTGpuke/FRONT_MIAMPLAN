/* LA RÈGLE D'UN MOT DE PASSE CHOISI, écrite une seule fois pour les écrans où il se choisit (la
   page d'un lien « choisir mon mot de passe », le profil). Le serveur applique la même
   (politique-mot-de-passe.service) : modifier l'une oblige à modifier l'autre. */

// Les critères de robustesse, dans l'ordre où la jauge les affiche (PasswordStrength).
export const CRITERES: { label: string; test: (motDePasse: string) => boolean }[] = [
  { label: "8 caractères", test: (p) => p.length >= 8 },
  { label: "1 majuscule", test: (p) => /[A-Z]/.test(p) },
  { label: "1 minuscule", test: (p) => /[a-z]/.test(p) },
  { label: "1 caractère spécial", test: (p) => /[^A-Za-z0-9]/.test(p) },
  { label: "1 chiffre", test: (p) => /\d/.test(p) },
];

/* La borne du serveur (routes/auth/bornes.ts). Au-delà, il refuse l'envoi (400), qu'un écran
   prendrait pour un lien mort ou une session expirée : elle se dit sous le champ, avant l'envoi. */
export const MOT_DE_PASSE_MAX = 128;

export const MOT_DE_PASSE_FAIBLE = "Le mot de passe ne respecte pas tous les critères de sécurité.";
export const MOT_DE_PASSE_TROP_LONG = `Le mot de passe ne doit pas dépasser ${MOT_DE_PASSE_MAX} caractères.`;
export const MOTS_DE_PASSE_DIFFERENTS = "Les deux mots de passe ne correspondent pas.";

// Vrai si le mot de passe satisfait tous les critères de robustesse.
export function isPasswordStrong(motDePasse: string): boolean {
  return CRITERES.every((critere) => critere.test(motDePasse));
}

// Le refus d'un mot de passe choisi, à dire sous son champ ; undefined quand il convient.
export function erreurMotDePasse(motDePasse: string): string | undefined {
  if (motDePasse.length > MOT_DE_PASSE_MAX) return MOT_DE_PASSE_TROP_LONG;
  return isPasswordStrong(motDePasse) ? undefined : MOT_DE_PASSE_FAIBLE;
}
