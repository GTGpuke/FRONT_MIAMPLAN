import Input from "../ui/Input";
import NumberInput from "../ui/NumberInput";
import Textarea from "../ui/Textarea";
import Toggle from "../ui/Toggle";
import { COMMENTAIRE_MAX } from "../../lib/article";
import type { ErreursArticle, SaisieArticle } from "../../lib/article";
import "../../styles/components/champsArticle.scss";

/* LES CHAMPS D'UN ARTICLE, écrits une seule fois pour la fenêtre de création et pour la fiche.
   Le composant ne tient aucun état : il affiche la saisie qu'on lui donne et remonte chaque
   frappe. Les erreurs s'affichent sous leur champ. */

interface ChampsArticleProps {
  saisie: SaisieArticle;
  erreurs: ErreursArticle;
  onChange: (saisie: SaisieArticle) => void;
  disabled?: boolean;
  // Le premier champ prend le curseur à l'ouverture (fenêtre de création).
  autoFocus?: boolean;
}

export function ChampsArticle({ saisie, erreurs, onChange, disabled, autoFocus }: ChampsArticleProps) {
  const handleChange = <Champ extends keyof SaisieArticle>(champ: Champ, valeur: SaisieArticle[Champ]) =>
    onChange({ ...saisie, [champ]: valeur });

  return (
    <div className="champs-article">
      <div className="champs-article__rangee">
        <Input
          label="Référence"
          value={saisie.reference}
          onChange={(valeur) => handleChange("reference", valeur)}
          error={erreurs.reference}
          disabled={disabled}
          autoFocus={autoFocus}
        />
        <NumberInput
          label="Prix (€)"
          value={saisie.price}
          onChange={(valeur) => handleChange("price", valeur)}
          error={erreurs.price}
          min={0}
          disabled={disabled}
        />
      </div>
      <Input
        label="Nom"
        value={saisie.name}
        onChange={(valeur) => handleChange("name", valeur)}
        error={erreurs.name}
        disabled={disabled}
      />
      <Textarea
        label="Commentaire"
        value={saisie.comment}
        onChange={(valeur) => handleChange("comment", valeur)}
        rows={3}
        maxLength={COMMENTAIRE_MAX}
        disabled={disabled}
      />
      <Toggle
        checked={saisie.is_active}
        onChange={(valeur) => handleChange("is_active", valeur)}
        label="Article actif"
        disabled={disabled}
      />
    </div>
  );
}
