import Button from "../ui/Button";
import Tooltip from "../ui/Tooltip";
import TruncatedText from "../ui/TruncatedText";
import { ArrowLeftIcon } from "../ui/icons";
import { useFilAriane } from "../../hooks/useFilAriane";
import { titreDe } from "../../lib/filAriane";
import "../../styles/components/filAriane.scss";

/* LE RETOUR ET LE FIL DES PAGES PRÉCÉDENTES, en tête de page.
 *
 * Le bouton « Retour » ramène à la page d'avant telle qu'on l'a laissée : un vrai retour arrière,
 * filtres, page, onglet et défilement compris. À sa suite, le fil des pages parcourues pour en
 * arriver là. Chaque nom y ramène aussi, mais au DOUBLE-CLIC seulement : un clic simple par
 * mégarde ne fait pas quitter la page, et « Retour » reste le geste direct. Au clavier, chaque
 * nom se joint par la tabulation, et Entrée ou Espace, gestes délibérés, y ramènent. La page
 * affichée n'y figure pas : c'est le titre juste en dessous. Rien ne s'affiche quand il n'y a
 * rien derrière.
 */

// Au-delà, le milieu du fil se replie : il tient toujours sur une ligne.
const ETAPES_AFFICHEES_MAX = 4;

const AIDE_ETAPE = "Double-cliquer, ou Entrée au clavier, pour revenir à cette page";

export default function FilAriane() {
  const { fil, aller } = useFilAriane();
  const precedentes = fil.slice(0, -1);
  if (precedentes.length === 0) return null;

  const replie = precedentes.length > ETAPES_AFFICHEES_MAX;
  const masquees = replie ? precedentes.slice(1, -2) : [];
  const affichees = replie ? [precedentes[0], ...precedentes.slice(-2)] : precedentes;

  const handleEtapeKeyDown = (etape: (typeof fil)[number]) => (e: React.KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    aller(etape);
  };

  // « Retour » d'abord, à l'écran comme à la tabulation : c'est le geste direct.
  return (
    <div className="fil-ariane">
      <Button
        variant="text"
        size="sm"
        title="Retour"
        icon={<ArrowLeftIcon />}
        className="fil-ariane__retour"
        onClick={() => aller(precedentes[precedentes.length - 1])}
      />
      <nav className="fil-ariane__fil" aria-label="Pages précédentes">
        <ol className="fil-ariane__liste">
          {affichees.map((etape, i) => (
            <li key={etape.cle} className="fil-ariane__etape">
              <span
                className="fil-ariane__nom"
                role="button"
                tabIndex={0}
                title={AIDE_ETAPE}
                onDoubleClick={() => aller(etape)}
                onKeyDown={handleEtapeKeyDown(etape)}
              >
                <TruncatedText text={titreDe(etape)} />
              </span>
              {/* Le milieu replié, juste après la première page : son détail au survol. */}
              {i === 0 && masquees.length > 0 && (
                <span className="fil-ariane__repli">
                  <Tooltip content={masquees.map(titreDe).join(" / ")}>
                    <span>…</span>
                  </Tooltip>
                </span>
              )}
            </li>
          ))}
        </ol>
      </nav>
    </div>
  );
}
