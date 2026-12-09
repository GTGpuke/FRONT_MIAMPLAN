import type { ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router";
import MenuDuCompte from "./MenuDuCompte";
import Button from "../ui/Button";
import { AppleIcon, BookIcon, HomeIcon, PlusIcon } from "../ui/icons";
// Chaque lien de la barre commence un nouveau chemin : la frise des pages précédentes repart de zéro.
import { RACINE_DU_FIL } from "../../lib/filAriane";
import { NOM_MARQUE } from "../../lib/identite";
import "../../styles/components/barreDeNavigation.scss";

/* LA BARRE DE NAVIGATION : le logotype, les onglets, le bouton « + Recette » et le menu du compte.
 *
 * Sur ordinateur, une barre en haut, les onglets en pilules au centre. Sur tablette et téléphone,
 * les mêmes onglets descendent en bas de l'écran, chacun avec son icône (barreDeNavigation.scss) :
 * une seule liste de liens pour les deux dispositions, qui ne peuvent donc pas diverger.
 *
 * Pour ajouter un onglet : une ligne dans ONGLETS, sa route dans App.tsx, son titre dans
 * lib/filAriane.ts. Ce qui ne se rejoint pas chaque jour va dans le menu du compte.
 */

interface Onglet {
  to: string;
  label: string;
  icon: ReactNode;
  // « end » : l'onglet n'est actif que sur l'adresse exacte. Sans lui, « Aujourd'hui » resterait
  // actif partout dans l'application.
  end: boolean;
}

const ONGLETS: Onglet[] = [
  { to: "/", label: "Aujourd'hui", icon: <HomeIcon />, end: true },
  { to: "/recettes", label: "Recettes", icon: <BookIcon />, end: false },
  { to: "/aliments", label: "Aliments", icon: <AppleIcon />, end: false },
];

export default function BarreDeNavigation() {
  const navigate = useNavigate();

  // L'ajout d'une recette, d'où qu'on vienne, comme le bouton de la maquette.
  const handleNouvelleRecette = () => navigate("/recettes/nouvelle", { state: RACINE_DU_FIL });

  return (
    <header className="barre-nav">
      <Link to="/" state={RACINE_DU_FIL} className="barre-nav__logo">
        <img src="/logo.svg" alt={NOM_MARQUE} />
      </Link>

      {/* NavLink pose lui-même la classe « active » et aria-current="page" sur l'onglet courant. */}
      <nav className="barre-nav__onglets" aria-label="Navigation principale">
        {ONGLETS.map(({ to, label, icon, end }) => (
          <NavLink key={to} to={to} state={RACINE_DU_FIL} end={end} className="barre-nav__onglet">
            <span className="barre-nav__icone" aria-hidden="true">
              {icon}
            </span>
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="barre-nav__droite">
        <Button
          title="Recette"
          ariaLabel="Ajouter une recette"
          icon={<PlusIcon />}
          variant="cta"
          size="sm"
          onClick={handleNouvelleRecette}
        />
        <MenuDuCompte />
      </div>
    </header>
  );
}
