import { useParams } from "react-router";
import { CarteConversions } from "../../components/foods/CarteConversions";
import { CarteRegime } from "../../components/foods/CarteRegime";
import { CarteValeurs } from "../../components/foods/CarteValeurs";
import FilAriane from "../../components/navigation/FilAriane";
import PageLoader from "../../components/system/PageLoader";
import Badge from "../../components/ui/Badge";
import { useAuth } from "../../contexts/AuthContext";
import { useFood } from "../../hooks/useFoods";
import { useTitreDePage } from "../../hooks/useFilAriane";
import { LIBELLE_SOURCE, provenance } from "../../lib/food";
import "../../styles/views/AlimentDetail.scss";

/* LA FICHE D'UN ALIMENT : sa provenance, ses valeurs pour 100 g, ses allergènes et son régime, ses
   conversions. Elle suit le patron de la fiche d'un article (views/articles/ArticleDetail.tsx) :
   le chargement avant « introuvable », la fiche remplacée par la réponse du serveur après chaque
   enregistrement. Sa disposition est celle de la fiche recette de la maquette : en tête, les
   pastilles, le nom et les valeurs en grands chiffres ; dessous, deux cartes côte à côte. Chaque
   carte porte sa propre modification ; la page les assemble. Un aliment ne se supprime pas
   encore : il attend la corbeille. */

export default function AlimentDetail() {
  const { id } = useParams<{ id: string }>();
  const { token } = useAuth();
  const { aliment, loading, error, setAliment } = useFood(id);

  // La frise des pages précédentes nomme la fiche par son nom, dès qu'il est connu.
  useTitreDePage(aliment?.name);

  if (loading) return <PageLoader />;

  if (!aliment || !token) {
    return (
      <div className="aliment-detail">
        <FilAriane />
        <p className="fa-vide">{error ?? "Aliment introuvable."}</p>
      </div>
    );
  }

  return (
    <div className="aliment-detail">
      <FilAriane />

      <div className="fa-tete">
        <div className="fa-pastilles">
          <Badge label={LIBELLE_SOURCE[aliment.source]} icon={null} />
          {aliment.allergens_checked_at ? (
            <Badge label="Allergènes vérifiés" variant="success" />
          ) : (
            <Badge label="Allergènes à vérifier" variant="warning" />
          )}
        </div>
        <div className="fa-entete">
          <h1 className="fa-titre">{aliment.name}</h1>
          <p className="fa-provenance">{provenance(aliment)}</p>
        </div>
        <CarteValeurs aliment={aliment} token={token} onUpdated={setAliment} />
      </div>

      <div className="fa-cartes">
        <CarteConversions aliment={aliment} token={token} onUpdated={setAliment} />
        <CarteRegime aliment={aliment} token={token} onUpdated={setAliment} />
      </div>
    </div>
  );
}
