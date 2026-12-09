import { useContext, useEffect, useRef } from "react";
import { useLocation } from "react-router";
import { FilArianeContext, type GardeDeSortie } from "../contexts/filArianeContextDef";

/**
 * Accès à la frise des pages parcourues (chemin, retour à une étape, retour d'un pas).
 * Le composant doit être rendu dans l'arbre du FilArianeProvider (posé dans App.tsx).
 */
export function useFilAriane() {
  return useContext(FilArianeContext);
}

/**
 * Donne son titre à la page affichée dans la frise (titre de la recette, nom de l'aliment…), dès qu'il
 * est connu. Avec `chemin`, nomme une autre étape du chemin, sans remplacer le titre que sa
 * propre page lui a donné : une sous-page ouverte directement nomme ainsi sa fiche parente.
 */
export function useTitreDePage(titre: string | null | undefined, chemin?: string) {
  const { nommer } = useContext(FilArianeContext);
  const { pathname } = useLocation();
  const cible = chemin ?? pathname;
  const autreEtape = chemin !== undefined;
  useEffect(() => {
    if (titre) nommer(cible, titre, autreEtape);
  }, [nommer, cible, titre, autreEtape]);
}

/**
 * Protège les modifications non enregistrées d'une page : tant que `active` est vrai, quitter
 * par la frise passe d'abord par `demander`, qui confirme puis appelle `continuer`.
 */
export function useGardeDeSortie(active: boolean, demander: GardeDeSortie) {
  const { garder } = useContext(FilArianeContext);
  // La dernière version de la demande, sans reposer la garde à chaque rendu.
  const demanderRef = useRef(demander);
  useEffect(() => {
    demanderRef.current = demander;
  }, [demander]);
  useEffect(() => {
    if (!active) return;
    garder((continuer) => demanderRef.current(continuer));
    return () => garder(null);
  }, [active, garder]);
}
