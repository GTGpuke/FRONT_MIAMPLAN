import type { ReactNode } from "react";
import { Link } from "react-router";

/* « Mot de passe oublié ? » sous un champ « Mot de passe actuel » : ses essais sont limités, et ce
   lien en est l'issue. Il mène à l'écran qui dit comment obtenir un lien « choisir mon mot de
   passe » ; un mot de passe choisi par ce lien efface les essais. Sur sa propre ligne, sous le
   champ : un message d'erreur long ne le recouvre pas, et il reste visible quand le champ est en
   erreur. Ses classes vivent dans la feuille du profil, le seul écran qui s'en sert. */

interface AvecMotDePasseOublieProps {
  // Le champ « Mot de passe actuel ».
  children: ReactNode;
}

export function AvecMotDePasseOublie({ children }: AvecMotDePasseOublieProps) {
  return (
    <div className="profile__mdp-actuel">
      {children}
      <Link className="profile__oubli" to="/forgot-password">
        Mot de passe oublié ?
      </Link>
    </div>
  );
}
