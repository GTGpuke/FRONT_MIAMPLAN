import type { ReactNode } from "react";
import "../../styles/components/cardHeader.scss";

/* En-tête d'une carte de liste : le title, la search et les actions sur UNE rangée.
 *
 * Pourquoi un composant partagé : une seule définition, pour que les écrans de liste ne divergent
 * pas. Recopié d'écran en écran, le même objet finit par différer par des détails sans intention
 * (« align-items » tantôt center tantôt flex-end, « min-width » à 200 ou à 0) : on corrige à un
 * endroit, on oublie les autres.
 *
 * ⚠ LE TITRE PARTAGE SA LIGNE, il ne la précède pas. Un title seul au-dessus d'une barre d'outils
 * à moitié vide, ce serait deux rangées pour quatre éléments.
 *
 * ⚠ LA RECHERCHE EST PASSÉE EN ENFANT DIRECT, pas enveloppée : la feuille vise « > .field », le
 * nœud que rend SearchBar. L'entourer d'un div casserait sa largeur élastique et son filet.
 */

interface CardHeaderProps {
  /** Rendu en h2 : c'est le title de la section, pas une étiquette de champ. */
  title: string;
  /** Le SearchBar de l'écran. Absent quand la liste n'est pas cherchable. */
  search?: ReactNode;
  /** Filtres et boutons. Restent groupés et à droite, y compris quand la rangée se replie. */
  actions?: ReactNode;
}

export default function CardHeader({ title, search, actions }: CardHeaderProps) {
  return (
    <div className="card-header">
      <h2 className="card-header__title">{title}</h2>
      {search}
      {actions ? <div className="card-header__actions">{actions}</div> : null}
    </div>
  );
}
