import { Link } from "react-router";

// Lien de retour vers l'écran de connexion, commun aux écrans d'accès. Son style vit avec le leur
// (styles/views/Login.scss, chargé par LoginLayout).
export function BackToLogin() {
  return (
    <Link to="/" className="login-back">
      ← Retour à la connexion
    </Link>
  );
}
