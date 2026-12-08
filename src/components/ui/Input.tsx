import { useState } from "react";
import "../../styles/components/field.scss";

interface InputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "email" | "password" | "number" | "tel";
  error?: string;
  /* Point à vérifier, qui n'empêche rien : sous le champ, en ambre, après une erreur et avant une
     réussite ou une aide. */
  warning?: string;
  success?: string;
  /* Phrase d'aide, dans la zone de message sous le champ, tant qu'aucune erreur ni réussite ne la
     remplace : collée à son champ, et sans faire grandir la fiche entre lecture et édition. */
  hint?: string;
  disabled?: boolean;
  id?: string;
  autoComplete?: string;
  autoFocus?: boolean;
  min?: number;
  max?: number;
  // Affiche un bouton œil pour révéler / masquer la valeur (uniquement si type="password").
  revealable?: boolean;
  // Saisie en majuscules (un nom, un code) : chaque frappe passe en capitales, curseur gardé.
  majuscules?: boolean;
}

// Icône œil ouvert : affichée quand le mot de passe est visible.
function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

// Icône œil barré : affichée quand le mot de passe est masqué.
function EyeOffIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9.88 9.88a3 3 0 0 0 4.24 4.24" />
      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6.5 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
      <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
      <line x1="2" y1="2" x2="22" y2="22" />
    </svg>
  );
}

function Input({
  label,
  value,
  onChange,
  type = "text",
  error,
  warning,
  success,
  hint,
  disabled = false,
  id,
  autoComplete,
  autoFocus,
  min,
  max,
  revealable = false,
  majuscules = false,
}: InputProps) {
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const inputId = id ?? `input-${label.toLowerCase().replace(/\s+/g, "-")}`;
  // Le message affiché sous le champ, et ce qu'il est : l'erreur prime, puis le point à vérifier,
  // puis la réussite, puis l'aide.
  const message = error ?? warning ?? success ?? hint;
  const genreMessage = error
    ? "error"
    : warning
      ? "warning"
      : success
        ? "success"
        : hint
          ? "hint"
          : null;
  const messageId = `${inputId}-message`;

  // Le bouton œil n'apparaît que sur un champ mot de passe explicitement révélable.
  const hasReveal = revealable && type === "password";
  const inputType = hasReveal && revealed ? "text" : type;

  /* Pré-remplissage NAVIGATEUR (mot de passe enregistré) : Chrome remplit le champ sans émettre
     de onChange. L'état React reste vide, la classe field--filled manque, et le libellé flottant
     resterait couché sur la valeur pendant que le fond d'autofill recouvrirait l'œil. Détection
     par l'astuce standard : une animation vide déclarée sur :-webkit-autofill (cf. field.scss)
     émet animationstart à l'instant du remplissage. */
  const [autofilled, setAutofilled] = useState(false);

  const classes = [
    "field",
    hasReveal ? "field--revealable" : "",
    focused ? "field--focused" : "",
    value || autofilled ? "field--filled" : "",
    error ? "field--error" : "",
    success && !error ? "field--success" : "",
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
          type={inputType}
          value={value}
          onChange={(e) => {
            // Une frappe réelle reprend la main : l'état React redevient la seule vérité.
            setAutofilled(false);
            if (majuscules) {
              /* La valeur est mise en capitales DANS le champ, curseur remis à sa place : React,
                 qui la retrouve identique à l'état, ne déplace pas le curseur en fin de champ
                 quand on corrige au milieu du nom. */
              const { selectionStart, selectionEnd } = e.target;
              e.target.value = e.target.value.toUpperCase();
              e.target.setSelectionRange(selectionStart, selectionEnd);
            }
            onChange(e.target.value);
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onAnimationStart={(e) => {
            if (e.animationName === "field-autofill-detecte") setAutofilled(true);
            if (e.animationName === "field-autofill-efface") setAutofilled(false);
          }}
          disabled={disabled}
          // Le lecteur d'écran lit le message avec le champ, et sait quand il est en erreur.
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          autoComplete={autoComplete}
          // Clavier des téléphones en capitales d'office.
          autoCapitalize={majuscules ? "characters" : undefined}
          autoFocus={autoFocus}
          min={min}
          max={max}
          placeholder=" "
        />
        {hasReveal && (
          <button
            type="button"
            className="field__reveal"
            onClick={() => setRevealed((v) => !v)}
            aria-label={revealed ? "Masquer le mot de passe" : "Afficher le mot de passe"}
          >
            {revealed ? <EyeIcon /> : <EyeOffIcon />}
          </button>
        )}
      </div>
      <span
        id={messageId}
        className={`field__message${genreMessage ? ` field__message--${genreMessage}` : ""}`}
      >
        {message ?? ""}
      </span>
    </div>
  );
}

export default Input;
