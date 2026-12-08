import { useRef } from "react";
import "../../styles/components/tabs.scss";

/* Onglets d'un tableau : une rangée au-dessus de la barre d'outils, qui dit quelle vue du même
 * écran on regarde.
 *
 * Pourquoi un composant partagé : une seule définition, parce que deux copies d'un même objet
 * finissent par diverger.
 *
 * ⚠ DE VRAIS ONGLETS, pas des boutons qui y ressemblent. La différence n'est pas cosmétique :
 * « role=tablist » et « role=tab » annoncent à un lecteur d'écran qu'il s'agit de N vues d'une
 * même chose, « aria-selected » dit laquelle est ouverte, et les flèches du clavier passent de
 * l'une à l'autre. Des boutons côte à côte ne disent rien de tout cela, et se parcourent un par
 * un à la tabulation.
 *
 * Pas de « role=tabpanel » ici : le panneau, c'est le tableau que rend l'appelant, avec sa barre
 * d'outils et ses actions. L'y envelopper obligerait chaque écran à se réorganiser autour du
 * composant pour un bénéfice nul, le contenu suivant déjà immédiatement les onglets.
 */

export interface TabItem {
  // Valeur rendue à `onChange`, et clé de rendu.
  value: string;
  label: string;
}

interface TabsProps {
  items: TabItem[];
  active: string;
  onChange: (value: string) => void;
  /* Ce que la rangée d'onglets départage, pour un lecteur d'écran : « Vue des articles », et
     non « Onglets ». Sans cela, deux rangées sur une même page sont indiscernables. */
  ariaLabel: string;
}

function Tabs({ items, active, onChange, ariaLabel }: TabsProps) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  /* Flèches, Début et Fin : le parcours attendu d'une rangée d'onglets. L'onglet visé reçoit le
     focus ET devient actif, comme le veut le motif « automatique » (le contenu suit le focus) :
     ces deux vues sont déjà chargées ou le deviennent d'un coup, rien ne justifie d'imposer une
     validation supplémentaire. */
  const auClavier = (evenement: React.KeyboardEvent, index: number) => {
    const deplacements: Record<string, number> = {
      ArrowLeft: index - 1,
      ArrowRight: index + 1,
      Home: 0,
      End: items.length - 1,
    };
    const cible = deplacements[evenement.key];
    if (cible === undefined) return;
    evenement.preventDefault();
    // Cyclique : au bout, on repart de l'autre côté.
    const borne = (cible + items.length) % items.length;
    refs.current[borne]?.focus();
    onChange(items[borne].value);
  };

  return (
    <div className="tabs" role="tablist" aria-label={ariaLabel}>
      {items.map((item, index) => {
        const actif = item.value === active;
        return (
          <button
            key={item.value}
            ref={(noeud) => {
              refs.current[index] = noeud;
            }}
            type="button"
            role="tab"
            aria-selected={actif}
            /* Seul l'onglet actif est atteignable à la tabulation : on entre dans la rangée, puis
               on se déplace aux flèches. C'est ce qui distingue une rangée d'onglets d'une file
               de boutons, où chacun se tabule. */
            tabIndex={actif ? 0 : -1}
            className={`tabs__tab${actif ? " tabs__tab--active" : ""}`}
            onClick={() => onChange(item.value)}
            onKeyDown={(evenement) => auClavier(evenement, index)}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

export default Tabs;
