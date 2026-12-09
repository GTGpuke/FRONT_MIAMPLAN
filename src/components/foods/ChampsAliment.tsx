import Input from "../ui/Input";
import NumberInput from "../ui/NumberInput";
import { KCAL_MAX, NUTRIMENTS } from "../../lib/food";
import type { ColonneNutrition, ErreursAliment, SaisieAliment } from "../../lib/food";
import "../../styles/components/champsAliment.scss";

/* LE NOM ET LES VALEURS D'UN ALIMENT PERSONNEL, écrits une seule fois pour la fenêtre de création
   et pour la fiche. Le composant ne tient aucun état : il affiche la saisie qu'on lui donne et
   remonte chaque frappe. Les erreurs s'affichent sous leur champ. */

interface ChampsAlimentProps {
  saisie: SaisieAliment;
  erreurs: ErreursAliment;
  onChange: (saisie: SaisieAliment) => void;
  disabled?: boolean;
  // Le premier champ prend le curseur à l'ouverture (fenêtre de création).
  autoFocus?: boolean;
}

export function ChampsAliment({ saisie, erreurs, onChange, disabled, autoFocus }: ChampsAlimentProps) {
  const handleNameChange = (name: string) => onChange({ ...saisie, name });
  const handleValeurChange = (colonne: ColonneNutrition, valeur: string) =>
    onChange({ ...saisie, valeurs: { ...saisie.valeurs, [colonne]: valeur } });

  return (
    <div className="champs-aliment">
      <Input
        label="Nom"
        value={saisie.name}
        onChange={handleNameChange}
        error={erreurs.name}
        disabled={disabled}
        autoFocus={autoFocus}
      />
      <fieldset className="champs-aliment__groupe">
        <legend className="champs-aliment__legende">Pour 100 g</legend>
        <p className="champs-aliment__aide">Une valeur laissée vide reste inconnue.</p>
        <div className="champs-aliment__valeurs">
          {NUTRIMENTS.map(({ colonne, libelle, unite }) => (
            <NumberInput
              key={colonne}
              label={`${libelle} (${unite})`}
              value={saisie.valeurs[colonne]}
              onChange={(valeur) => handleValeurChange(colonne, valeur)}
              error={erreurs[colonne]}
              max={unite === "kcal" ? KCAL_MAX : 100}
              disabled={disabled}
            />
          ))}
        </div>
      </fieldset>
    </div>
  );
}
