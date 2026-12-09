import type { ReactNode } from "react";
import { NOM_MARQUE } from "../../lib/identite";
import "../../styles/views/Login.scss";

/* Gabarit commun des écrans d'accès (connexion, mot de passe oublié, choix d'un mot de passe
   depuis un lien) : panneau de marque à gauche, carte du formulaire à droite. Écrit une seule
   fois, pour que ces écrans ne puissent pas diverger d'une page à l'autre.

   Le panneau de marque porte le logotype en clair et l'accroche. Là où il disparaît (tablette,
   téléphone), le logotype revient au-dessus de la carte (Login.scss). */

// L'accroche de l'application, tirée du cahier des charges.
const ACCROCHE = "De la recette à l'assiette.";

export function LoginLayout({ children }: { children: ReactNode }) {
  return (
    <div className="login-layout">
      <div className="login-panel-left">
        <img src="/logo-clair.svg" alt={NOM_MARQUE} className="login-panel-left__logo" />
        <p className="login-panel-left__accroche">{ACCROCHE}</p>
      </div>

      <div className="login-panel-right">
        <img src="/logo.svg" alt={NOM_MARQUE} className="login-logo" />

        <div className="login-card">{children}</div>
      </div>
    </div>
  );
}
