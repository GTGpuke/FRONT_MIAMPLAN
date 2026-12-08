import type { ReactNode } from "react";
import "../../styles/components/field.scss";

/* Champ en LECTURE SEULE du design system : la géométrie exacte d'un Input rempli (libellé
   flottant en position haute, valeur à l'emplacement de la saisie, filet bas), pour que les
   fiches ne bougent pas d'un pixel entre lecture et édition.
   La valeur accepte des nœuds : les fiches y glissent leurs boutons d'historique. */
interface ReadOnlyFieldProps {
  label: string;
  children: ReactNode;
  // Phrase d'aide sous la valeur, à la place exacte de celle de l'Input en édition.
  hint?: string;
}

export function ReadOnlyField({ label, children, hint }: ReadOnlyFieldProps) {
  return (
    <div className="field field--filled field--readonly">
      <div className="field__control">
        <span className="field__label">{label}</span>
        <div className="field__input field__input--readonly">{children}</div>
      </div>
      {/* Zone de message réservée comme sur Input : sans elle, passer en édition grandirait
          chaque champ de 22 px et toute la fiche sauterait. */}
      <span className={`field__message${hint ? " field__message--hint" : ""}`}>{hint}</span>
    </div>
  );
}
