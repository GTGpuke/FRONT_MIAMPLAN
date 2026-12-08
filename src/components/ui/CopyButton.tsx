import { useEffect, useRef, useState } from "react";
import type { MouseEvent } from "react";
import Tooltip from "./Tooltip";
import { CheckIcon, CopyIcon } from "./icons";
import "../../styles/components/copyButton.scss";

/* Bouton « copier » discret, posé à côté d'une valeur qu'on recopie souvent à la main.
 *
 * Pourquoi un composant : une seule définition du geste, de son apparence et de sa temporisation,
 * pour que les écrans ne divergent pas.
 *
 * Une infobulle dit le geste, « Copier », puis « Copié ! » une fois la copie faite. Le résultat
 * est aussi dit au lecteur d'écran, par une zone d'annonce : une infobulle qui change de texte ne
 * s'annonce pas.
 *
 * ⚠ LA CONFIRMATION ATTEND LE PRESSE-PAPIERS. « Copié ! » ne s'affiche (et la coche ne se pose)
 * qu'une fois l'écriture réellement faite : jamais de confirmation avant le résultat. Un refus du
 * navigateur le dit au lieu de se taire.
 */

interface CopyButtonProps {
  /** Ce qui part dans le presse-papiers. */
  value: string;
  /** Complète « Copier … » pour l'étiquette accessible, par exemple « l'adresse email de X ». */
  label: string;
}

type EtatCopie = "repos" | "copie" | "echec";

const BULLE: Record<EtatCopie, string> = {
  repos: "Copier",
  copie: "Copié !",
  echec: "Copie impossible",
};

export default function CopyButton({ value, label }: CopyButtonProps) {
  const [etat, setEtat] = useState<EtatCopie>("repos");
  // Le retour au repos, annulé si le bouton disparaît avant (ligne ou fenêtre refermée).
  const retourAuReposRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(retourAuReposRef.current), []);

  /* ⚠ LA PROPAGATION S'ARRÊTE ICI, comme sur le déclencheur d'ActionMenu et pour la même raison :
     ce bouton vit dans des cellules de tableau, et une ligne cliquable ouvrirait sa fiche en même
     temps qu'on copie. */
  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const signaler = (resultat: EtatCopie) => {
      setEtat(resultat);
      clearTimeout(retourAuReposRef.current);
      retourAuReposRef.current = setTimeout(() => setEtat("repos"), 1500);
    };
    navigator.clipboard.writeText(value).then(
      () => signaler("copie"),
      () => signaler("echec")
    );
  };

  return (
    <>
      {/* Non focalisable : c'est le bouton qui prend le focus, et l'infobulle s'ouvre avec lui. */}
      <Tooltip content={BULLE[etat]} focusable={false}>
        <button
          type="button"
          className={`copy-button${etat === "copie" ? " copy-button--copied" : ""}`}
          onClick={handleClick}
          onMouseDown={(e) => e.stopPropagation()}
          aria-label={`Copier ${label}`}
        >
          {etat === "copie" ? <CheckIcon /> : <CopyIcon />}
        </button>
      </Tooltip>
      {/* Présente dès le rendu, vide au repos : une zone d'annonce ajoutée avec son texte ne
          serait pas lue. */}
      <span className="copy-button__annonce" role="status">
        {etat === "repos" ? "" : BULLE[etat]}
      </span>
    </>
  );
}
