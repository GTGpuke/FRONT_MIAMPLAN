import { CheckCircleIcon, XCircleIcon } from "./icons";
import "../../styles/components/stepProgress.scss";

export type StepStatus = "pending" | "active" | "done" | "error";

export interface Step {
  key: string;
  label: string;
}

interface StepProgressProps {
  // Étapes à afficher, dans l'ordre.
  steps: readonly Step[];
  // Statut courant de chaque étape, indexé par sa clé.
  statuses: Record<string, StepStatus>;
}

function CircleIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="12" cy="12" r="10" />
    </svg>
  );
}

// Libellés des badges par statut.
const BADGE_LABELS: Record<StepStatus, string> = {
  pending: "En attente",
  active: "En cours…",
  done: "Terminé",
  error: "Erreur",
};

// Liste d'étapes avec leur statut (pending / active / done / error), pour une fenêtre qui suit
// un traitement en plusieurs temps.
export default function StepProgress({ steps, statuses }: StepProgressProps) {
  return (
    <div className="step-progress">
      {steps.map((step) => {
        const status = statuses[step.key] ?? "pending";
        return (
          <div key={step.key} className={`step-progress__item step-progress__item--${status}`}>
            <span className="step-progress__icon">
              {status === "done" && <CheckCircleIcon />}
              {status === "active" && <span className="step-progress__spinner" />}
              {status === "error" && <XCircleIcon />}
              {status === "pending" && <CircleIcon />}
            </span>
            <span className="step-progress__label">{step.label}</span>
            <span className="step-progress__badge">{BADGE_LABELS[status]}</span>
          </div>
        );
      })}
    </div>
  );
}
