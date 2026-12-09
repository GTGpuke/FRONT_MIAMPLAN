import { useState } from "react";
import { ajouterEtiquette } from "../../lib/recipe";
import Button from "../ui/Button";
import { PlusIcon, XIcon } from "../ui/icons";
import Input from "../ui/Input";
import "../../styles/components/formulaireRecette.scss";

/* LES ÉTIQUETTES D'UNE RECETTE EN SAISIE (« Batch », « Végé », « Réconfortant »), en pastilles,
   comme la maquette. Le composant tient la saisie de l'étiquette à ajouter ; la liste, elle,
   remonte à chaque geste. */

interface ChampsEtiquettesProps {
  etiquettes: string[];
  onChange: (etiquettes: string[]) => void;
  disabled: boolean;
}

export function ChampsEtiquettes({ etiquettes, onChange, disabled }: ChampsEtiquettesProps) {
  const [saisie, setSaisie] = useState("");
  const [erreur, setErreur] = useState<string | undefined>(undefined);

  const handleSaisieChange = (valeur: string) => {
    setSaisie(valeur);
    setErreur(undefined);
  };

  const handleAjouter = () => {
    const resultat = ajouterEtiquette(etiquettes, saisie);
    if ("erreur" in resultat) {
      setErreur(resultat.erreur);
      return;
    }
    onChange(resultat.etiquettes);
    setSaisie("");
  };

  return (
    <div className="formulaire-recette__etiquettes">
      {etiquettes.length > 0 && (
        <ul className="formulaire-recette__pastilles" aria-label="Étiquettes de la recette">
          {etiquettes.map((etiquette) => (
            <li key={etiquette} className="formulaire-recette__pastille">
              {etiquette}
              <Button
                title={`Retirer l'étiquette ${etiquette}`}
                icon={<XIcon />}
                iconOnly
                variant="ghost"
                size="sm"
                onClick={() => onChange(etiquettes.filter((autre) => autre !== etiquette))}
                disabled={disabled}
              />
            </li>
          ))}
        </ul>
      )}
      <div className="formulaire-recette__nouvelle-etiquette">
        <Input
          label="Nouvelle étiquette"
          value={saisie}
          onChange={handleSaisieChange}
          error={erreur}
          disabled={disabled}
        />
        <Button
          title="Ajouter l'étiquette"
          icon={<PlusIcon />}
          variant="secondary"
          onClick={handleAjouter}
          disabled={disabled}
        />
      </div>
    </div>
  );
}
