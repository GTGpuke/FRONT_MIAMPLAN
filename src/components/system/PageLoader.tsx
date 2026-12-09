import "../../styles/components/loadingScreen.scss";

/* Indicateur de chargement d'une page : reprend l'animation d'anneaux de LoadingScreen,
   mais centrée dans la zone de contenu (la barre de navigation reste visible) plutôt qu'en
   plein écran. À utiliser pour le chargement d'une vue, pas pour le démarrage de l'app. */
const PageLoader = () => {
  return (
    <div className="loading-inline">
      <div className="loading-spinner">
        <div className="loading-ring loading-ring--outer" />
        <div className="loading-ring loading-ring--middle" />
        <div className="loading-ring loading-ring--inner" />
      </div>

      <span className="loading-subtitle">
        Chargement
        <span className="loading-dots">
          <span />
          <span />
          <span />
        </span>
      </span>
    </div>
  );
};

export default PageLoader;
