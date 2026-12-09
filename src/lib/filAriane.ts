/* LA FRISE DES PAGES PARCOURUES.
 *
 * Un « Retour » qui choisirait sa destination à la main n'aurait que deux moyens : une route fixe,
 * qui rendrait la liste à zéro (filtres, page et tri perdus), ou le retour arrière du navigateur,
 * qui sortirait de l'application quand la fiche a été ouverte directement. La frise remplace les
 * deux : elle suit le chemin RÉELLEMENT parcouru, et revenir à une page la rend telle qu'on l'a
 * laissée, puisque chaque étape retient son adresse complète, paramètres compris.
 *
 * Ce module est PUR : il décide de la frise à partir d'un évènement de navigation, sans rien
 * toucher. Le suivi (historique, stockage, défilement) vit dans le FilArianeProvider.
 */

/** Une page du chemin parcouru. */
export interface EtapeDuFil {
  /** Clé de l'entrée d'historique (location.key) : elle change à chaque remplacement d'adresse. */
  cle: string;
  /** Position dans l'historique du navigateur ; null pour un parent logique, jamais visité. */
  idx: number | null;
  /** Adresse complète, paramètres compris : c'est elle qui rend la page telle qu'on l'a laissée. */
  url: string;
  /** Titre donné par la page ; null tant qu'elle ne l'a pas donné (titre par défaut de la route). */
  titre: string | null;
  /** Défilement de la page au moment où on l'a quittée, en pixels. */
  defilement: number;
}

/** Ce que le routeur rapporte d'une navigation. */
export interface EvenementDeNavigation {
  type: "PUSH" | "REPLACE" | "POP";
  cle: string;
  idx: number | null;
  url: string;
  /** Un lien de la barre de navigation : un nouveau chemin commence. */
  racine: boolean;
}

/** La marque posée par la barre de navigation sur ses liens (location.state). */
export const RACINE_DU_FIL = { filAriane: "racine" } as const;

export function estRacineDuFil(state: unknown): boolean {
  return (
    typeof state === "object" &&
    state !== null &&
    (state as { filAriane?: unknown }).filAriane === RACINE_DU_FIL.filAriane
  );
}

export function cheminDe(url: string): string {
  return url.split("?")[0];
}

/* Titre d'une page qui n'a pas (encore) donné le sien : celui de son écran.
   ⚠ Toute route ajoutée à App.tsx s'ajoute ici : sans elle, la frise l'appelle « Page ». */
const TITRES_PAR_DEFAUT: Array<[RegExp, string]> = [
  [/^\/$/, "Aujourd'hui"],
  [/^\/recettes$/, "Recettes"],
  [/^\/recettes\/nouvelle$/, "Nouvelle recette"],
  [/^\/recettes\/[^/]+$/, "Recette"],
  [/^\/recettes\/[^/]+\/modifier$/, "Modification"],
  [/^\/aliments$/, "Aliments"],
  [/^\/aliments\/[^/]+$/, "Aliment"],
  [/^\/gestion-admin$/, "Gestion Admin"],
  [/^\/profile$/, "Mon profil"],
];

export function titreParDefaut(chemin: string): string {
  return TITRES_PAR_DEFAUT.find(([motif]) => motif.test(chemin))?.[1] ?? "Page";
}

export function titreDe(etape: EtapeDuFil): string {
  return etape.titre ?? titreParDefaut(cheminDe(etape.url));
}

/* Les pages qui mènent logiquement à celle-ci, de la plus haute à la plus proche. Elles tiennent
   lieu de chemin quand la page est ouverte directement (lien collé, nouvel onglet) : il n'y a alors
   rien derrière elle dans l'historique, et le retour du navigateur sortirait de l'application. */
export function parentsLogiques(chemin: string): string[] {
  // Une fiche a pour parent sa liste : /recettes/12 mène à /recettes.
  const fiche = /^\/(recettes|aliments)\/[^/]+$/.exec(chemin);
  if (fiche) return [`/${fiche[1]}`];
  // La modification d'une recette a pour parents la liste, puis la fiche.
  const modification = /^\/recettes\/([^/]+)\/modifier$/.exec(chemin);
  if (modification) return ["/recettes", `/recettes/${modification[1]}`];
  return [];
}

function etapeNeuve(evenement: EvenementDeNavigation): EtapeDuFil {
  return { cle: evenement.cle, idx: evenement.idx, url: evenement.url, titre: null, defilement: 0 };
}

// Un chemin qui commence : la page, précédée de ses parents logiques.
function filDeDepart(evenement: EvenementDeNavigation): EtapeDuFil[] {
  const parents = parentsLogiques(cheminDe(evenement.url)).map(
    (url): EtapeDuFil => ({ cle: `parent:${url}`, idx: null, url, titre: null, defilement: 0 })
  );
  return [...parents, etapeNeuve(evenement)];
}

/* Une page rejoint le chemin. Si elle y figure déjà, le chemin est REPRIS à elle : revenir à une
   fiche depuis une de ses sous-pages ne doit pas allonger la frise d'une boucle. */
function rejoindre(fil: EtapeDuFil[], evenement: EvenementDeNavigation): EtapeDuFil[] {
  const chemin = cheminDe(evenement.url);
  const deja = fil.findIndex((etape) => cheminDe(etape.url) === chemin);
  if (deja < 0) return fil.length > 0 ? [...fil, etapeNeuve(evenement)] : filDeDepart(evenement);
  return [
    ...fil.slice(0, deja),
    { ...fil[deja], cle: evenement.cle, idx: evenement.idx, url: evenement.url, defilement: 0 },
  ];
}

/* La frise après une navigation.
 *   • PUSH : la page rejoint le chemin.
 *   • REPLACE : la page affichée met à jour son adresse (filtres, page, onglet). C'est ce qui permet
 *     au retour de la rendre telle qu'on l'a laissée.
 *   • POP (retour ou avance du navigateur, rechargement) : le chemin est repris à l'entrée
 *     retrouvée. Une entrée inconnue (avance après un retour, onglet neuf) fait repartir de la page
 *     et de ses parents logiques : rien ne dit d'où l'on vient.
 * La barre de navigation fait toujours repartir de zéro. */
export function suivreNavigation(
  fil: EtapeDuFil[],
  evenement: EvenementDeNavigation
): EtapeDuFil[] {
  if (evenement.racine || fil.length === 0) return filDeDepart(evenement);
  if (evenement.type === "POP") {
    const retrouvee = fil.findIndex((etape) => etape.cle === evenement.cle);
    if (retrouvee < 0) return filDeDepart(evenement);
    return [
      ...fil.slice(0, retrouvee),
      { ...fil[retrouvee], idx: evenement.idx, url: evenement.url },
    ];
  }
  if (evenement.type === "REPLACE") {
    const derniere = fil[fil.length - 1];
    if (cheminDe(derniere.url) === cheminDe(evenement.url)) {
      return [
        ...fil.slice(0, -1),
        { ...derniere, cle: evenement.cle, idx: evenement.idx, url: evenement.url },
      ];
    }
    return rejoindre(fil.slice(0, -1), evenement);
  }
  return rejoindre(fil, evenement);
}

/* Comment rejoindre une étape depuis la page affichée : en reculant dans l'historique quand elle y
   est (un VRAI retour, qui rend aussi l'avance au navigateur), sinon par son adresse (parent
   logique d'une page ouverte directement). */
export function deplacementVers(
  fil: EtapeDuFil[],
  cible: EtapeDuFil
): { pas: number } | { url: string } {
  const courante = fil[fil.length - 1];
  if (cible.idx !== null && courante?.idx != null && cible.idx < courante.idx) {
    return { pas: cible.idx - courante.idx };
  }
  return { url: cible.url };
}

/** Le défilement de la page affichée, retenu sur sa propre étape. */
export function avecDefilement(fil: EtapeDuFil[], defilement: number): EtapeDuFil[] {
  if (fil.length === 0) return fil;
  const derniere = fil[fil.length - 1];
  if (derniere.defilement === defilement) return fil;
  return [...fil.slice(0, -1), { ...derniere, defilement }];
}

/** Une frise relue du stockage, ou rien si elle n'en a pas la forme. */
export function filValide(valeur: unknown): EtapeDuFil[] {
  if (!Array.isArray(valeur)) return [];
  const valides = valeur.every(
    (etape) =>
      typeof etape === "object" &&
      etape !== null &&
      typeof etape.cle === "string" &&
      typeof etape.url === "string" &&
      (etape.idx === null || typeof etape.idx === "number") &&
      (etape.titre === null || typeof etape.titre === "string") &&
      typeof etape.defilement === "number"
  );
  return valides ? (valeur as EtapeDuFil[]) : [];
}
