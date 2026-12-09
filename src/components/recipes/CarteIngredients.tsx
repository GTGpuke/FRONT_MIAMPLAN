import { useState } from "react";
import { RecipesAPI } from "../../api/recipes";
import { useToast } from "../../hooks/useToast";
import { isSessionExpired } from "../../lib/http";
import {
  conversionAttendue,
  formatQuantite,
  libelleAllergene,
  PORTIONS_MAX,
  quantitePour,
} from "../../lib/recipe";
import type { RecipeDetail, RecipeIngredient } from "../../types/RecipeType";
import { ConversionModal } from "../foods/ConversionModal";
import Button from "../ui/Button";
import { MinusIcon, PlusIcon } from "../ui/icons";
import "../../styles/components/ficheRecette.scss";

/* LES INGRÉDIENTS d'une recette, comme la carte de la maquette : le nombre de portions, qui ajuste
   les quantités sans rien enregistrer, puis chaque ingrédient et sa quantité, reliés par des
   pointillés, et les allergènes qu'ils apportent. Un ingrédient dont le poids manque (son aliment
   n'a pas la conversion de son unité) ne compte pas dans les calories : la carte le dit, et ouvre
   la fenêtre qui ajoute cette conversion à l'aliment ; la fiche se recharge ensuite, ses calories
   recalculées par le serveur. */

interface CarteIngredientsProps {
  recette: RecipeDetail;
  // Le jeton vient de la fiche, qui ne s'affiche pas sans lui.
  token: string;
  onUpdated: (recette: RecipeDetail) => void;
}

export function CarteIngredients({ recette, token, onUpdated }: CarteIngredientsProps) {
  const { push } = useToast();

  // Le nombre de portions affiché : il part de celui de la recette, et ne s'enregistre pas.
  const [portions, setPortions] = useState(recette.servings);

  // ── Fenêtre d'ajout d'une conversion ─────────────────────────────
  const [ligneSansPoids, setLigneSansPoids] = useState<RecipeIngredient | null>(null);

  // L'unité de la ligne visée, déjà choisie dans la fenêtre.
  const unitePrevue = ligneSansPoids ? (conversionAttendue(ligneSansPoids) ?? undefined) : undefined;

  const handleConversionSaved = async () => {
    try {
      onUpdated(await RecipesAPI.getById(token, recette.id));
    } catch (e) {
      if (!isSessionExpired(e)) {
        push({ variant: "error", message: "Erreur lors du chargement de la recette." });
      }
    }
  };

  return (
    <section className="fiche-recette">
      <div className="fiche-recette__tete">
        <h2 className="fiche-recette__titre">Ingrédients</h2>
        <div className="fiche-recette__portions">
          <Button
            title="Une portion de moins"
            icon={<MinusIcon />}
            iconOnly
            variant="ghost"
            size="sm"
            onClick={() => setPortions(portions - 1)}
            disabled={portions <= 1}
          />
          <span className="fiche-recette__nombre-portions" aria-live="polite">
            {portions} portion{portions > 1 ? "s" : ""}
          </span>
          <Button
            title="Une portion de plus"
            icon={<PlusIcon />}
            iconOnly
            variant="ghost"
            size="sm"
            onClick={() => setPortions(portions + 1)}
            disabled={portions >= PORTIONS_MAX}
          />
        </div>
      </div>

      {portions !== recette.servings && (
        <p className="fiche-recette__aide">
          Quantités ajustées : la recette est écrite pour {recette.servings} portion
          {recette.servings > 1 ? "s" : ""}.
        </p>
      )}

      {recette.ingredients.length === 0 ? (
        <p className="fiche-recette__aide">
          Aucun ingrédient pour l'instant : ajoute-les en modifiant la recette.
        </p>
      ) : (
        <ul className="fiche-recette__ingredients">
          {recette.ingredients.map((ligne) => (
            <li key={ligne.id} className="fiche-recette__ingredient">
              <span className="fiche-recette__aliment">
                {ligne.food.name}
                {ligne.note && <span className="fiche-recette__note"> ({ligne.note})</span>}
              </span>
              <span className="fiche-recette__pointilles" aria-hidden="true" />
              <span className="fiche-recette__quantite">
                {formatQuantite({
                  ...ligne,
                  quantity: quantitePour(ligne.quantity, recette.servings, portions),
                })}
              </span>
              {ligne.grams === null && (
                <span className="fiche-recette__sans-poids">
                  Poids inconnu : pas compté dans les calories.
                  <Button
                    title="Indiquer le poids"
                    ariaLabel={`Indiquer le poids de ${ligne.food.name}`}
                    variant="text"
                    size="sm"
                    onClick={() => setLigneSansPoids(ligne)}
                  />
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      {recette.ingredients.length > 0 && (
        <div className="fiche-recette__allergenes">
          <p>
            <strong>Allergènes :</strong>{" "}
            {recette.allergens.length > 0 ? recette.allergens.map(libelleAllergene).join(" ; ") : "aucun"}.
          </p>
          {recette.allergens_to_check.length > 0 && (
            <p>Encore à vérifier sur la fiche de l'aliment : {recette.allergens_to_check.join(", ")}.</p>
          )}
        </div>
      )}

      <ConversionModal
        isOpen={ligneSansPoids !== null}
        onClose={() => setLigneSansPoids(null)}
        token={token}
        alimentId={ligneSansPoids?.id_food ?? ""}
        conversion={null}
        unitePrevue={unitePrevue}
        onSaved={() => void handleConversionSaved()}
      />
    </section>
  );
}
