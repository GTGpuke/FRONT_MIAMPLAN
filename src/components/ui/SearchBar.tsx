import { useState } from "react";
import { SearchIcon } from "./icons";
import "../../styles/components/field.scss";
import "../../styles/components/searchBar.scss";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  disabled?: boolean;
  id?: string;
  onSubmit?: () => void;
}

function SearchBar({
  value,
  onChange,
  label = "Recherche",
  disabled = false,
  id,
  onSubmit,
}: SearchBarProps) {
  const [focused, setFocused] = useState(false);
  const inputId = id ?? `search-bar-${label.toLowerCase().replace(/\s+/g, "-")}`;

  const classes = [
    "field",
    focused ? "field--focused" : "",
    value ? "field--filled" : "",
    disabled ? "field--disabled" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") onSubmit?.();
  };

  return (
    <div className={classes}>
      <div className="field__control">
        <span className="search-bar__icon">
          <SearchIcon />
        </span>
        <label className="field__label search-bar__label" htmlFor={inputId}>
          {label}
        </label>
        <input
          id={inputId}
          className="field__input search-bar__input"
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder=" "
          autoComplete="off"
        />
      </div>
    </div>
  );
}

export default SearchBar;
