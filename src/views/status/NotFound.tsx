import { Link } from "react-router";
import "../../styles/views/status/ErrorPage.scss";

export default function NotFound() {
  return (
    <div className="error-page">
      <span className="error-page__code">404</span>
      <div className="error-page__divider" />
      <h1 className="error-page__title">Page introuvable</h1>
      <p className="error-page__subtitle">
        La page que tu cherches n'existe pas ou a été déplacée.
        Vérifie l'adresse ou reviens à l'accueil.
      </p>
      <Link to="/" className="error-page__btn">
        ← Retour à l'accueil
      </Link>
    </div>
  );
}
