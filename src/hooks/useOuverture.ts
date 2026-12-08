import { useState } from "react";

/**
 * Remet une fenêtre dans son état de départ à chaque OUVERTURE.
 *
 * `cle` dit ce qui est ouvert : `isOpen` pour une fenêtre de création, la fiche visée pour une
 * fenêtre de modification ou de suppression (`null` quand elle est fermée). `initialiser` est
 * appelée au rendu où la clé prend une nouvelle valeur définie, avec cette valeur.
 *
 * L'état se remet à l'ouverture et non à la fermeture : la fenêtre met un instant à s'effacer, et
 * ses champs ne doivent pas se vider sous les yeux pendant ce temps.
 */
export function useOuverture<Cle>(cle: Cle, initialiser: (cle: NonNullable<Cle>) => void): void {
  const [vue, setVue] = useState(cle);
  if (cle !== vue) {
    setVue(cle);
    if (cle) initialiser(cle);
  }
}
