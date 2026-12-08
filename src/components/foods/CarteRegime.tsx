import { useState } from "react";
import { FoodsAPI } from "../../api/foods";
import { useToast } from "../../hooks/useToast";
import { dateLisible, LIBELLE_ALLERGENE, LIBELLE_MARQUEUR, REGIME_VIDE } from "../../lib/food";
import { HttpError, isSessionExpired } from "../../lib/http";
import type { FoodDetail, Regime } from "../../types/FoodType";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import { CheckIcon, PencilIcon } from "../ui/icons";
import { ChampsRegime } from "./ChampsRegime";
import "../../styles/components/carteAliment.scss";

/* LES ALLERGÈNES ET LE RÉGIME d'un aliment. Ciqual n'en donne aucun : ceux d'un aliment importé
   sont PROPOSÉS d'après son groupe, et restent « à vérifier » tant que personne ne les a
   confirmés. Les enregistrer, même sans rien changer, les confirme : le serveur les date.
   En lecture, chaque allergène et chaque marqueur est une pastille, comme les étiquettes de la
   maquette. */

interface CarteRegimeProps {
  aliment: FoodDetail;
  // Le jeton vient de la fiche, qui ne s'affiche pas sans lui.
  token: string;
  onUpdated: (aliment: FoodDetail) => void;
}

export function CarteRegime({ aliment, token, onUpdated }: CarteRegimeProps) {
  const { push } = useToast();

  const [editMode, setEditMode] = useState(false);
  const [regime, setRegime] = useState<Regime>(REGIME_VIDE);
  const [saving, setSaving] = useState(false);

  // Null tant que personne ne les a confirmés.
  const verifiesLe = aliment.allergens_checked_at;
  const allergenes = aliment.allergens.map((allergene) => LIBELLE_ALLERGENE[allergene]);
  const marqueurs = aliment.diet_markers.map((marqueur) => LIBELLE_MARQUEUR[marqueur]);

  const handleStartEdit = () => {
    setRegime({ allergens: aliment.allergens, diet_markers: aliment.diet_markers });
    setEditMode(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const enregistre = await FoodsAPI.update(token, aliment.id, regime);
      onUpdated(enregistre);
      setEditMode(false);
      push({ variant: "success", message: "Allergènes et régime confirmés." });
    } catch (e) {
      if (isSessionExpired(e)) return;
      const detail = e instanceof HttpError && e.status === 400 ? e.detail : null;
      push({ variant: "error", message: detail ?? "Erreur lors de l'enregistrement des allergènes." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="carte-aliment">
      <div className="carte-aliment__tete">
        <h2 className="carte-aliment__titre">Allergènes et régime</h2>
        {editMode ? (
          <div className="carte-aliment__actions">
            <Button
              title="Annuler"
              variant="secondary"
              size="sm"
              onClick={() => setEditMode(false)}
              disabled={saving}
            />
            <Button title="Confirmer" size="sm" isLoading={saving} onClick={() => void handleSave()} />
          </div>
        ) : (
          <Button
            title={verifiesLe ? "Modifier" : "Vérifier"}
            icon={verifiesLe ? <PencilIcon /> : <CheckIcon />}
            variant={verifiesLe ? "secondary" : "primary"}
            size="sm"
            onClick={handleStartEdit}
          />
        )}
      </div>

      <div className="carte-aliment__statut">
        {verifiesLe ? (
          <>
            <Badge label="Vérifiés" variant="success" />
            <span>Confirmés le {dateLisible(verifiesLe)}.</span>
          </>
        ) : (
          <>
            <Badge label="À vérifier" variant="warning" />
            <span>Proposés d'après le groupe de l'aliment dans la table Ciqual : dans le doute, posés.</span>
          </>
        )}
      </div>

      {editMode ? (
        <ChampsRegime regime={regime} onChange={setRegime} disabled={saving} />
      ) : (
        <dl className="carte-aliment__groupes">
          <div className="carte-aliment__groupe">
            <dt className="carte-aliment__libelle-groupe">Allergènes</dt>
            <dd className="carte-aliment__pastilles">
              {allergenes.length > 0
                ? allergenes.map((libelle) => <Badge key={libelle} label={libelle} icon={null} />)
                : "Aucun"}
            </dd>
          </div>
          <div className="carte-aliment__groupe">
            <dt className="carte-aliment__libelle-groupe">Régime</dt>
            <dd className="carte-aliment__pastilles">
              {marqueurs.length > 0
                ? marqueurs.map((libelle) => <Badge key={libelle} label={libelle} icon={null} />)
                : "Aucun"}
            </dd>
          </div>
        </dl>
      )}
    </section>
  );
}
