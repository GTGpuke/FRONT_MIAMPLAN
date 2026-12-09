import { useContext } from "react";
import { ToastContext } from "../contexts/toastContextDef";

/**
 * Donne accès au système de notifications toast depuis n'importe quel composant.
 *
 * Utilisation :
 *   const { push, update, dismiss } = useToast();
 *   push({ variant: "success" | "error" | "warning" | "info" | "caution" | "progress", message: "..." });
 *
 * La notification s'affiche en haut de l'écran et disparaît automatiquement après
 * 3,5 secondes (configurable via le paramètre `duration` en ms). Un toast poussé avec
 * `sticky: true` reste affiché jusqu'à `dismiss(id)` — `push` renvoie l'identifiant, et
 * `update(id, message)` fait vivre son texte (suivi d'un travail, variante « progress »).
 * Le composant doit être rendu dans l'arbre de ToastProvider (posé dans App.tsx).
 */
export function useToast() {
  return useContext(ToastContext);
}
