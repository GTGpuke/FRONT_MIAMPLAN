import type { ReactNode } from "react";
import "../../styles/components/alert.scss";

/* « caution » : avertissement JAUNE (le « warning » garde sa couleur primaire). « progress » :
   travail en cours, blanc et animé, pensé pour les toasts persistants (suivi d'un traitement
   long). « danger » : encart d'action IRRÉVERSIBLE dans une modale (suppression) — triangle
   d'alerte, teinte rouge légère et texte justifié, plutôt que des paragraphes recomposés à la
   main dans chaque modale. */
type AlertVariant = "success" | "error" | "warning" | "info" | "caution" | "progress" | "danger";

interface AlertProps {
  variant: AlertVariant;
  // ReactNode : les encarts d'avertissement portent des passages en gras (« définitive et
  // irréversible ») — une chaîne reste acceptée partout ailleurs.
  message: ReactNode;
  onClose?: () => void;
}

// Icône d'une variante : partagée par les messages et par les toasts (ToastContext).
export function AlertIcon({ variant }: { variant: AlertVariant }) {
  if (variant === "success") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="20 6 9 17 4 12" />
      </svg>
    );
  }
  if (variant === "error") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    );
  }
  if (variant === "warning") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="8" x2="12" y2="12" />
        <line x1="12" y1="16" x2="12.01" y2="16" />
      </svg>
    );
  }
  if (variant === "caution" || variant === "danger") {
    // Triangle d'alerte : la forme d'un avertissement, quelle que soit sa couleur.
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
    );
  }
  if (variant === "progress") {
    // Trois points animés par le CSS de la variante : le travail est en cours.
    return (
      <svg viewBox="0 0 24 24" fill="currentColor">
        <circle cx="5" cy="12" r="2.4" />
        <circle cx="12" cy="12" r="2.4" />
        <circle cx="19" cy="12" r="2.4" />
      </svg>
    );
  }
  // Variante « info », la dernière : « i » cerclé. Sans icône, la place réservée resterait vide
  // et le texte partirait en retrait.
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  );
}

function Alert({ variant, message, onClose }: AlertProps) {
  return (
    <div className={`alert alert--${variant}`} role="alert">
      <span className="alert__icon">
        <AlertIcon variant={variant} />
      </span>
      <span className="alert__message">{message}</span>
      {onClose && (
        <button
          type="button"
          className="alert__close"
          onClick={onClose}
          aria-label="Fermer"
        >
          ✕
        </button>
      )}
    </div>
  );
}

export default Alert;
export type { AlertVariant };
