import { formatDuree } from "../../lib/recipe";
import type { RecipeStep } from "../../types/RecipeType";
import "../../styles/components/ficheRecette.scss";

/* LA PRÉPARATION d'une recette, comme la carte de la maquette : chaque étape avec son grand numéro
   en italique, et la pastille de son minuteur quand elle en a un. */

interface CartePreparationProps {
  steps: RecipeStep[];
}

export function CartePreparation({ steps }: CartePreparationProps) {
  return (
    <section className="fiche-recette">
      <h2 className="fiche-recette__titre">Préparation</h2>
      {steps.length === 0 ? (
        <p className="fiche-recette__aide">
          Aucune étape pour l'instant : ajoute-les en modifiant la recette.
        </p>
      ) : (
        <ol className="fiche-recette__etapes">
          {steps.map((etape, index) => (
            <li key={etape.id} className="fiche-recette__etape">
              {/* La liste numérotée dit déjà le rang au lecteur d'écran. */}
              <span className="fiche-recette__numero" aria-hidden="true">
                {index + 1}
              </span>
              <p className="fiche-recette__texte">{etape.text}</p>
              {etape.timer_minutes !== null && (
                <span className="fiche-recette__minuteur">{formatDuree(etape.timer_minutes)}</span>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
