import { useState } from "react";
import "../../styles/components/textarea.scss";

interface TextareaProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  error?: string;
  success?: string;
  disabled?: boolean;
  id?: string;
  maxLength?: number;
}

function Textarea({
  label,
  value,
  onChange,
  rows = 4,
  error,
  success,
  disabled = false,
  id,
  maxLength,
}: TextareaProps) {
  const [focused, setFocused] = useState(false);
  const textareaId = id ?? `textarea-${label.toLowerCase().replace(/\s+/g, "-")}`;

  const classes = [
    "textarea-field",
    focused ? "textarea-field--focused" : "",
    value ? "textarea-field--filled" : "",
    error ? "textarea-field--error" : "",
    success && !error ? "textarea-field--success" : "",
    disabled ? "textarea-field--disabled" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const messageClass = error
    ? "textarea-field__message textarea-field__message--error"
    : success && !error
      ? "textarea-field__message textarea-field__message--success"
      : "textarea-field__message";

  return (
    <div className={classes}>
      <label className="textarea-field__label" htmlFor={textareaId}>
        {label}
      </label>
      <textarea
        id={textareaId}
        className="textarea-field__input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        rows={rows}
        disabled={disabled}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || success ? `${textareaId}-message` : undefined}
      />
      <div className="textarea-field__footer">
        <span id={`${textareaId}-message`} className={messageClass}>
          {error ?? (success && !error ? success : "")}
        </span>
        {maxLength && (
          <span className="textarea-field__count">
            {value.length}/{maxLength}
          </span>
        )}
      </div>
    </div>
  );
}

export default Textarea;
