import { useId } from "react";
import "../../styles/components/checkbox.scss";

interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
  id?: string;
  indeterminate?: boolean;
  // Nom pour les lecteurs d'écran quand la case n'a pas de libellé visible : dans une liste, une
  // case sans nom ne se distingue pas de ses voisines.
  ariaLabel?: string;
}

function Checkbox({
  checked,
  onChange,
  label,
  disabled = false,
  id,
  indeterminate = false,
  ariaLabel,
}: CheckboxProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  const classes = [
    "checkbox",
    checked ? "checkbox--checked" : "",
    indeterminate ? "checkbox--indeterminate" : "",
    disabled ? "checkbox--disabled" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <label className={classes} htmlFor={inputId}>
      <input
        id={inputId}
        type="checkbox"
        className="checkbox__input"
        checked={checked}
        ref={(el) => { if (el) el.indeterminate = indeterminate; }}
        onChange={(e) => onChange(e.target.checked)}
        disabled={disabled}
        aria-label={ariaLabel}
      />
      <span className="checkbox__box" />
      {label && <span className="checkbox__label">{label}</span>}
    </label>
  );
}

export default Checkbox;
