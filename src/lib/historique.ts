import type {
  ActionHistorique,
  AuteurHistorique,
  ChangementChamp,
  EntiteSuivie,
  EntreeHistorique,
} from "../types/HistoriqueType";
import type { Taille } from "../types/FoodType";
import type { UniteRecette } from "../types/RecipeType";
import { formatPrice } from "./format";
import { formatDuree, formatQuantite, LIBELLE_TYPE_DE_PLAT } from "./recipe";

/* Mise en français de l'historique : noms de colonnes, valeurs techniques, auteurs.
 *
 * Le serveur envoie les noms de colonnes tels qu'ils sont en base, et c'est voulu : il n'a pas à
 * connaître le vocabulaire de l'écran, et une colonne ajoutée demain apparaîtra dans la trace
 * sans qu'on ait rien à déployer côté serveur. La traduction vit donc ici, et elle est
 * TOLÉRANTE : une colonne inconnue s'affiche sous son nom brut plutôt que d'être masquée. Un
 * champ affiché bizarrement se remarque et se corrige ; un champ escamoté, jamais.
 */

/* Un jeu de libellés par entité suivie. ⚠ Toute colonne ajoutée à une entité suivie s'ajoute
   ici : sans cela, l'écran l'affiche sous son nom de base. */
const CHAMPS: Record<EntiteSuivie, Record<string, string>> = {
  /* Les durées et les jours sont des nombres nus dans la trace : le libellé porte leur unité,
     sans quoi « 25 » ne dit pas s'il s'agit de minutes ou de jours. */
  recipe: {
    title: "Titre",
    description: "Description",
    dish_type: "Type de plat",
    servings: "Portions",
    prep_minutes: "Préparation (min)",
    cook_minutes: "Cuisson (min)",
    rest_minutes: "Repos (min)",
    active_minutes: "Temps actif (min)",
    fridge_days: "Au frigo (jours)",
    freezable: "Congelable",
    freezer_days: "Au congélateur (jours)",
    tags: "Étiquettes",
    ingredients: "Ingrédients",
    steps: "Étapes",
  },
};

export function libelleChamp(entite: EntiteSuivie, champ: string): string {
  return CHAMPS[entite]?.[champ] ?? champ;
}

/* Les valeurs techniques que le métier ne doit pas avoir à décoder : un code rangé en base
   (« main ») s'affiche ici en français (« Plat »). Table unique et non par entité : ces
   vocabulaires ne se recoupent pas. */
const VALEURS: Record<string, string> = { ...LIBELLE_TYPE_DE_PLAT };

/* Une DATE SEULE, sans heure (« 2026-11-12 »). Lue comme un instant, elle tomberait à minuit en
   temps universel, et s'afficherait avec une heure qui n'existe pas : « 12/11/2026 01:00 »,
   « 02:00 » l'été. Elle s'écrit donc telle quelle, en date française. */
const DATE_SEULE = /^(\d{4})-(\d{2})-(\d{2})$/;

function formaterDateSeule(annee: string, mois: string, jour: string): string | null {
  // Une date impossible (« 2026-99-99 ») ne passe pas : le 99e mois n'existe pas.
  const date = new Date(Date.UTC(Number(annee), Number(mois) - 1, Number(jour)));
  if (date.getUTCMonth() !== Number(mois) - 1 || date.getUTCDate() !== Number(jour)) return null;
  return `${jour}/${mois}/${annee}`;
}

// Une date ISO devient une date française ; le reste est rendu tel quel.
function formaterDate(valeur: string): string | null {
  const seule = DATE_SEULE.exec(valeur);
  if (seule) return formaterDateSeule(seule[1], seule[2], seule[3]);
  const date = new Date(valeur);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const ISO = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}|$)/;

/* Longueur au-delà de laquelle une valeur est coupée. Une frise n'est pas faite pour lire un
   paragraphe : la valeur entière reste accessible en infobulle. */
const VALEUR_MAX = 140;

export function tronquer(texte: string): string {
  return texte.length > VALEUR_MAX ? `${texte.slice(0, VALEUR_MAX)}…` : texte;
}

/* LES CHAMPS QUI SONT DE L'ARGENT. Un prix sans son unité se lit comme un compte : « 3 » à côté
   d'une quantité de 3 ne veut pas dire la même chose, et rien ne le signale. */
const CHAMPS_MONETAIRES: Record<EntiteSuivie, readonly string[]> = {
  recipe: [],
};

export function estMontant(entite: EntiteSuivie, champ: string): boolean {
  return CHAMPS_MONETAIRES[entite]?.includes(champ) ?? false;
}

/* Les lignes d'une recette telles que la trace les garde (trace-recette.service du back) : le NOM
   de l'aliment et non son identifiant, pour qu'elles restent lisibles après sa suppression. */
interface IngredientTrace {
  food: string;
  quantity: number;
  unit: UniteRecette;
  size: Taille | null;
  note: string | null;
}

interface EtapeTrace {
  text: string;
  timer_minutes: number | null;
}

function estIngredient(element: unknown): element is IngredientTrace {
  return typeof element === "object" && element !== null && "food" in element;
}

function estEtape(element: unknown): element is EtapeTrace {
  return typeof element === "object" && element !== null && "text" in element;
}

/* Un élément de liste en une ligne. La précision d'un ingrédient et le minuteur d'une étape y
   figurent : sans eux, une modification qui ne touche qu'eux se lirait « rien n'a changé » et
   disparaîtrait de l'écran (champsUtiles). */
function formaterElement(element: unknown, position: number): string {
  if (estIngredient(element)) {
    const note = element.note ? ` (${element.note})` : "";
    return `${formatQuantite(element)} ${element.food}${note}`;
  }
  if (estEtape(element)) {
    const minuteur = element.timer_minutes ? ` (${formatDuree(element.timer_minutes)})` : "";
    return `${position + 1}. ${element.text}${minuteur}`;
  }
  return formaterValeur(element);
}

/* Une valeur telle qu'elle s'affiche. `null` rend une chaîne vide et non « null » : l'absence se
   traite à l'affichage, où elle se distingue d'un zéro, qui est une valeur.

   `montant` ne s'applique qu'aux NOMBRES, par formatPrice, comme la liste et la fiche : « 3,00 € »
   a un sens, « Oui € » n'en a pas. */
export function formaterValeur(valeur: unknown, montant = false): string {
  if (valeur === null || valeur === undefined) return "";
  if (typeof valeur === "boolean") return valeur ? "Oui" : "Non";
  if (typeof valeur === "number") return montant ? formatPrice(valeur) : String(valeur);
  if (typeof valeur === "string") {
    if (VALEURS[valeur]) return VALEURS[valeur];
    if (ISO.test(valeur)) return formaterDate(valeur) ?? valeur;
    /* Sequelize rend les DECIMAL en chaîne : « 12.40 » est un montant, pas un libellé. Il ne se
       met en euros que si le champ en est un, pour ne pas transformer une référence en montant. */
    if (montant && /^-?\d+(\.\d+)?$/.test(valeur)) return formatPrice(Number(valeur));
    return valeur;
  }
  /* Une liste se lit en entier : les étapes, qui sont des phrases, se séparent par un point-virgule,
     le reste par une virgule. Un autre objet se signale sans se déplier. */
  if (Array.isArray(valeur)) {
    return valeur.map(formaterElement).join(valeur.every(estEtape) ? " ; " : ", ");
  }
  return "…";
}

const ACTIONS: Record<ActionHistorique, string> = {
  created: "Création",
  updated: "Modification",
  deleted: "Suppression",
};

export function libelleAction(action: ActionHistorique): string {
  return ACTIONS[action];
}

const AUTEURS: Record<AuteurHistorique, string> = {
  admin: "Administrateur",
  systeme: "Automatique",
};

/* Qui a agi, en une phrase. Sans libellé enregistré, on nomme au moins le RÔLE plutôt que de
   laisser un blanc : « Administrateur » vaut mieux que rien quand le compte a été supprimé.
   Ne demande que les DEUX champs dont il se sert : une entrée brute comme un événement regroupé
   les portent tous les deux, et exiger le type complet interdirait le second. */
export function libelleAuteur(entree: {
  author_type: AuteurHistorique;
  author_label: string | null;
}): string {
  const role = AUTEURS[entree.author_type];
  if (entree.author_type === "systeme") return role;
  return entree.author_label ? `${entree.author_label} (${role.toLowerCase()})` : role;
}

/* Un champ SECRET se reconnaît à ses deux valeurs nulles : il a changé, son contenu est retenu.
   Sans ce cas, l'écran afficherait deux cellules vides, qui se lisent « rien n'a changé ». */
export function estSecret(changement: { avant: unknown; apres: unknown }): boolean {
  return changement.avant === null && changement.apres === null;
}

/* Le JOUR d'un événement, tel qu'il sert de séparateur dans la liste.
 *
 * « Aujourd'hui » et « Hier » plutôt qu'une date : c'est ainsi qu'on parle des événements
 * récents, et ce sont précisément ceux qu'on relit le plus. Au-delà, la date en toutes lettres,
 * sans l'heure : l'heure appartient à la ligne, pas au groupe. */
export function jourLisible(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  const jour = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const aujourdhui = new Date();
  const veille = new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), aujourdhui.getDate() - 1);
  const zeroAujourdhui = new Date(
    aujourdhui.getFullYear(),
    aujourdhui.getMonth(),
    aujourdhui.getDate()
  );

  if (jour.getTime() === zeroAujourdhui.getTime()) return "Aujourd'hui";
  if (jour.getTime() === veille.getTime()) return "Hier";
  return date.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

// L'heure seule : la date est portée par le séparateur de jour, la répéter serait du bruit.
export function heureLisible(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

/* La teinte d'une action. « created » et « deleted » se repèrent d'un coup d'oeil parce qu'elles
   sont rares et lourdes ; la modification, qui fait le gros du volume, reste neutre pour ne pas
   colorer tout l'écran. */
export function tonAction(action: ActionHistorique): "default" | "success" | "danger" {
  if (action === "created") return "success";
  if (action === "deleted") return "danger";
  return "default";
}

/* UN GESTE, UNE LIGNE.
 *
 * Un geste qui tient en plusieurs requêtes (une fiche enregistrée, puis ses lignes de détail)
 * écrit plusieurs entrées d'historique. À l'écran, on a fait UN geste, on doit en lire UN.
 *
 * Le serveur marque ces écritures d'un même `operation_id`, posé par le front au moment du geste
 * (en-tête x-operation-id). Elles sont regroupées ici, et leurs champs réunis. Les entrées sans
 * opération restent seules.
 *
 * ⚠ Le regroupement ne vaut que sur ce qui est CHARGÉ : une opération à cheval sur deux pages
 * apparaîtra en deux lignes. C'est un défaut accepté, sans conséquence de sens, et le corriger
 * imposerait au serveur de paginer par opération plutôt que par entrée. */
export interface EvenementAffiche {
  cle: string;
  action: ActionHistorique;
  author_type: AuteurHistorique;
  author_label: string | null;
  occurred_at: string;
  changes: Record<string, ChangementChamp>;
  // Nombre d'écritures réunies : au-delà de une, l'écran le dit.
  reunies: number;
}

export function regrouper(entrees: EntreeHistorique[]): EvenementAffiche[] {
  const evenements: EvenementAffiche[] = [];

  for (const entree of entrees) {
    const precedent = evenements[evenements.length - 1];
    const memeOperation =
      entree.operation_id !== null &&
      precedent !== undefined &&
      precedent.cle === `op:${entree.operation_id}`;

    if (memeOperation) {
      // Les champs se cumulent ; la date retenue est celle de la PREMIÈRE écriture du geste.
      Object.assign(precedent.changes, entree.changes ?? {});
      precedent.reunies += 1;
      /* UN GESTE QUI CRÉE SE LIT COMME UNE CRÉATION. Lu du plus récent au plus ancien, il
         prendrait sinon l'action de sa dernière écriture et s'afficherait en « Modification ». */
      if (entree.action === "created") precedent.action = "created";
      continue;
    }

    evenements.push({
      cle: entree.operation_id !== null ? `op:${entree.operation_id}` : `id:${entree.id}`,
      action: entree.action,
      author_type: entree.author_type,
      author_label: entree.author_label,
      occurred_at: entree.occurred_at,
      changes: { ...(entree.changes ?? {}) },
      reunies: 1,
    });
  }

  return evenements;
}

/* CE QUI A CHANGÉ, LISIBLE SANS DÉPLIER.
 *
 * « Modification, 3 champs » ne dit rien : il faut ouvrir pour savoir de quoi on parle, sur
 * chaque ligne. Le résumé nomme donc les champs touchés, les premiers en toutes lettres et le
 * reste compté. Trois noms suffisent : au-delà, la ligne déborde et on déplie de toute façon. */
const NOMS_RESUMES = 3;

/* LES CHAMPS QUI APPRENNENT QUELQUE CHOSE, et eux seuls.
 *
 * Une écriture peut toucher un champ sans rien y changer de VISIBLE : un aliment remplacé par un
 * autre du même nom donnerait deux fois le même texte (la trace garde les noms), soit une ligne
 * pour rien.
 * On les écarte de l'affichage, jamais de la base : la trace reste complète, c'est sa lecture
 * qui est allégée. */
export function champsUtiles(
  changes: Record<string, ChangementChamp>
): [string, ChangementChamp][] {
  return Object.entries(changes).filter(
    ([, changement]) =>
      estSecret(changement) || formaterValeur(changement.avant) !== formaterValeur(changement.apres)
  );
}

// Ce qu'on affiche quand il n'y avait RIEN, par opposition à un zéro, qui est une valeur.
export const RIEN = "(vide)";

export function resumeChamps(
  entite: EntiteSuivie,
  changes: Record<string, ChangementChamp>
): { noms: string[]; reste: number } {
  const champs = champsUtiles(changes).map(([champ]) => champ);
  return {
    noms: champs.slice(0, NOMS_RESUMES).map((champ) => libelleChamp(entite, champ)),
    reste: Math.max(0, champs.length - NOMS_RESUMES),
  };
}
