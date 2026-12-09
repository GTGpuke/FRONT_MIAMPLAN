import { useId } from "react";
import type { ReactNode } from "react";
import "../../styles/components/toggle.scss";

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  // Contenu du libellé (texte, ou texte + icône décorative).
  label?: ReactNode;
  labelPosition?: "left" | "right";
  /* Version de barre d'outils : le libellé en petit AU-DESSUS d'un interrupteur réduit, à la
     hauteur des boutons voisins. Le libellé se place alors toujours au-dessus. */
  compact?: boolean;
  id?: string;
}

function Toggle({
  checked,
  onChange,
  disabled = false,
  label,
  labelPosition = "right",
  compact = false,
  id,
}: ToggleProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <label
      className={[
        "toggle",
        checked ? "toggle--on" : "",
        disabled ? "toggle--disabled" : "",
        compact ? "toggle--compact" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      htmlFor={inputId}
    >
      {label && (compact || labelPosition === "left") && (
        <span className="toggle__label">{label}</span>
      )}

      <input
        id={inputId}
        type="checkbox"
        className="toggle__input"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        disabled={disabled}
      />

      <span className="toggle__track" aria-hidden="true">
        <span className="toggle__thumb" />
      </span>

      {label && !compact && labelPosition === "right" && (
        <span className="toggle__label">{label}</span>
      )}
    </label>
  );
}

export default Toggle;
