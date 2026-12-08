import { createContext } from "react";
import type { EtapeDuFil } from "../lib/filAriane";

/* Ce qu'une page fait quand on veut la quitter alors qu'elle a des modifications non enregistrées :
   elle demande confirmation, puis appelle `continuer` pour mener la navigation à son terme. */
export type GardeDeSortie = (continuer: () => void) => void;

export interface FilArianeContextValue {
  // Le chemin parcouru, de la plus ancienne page à celle affichée.
  fil: EtapeDuFil[];
  // Rejoint une étape du chemin, en passant par la garde de sortie de la page affichée.
  aller: (etape: EtapeDuFil) => void;
  /* Revient à la page d'avant SANS garde : après une action menée à terme (création, suppression,
     modification enregistrée), il n'y a plus rien à perdre. */
  retour: () => void;
  // Donne son titre à l'étape d'un chemin ; `seulementSiVide` ne remplace pas celui d'une page.
  nommer: (chemin: string, titre: string, seulementSiVide: boolean) => void;
  // Pose (ou retire, avec null) la garde de sortie de la page affichée.
  garder: (garde: GardeDeSortie | null) => void;
}

// Hors du fournisseur (écran rendu seul dans un test) : pas de frise, rien à suivre.
export const FilArianeContext = createContext<FilArianeContextValue>({
  fil: [],
  aller: () => {},
  retour: () => {},
  nommer: () => {},
  garder: () => {},
});
