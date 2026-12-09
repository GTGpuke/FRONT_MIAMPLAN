import { useState } from "react";
import { RecipesAPI } from "../../api/recipes";
import { useToast } from "../../hooks/useToast";
import { HttpError, isSessionExpired } from "../../lib/http";
import {
  corpsDepuis,
  DESCRIPTION_MAX,
  JOURS_CONGELATEUR_MAX,
  JOURS_FRIGO_MAX,
  LIBELLE_TYPE_DE_PLAT,
  MINUTES_MAX,
  PORTIONS_MAX,
  SAISIE_VIDE,
  saisieDepuis,
  TYPES_DE_PLAT,
  validerSaisie,
} from "../../lib/recipe";
import type { ChampDeDuree, ErreursRecette, SaisieRecette } from "../../lib/recipe";
import type { RecipeDetail, TypeDePlat } from "../../types/RecipeType";
import Button from "../ui/Button";
import Input from "../ui/Input";
import NumberInput from "../ui/NumberInput";
import Select from "../ui/Select";
import Textarea from "../ui/Textarea";
import Toggle from "../ui/Toggle";
import { ChampsEtapes } from "./ChampsEtapes";
import { ChampsEtiquettes } from "./ChampsEtiquettes";
import { ChampsIngredients } from "./ChampsIngredients";
import "../../styles/components/formulaireRecette.scss";

/* LE FORMULAIRE D'UNE RECETTE, pour la créer comme pour la modifier : la recette, ses ingrédients,
   sa préparation, ses temps et sa conservation, ses étiquettes, chacun dans sa carte, comme
   « Ajouter une recette » de la maquette. Il tient la saisie et l'envoie entière : le serveur
   remplace les listes reçues, et ne réécrit pas celles qui n'ont pas changé. Rien n'est annoncé
   avant sa réponse ; la page décide de la suite (onSaved). */

const TYPES_PROPOSES = TYPES_DE_PLAT.map((type) => ({ value: type, label: LIBELLE_TYPE_DE_PLAT[type] }));

const DUREES: Array<{ champ: ChampDeDuree; label: string }> = [
  { champ: "prep_minutes", label: "Préparation (min)" },
  { champ: "cook_minutes", label: "Cuisson (min)" },
  { champ: "rest_minutes", label: "Repos (min)" },
  { champ: "active_minutes", label: "Dont temps actif (min)" },
];

interface FormulaireRecetteProps {
  // La recette à modifier ; null pour en créer une.
  recette: RecipeDetail | null;
  // Le jeton vient de la page, qui ne s'affiche pas sans lui.
  token: string;
  // La recette telle que le serveur l'a enregistrée.
  onSaved: (recette: RecipeDetail) => void;
  onCancel: () => void;
}

export function FormulaireRecette({ recette, token, onSaved, onCancel }: FormulaireRecetteProps) {
  const { push } = useToast();

  const [saisie, setSaisie] = useState<SaisieRecette>(() => (recette ? saisieDepuis(recette) : SAISIE_VIDE));
  const [erreurs, setErreurs] = useState<ErreursRecette>({});
  const [saving, setSaving] = useState(false);

  // Le formulaire est long : une erreur peut être loin du bouton, qui le rappelle.
  const aCorriger = Object.keys(erreurs).length > 0;

  const handleChange = <K extends keyof SaisieRecette>(champ: K, valeur: SaisieRecette[K]) => {
    setSaisie({ ...saisie, [champ]: valeur });
    setErreurs({});
  };

  const handleSave = async () => {
    const trouvees = validerSaisie(saisie);
    setErreurs(trouvees);
    if (Object.keys(trouvees).length > 0) return;

    setSaving(true);
    try {
      const corps = corpsDepuis(saisie);
      const enregistree = recette
        ? await RecipesAPI.update(token, recette.id, corps)
        : await RecipesAPI.create(token, corps);
      push({ variant: "success", message: "Recette enregistrée." });
      onSaved(enregistree);
    } catch (e) {
      if (isSessionExpired(e)) return;
      const detail = e instanceof HttpError && e.status === 400 ? e.detail : null;
      push({ variant: "error", message: detail ?? "Erreur lors de l'enregistrement de la recette." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="formulaire-recette">
      <section className="formulaire-recette__carte">
        <h2 className="formulaire-recette__titre">La recette</h2>
        <Input
          label="Titre"
          value={saisie.title}
          onChange={(title) => handleChange("title", title)}
          error={erreurs.title}
          hint="Ce qui suit une virgule s'affiche en italique : « Velouté de potimarron, tartine chèvre-miel »."
          disabled={saving}
        />
        <Textarea
          label="Description (facultative)"
          value={saisie.description}
          onChange={(description) => handleChange("description", description)}
          error={erreurs.description}
          rows={3}
          maxLength={DESCRIPTION_MAX}
          disabled={saving}
        />
        <div className="formulaire-recette__rangee">
          <Select
            label="Type de plat"
            options={TYPES_PROPOSES}
            value={saisie.dish_type}
            onChange={(type) => handleChange("dish_type", type as TypeDePlat)}
            disabled={saving}
          />
          <NumberInput
            label="Portions"
            value={saisie.servings}
            onChange={(servings) => handleChange("servings", servings)}
            error={erreurs.servings}
            min={1}
            max={PORTIONS_MAX}
            step={1}
            disabled={saving}
          />
        </div>
      </section>

      <section className="formulaire-recette__carte">
        <h2 className="formulaire-recette__titre">Ingrédients</h2>
        <ChampsIngredients
          ingredients={saisie.ingredients}
          erreurs={erreurs}
          onChange={(ingredients) => handleChange("ingredients", ingredients)}
          disabled={saving}
        />
      </section>

      <section className="formulaire-recette__carte">
        <h2 className="formulaire-recette__titre">Préparation</h2>
        <ChampsEtapes
          steps={saisie.steps}
          erreurs={erreurs}
          onChange={(steps) => handleChange("steps", steps)}
          disabled={saving}
        />
      </section>

      <section className="formulaire-recette__carte">
        <h2 className="formulaire-recette__titre">Temps et conservation</h2>
        <p className="formulaire-recette__aide">
          Le temps actif se passe en préparation ou en cuisson : il ne dépasse pas les deux réunies.
        </p>
        <div className="formulaire-recette__rangee">
          {DUREES.map(({ champ, label }) => (
            <NumberInput
              key={champ}
              label={label}
              value={saisie[champ]}
              onChange={(valeur) => handleChange(champ, valeur)}
              error={erreurs[champ]}
              min={0}
              max={MINUTES_MAX}
              step={1}
              disabled={saving}
            />
          ))}
        </div>
        <div className="formulaire-recette__rangee">
          <NumberInput
            label="Au frigo (jours)"
            value={saisie.fridge_days}
            onChange={(jours) => handleChange("fridge_days", jours)}
            error={erreurs.fridge_days}
            min={0}
            max={JOURS_FRIGO_MAX}
            step={1}
            disabled={saving}
          />
          <div className="formulaire-recette__interrupteur">
            <Toggle
              label="Congelable"
              checked={saisie.freezable}
              onChange={(freezable) => handleChange("freezable", freezable)}
              disabled={saving}
            />
          </div>
          {/* Une durée au congélateur suppose une recette congelable, comme côté serveur. */}
          {saisie.freezable && (
            <NumberInput
              label="Au congélateur (jours)"
              value={saisie.freezer_days}
              onChange={(jours) => handleChange("freezer_days", jours)}
              error={erreurs.freezer_days}
              min={0}
              max={JOURS_CONGELATEUR_MAX}
              step={1}
              disabled={saving}
            />
          )}
        </div>
      </section>

      <section className="formulaire-recette__carte">
        <h2 className="formulaire-recette__titre">Étiquettes</h2>
        <ChampsEtiquettes
          etiquettes={saisie.tags}
          onChange={(tags) => handleChange("tags", tags)}
          disabled={saving}
        />
      </section>

      <div className="formulaire-recette__actions">
        {aCorriger && (
          <p className="formulaire-recette__erreur" role="alert">
            Des champs sont à corriger, plus haut.
          </p>
        )}
        <Button title="Annuler" variant="secondary" size="lg" onClick={onCancel} disabled={saving} />
        <Button title="Enregistrer la recette" size="lg" isLoading={saving} onClick={() => void handleSave()} />
      </div>
    </div>
  );
}
