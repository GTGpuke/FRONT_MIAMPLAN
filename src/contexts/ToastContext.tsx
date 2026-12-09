import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import type { ReactNode } from "react";
import { AlertIcon } from "../components/ui/Alert";
import type { AlertVariant } from "../components/ui/Alert";
import { ToastContext } from "./toastContextDef";
import type { ToastOptions } from "./toastContextDef";
import "../styles/components/alert.scss";
import "../styles/components/toast.scss";

interface ToastItem {
  id: string;
  variant: AlertVariant;
  message: string;
  duration: number;
  sticky: boolean;
  leaving: boolean;
  // Nombre de fois que ce même toast a été poussé pendant qu'il était affiché.
  count: number;
}

// Deux toasts sont « le même » quand ils ont la même variante et le même message.
function cleToast(variant: AlertVariant, message: string): string {
  return `${variant}
${message}`;
}

function ToastItemView({ item, onDismiss }: { item: ToastItem; onDismiss: (id: string) => void }) {
  return (
    <div
      className={`toast alert alert--${item.variant}${item.leaving ? " toast--leaving" : ""}`}
      role="alert"
    >
      <span className="alert__icon">
        <AlertIcon variant={item.variant} />
      </span>
      <span className="alert__message">{item.message}</span>
      {/* La clé rejoue la petite animation du compteur à chaque nouvelle occurrence. */}
      {item.count > 1 && (
        <span key={`compteur-${item.count}`} className="toast__count">
          x{item.count}
        </span>
      )}
      <button
        type="button"
        className="alert__close"
        onClick={() => onDismiss(item.id)}
        aria-label="Fermer"
      >
        ✕
      </button>
      {/* Un toast persistant n'a pas de compte à rebours : pas de barre de progression. */}
      {/* La clé relance le compte à rebours à chaque nouvelle occurrence. */}
      {!item.sticky && (
        <span
          key={`decompte-${item.count}`}
          className="toast__progress"
          style={{ animationDuration: `${item.duration}ms` }}
        />
      )}
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  // Toasts minutés affichés, par clé : un même toast poussé à nouveau incrémente son compteur
  // au lieu de s'empiler. Un toast qui sort n'y figure plus, le suivant repart de zéro.
  const affiches = useRef<Map<string, string>>(new Map());

  /* Les minuteurs ne survivent pas au fournisseur : démonté (fin de session, test terminé), il
     n'a plus d'état à mettre à jour. Un toast encore affiché, dont chaque nouvelle occurrence
     relance la disparition, appellerait sinon setToasts après coup. */
  useEffect(() => {
    const minuteurs = timers.current;
    return () => {
      for (const minuteur of minuteurs.values()) clearTimeout(minuteur);
      minuteurs.clear();
    };
  }, []);

  const oublier = useCallback((id: string) => {
    for (const [cle, idAffiche] of affiches.current) {
      if (idAffiche === id) affiches.current.delete(cle);
    }
  }, []);

  const dismiss = useCallback((id: string) => {
    oublier(id);
    clearTimeout(timers.current.get(id));
    setToasts((prev) =>
      prev.map((t) => (t.id === id ? { ...t, leaving: true } : t))
    );
    const removeTimer = setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
      timers.current.delete(id);
      timers.current.delete(`${id}-remove`);
    }, 200);
    timers.current.set(`${id}-remove`, removeTimer);
  }, [oublier]);

  const push = useCallback(
    ({ variant, message, duration = 3500, sticky = false }: ToastOptions) => {
      /* Le même toast déjà affiché ne s'empile pas : son compteur monte (x2, x3…) et sa
         disparition repart de zéro. Les persistants restent à part : chacun suit un travail
         distinct, que son appelant retire par son propre identifiant. */
      const cle = cleToast(variant, message);
      const existant = sticky ? undefined : affiches.current.get(cle);
      if (existant) {
        clearTimeout(timers.current.get(existant));
        setToasts((prev) =>
          prev.map((t) => (t.id === existant ? { ...t, duration, count: t.count + 1 } : t))
        );
        const autoTimer = setTimeout(() => dismiss(existant), duration);
        timers.current.set(existant, autoTimer);
        return existant;
      }
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [
        ...prev,
        { id, variant, message, duration, sticky, leaving: false, count: 1 },
      ]);
      // Un toast persistant reste affiché jusqu'au dismiss de l'appelant (ou la croix).
      if (!sticky) {
        affiches.current.set(cle, id);
        const autoTimer = setTimeout(() => dismiss(id), duration);
        timers.current.set(id, autoTimer);
      }
      return id;
    },
    [dismiss]
  );

  // Remplace le message d'un toast affiché (progression d'un travail persistant). Un toast dont
  // le message change n'est plus « le même » que son ancien texte : il sort du regroupement.
  const update = useCallback(
    (id: string, message: string) => {
      oublier(id);
      setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, message } : t)));
    },
    [oublier]
  );

  const valeur = useMemo(() => ({ push, update, dismiss }), [push, update, dismiss]);

  return (
    <ToastContext.Provider value={valeur}>
      {children}
      {createPortal(
        <div className="toast-container">
          {toasts.map((item) => (
            <ToastItemView key={item.id} item={item} onDismiss={dismiss} />
          ))}
        </div>,
        document.body
      )}
    </ToastContext.Provider>
  );
}
