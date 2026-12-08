import { useId } from "react";
import "../../styles/components/radio.scss";

interface RadioProps {
  checked: boolean;
  onChange: () => void;
  label?: string;
  disabled?: boolean;
  id?: string;
  name?: string;
}

function Radio({
  checked,
  onChange,
  label,
  disabled = false,
  id,
  name,
}: RadioProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  const classes = [
    "radio",
    checked ? "radio--checked" : "",
    disabled ? "radio--disabled" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <label className={classes} htmlFor={inputId}>
      <input
        id={inputId}
        type="radio"
        className="radio__input"
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        name={name}
      />
      <span className="radio__circle" />
      {label && <span className="radio__label">{label}</span>}
    </label>
  );
}

export default Radio;
