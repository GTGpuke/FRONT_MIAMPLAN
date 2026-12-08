import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import LoadingDots from "./LoadingDots";
import "../../styles/components/field.scss";
import "../../styles/components/select.scss";

interface SelectOption {
  value: string;
  label: string;
  /* Termes supplémentaires cherchables mais non affichés (ex. le code d'un article) : la
     recherche du menu les compare en ignorant les espaces, un code copié d'ailleurs arrivant
     souvent segmenté. */
  keywords?: string;
}

interface BaseSelectProps {
  label: string;
  options: SelectOption[];
  searchable?: boolean;
  error?: string;
  success?: string;
  disabled?: boolean;
  // Affiche un indicateur de chargement (LoadingDots) à la place de la flèche et bloque
  // l'ouverture : la valeur déjà sélectionnée reste visible, la largeur ne bouge pas.
  loading?: boolean;
  // Mode multiple uniquement : affiche une ligne « Tout sélectionner / désélectionner » en tête
  // de liste, agissant sur les options actuellement visibles (filtrées par la recherche).
  selectAll?: boolean;
  id?: string;
}

interface SingleSelectProps extends BaseSelectProps {
  multiple?: false;
  value: string;
  onChange: (value: string) => void;
}

interface MultiSelectProps extends BaseSelectProps {
  multiple: true;
  value: string[];
  onChange: (value: string[]) => void;
}

type SelectProps = SingleSelectProps | MultiSelectProps;

function ArrowIcon({ open }: { open: boolean }) {
  return (
    <svg
      className={`field__arrow ${open ? "field__arrow--open" : ""}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg className="select-search__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

function CheckSmallIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

// Tiret : état « partiel » de la ligne « Tout sélectionner » (une partie des options visibles cochée).
function DashSmallIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round">
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

function Select(props: SelectProps) {
  const { label, options, searchable = false, error, success, disabled = false, loading = false, selectAll = false, id } = props;
  const multiple = props.multiple === true;

  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const [search, setSearch] = useState("");
  /* La ligne active du menu, que le clavier déplace et qu'Entrée choisit : son rang dans
     `lignes`, reposé à chaque ouverture. */
  const [actif, setActif] = useState(0);
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});
  const containerRef = useRef<HTMLDivElement>(null);
  const controlRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selectId = id ?? `select-${label.toLowerCase().replace(/\s+/g, "-")}`;
  const labelId = `${selectId}-label`;
  const listeId = `${selectId}-liste`;
  const idLigne = (rang: number) => `${selectId}-option-${rang}`;

  const isSelected = (optValue: string) =>
    multiple
      ? (props.value as string[]).includes(optValue)
      : props.value === optValue;

  const isFilled = multiple
    ? (props.value as string[]).length > 0
    : !!(props.value as string);

  const selectedLabel = multiple
    ? (props.value as string[]).length === 0
      ? ""
      : (props.value as string[]).length === 1
        ? options.find((o) => o.value === (props.value as string[])[0])?.label ?? ""
        : `${(props.value as string[]).length} sélectionnés`
    : options.find((o) => o.value === (props.value as string))?.label ?? "";

  /* Recherche sur le libellé, et sur les mots-clés (un code) en ignorant les espaces des deux
     côtés : un code partiel ou collé avec des séparateurs trouve quand même son option. */
  const terme = search.trim().toLowerCase();
  const termeSansEspaces = terme.replace(/\s+/g, "");
  const filteredOptions =
    searchable && terme
      ? options.filter(
          (o) =>
            o.label.toLowerCase().includes(terme) ||
            (o.keywords !== undefined &&
              termeSansEspaces !== "" &&
              o.keywords.toLowerCase().replace(/\s+/g, "").includes(termeSansEspaces))
        )
      : options;

  // Ligne « Tout sélectionner / désélectionner » : ne porte que sur les options visibles.
  const showSelectAll = multiple && selectAll && filteredOptions.length > 0;
  const selectedValues = new Set(multiple ? (props.value as string[]) : []);
  const selectedVisibleCount = showSelectAll
    ? filteredOptions.reduce((n, o) => (selectedValues.has(o.value) ? n + 1 : n), 0)
    : 0;
  const allVisibleSelected = showSelectAll && selectedVisibleCount === filteredOptions.length;
  const someVisibleSelected = showSelectAll && selectedVisibleCount > 0 && !allVisibleSelected;

  // Les lignes que parcourt le clavier : « Tout sélectionner » (null) s'il est affiché, puis les options visibles.
  const lignes: (SelectOption | null)[] = showSelectAll ? [null, ...filteredOptions] : filteredOptions;
  const decalage = showSelectAll ? 1 : 0;
  // Sans résultat, aucune ligne n'est active.
  const ligneActiveId = open && actif < lignes.length ? idLigne(actif) : undefined;

  /* Position du dropdown via getBoundingClientRect : aligné sous le déclencheur, mais avec une
     largeur minimale lisible (un filtre étroit ne donne pas un menu rétréci) et un recalage
     pour ne jamais déborder des bords de l'écran (utile près du bord droit). */
  const computeDropdownStyle = () => {
    const rect = controlRef.current?.getBoundingClientRect();
    if (!rect) return;
    const MARGIN = 8;
    const MIN_WIDTH = 260;
    const viewportW = window.innerWidth;
    // Au moins MIN_WIDTH, sans jamais dépasser la largeur disponible de l'écran.
    const width = Math.min(Math.max(rect.width, MIN_WIDTH), viewportW - MARGIN * 2);
    // Aligné à gauche du déclencheur, recalé s'il sortirait à droite, borné à gauche.
    let left = rect.left;
    if (left + width > viewportW - MARGIN) left = viewportW - MARGIN - width;
    if (left < MARGIN) left = MARGIN;
    setDropdownStyle({ position: "fixed", top: rect.bottom + 4, left, right: "auto", width });
  };

  const handleOpen = () => {
    if (disabled || loading) return;
    if (!open) {
      computeDropdownStyle();
      // L'option active part de la valeur choisie (mode simple), sinon de la première ligne.
      setActif(Math.max(0, multiple ? 0 : options.findIndex((o) => o.value === props.value)));
    }
    setOpen((o) => !o);
    setFocused(true);
  };

  const handleClose = () => {
    setOpen(false);
    setFocused(false);
    setSearch("");
  };

  /* Un choix, Échap ou Tab referment le menu en rendant le focus au déclencheur, comme une liste
     native : sans cela, la recherche retirée de la page emporterait le focus avec elle. */
  const fermerVersDeclencheur = () => {
    handleClose();
    triggerRef.current?.focus();
  };

  const handleSelect = (optValue: string) => {
    if (multiple) {
      const current = props.value as string[];
      const next = current.includes(optValue)
        ? current.filter((v) => v !== optValue)
        : [...current, optValue];
      (props.onChange as (v: string[]) => void)(next);
    } else {
      (props.onChange as (v: string) => void)(optValue);
      fermerVersDeclencheur();
    }
  };

  // Bascule toutes les options visibles : tout cocher, ou tout décocher si déjà toutes cochées.
  const handleToggleAll = () => {
    if (!multiple) return;
    const current = props.value as string[];
    const visibleValues = filteredOptions.map((o) => o.value);
    const visibleSet = new Set(visibleValues);
    const next = allVisibleSelected
      ? current.filter((v) => !visibleSet.has(v))
      : [...new Set([...current, ...visibleValues])];
    (props.onChange as (v: string[]) => void)(next);
  };

  const removeTag = (optValue: string) => {
    if (!multiple) return;
    (props.onChange as (v: string[]) => void)(
      (props.value as string[]).filter((v) => v !== optValue)
    );
  };

  // Choisit la ligne de ce rang ; un rang hors de la liste (aucun résultat) ne fait rien.
  const handleActivate = (rang: number) => {
    const ligne = lignes[rang];
    if (ligne === null) handleToggleAll();
    else if (ligne) handleSelect(ligne.value);
  };

  const handleSearchChange = (valeur: string) => {
    setSearch(valeur);
    setActif(0);
  };

  /* Repositionnement si la fenêtre est redimensionnée ou scrollée. */
  useEffect(() => {
    if (!open) return;
    const update = () => computeDropdownStyle();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open]);

  /* Focus automatique sur la recherche à l'ouverture. */
  useEffect(() => {
    if (open && searchable) {
      const t = setTimeout(() => searchRef.current?.focus(), 0);
      return () => clearTimeout(t);
    }
    if (!open) {
      const t = setTimeout(() => setSearch(""), 0);
      return () => clearTimeout(t);
    }
  }, [open, searchable]);

  // L'option active reste visible quand le clavier la fait sortir de la liste.
  useEffect(() => {
    if (open) {
      document.getElementById(`${selectId}-option-${actif}`)?.scrollIntoView({ block: "nearest" });
    }
  }, [open, actif, selectId]);

  /* Fermeture au clic extérieur. */
  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      const target = e.target as Node;
      const insideContainer = containerRef.current?.contains(target);
      const insideDropdown = (document.querySelector(".select-dropdown") as HTMLElement | null)?.contains(target);
      if (!insideContainer && !insideDropdown) handleClose();
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  /* Le clavier, sur le déclencheur comme dans la recherche. Menu fermé : Entrée, Espace et les
     flèches l'ouvrent. Menu ouvert : les flèches déplacent l'option active sans rien choisir (la
     valeur ne change pas à chaque pas), Entrée et Espace la choisissent, Échap et Tab referment.
     Dans la recherche, Espace reste une lettre. */
  const handleKeyDown = (e: React.KeyboardEvent, depuisRecherche: boolean) => {
    if (!open) {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        handleOpen();
      }
      return;
    }
    const borne = (rang: number) => Math.max(0, Math.min(rang, lignes.length - 1));
    switch (e.key) {
      case "Escape":
        /* Échap referme la LISTE, et seulement elle : sans l'arrêt de la propagation, la fenêtre
           qui la contient, et qui écoute Échap sur window (Modal), se fermerait avec elle. Liste
           fermée, Échap continue son chemin et ferme la fenêtre. */
        e.stopPropagation();
        fermerVersDeclencheur();
        break;
      case "Tab":
        fermerVersDeclencheur();
        break;
      case "ArrowDown":
        e.preventDefault();
        setActif((rang) => borne(rang + 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setActif((rang) => borne(rang - 1));
        break;
      case " ":
        if (depuisRecherche) break;
        e.preventDefault();
        handleActivate(actif);
        break;
      case "Enter":
        e.preventDefault();
        handleActivate(actif);
        break;
    }
  };

  const classes = [
    "field",
    focused || open ? "field--focused" : "",
    isFilled ? "field--filled" : "",
    error ? "field--error" : "",
    success && !error ? "field--success" : "",
    disabled ? "field--disabled" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const messageClass = `field__message ${
    error
      ? "field__message--error"
      : success && !error
        ? "field__message--success"
        : ""
  }`;

  const dropdown = open
    ? createPortal(
        <div className="select-dropdown" style={dropdownStyle}>
          {searchable && (
            <div className="select-search">
              <SearchIcon />
              <input
                ref={searchRef}
                type="text"
                className="select-search__input"
                placeholder="Rechercher…"
                aria-label={`Rechercher dans la liste « ${label} »`}
                aria-controls={listeId}
                aria-activedescendant={ligneActiveId}
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
                onKeyDown={(e) => handleKeyDown(e, true)}
              />
            </div>
          )}
          {/* La liste porte le nom du champ ; la recherche, elle, reste hors de la liste. */}
          <div
            id={listeId}
            role="listbox"
            aria-labelledby={labelId}
            aria-multiselectable={multiple}
          >
            {showSelectAll && (
              <div
                id={idLigne(0)}
                role="option"
                aria-selected={allVisibleSelected}
                className={[
                  "select-dropdown__item",
                  "select-dropdown__item--checkable",
                  "select-dropdown__item--all",
                  allVisibleSelected ? "select-dropdown__item--selected" : "",
                  someVisibleSelected ? "select-dropdown__item--partial" : "",
                  ligneActiveId === idLigne(0) ? "select-dropdown__item--active" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                onMouseDown={(e) => { e.preventDefault(); handleToggleAll(); }}
              >
                <span className="select-dropdown__checkbox">
                  {allVisibleSelected ? <CheckSmallIcon /> : someVisibleSelected ? <DashSmallIcon /> : null}
                </span>
                {allVisibleSelected ? "Tout désélectionner" : "Tout sélectionner"}
              </div>
            )}
            <ul className="select-dropdown__list" role="none">
              {filteredOptions.length > 0 ? (
                filteredOptions.map((opt, i) => (
                  <li
                    key={opt.value}
                    id={idLigne(i + decalage)}
                    role="option"
                    aria-selected={isSelected(opt.value)}
                    className={[
                      "select-dropdown__item",
                      multiple ? "select-dropdown__item--checkable" : "",
                      isSelected(opt.value) ? "select-dropdown__item--selected" : "",
                      ligneActiveId === idLigne(i + decalage) ? "select-dropdown__item--active" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    onMouseDown={(e) => { e.preventDefault(); handleSelect(opt.value); }}
                  >
                    {multiple && (
                      <span className="select-dropdown__checkbox">
                        <CheckSmallIcon />
                      </span>
                    )}
                    {opt.label}
                  </li>
                ))
              ) : (
                <li className="select-dropdown__empty">Aucun résultat.</li>
              )}
            </ul>
          </div>
        </div>,
        document.body
      )
    : null;

  return (
    <div className={classes} ref={containerRef}>
      <div className="field__control" ref={controlRef}>
        <label id={labelId} className="field__label" htmlFor={selectId}>
          {label}
        </label>
        {/* Un bouton au rôle de liste déroulante : il annonce l'option active du menu ouvert. */}
        <button
          ref={triggerRef}
          id={selectId}
          type="button"
          role="combobox"
          className="field__select-trigger"
          onClick={handleOpen}
          onFocus={() => setFocused(true)}
          onBlur={() => { if (!open) setFocused(false); }}
          onKeyDown={(e) => handleKeyDown(e, false)}
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listeId : undefined}
          aria-activedescendant={searchable ? undefined : ligneActiveId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || success ? `${selectId}-message` : undefined}
        >
          <span className="field__select-value">{selectedLabel}</span>
          {loading ? <LoadingDots /> : <ArrowIcon open={open} />}
        </button>
      </div>

      <span id={`${selectId}-message`} className={messageClass}>
        {error ?? (success && !error ? success : "")}
      </span>

      {multiple && (props.value as string[]).length > 0 && (
        <div className="select-tags">
          {(props.value as string[]).map((v) => {
            const tagLabel = options.find((o) => o.value === v)?.label ?? v;
            return (
              <span key={v} className="select-tag">
                {tagLabel}
                <button
                  type="button"
                  className="select-tag__remove"
                  onClick={() => removeTag(v)}
                  aria-label={`Retirer ${tagLabel}`}
                >
                  ✕
                </button>
              </span>
            );
          })}
        </div>
      )}

      {dropdown}
    </div>
  );
}

export default Select;
export type { SelectOption };
