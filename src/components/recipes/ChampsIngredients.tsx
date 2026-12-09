import { useState } from "react";
import { LIBELLE_TAILLE, TAILLES } from "../../lib/food";
import {
  cleDErreur,
  deplacer,
  ingredientDepuis,
  NOM_UNITE_RECETTE,
  NOTE_MAX,
  QUANTITE_MAX,
  UNITES_RECETTE,
} from "../../lib/recipe";
import type { ErreursRecette, SaisieIngredient } from "../../lib/recipe";
import type { Taille } from "../../types/FoodType";
import type { UniteRecette } from "../../types/RecipeType";
import { CreerAlimentModal } from "../foods/CreerAlimentModal";
import ActionMenu from "../ui/ActionMenu";
import Button from "../ui/Button";
import { ChevronDownIcon, ChevronUpIcon, PlusIcon, TrashIcon } from "../ui/icons";
import Input from "../ui/Input";
import NumberInput from "../ui/NumberInput";
import Select from "../ui/Select";
import { ChoisirAlimentModal } from "./ChoisirAlimentModal";
import "../../styles/components/formulaireRecette.scss";

/* LES INGRÉDIENTS D'UNE RECETTE EN SAISIE : une ligne par ingrédient, son aliment, sa quantité, son
   unité, sa taille pour une pièce, et une précision (« épluché »). Le composant ne tient que ses
   fenêtres : il affiche les lignes qu'on lui donne et remonte la liste entière à chaque geste. Un
   ingrédient s'ajoute en choisissant son aliment ; un aliment absent se crée sans quitter le
   formulaire, et devient aussitôt l'ingrédient. */

const UNITES_PROPOSEES = UNITES_RECETTE.map((unite) => ({ value: unite, label: NOM_UNITE_RECETTE[unite] }));
const TAILLES_PROPOSEES = [
  { value: "", label: "Sans taille" },
  ...TAILLES.map((taille) => ({
    value: taille,
    label: LIBELLE_TAILLE[taille].charAt(0).toUpperCase() + LIBELLE_TAILLE[taille].slice(1),
  })),
];

interface ChampsIngredientsProps {
  ingredients: SaisieIngredient[];
  erreurs: ErreursRecette;
  onChange: (ingredients: SaisieIngredient[]) => void;
  disabled: boolean;
}

export function ChampsIngredients({ ingredients, erreurs, onChange, disabled }: ChampsIngredientsProps) {
  // ── Fenêtres : choisir l'aliment d'un ingrédient, ou le créer ────
  const [fenetre, setFenetre] = useState<"choisir" | "creer" | null>(null);

  const handleAjouter = (aliment: { id: string; name: string }) =>
    onChange([...ingredients, ingredientDepuis(aliment)]);

  const handleLigneChange = (index: number, ligne: SaisieIngredient) =>
    onChange(ingredients.map((autre, i) => (i === index ? ligne : autre)));

  const handleDeplacer = (index: number, sens: -1 | 1) => onChange(deplacer(ingredients, index, sens));

  const handleRetirer = (index: number) => onChange(ingredients.filter((_, i) => i !== index));

  return (
    <div className="formulaire-recette__lignes">
      {ingredients.length === 0 && (
        <p className="formulaire-recette__aide">Aucun ingrédient pour l'instant.</p>
      )}
      {ingredients.map((ligne, index) => (
        <div
          key={ligne.cle}
          className="formulaire-recette__ligne"
          role="group"
          aria-labelledby={`ingredient-${ligne.cle}`}
        >
          <div className="formulaire-recette__tete-ligne">
            <h3 id={`ingredient-${ligne.cle}`} className="formulaire-recette__nom-ligne">
              {ligne.food_name}
            </h3>
            <ActionMenu
              label={`Actions sur l'ingrédient ${ligne.food_name}`}
              items={[
                {
                  key: "monter",
                  label: "Monter",
                  icon: <ChevronUpIcon />,
                  onSelect: () => handleDeplacer(index, -1),
                  disabled: disabled || index === 0,
                },
                {
                  key: "descendre",
                  label: "Descendre",
                  icon: <ChevronDownIcon />,
                  onSelect: () => handleDeplacer(index, 1),
                  disabled: disabled || index === ingredients.length - 1,
                },
                {
                  key: "retirer",
                  label: "Retirer",
                  icon: <TrashIcon />,
                  onSelect: () => handleRetirer(index),
                  disabled,
                  danger: true,
                },
              ]}
            />
          </div>
          {/* Chaque champ reçoit un identifiant propre à sa ligne : tiré de son seul libellé, il
              serait le même d'une ligne à l'autre, et le libellé de la deuxième désignerait le champ
              de la première. */}
          <div className="formulaire-recette__champs-ligne">
            <NumberInput
              id={`ingredient-${ligne.cle}-quantite`}
              label="Quantité"
              value={ligne.quantity}
              onChange={(quantity) => handleLigneChange(index, { ...ligne, quantity })}
              error={erreurs[cleDErreur("quantity", ligne.cle)]}
              max={QUANTITE_MAX}
              step={1}
              disabled={disabled}
            />
            <Select
              id={`ingredient-${ligne.cle}-unite`}
              label="Unité"
              options={UNITES_PROPOSEES}
              value={ligne.unit}
              onChange={(unit) => handleLigneChange(index, { ...ligne, unit: unit as UniteRecette })}
              disabled={disabled}
            />
            {/* Seule une pièce a une taille : une petite pomme ne pèse pas une grosse. */}
            {ligne.unit === "piece" && (
              <Select
                id={`ingredient-${ligne.cle}-taille`}
                label="Taille"
                options={TAILLES_PROPOSEES}
                value={ligne.size}
                onChange={(size) => handleLigneChange(index, { ...ligne, size: size as Taille | "" })}
                disabled={disabled}
              />
            )}
            <Input
              id={`ingredient-${ligne.cle}-precision`}
              label="Précision (facultative)"
              value={ligne.note}
              onChange={(note) => handleLigneChange(index, { ...ligne, note })}
              error={erreurs[cleDErreur("note", ligne.cle)]}
              hint={`Épluché, en dés… ${NOTE_MAX} caractères au plus.`}
              disabled={disabled}
            />
          </div>
        </div>
      ))}
      {erreurs.ingredients && (
        <p className="formulaire-recette__erreur" role="alert">
          {erreurs.ingredients}
        </p>
      )}
      <div className="formulaire-recette__ajout">
        <Button
          title="Ajouter un ingrédient"
          icon={<PlusIcon />}
          variant="secondary"
          onClick={() => setFenetre("choisir")}
          disabled={disabled}
        />
      </div>

      <ChoisirAlimentModal
        isOpen={fenetre === "choisir"}
        onClose={() => setFenetre(null)}
        onChoisi={handleAjouter}
        onCreer={() => setFenetre("creer")}
      />
      <CreerAlimentModal
        isOpen={fenetre === "creer"}
        onClose={() => setFenetre(null)}
        onCreated={handleAjouter}
      />
    </div>
  );
}
