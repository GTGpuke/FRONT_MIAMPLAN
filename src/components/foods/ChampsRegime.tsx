import Checkbox from "../ui/Checkbox";
import {
  ALLERGENES,
  basculer,
  LIBELLE_ALLERGENE,
  LIBELLE_MARQUEUR,
  MARQUEURS_REGIME,
} from "../../lib/food";
import type { Allergene, MarqueurRegime, Regime } from "../../types/FoodType";
import "../../styles/components/champsRegime.scss";

/* LES ALLERGÈNES ET LE RÉGIME D'UN ALIMENT : une case par valeur, dans l'ordre de référence. Sans
   état, comme ChampsAliment : il sert à la création et à la fiche. */

interface ChampsRegimeProps {
  regime: Regime;
  onChange: (regime: Regime) => void;
  disabled?: boolean;
}

export function ChampsRegime({ regime, onChange, disabled }: ChampsRegimeProps) {
  const handleAllergeneChange = (allergene: Allergene) =>
    onChange({ ...regime, allergens: basculer(regime.allergens, allergene, ALLERGENES) });
  const handleMarqueurChange = (marqueur: MarqueurRegime) =>
    onChange({
      ...regime,
      diet_markers: basculer(regime.diet_markers, marqueur, MARQUEURS_REGIME),
    });

  return (
    <div className="champs-regime">
      <fieldset className="champs-regime__groupe">
        <legend className="champs-regime__legende">Allergènes</legend>
        <div className="champs-regime__cases">
          {ALLERGENES.map((allergene) => (
            <Checkbox
              key={allergene}
              label={LIBELLE_ALLERGENE[allergene]}
              checked={regime.allergens.includes(allergene)}
              onChange={() => handleAllergeneChange(allergene)}
              disabled={disabled}
            />
          ))}
        </div>
      </fieldset>
      <fieldset className="champs-regime__groupe">
        <legend className="champs-regime__legende">Régime</legend>
        <div className="champs-regime__cases">
          {MARQUEURS_REGIME.map((marqueur) => (
            <Checkbox
              key={marqueur}
              label={LIBELLE_MARQUEUR[marqueur]}
              checked={regime.diet_markers.includes(marqueur)}
              onChange={() => handleMarqueurChange(marqueur)}
              disabled={disabled}
            />
          ))}
        </div>
      </fieldset>
    </div>
  );
}
