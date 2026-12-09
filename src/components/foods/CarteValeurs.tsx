import { useState } from "react";
import { FoodsAPI } from "../../api/foods";
import { useToast } from "../../hooks/useToast";
import {
  formatValeur,
  NUTRIMENTS,
  SAISIE_VIDE,
  saisieDepuis,
  validerSaisie,
  valeursDepuis,
} from "../../lib/food";
import type { ColonneNutrition, ErreursAliment, SaisieAliment } from "../../lib/food";
import { HttpError, isSessionExpired } from "../../lib/http";
import type { FoodDetail } from "../../types/FoodType";
import Button from "../ui/Button";
import { PencilIcon } from "../ui/icons";
import { ChampsAliment } from "./ChampsAliment";
import "../../styles/components/carteAliment.scss";

/* LE NOM ET LES VALEURS POUR 100 G d'un aliment. Ceux d'un aliment Ciqual viennent de la table
   de l'ANSES et ne se modifient pas (le serveur le refuse aussi) ; ceux d'un aliment personnel se
   modifient ici. Après un enregistrement, la fiche est remplacée par la réponse du serveur.
   Posée dans l'en-tête de la fiche, sous le nom : les valeurs se lisent comme les grands chiffres
   de la fiche recette de la maquette, l'énergie et les trois macronutriments en pavés, le détail
   en ligne. En modification, le formulaire prend leur place. */

// Les valeurs en pavés ; les autres se lisent en ligne, dessous.
const PAVES: ColonneNutrition[] = ["kcal_100g", "protein_100g", "carbs_100g", "fat_100g"];
const VALEURS_EN_PAVES = NUTRIMENTS.filter(({ colonne }) => PAVES.includes(colonne));
const VALEURS_EN_LIGNE = NUTRIMENTS.filter(({ colonne }) => !PAVES.includes(colonne));

interface CarteValeursProps {
  aliment: FoodDetail;
  // Le jeton vient de la fiche, qui ne s'affiche pas sans lui.
  token: string;
  onUpdated: (aliment: FoodDetail) => void;
}

export function CarteValeurs({ aliment, token, onUpdated }: CarteValeursProps) {
  const { push } = useToast();

  const [editMode, setEditMode] = useState(false);
  const [saisie, setSaisie] = useState<SaisieAliment>(SAISIE_VIDE);
  const [erreurs, setErreurs] = useState<ErreursAliment>({});
  const [saving, setSaving] = useState(false);

  const modifiable = aliment.source === "personal";

  const handleStartEdit = () => {
    setSaisie(saisieDepuis(aliment));
    setErreurs({});
    setEditMode(true);
  };

  const handleChange = (suivante: SaisieAliment) => {
    setSaisie(suivante);
    setErreurs({});
  };

  const handleSave = async () => {
    const trouvees = validerSaisie(saisie);
    setErreurs(trouvees);
    if (Object.keys(trouvees).length > 0) return;

    setSaving(true);
    try {
      const enregistre = await FoodsAPI.update(token, aliment.id, valeursDepuis(saisie));
      onUpdated(enregistre);
      setEditMode(false);
      push({ variant: "success", message: "Aliment enregistré." });
    } catch (e) {
      if (isSessionExpired(e)) return;
      const detail = e instanceof HttpError && e.status === 400 ? e.detail : null;
      push({ variant: "error", message: detail ?? "Erreur lors de l'enregistrement de l'aliment." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="carte-aliment carte-aliment--integree">
      <div className="carte-aliment__tete">
        <h2 className="carte-aliment__surtitre">Valeurs nutritionnelles</h2>
        {modifiable &&
          (editMode ? (
            <div className="carte-aliment__actions">
              <Button
                title="Annuler"
                variant="secondary"
                size="sm"
                onClick={() => setEditMode(false)}
                disabled={saving}
              />
              <Button title="Enregistrer" size="sm" isLoading={saving} onClick={() => void handleSave()} />
            </div>
          ) : (
            <Button
              title="Modifier"
              icon={<PencilIcon />}
              variant="secondary"
              size="sm"
              onClick={handleStartEdit}
            />
          ))}
      </div>

      {editMode ? (
        <ChampsAliment saisie={saisie} erreurs={erreurs} onChange={handleChange} disabled={saving} />
      ) : (
        <div className="carte-aliment__lecture">
          <dl className="carte-aliment__paves">
            {VALEURS_EN_PAVES.map(({ colonne, libelle, unite }) => (
              <div key={colonne} className="carte-aliment__pave">
                <dt className="carte-aliment__libelle-pave">{libelle}</dt>
                <dd className="carte-aliment__chiffre">{formatValeur(aliment[colonne], unite)}</dd>
              </div>
            ))}
          </dl>
          <ul className="carte-aliment__en-ligne">
            {VALEURS_EN_LIGNE.map(({ colonne, libelle, unite }) => (
              <li key={colonne}>
                <strong>{formatValeur(aliment[colonne], unite)}</strong> {libelle.toLowerCase()}
              </li>
            ))}
          </ul>
          <p className="carte-aliment__aide">
            {modifiable
              ? "Pour 100 g. Une valeur absente n'a pas été saisie."
              : "Pour 100 g, d'après la table Ciqual de l'ANSES : ces valeurs ne se modifient pas. Une valeur absente y est inconnue."}
          </p>
        </div>
      )}
    </section>
  );
}
