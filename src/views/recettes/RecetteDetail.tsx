import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { HistoriqueModal } from "../../components/historique/HistoriqueModal";
import FilAriane from "../../components/navigation/FilAriane";
import { CarteIngredients } from "../../components/recipes/CarteIngredients";
import { CartePreparation } from "../../components/recipes/CartePreparation";
import PageLoader from "../../components/system/PageLoader";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import { BowlIcon, HistoryIcon, PencilIcon } from "../../components/ui/icons";
import { useAuth } from "../../contexts/AuthContext";
import { useTitreDePage } from "../../hooks/useFilAriane";
import { useRecipe } from "../../hooks/useRecipes";
import {
  avertissementNutrition,
  chiffreKcal,
  dureeTotale,
  energieDeLaFiche,
  formatConservation,
  formatDuree,
  formatGrammesArrondis,
  libellesRegime,
  LIBELLE_TYPE_DE_PLAT,
  MACROS,
  precisionDuree,
  teinteDe,
  titreEnDeuxTemps,
} from "../../lib/recipe";
import "../../styles/views/RecetteDetail.scss";

/* LA FICHE D'UNE RECETTE, comme celle de la maquette : en haut, la vignette et l'en-tête (le type
   de plat, les régimes et les étiquettes, le titre, les grands chiffres d'une portion, les
   macros) ; dessous, les ingrédients et la préparation, côte à côte. Elle suit le patron de la
   fiche d'un aliment (views/aliments/AlimentDetail.tsx) : le chargement avant « introuvable »,
   la fiche remplacée par la réponse du serveur. Une recette se modifie sur sa propre page ; elle
   ne se supprime pas encore : elle attend la corbeille. */

export default function RecetteDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { token } = useAuth();
  const { recette, loading, error, setRecette } = useRecipe(id);

  // ── Fenêtre de l'historique ──────────────────────────────────────
  const [historiqueOpen, setHistoriqueOpen] = useState(false);

  // La frise des pages précédentes nomme la fiche par son titre, dès qu'il est connu.
  useTitreDePage(recette?.title);

  if (loading) return <PageLoader />;

  if (!recette || !token) {
    return (
      <div className="recette-detail">
        <FilAriane />
        <p className="rd-vide">{error ?? "Recette introuvable."}</p>
      </div>
    );
  }

  const { debut, suite } = titreEnDeuxTemps(recette.title);
  const energie = energieDeLaFiche(recette);
  const duree = dureeTotale(recette);
  const avertissement = avertissementNutrition(recette.nutrition);
  const regimes = libellesRegime(recette.diet, recette.ingredients.length);

  return (
    <div className="recette-detail">
      <FilAriane />

      <div className="rd-haut">
        <div className={`rd-vignette rd-vignette--${teinteDe(recette.dish_type)}`} aria-hidden="true">
          <BowlIcon />
        </div>

        <section className="rd-tete">
          <ul className="rd-pastilles" aria-label="Type de plat, régime et étiquettes">
            <li>
              <Badge label={LIBELLE_TYPE_DE_PLAT[recette.dish_type]} icon={null} />
            </li>
            {regimes.map((regime) => (
              <li key={regime}>
                <Badge label={regime} variant="success" icon={null} />
              </li>
            ))}
            {recette.tags.map((etiquette) => (
              <li key={etiquette}>
                <Badge label={etiquette} icon={null} />
              </li>
            ))}
          </ul>

          <h1 className="rd-titre">
            {debut} {suite && <em>{suite}</em>}
          </h1>
          {recette.description && <p className="rd-description">{recette.description}</p>}

          <dl className="rd-paves">
            <div className="rd-pave rd-pave--energie">
              <dt>kcal par portion</dt>
              <dd>{energie.kcal === null ? "—" : chiffreKcal(energie.kcal, energie.complete)}</dd>
            </div>
            {duree !== null && (
              <div className="rd-pave">
                <dt>{precisionDuree(recette)}</dt>
                <dd>{formatDuree(duree)}</dd>
              </div>
            )}
            {recette.fridge_days !== null && (
              <div className="rd-pave">
                <dt>au frigo</dt>
                <dd>{formatConservation(recette.fridge_days)}</dd>
              </div>
            )}
            {recette.freezable && (
              <div className="rd-pave">
                <dt>{recette.freezer_days === null ? "congelable" : "au congélateur"}</dt>
                <dd>{recette.freezer_days === null ? "Oui" : formatConservation(recette.freezer_days)}</dd>
              </div>
            )}
          </dl>

          {energie.kcal !== null && (
            <ul className="rd-macros" aria-label="Par portion">
              {MACROS.map(({ colonne, libelle }) => (
                <li key={colonne} className={`rd-macro rd-macro--${colonne}`}>
                  <strong>{formatGrammesArrondis(recette.nutrition.per_serving[colonne])}</strong> {libelle}
                </li>
              ))}
            </ul>
          )}
          {avertissement && <p className="rd-avertissement">{avertissement}</p>}

          <div className="rd-actions">
            <Button
              title="Modifier"
              icon={<PencilIcon />}
              onClick={() => navigate(`/recettes/${recette.id}/modifier`)}
            />
            <Button
              title="Historique des actions"
              icon={<HistoryIcon />}
              variant="secondary"
              onClick={() => setHistoriqueOpen(true)}
            />
          </div>
        </section>
      </div>

      <div className="rd-cartes">
        {/* Une autre recette repart de son propre nombre de portions. */}
        <CarteIngredients key={recette.id} recette={recette} token={token} onUpdated={setRecette} />
        <CartePreparation steps={recette.steps} />
      </div>

      <HistoriqueModal
        isOpen={historiqueOpen}
        onClose={() => setHistoriqueOpen(false)}
        entite="recipe"
        id={recette.id}
        sujet={recette.title}
      />
    </div>
  );
}
