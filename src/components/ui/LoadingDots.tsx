import "../../styles/components/loadingDots.scss";

/* Trois points ronds animés en vague, pour signaler une donnée en cours de chargement dans
   une cellule, un menu ou une ligne de texte. Classe DÉDIÉE (ui-dots) : la classe loading-dots
   entrerait en collision avec celle des écrans de chargement (loadingScreen.scss), chaque point
   cumulant le rond et le glyphe « . », d'où des points superposés. */
export default function LoadingDots() {
  return (
    <span className="ui-dots" role="img" aria-label="Chargement">
      <span />
      <span />
      <span />
    </span>
  );
}
