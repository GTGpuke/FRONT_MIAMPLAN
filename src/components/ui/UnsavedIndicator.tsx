import Tooltip from "./Tooltip";
import "../../styles/components/unsavedIndicator.scss";

/* Étoile rouge « modifications non enregistrées » : posée à côté du titre d'une section dont
   l'état affiché diffère du serveur. Le survol liste précisément ce qui a changé — l'utilisateur
   sait quoi et pourquoi il doit enregistrer. Rien à afficher = rien de rendu. */

interface UnsavedIndicatorProps {
  // Libellés lisibles des modifications en attente (une ligne par changement).
  changes: string[];
}

export function UnsavedIndicator({ changes }: UnsavedIndicatorProps) {
  if (changes.length === 0) return null;
  return (
    <Tooltip
      content={`Modifications non enregistrées :\n${changes.map((c) => `• ${c}`).join("\n")}`}
      position="bottom"
      maxWidth={340}
    >
      <span className="unsaved-star" role="img" aria-label="Modifications non enregistrées">
        *
      </span>
    </Tooltip>
  );
}
