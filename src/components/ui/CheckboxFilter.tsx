import { useEffect, useMemo, useRef, useState } from "react";
import Checkbox from "./Checkbox";
import SearchBar from "./SearchBar";
import "../../styles/components/checkboxFilter.scss";

export interface CheckboxFilterOption {
  value: string;
  label: string;
}

interface CheckboxFilterProps {
  options: CheckboxFilterOption[];
  value: string[];
  onChange: (v: string[]) => void;
  align?: "left" | "right";
  searchLabel?: string;
  ariaLabel?: string;
}

function FilterIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
    </svg>
  );
}

/* Filtre multi-sélection : déclencheur entonnoir + menu combinant une barre de
   recherche et des cases à cocher. À privilégier quand la liste d'options est longue
   (codes, etc.). */
export default function CheckboxFilter({
  options,
  value,
  onChange,
  align = "left",
  searchLabel = "Rechercher",
  ariaLabel = "Filtrer",
}: CheckboxFilterProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const wrapperRef = useRef<HTMLDivElement>(null);

  /* Fermeture au clic extérieur. */
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (!wrapperRef.current?.contains(e.target as Node)) {
        setOpen(false);
        setSearch("");
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  /* La recherche repart vide à chaque ouverture / fermeture du menu. */
  const toggleOpen = () => {
    setOpen((o) => !o);
    setSearch("");
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  }, [options, search]);

  const toggle = (val: string) => {
    onChange(value.includes(val) ? value.filter((v) => v !== val) : [...value, val]);
  };

  const hasActive = value.length > 0;

  return (
    <div className="cbf" ref={wrapperRef}>
      {/* Déclencheur — icône seule, état actif quand au moins une option est cochée. */}
      <button
        type="button"
        className={[
          "cbf__trigger",
          open      ? "cbf__trigger--open"   : "",
          hasActive ? "cbf__trigger--active" : "",
        ].filter(Boolean).join(" ")}
        onClick={toggleOpen}
        aria-label={ariaLabel}
        aria-expanded={open}
      >
        <FilterIcon />
      </button>

      {/* Menu déroulant : recherche + liste de cases à cocher. */}
      {open && (
        <div className={`cbf__dropdown${align === "right" ? " cbf__dropdown--right" : ""}`}>
          <SearchBar value={search} onChange={setSearch} label={searchLabel} />
          {hasActive && (
            <button type="button" className="cbf__clear" onClick={() => onChange([])}>
              Tout décocher ({value.length})
            </button>
          )}
          {/* Le composant Checkbox rend son propre label : pas de label englobant. */}
          <div className="cbf__list" role="group" aria-label={ariaLabel}>
            {filtered.length === 0 ? (
              <span className="cbf__empty">Aucun résultat.</span>
            ) : (
              filtered.map((opt) => {
                const selected = value.includes(opt.value);
                return (
                  <div
                    key={opt.value}
                    className={`cbf__row${selected ? " cbf__row--selected" : ""}`}
                  >
                    <Checkbox
                      checked={selected}
                      onChange={() => toggle(opt.value)}
                      label={opt.label}
                    />
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
