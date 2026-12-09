import { useParams } from "react-router";
import { PageHeader } from "../../components/layout/PageHeader";
import FilAriane from "../../components/navigation/FilAriane";
import { FormulaireRecette } from "../../components/recipes/FormulaireRecette";
import PageLoader from "../../components/system/PageLoader";
import { useAuth } from "../../contexts/AuthContext";
import { useFilAriane, useTitreDePage } from "../../hooks/useFilAriane";
import { useRecipe } from "../../hooks/useRecipes";
import "../../styles/views/RecetteFormulaire.scss";

/* LA MODIFICATION D'UNE RECETTE : le formulaire de l'ajout (FormulaireRecette), rempli de la
   recette. Le chargement d'abord, « introuvable » ensuite, comme une fiche. Une fois enregistrée,
   ou abandonnée, la frise ramène à la fiche, qui se recharge. */

export default function ModifierRecette() {
  const { id } = useParams<{ id: string }>();
  const { token } = useAuth();
  const { retour } = useFilAriane();
  const { recette, loading, error } = useRecipe(id);

  // La frise nomme la fiche parente par son titre, même quand cette page est ouverte directement.
  useTitreDePage(recette?.title, id ? `/recettes/${id}` : undefined);

  if (loading) return <PageLoader />;

  if (!recette || !token) {
    return (
      <div className="recette-formulaire">
        <FilAriane />
        <p className="rf-vide">{error ?? "Recette introuvable."}</p>
      </div>
    );
  }

  return (
    <div className="recette-formulaire">
      <FilAriane />
      <PageHeader
        title={
          <>
            Modifier la <em>recette</em>
          </>
        }
        eyebrow={recette.title}
      />
      <FormulaireRecette key={recette.id} recette={recette} token={token} onSaved={retour} onCancel={retour} />
    </div>
  );
}
