import { Fragment, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, ReactNode } from "react";
import "../../styles/components/dataTable.scss";

export type DataTableSortDirection = "asc" | "desc";

export interface DataTableSort<SortKey extends string = string> {
  column: SortKey;
  direction: DataTableSortDirection;
}

export interface DataTableColumn<Row, SortKey extends string = string> {
  key: string;
  label?: ReactNode;
  /* Contenu d'en-tête additionnel (ex. infobulle), rendu ENTRE le libellé et les flèches de tri.
     ⚠ Sur une colonne triable il vit DANS le bouton de tri : fournir un contenu NON focalisable
     (ex. <Tooltip focusable={false}>) — un élément focalisable imbriqué dans un bouton est invalide. */
  headerExtra?: ReactNode;
  sortable?: boolean;
  sortKey?: SortKey;
  className?: string;
  headerClassName?: string;
  width?: string | number;
  minWidth?: number;
  render: (row: Row) => ReactNode;
}

interface DataTablePagination {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
}

interface DataTableProps<Row, SortKey extends string = string> {
  columns: DataTableColumn<Row, SortKey>[];
  rows: Row[];
  getRowKey: (row: Row) => string | number;
  emptyMessage?: string;
  loading?: boolean;
  loadingMessage?: string;
  minWidth?: number | string;
  pagination?: DataTablePagination;
  sort?: DataTableSort<SortKey> | null;
  onSortChange?: (sort: DataTableSort<SortKey> | null) => void;
  onRowClick?: (row: Row) => void;
  /* Les lignes qui s'ouvrent, quand toutes ne le font pas (une liste où seules certaines entrées
     ont une fiche). Les autres n'ont ni main au survol, ni place dans la tabulation. */
  isRowClickable?: (row: Row) => boolean;
  // Classe additionnelle par ligne (ex. lignes grisées d'un historique) — ajoutée au tr.
  rowClassName?: (row: Row) => string | undefined;
  // Nombre de lignes sélectionnées : affiche « X sélectionné(s) » au pied du tableau, à gauche
  // de la pagination (utile pour tout tableau avec cases à cocher). Masqué si non fourni ou nul.
  selectedCount?: number;
  // Contenu additionnel affiché à côté du compteur de sélection (ex. total d'un montant).
  selectionSummary?: ReactNode;
  // Détail déplié sous une ligne, rendu dans une ligne supplémentaire couvrant toutes les
  // colonnes. Sans expandedKeys, rien n'est déplié : les deux props vont ensemble.
  renderExpanded?: (row: Row) => ReactNode;
  expandedKeys?: Set<string | number>;
}

function SortIcon({ active, direction }: { active: boolean; direction: DataTableSortDirection }) {
  return (
    <svg
      className="data-table__sort-icon"
      viewBox="0 0 10 16"
      fill="none"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path
        d="M1 6L5 2L9 6"
        className={`data-table__sort-path${active && direction === "asc" ? " data-table__sort-path--active" : ""}`}
      />
      <path
        d="M1 10L5 14L9 10"
        className={`data-table__sort-path${active && direction === "desc" ? " data-table__sort-path--active" : ""}`}
      />
    </svg>
  );
}

function PaginationInput({ page, onCommit }: { page: number; onCommit: (page: number) => void }) {
  const [value, setValue] = useState(String(page));
  /* Échap annule la saisie : le retrait du focus qui suit ne doit rien valider. Il lirait encore
     le numéro tapé, le rétablissement du numéro courant n'étant pas encore rendu. */
  const annulee = useRef(false);

  const commitValue = () => {
    if (!value.trim()) {
      setValue(String(page));
      return;
    }

    const parsedPage = Number(value);
    if (!Number.isFinite(parsedPage)) {
      setValue(String(page));
      return;
    }

    onCommit(Math.trunc(parsedPage));
    /* Un numéro ramené à la page courante (« 99 » sur la dernière, « 0 » sur la première) ne
       change pas de page : rien ne remonterait le champ, qui garderait le numéro tapé. Il reprend
       le numéro courant ; une vraie nouvelle page le remonte de toute façon (key). */
    setValue(String(page));
  };

  const handleBlur = () => {
    if (annulee.current) {
      annulee.current = false;
      return;
    }
    commitValue();
  };

  // Entrée retire le focus : c'est ce retrait qui valide, une seule fois.
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.currentTarget.blur();
    }
    if (event.key === "Escape") {
      annulee.current = true;
      setValue(String(page));
      event.currentTarget.blur();
    }
  };

  return (
    <input
      className="data-table-pagination__input"
      type="text"
      inputMode="numeric"
      value={value}
      onChange={(event) => setValue(event.target.value.replace(/\D/g, ""))}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      aria-label="Page actuelle"
    />
  );
}

function DataTable<Row, SortKey extends string = string>({
  columns,
  rows,
  getRowKey,
  emptyMessage = "Aucun résultat trouvé.",
  loading = false,
  loadingMessage = "Chargement…",
  minWidth,
  pagination,
  sort,
  onSortChange,
  onRowClick,
  isRowClickable,
  rowClassName,
  selectedCount,
  selectionSummary,
  renderExpanded,
  expandedKeys,
}: DataTableProps<Row, SortKey>) {
  const resolvedMinWidth = minWidth !== undefined
    ? (typeof minWidth === "number" ? `${minWidth}px` : minWidth)
    : `${columns.reduce((sum, col) => {
        const w = col.width;
        if (typeof w === "number") return sum + w;
        if (typeof w === "string" && w.endsWith("px")) return sum + parseInt(w, 10);
        return sum + (col.minWidth ?? 80);
      }, 0)}px`;
  const tableStyle = { "--data-table-min-width": resolvedMinWidth } as CSSProperties;
  const totalPages = pagination ? Math.max(1, Math.ceil(pagination.totalItems / pagination.pageSize)) : 1;
  const currentPage = pagination ? Math.min(Math.max(pagination.page, 1), totalPages) : 1;
  /* Les lignes de remplissage n'ont qu'un but : que la hauteur du tableau ne saute pas d'une
     page à l'autre. Quand tout tient en UNE page, il n'y a pas d'autre page, et ces lignes vides
     ne font que pousser l'écran au-delà de la fenêtre : une barre de défilement apparaît alors
     qu'il n'y a rien à faire défiler. */
  const avecSelection = selectedCount !== undefined && selectedCount > 0;
  const avecPagination = !!pagination && totalPages > 1;
  const placeholderCount =
    pagination && rows.length > 0 && totalPages > 1
      ? Math.max(0, pagination.pageSize - rows.length)
      : 0;

  const changePage = (page: number) => {
    if (!pagination) return;
    pagination.onPageChange(Math.min(Math.max(page, 1), totalPages));
  };

  const changeSort = (column: DataTableColumn<Row, SortKey>) => {
    if (!column.sortable || !onSortChange) return;

    const sortKey = column.sortKey ?? (column.key as SortKey);
    const direction = sort?.column === sortKey && sort.direction === "asc" ? "desc" : "asc";
    onSortChange({ column: sortKey, direction });
  };

  return (
    <div className="data-table-block">
      <div className="data-table-scroll">
        <table className={`data-table${loading ? " data-table--loading" : ""}`} style={tableStyle}>
          <colgroup>
            {columns.map((col) => (
              <col
                key={col.key}
                style={col.width !== undefined ? { width: typeof col.width === "number" ? `${col.width}px` : col.width } : undefined}
              />
            ))}
          </colgroup>
          <thead>
            <tr>
              {columns.map((column) => {
                const sortKey = column.sortKey ?? (column.key as SortKey);
                const isSorted = sort?.column === sortKey;

                return (
                  <th
                    key={column.key}
                    className={column.headerClassName}
                    aria-sort={column.sortable ? (isSorted ? (sort.direction === "asc" ? "ascending" : "descending") : "none") : undefined}
                  >
                    {column.sortable ? (
                      <button className="data-table__th-btn" type="button" onClick={() => changeSort(column)}>
                        {column.label}
                        {column.headerExtra}
                        <SortIcon active={isSorted} direction={sort?.direction ?? "asc"} />
                      </button>
                    ) : (
                      <>
                        {column.label}
                        {column.headerExtra}
                      </>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.length > 0 ? (
              <>
                {rows.map((row) => {
                  const ouvrir =
                    onRowClick && (isRowClickable?.(row) ?? true) ? () => onRowClick(row) : undefined;
                  return (
                    <Fragment key={getRowKey(row)}>
                      <tr
                        className={[
                          ouvrir ? "data-table__row data-table__row--clickable" : "data-table__row",
                          rowClassName?.(row),
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        onClick={ouvrir}
                        /* Une ligne cliquable s'ouvre aussi au clavier : Tab l'atteint, Entrée
                           l'ouvre. Seulement quand la ligne elle-même a le focus : Entrée sur une
                           case ou un menu de la ligne garde son propre effet. */
                        tabIndex={ouvrir ? 0 : undefined}
                        onKeyDown={
                          ouvrir
                            ? (event) => {
                                if (event.key === "Enter" && event.target === event.currentTarget) {
                                  ouvrir();
                                }
                              }
                            : undefined
                        }
                      >
                        {columns.map((column) => (
                          <td key={column.key} className={column.className}>
                            {column.render(row)}
                          </td>
                        ))}
                      </tr>
                      {renderExpanded && expandedKeys?.has(getRowKey(row)) ? (
                        <tr className="data-table__row data-table__row--expanded">
                          <td colSpan={columns.length}>{renderExpanded(row)}</td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
                {Array.from({ length: placeholderCount }, (_, i) => (
                  <tr key={`__ph_${i}`} className="data-table__row--placeholder" aria-hidden="true">
                    {columns.map((column) => (
                      <td key={column.key}>{" "}</td>
                    ))}
                  </tr>
                ))}
              </>
            ) : (
              <tr>
                <td colSpan={columns.length} className="data-table__empty">
                  {loading ? loadingMessage : emptyMessage}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Le pied du tableau : la sélection à gauche, la pagination au centre. Cocher une case
          ne déplace pas la pagination (cf. dataTable.scss). */}
      {(avecSelection || avecPagination) && (
        <div className={`data-table-footer${avecPagination ? " data-table-footer--avec-pagination" : ""}`}>
          {avecSelection && (
            <div
              className={`data-table-selection${
                selectionSummary != null ? " data-table-selection--avec-resume" : ""
              }`}
            >
              <span className="data-table-selection__count">
                {selectedCount} sélectionné{selectedCount > 1 ? "s" : ""}
              </span>
              {selectionSummary != null && (
                <span className="data-table-selection__summary">{selectionSummary}</span>
              )}
            </div>
          )}

          {avecPagination && (
            <div className="data-table-pagination">
              <button
                className="data-table-pagination__btn"
                type="button"
                onClick={() => changePage(1)}
                disabled={currentPage === 1}
                aria-label="Première page"
              >
                {"<<"}
              </button>
              <button
                className="data-table-pagination__btn"
                type="button"
                onClick={() => changePage(currentPage - 1)}
                disabled={currentPage === 1}
                aria-label="Page précédente"
              >
                {"<"}
              </button>
              <span className="data-table-pagination__label">Page</span>
              <PaginationInput key={currentPage} page={currentPage} onCommit={changePage} />
              <span className="data-table-pagination__total">/ {totalPages}</span>
              <button
                className="data-table-pagination__btn"
                type="button"
                onClick={() => changePage(currentPage + 1)}
                disabled={currentPage === totalPages}
                aria-label="Page suivante"
              >
                {">"}
              </button>
              <button
                className="data-table-pagination__btn"
                type="button"
                onClick={() => changePage(totalPages)}
                disabled={currentPage === totalPages}
                aria-label="Dernière page"
              >
                {">>"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default DataTable;
