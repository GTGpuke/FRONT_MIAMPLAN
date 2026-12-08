import { toAmountString, toNumberOrNull } from "./numberInput";
import type { Article, CorpsArticle } from "../types/ArticleType";

/* LA SAISIE D'UN ARTICLE : ce que le formulaire tient, comment il se contrôle et ce qu'il envoie.
 *
 * Module PUR, partagé par la fenêtre de création et la fiche : les deux formulaires ne peuvent pas
 * diverger sur ce qui est obligatoire ou sur ce qui part au serveur. Les mêmes règles vivent côté
 * serveur (article.routes et article.controller) : l'écran évite l'aller-retour, le serveur
 * tranche.
 */

// Les longueurs des colonnes, comme côté serveur.
export const REFERENCE_MAX = 64;
export const NOM_MAX = 255;
export const COMMENTAIRE_MAX = 2000;

// Les champs du formulaire. Tous des chaînes, comme les champs de saisie ; le prix se convertit à l'envoi.
export interface SaisieArticle {
  reference: string;
  name: string;
  price: string;
  comment: string;
  is_active: boolean;
}

// Une erreur par champ, affichée sous lui.
export type ErreursArticle = Partial<Record<"reference" | "name" | "price", string>>;

export const SAISIE_VIDE: SaisieArticle = {
  reference: "",
  name: "",
  price: "",
  comment: "",
  is_active: true,
};

// La saisie d'une fiche existante, pour l'ouvrir en modification.
export function saisieDepuis(article: Article): SaisieArticle {
  return {
    reference: article.reference,
    name: article.name,
    price: toAmountString(article.price),
    comment: article.comment ?? "",
    is_active: article.is_active,
  };
}

// Les erreurs de la saisie ; un objet vide quand tout est bon.
export function validerSaisie(saisie: SaisieArticle): ErreursArticle {
  const erreurs: ErreursArticle = {};
  const reference = saisie.reference.trim();
  const name = saisie.name.trim();

  if (!reference) erreurs.reference = "Saisis une référence.";
  else if (reference.length > REFERENCE_MAX) erreurs.reference = `${REFERENCE_MAX} caractères au plus.`;

  if (!name) erreurs.name = "Saisis un nom.";
  else if (name.length > NOM_MAX) erreurs.name = `${NOM_MAX} caractères au plus.`;

  // Le prix est facultatif ; saisi, c'est un nombre positif ou nul.
  if (saisie.price.trim()) {
    const prix = toNumberOrNull(saisie.price);
    if (prix === null) erreurs.price = "Saisis un nombre.";
    else if (prix < 0) erreurs.price = "Le prix ne peut pas être négatif.";
  }
  return erreurs;
}

// Ce qui part au serveur : textes sans espaces de bord, champs vides en null.
export function corpsDepuis(saisie: SaisieArticle): CorpsArticle {
  return {
    reference: saisie.reference.trim(),
    name: saisie.name.trim(),
    price: toNumberOrNull(saisie.price),
    comment: saisie.comment.trim() || null,
    is_active: saisie.is_active,
  };
}
