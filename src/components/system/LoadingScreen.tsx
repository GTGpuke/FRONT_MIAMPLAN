import { NOM_APPLICATION } from "../../lib/identite";
import "../../styles/components/loadingScreen.scss";

const LoadingScreen = () => {
  return (
    <div className="loading-screen">
      <div className="loading-spinner">
        <div className="loading-ring loading-ring--outer" />
        <div className="loading-ring loading-ring--middle" />
        <div className="loading-ring loading-ring--inner" />
      </div>

      <div className="loading-text">
        <span className="loading-title">{NOM_APPLICATION}</span>
        <span className="loading-subtitle">
          Connexion en cours
          <span className="loading-dots">
            <span />
            <span />
            <span />
          </span>
        </span>
      </div>
    </div>
  );
};

export default LoadingScreen;
