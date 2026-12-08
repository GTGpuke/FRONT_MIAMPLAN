import { useState } from "react";
import "../../styles/components/field.scss";

/* Champ numérique du design system : flèches natives (stepper) + saisie strictement contrôlée.
   - Aucun négatif possible : signe et notation exposant bloqués à la frappe, valeur bornée à min.
   - Les valeurs collées hors bornes sont ramenées dans [min, max].
   - Champ vide autorisé (valeur optionnelle) : la conversion en nombre reste à la charge du parent. */
interface NumberInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  min?: number;
  max?: number;
  // Pas du stepper (flèches) : 0.01 par défaut (montant au centime) ; 0.5 pour une demi-unité,
  // 1 pour un pourcentage. La saisie clavier reste libre quel que soit le pas.
  step?: number;
  disabled?: boolean;
  error?: string;
  id?: string;
}

// Touches bloquées : signes et exposant — jamais de négatif ni de notation scientifique.
const BLOCKED_KEYS = ["-", "+", "e", "E"];

function NumberInput({
  label,
  value,
  onChange,
  min = 0,
  max,
  step = 0.01,
  disabled = false,
  error,
  id,
}: NumberInputProps) {
  const [focused, setFocused] = useState(false);
  const inputId = id ?? `number-${label.toLowerCase().replace(/\s+/g, "-")}`;

  // À la perte du focus : normalise l'affichage sur deux décimales (« 4 » → « 4.00 »).
  const handleBlur = () => {
    setFocused(false);
    if (value === "") return;
    const n = Number(value);
    if (Number.isFinite(n)) onChange(n.toFixed(2));
  };

  // Borne la valeur dans [min, max] ; le champ vide reste autorisé (valeur optionnelle).
  const handleChange = (raw: string) => {
    if (raw === "") {
      onChange("");
      return;
    }
    const n = Number(raw);
    if (!Number.isFinite(n)) return;
    if (n < min) {
      onChange(String(min));
      return;
    }
    if (max !== undefined && n > max) {
      onChange(String(max));
      return;
    }
    onChange(raw);
  };

  const classes = [
    "field",
    focused ? "field--focused" : "",
    value ? "field--filled" : "",
    error ? "field--error" : "",
    disabled ? "field--disabled" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={classes}>
      <div className="field__control">
        <label className="field__label" htmlFor={inputId}>
          {label}
        </label>
        <input
          id={inputId}
          className="field__input"
          type="number"
          inputMode="decimal"
          value={value}
          min={min}
          max={max}
          step={step}
          onChange={(e) => handleChange(e.target.value)}
          onKeyDown={(e) => {
            if (BLOCKED_KEYS.includes(e.key)) e.preventDefault();
          }}
          onFocus={() => setFocused(true)}
          onBlur={handleBlur}
          disabled={disabled}
          placeholder=" "
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-message` : undefined}
        />
      </div>
      <span
        id={`${inputId}-message`}
        className={`field__message ${error ? "field__message--error" : ""}`}
      >
        {error ?? ""}
      </span>
    </div>
  );
}

export default NumberInput;
