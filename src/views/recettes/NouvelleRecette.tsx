import { useNavigate } from "react-router";
import { PageHeader } from "../../components/layout/PageHeader";
import FilAriane from "../../components/navigation/FilAriane";
import { FormulaireRecette } from "../../components/recipes/FormulaireRecette";
import { useAuth } from "../../contexts/AuthContext";
import { useFilAriane } from "../../hooks/useFilAriane";
import type { RecipeDetail } from "../../types/RecipeType";
import "../../styles/views/RecetteFormulaire.scss";

/* L'AJOUT D'UNE RECETTE, ouvert par le bouton « + Recette » de la barre de navigation : le
   formulaire entier (FormulaireRecette), sur sa propre page. La page partage sa feuille avec celle
   de la modification (ModifierRecette), qui a la même coquille. */

export default function NouvelleRecette() {
  const navigate = useNavigate();
  const { token } = useAuth();
  const { retour } = useFilAriane();

  /* La recette créée ouvre sa fiche, À LA PLACE du formulaire : revenir en arrière depuis la fiche
     ramène à la page d'avant, pas à un formulaire vide. */
  const handleSaved = (recette: RecipeDetail) => navigate(`/recettes/${recette.id}`, { replace: true });

  return (
    <div className="recette-formulaire">
      <FilAriane />
      <PageHeader
        title={
          <>
            Ajouter une <em>recette</em>
          </>
        }
      />
      {token && <FormulaireRecette recette={null} token={token} onSaved={handleSaved} onCancel={retour} />}
    </div>
  );
}
