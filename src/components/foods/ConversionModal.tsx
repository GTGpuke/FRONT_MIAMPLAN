import { useState } from "react";
import { FoodsAPI } from "../../api/foods";
import { useOuverture } from "../../hooks/useOuverture";
import { useToast } from "../../hooks/useToast";
import {
  corpsConversionDepuis,
  GRAMMES_MAX,
  LIBELLE_TAILLE,
  libelleConversion,
  NOM_UNITE,
  SAISIE_CONVERSION_VIDE,
  TAILLES,
  UNITES,
  validerConversion,
} from "../../lib/food";
import type { ErreursConversion, SaisieConversion } from "../../lib/food";
import { HttpError, isSessionExpired } from "../../lib/http";
import type { FoodConversion, Taille, Unite } from "../../types/FoodType";
import { Modal } from "../modal/Modal";
import Button from "../ui/Button";
import NumberInput from "../ui/NumberInput";
import { ReadOnlyField } from "../ui/ReadOnlyField";
import Select from "../ui/Select";
import "../../styles/components/conversionModal.scss";

/* L'AJOUT OU LA MODIFICATION D'UNE CONVERSION : le poids d'une unité de l'aliment (une cuillère,
   une pièce). Sans conversion à modifier, la fenêtre en ajoute une ; avec, elle n'en change que
   le poids : l'unité et la taille désignent la conversion, comme côté serveur. */

const UNITES_PROPOSEES = UNITES.map((unite) => ({ value: unite, label: NOM_UNITE[unite] }));
const TAILLES_PROPOSEES = [
  { value: "", label: "Sans taille" },
  ...TAILLES.map((taille) => ({ value: taille, label: capitaliser(LIBELLE_TAILLE[taille]) })),
];

function capitaliser(texte: string): string {
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

interface ConversionModalProps {
  isOpen: boolean;
  onClose: () => void;
  // Le jeton vient de la fiche, qui ne s'affiche pas sans lui.
  token: string;
  alimentId: string;
  // La conversion à modifier ; null pour en ajouter une.
  conversion: FoodConversion | null;
  /* Pour un ajout, l'unité déjà choisie : celle d'un ingrédient de recette dont le poids manque
     (CarteIngredients). Sans elle, l'unité reste à choisir. */
  unitePrevue?: { unit: Unite; size: Taille | null };
  // La conversion telle que le serveur l'a enregistrée.
  onSaved: (conversion: FoodConversion) => void;
}

export function ConversionModal({
  isOpen,
  onClose,
  token,
  alimentId,
  conversion,
  unitePrevue,
  onSaved,
}: ConversionModalProps) {
  const { push } = useToast();

  const [saisie, setSaisie] = useState<SaisieConversion>(SAISIE_CONVERSION_VIDE);
  const [erreurs, setErreurs] = useState<ErreursConversion>({});
  const [saving, setSaving] = useState(false);

  // La fenêtre repart, à chaque ouverture, de la conversion visée, de l'unité prévue ou d'une
  // saisie vide.
  useOuverture(isOpen, () => {
    if (conversion) {
      setSaisie({ unit: conversion.unit, size: conversion.size ?? "", grams: String(conversion.grams) });
    } else if (unitePrevue) {
      setSaisie({ unit: unitePrevue.unit, size: unitePrevue.size ?? "", grams: "" });
    } else {
      setSaisie(SAISIE_CONVERSION_VIDE);
    }
    setErreurs({});
  });

  // Pendant l'envoi, la fenêtre ne se ferme par aucun chemin : ni croix, ni Échap, ni fond.
  const handleClose = () => {
    if (!saving) onClose();
  };

  const handleChange = (champ: keyof SaisieConversion, valeur: string) => {
    setSaisie({ ...saisie, [champ]: valeur });
    setErreurs({});
  };

  const handleSave = async () => {
    const trouvees = validerConversion(saisie);
    setErreurs(trouvees);
    if (Object.keys(trouvees).length > 0) return;

    setSaving(true);
    try {
      const corps = corpsConversionDepuis(saisie);
      const enregistree = conversion
        ? await FoodsAPI.updateConversion(token, alimentId, conversion.id, { grams: corps.grams })
        : await FoodsAPI.createConversion(token, alimentId, corps);
      push({ variant: "success", message: "Conversion enregistrée." });
      onClose();
      onSaved(enregistree);
    } catch (e) {
      if (isSessionExpired(e)) return;
      // Une unité qui a déjà sa conversion (409) se dit sous le choix de l'unité.
      if (e instanceof HttpError && e.status === 409) {
        setErreurs({ unit: e.detail ?? "Cet aliment a déjà une conversion pour cette unité." });
      } else {
        const detail = e instanceof HttpError && e.status === 400 ? e.detail : null;
        push({ variant: "error", message: detail ?? "Erreur lors de l'enregistrement de la conversion." });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={conversion ? "Modifier la conversion" : "Ajouter une conversion"}
      size="sm"
      footer={
        <>
          <Button title="Annuler" variant="secondary" onClick={handleClose} disabled={saving} />
          <Button title="Enregistrer" isLoading={saving} onClick={() => void handleSave()} />
        </>
      }
    >
      <div className="conversion-modal">
        {conversion ? (
          <ReadOnlyField label="Unité">{libelleConversion(conversion)}</ReadOnlyField>
        ) : (
          <>
            <Select
              label="Unité"
              options={UNITES_PROPOSEES}
              value={saisie.unit}
              onChange={(valeur) => handleChange("unit", valeur as Unite)}
              error={erreurs.unit}
              disabled={saving}
            />
            {/* Seule une pièce a une taille : une petite pomme ne pèse pas une grosse. */}
            {saisie.unit === "piece" && (
              <Select
                label="Taille"
                options={TAILLES_PROPOSEES}
                value={saisie.size}
                onChange={(valeur) => handleChange("size", valeur as Taille | "")}
                disabled={saving}
              />
            )}
          </>
        )}
        <NumberInput
          label="Poids (g)"
          value={saisie.grams}
          onChange={(valeur) => handleChange("grams", valeur)}
          error={erreurs.grams}
          max={GRAMMES_MAX}
          disabled={saving}
        />
      </div>
    </Modal>
  );
}
