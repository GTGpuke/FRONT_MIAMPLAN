import { createContext } from "react";
import type { AlertVariant } from "../components/ui/Alert";

export interface ToastOptions {
  variant: AlertVariant;
  message: string;
  duration?: number;
  // Toast PERSISTANT : reste affiché tant que l'appelant ne le retire pas (dismiss) — pour
  // suivre un travail en cours (variante « progress »). La croix reste disponible.
  sticky?: boolean;
}

export interface ToastContextValue {
  // Renvoie l'identifiant du toast — utile aux persistants (update et dismiss l'attendent) ;
  // les appels qui l'ignorent restent valides tels quels.
  push: (options: ToastOptions) => string;
  // Remplace le message d'un toast affiché (progression d'un travail).
  update: (id: string, message: string) => void;
  // Retire un toast avant son terme (seule sortie d'un persistant, avec la croix).
  dismiss: (id: string) => void;
}

export const ToastContext = createContext<ToastContextValue>({
  push: () => "",
  update: () => {},
  dismiss: () => {},
});
