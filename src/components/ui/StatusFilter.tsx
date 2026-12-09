import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import Badge from "./Badge";
import type { BadgeVariant } from "./Badge";
import "../../styles/components/statusFilter.scss";

export interface StatusOption {
  value: string;
  label: string;
  variant: BadgeVariant;
  // L'icône de la pastille, quand celle de la variante ne dit pas la bonne chose. Absente :
  // celle de la variante.
  icon?: ReactNode;
  /* Dimension optionnelle : les options partageant le même groupe forment un ONGLET du menu
     (ex. « État » / « Avancement » dans un filtre qui en réunit deux). Une seule dimension
     s'affiche à la fois : le menu reste court et lisible, sans perdre d'option (un menu unique
     de neuf statuts serait illisible).
     Sans groupe : menu plat, sans onglets. */
  group?: string;
}

interface StatusFilterProps {
  options: StatusOption[];
  value: string[];
  onChange: (v: string[]) => void;
  align?: "left" | "right";
  // Le nom du bouton pour les technologies d'assistance, quand ce ne sont pas des statuts.
  ariaLabel?: string;
}

function FilterIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
    </svg>
  );
}

function CheckMarkIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function StatusFilter({
  options,
  value,
  onChange,
  align = "left",
  ariaLabel = "Filtrer par statut",
}: StatusFilterProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  // Dimensions du menu (ordre d'apparition) ; onglet actif = la première par défaut.
  const groupes = [...new Set(options.map((o) => o.group).filter((g): g is string => !!g))];
  const [ongletActif, setOngletActif] = useState<string | null>(null);
  const onglet = ongletActif ?? groupes[0] ?? null;
  const visibles = onglet ? options.filter((o) => o.group === onglet) : options;

  /* Fermeture au clic extérieur. */
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (!wrapperRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const toggle = (val: string) => {
    onChange(value.includes(val) ? value.filter((v) => v !== val) : [...value, val]);
  };

  /* Échap referme le MENU, et seulement lui : sans l'arrêt de la propagation, la fenêtre qui le
     contient, et qui écoute Échap sur window (Modal), se fermerait avec lui. Menu fermé, Échap
     continue son chemin et ferme la fenêtre. */
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open || e.key !== "Escape") return;
    e.stopPropagation();
    setOpen(false);
    triggerRef.current?.focus();
  };

  const hasActive = value.length > 0;
  const decompte = `${value.length} ${value.length > 1 ? "actifs" : "actif"}`;
  // Une dimension non affichée qui porte des filtres actifs le signale par un point sur son onglet.
  const groupeActif = (groupe: string) =>
    options.some((o) => o.group === groupe && value.includes(o.value));

  return (
    <div className="sf" ref={wrapperRef} onKeyDown={handleKeyDown}>
      {/* Déclencheur — icône, avec le NOMBRE de filtres actifs en pastille. */}
      <button
        ref={triggerRef}
        type="button"
        className={[
          "sf__trigger",
          open      ? "sf__trigger--open"   : "",
          hasActive ? "sf__trigger--active" : "",
        ].filter(Boolean).join(" ")}
        onClick={() => setOpen((o) => !o)}
        aria-label={hasActive ? `${ariaLabel} (${decompte})` : ariaLabel}
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
      >
        <FilterIcon />
        {hasActive && <span className="sf__count" aria-hidden="true">{value.length}</span>}
      </button>

      {/* Menu déroulant : une dimension à la fois (onglets), des badges pleine opacité et une
          coche discrète sur les statuts retenus.
          Des boutons bascule dans un groupe nommé, plutôt qu'une liste d'options : le menu porte
          aussi des onglets et « Tout effacer », qu'une liste n'admet pas, et Tab y suffit. */}
      {open && (
        <div
          id={menuId}
          className={`sf__dropdown${align === "right" ? " sf__dropdown--right" : ""}`}
          role="group"
          aria-label={ariaLabel}
        >
          {groupes.length > 1 && (
            <div className="sf__tabs">
              {groupes.map((groupe) => (
                <button
                  key={groupe}
                  type="button"
                  aria-pressed={groupe === onglet}
                  // Le point ne se voit qu'à l'œil : le nom de l'onglet le dit aussi.
                  aria-label={groupeActif(groupe) ? `${groupe} (filtres actifs)` : undefined}
                  className={`sf__tab${groupe === onglet ? " sf__tab--active" : ""}`}
                  onClick={() => setOngletActif(groupe)}
                >
                  {groupe}
                  {groupeActif(groupe) && <span className="sf__tab-dot" aria-hidden="true" />}
                </button>
              ))}
            </div>
          )}
          {visibles.map((opt) => {
            const selected = value.includes(opt.value);
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={selected}
                className={["sf__option", selected ? "sf__option--selected" : ""].filter(Boolean).join(" ")}
                onClick={() => toggle(opt.value)}
              >
                <Badge label={opt.label} variant={opt.variant} icon={opt.icon} />
                {selected && (
                  <span className="sf__coche" aria-hidden="true">
                    <CheckMarkIcon />
                  </span>
                )}
              </button>
            );
          })}
          {/* Remise à zéro en un geste (toutes dimensions confondues). */}
          {hasActive && (
            <button type="button" className="sf__clear" onClick={() => onChange([])}>
              Tout effacer
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default StatusFilter;
