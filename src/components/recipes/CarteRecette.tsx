import { Link } from "react-router";
import Badge from "../ui/Badge";
import { BowlIcon } from "../ui/icons";
import { resumeRecette, teinteDe } from "../../lib/recipe";
import type { RecipeSummary } from "../../types/RecipeType";
import "../../styles/components/carteRecette.scss";

/* UNE RECETTE DANS LA LISTE, comme les cartes de la maquette : une vignette teintée selon la
   famille du plat, le titre, l'énergie d'une portion et le temps, puis les étiquettes. Toute la
   carte ouvre la fiche, par le lien du titre étendu à la carte : un seul arrêt au clavier, et un
   lien qui ne dit que le titre au lecteur d'écran. */

interface CarteRecetteProps {
  recette: RecipeSummary;
}

export function CarteRecette({ recette }: CarteRecetteProps) {
  const resume = resumeRecette(recette);

  return (
    <article className="carte-recette">
      <div
        className={`carte-recette__vignette carte-recette__vignette--${teinteDe(recette.dish_type)}`}
        aria-hidden="true"
      >
        <BowlIcon />
      </div>
      <div className="carte-recette__corps">
        <h2 className="carte-recette__titre">
          <Link to={`/recettes/${recette.id}`} className="carte-recette__lien">
            {recette.title}
          </Link>
        </h2>
        {resume && <p className="carte-recette__resume">{resume}</p>}
        {recette.tags.length > 0 && (
          <ul className="carte-recette__etiquettes" aria-label="Étiquettes">
            {recette.tags.map((etiquette) => (
              <li key={etiquette}>
                <Badge label={etiquette} icon={null} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}
