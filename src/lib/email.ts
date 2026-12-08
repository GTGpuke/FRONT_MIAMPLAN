/* La règle d'une adresse email, la même sur tous les écrans qui en demandent une : une partie
   avant et après l'arobase, et un domaine à point. Légère à dessein, le serveur vérifie aussi. La
   connexion ne s'en sert pas : elle ne dit rien de la forme d'une adresse (anti-énumération). */

export const ADRESSE_INVALIDE = "Saisis une adresse email valide.";

export const adresseValide = (valeur: string): boolean =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valeur.trim());

// Une adresse ne change pas quand seules ses majuscules ou ses espaces de bord changent.
export const memeAdresse = (a: string, b: string): boolean =>
  a.trim().toLowerCase() === b.trim().toLowerCase();
