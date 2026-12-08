import type { ReactNode } from "react";
import Badge from "../ui/Badge";
import type { BadgeVariant } from "../ui/Badge";
import "../../styles/components/activeFiltersRow.scss";

/* Rappel, sous la barre d'outils, de ce qui restreint le tableau : les filtres actifs en
   pastilles, puis l'ordre de tri. Chaque élément se retire d'un clic, là où il s'affiche.

   Une seule définition, pour que les écrans ne divergent pas : un tableau filtré se lit pareil
   partout.

   La ligne entière disparaît quand il n'y a ni filtre ni tri : elle décrit une restriction, et
   une ligne vide au-dessus d'un tableau ne dit rien. */

export interface FiltreActif {
  // Identifiant rendu à l'appelant au retrait ; il n'est jamais affiché.
  cle: string;
  libelle: string;
  variant?: BadgeVariant;
  // Passer null donne une pastille SANS icône : un filtre qui ne porte pas un statut, une catégorie
  // par exemple, n'a pas d'icône qui veuille dire quelque chose.
  icone?: ReactNode | null;
}

export interface TriActif {
  libelle: ReactNode;
  direction: "asc" | "desc";
}

interface ActiveFiltersRowProps {
  filtres?: FiltreActif[];
  onRetirerFiltre?: (cle: string) => void;
  // Mot d'introduction des pastilles. « Filtres » quand elles mêlent plusieurs dimensions,
  // « Statut » ou « Catégorie » quand elles n'en portent qu'une.
  libelleFiltres?: string;
  tri?: TriActif | null;
  onRetirerTri?: () => void;
}

export function ActiveFiltersRow({
  filtres = [],
  onRetirerFiltre,
  libelleFiltres = "Filtres",
  tri = null,
  onRetirerTri,
}: ActiveFiltersRowProps) {
  if (filtres.length === 0 && !tri) return null;

  return (
    <div className="filtres-actifs">
      {filtres.length > 0 && (
        <>
          <span className="filtres-actifs__label">{libelleFiltres} :</span>
          {filtres.map((f) => (
            <button
              key={f.cle}
              type="button"
              className="filtres-actifs__tag"
              onClick={() => onRetirerFiltre?.(f.cle)}
              aria-label={`Retirer le filtre ${f.libelle}`}
            >
              <Badge label={f.libelle} variant={f.variant} icon={f.icone} />
            </button>
          ))}
        </>
      )}

      {tri && (
        <>
          {filtres.length > 0 && (
            <span className="filtres-actifs__sep" aria-hidden="true">
              ·
            </span>
          )}
          <span className="filtres-actifs__label">Tri :</span>
          <button
            type="button"
            className="filtres-actifs__tri"
            onClick={onRetirerTri}
            aria-label="Réinitialiser le tri"
          >
            {tri.libelle}
            <span className="filtres-actifs__tri-sens">{tri.direction === "asc" ? "↑" : "↓"}</span>
            <span className="filtres-actifs__tri-croix" aria-hidden="true">
              ×
            </span>
          </button>
        </>
      )}
    </div>
  );
}
