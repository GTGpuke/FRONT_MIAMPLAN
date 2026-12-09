import { ADRESSE_INVALIDE, adresseValide } from "./email";
import { HttpError } from "./http";

/* Les règles de saisie d'un administrateur, partagées par les fenêtres de création et de
   modification, et la lecture des refus du mot de passe de gestion. */

/* Le poste d'un administrateur : facultatif, 100 caractères au plus, comme la colonne.
   Vide, il part comme absent. */
export const POSTE_MAX = 100;
export const posteEnvoye = (value: string): string | null => value.trim() || null;
export const erreurPoste = (value: string): string | undefined =>
  value.trim().length > POSTE_MAX ? `${POSTE_MAX} caractères au plus.` : undefined;

// Les erreurs d'une fiche d'administrateur, chacune affichée sous son champ.
export interface ErreursAdmin {
  name?: string;
  email?: string;
  job_title?: string;
  motDePasseGestion?: string;
}

const NOM_REQUIS = "Saisis le nom de l'administrateur.";
export const MOT_DE_PASSE_GESTION_REQUIS = "Saisis le mot de passe de gestion.";
const ADRESSE_PRISE = "Un administrateur avec cet email existe déjà.";

/* Les erreurs de saisie d'une fiche, avant tout envoi ; {} quand tout convient. Le bouton
   d'envoi reste actif : un bouton désactivé en silence ne dirait pas ce qui manque. */
export function validerAdmin(saisie: {
  name: string;
  email: string;
  jobTitle: string;
  motDePasseGestion: string;
}): ErreursAdmin {
  const erreurs: ErreursAdmin = {};
  if (!saisie.name.trim()) erreurs.name = NOM_REQUIS;
  if (!adresseValide(saisie.email)) erreurs.email = ADRESSE_INVALIDE;
  const poste = erreurPoste(saisie.jobTitle);
  if (poste) erreurs.job_title = poste;
  if (!saisie.motDePasseGestion) erreurs.motDePasseGestion = MOT_DE_PASSE_GESTION_REQUIS;
  return erreurs;
}

/* Le refus du serveur qui vise un champ : l'adresse déjà prise (409), ou le mot de passe de
   gestion (403, 429, 503). null pour tout autre échec, qui se dit hors des champs. */
export function erreursServeurAdmin(err: unknown): ErreursAdmin | null {
  if (err instanceof HttpError && err.status === 409) return { email: ADRESSE_PRISE };
  const gestion = managementError(err);
  return gestion ? { motDePasseGestion: gestion } : null;
}

// Les refus communs aux écritures gardées par le mot de passe de gestion ; null pour tout autre échec.
export function managementError(err: unknown): string | null {
  if (err instanceof HttpError) {
    if (err.status === 403) {
      return "Mot de passe de gestion invalide.";
    }
    // Au-delà de 5 essais en 15 minutes, le serveur refuse le mot de passe de gestion.
    if (err.status === 429) {
      return "Trop de tentatives sur le mot de passe de gestion. Réessaie dans quelques minutes.";
    }
    if (err.status === 503) return "La gestion des administrateurs n'est pas configurée.";
  }
  return null;
}
