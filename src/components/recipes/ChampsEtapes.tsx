import { cleDErreur, deplacer, ETAPE_MAX, etapeVide, MINUTES_MAX } from "../../lib/recipe";
import type { ErreursRecette, SaisieEtape } from "../../lib/recipe";
import ActionMenu from "../ui/ActionMenu";
import Button from "../ui/Button";
import { ChevronDownIcon, ChevronUpIcon, PlusIcon, TrashIcon } from "../ui/icons";
import NumberInput from "../ui/NumberInput";
import Textarea from "../ui/Textarea";
import "../../styles/components/formulaireRecette.scss";

/* LES ÉTAPES D'UNE RECETTE EN SAISIE : leur texte, et un minuteur pour celles qui attendent un
   temps précis. Le composant ne tient aucun état : il affiche les étapes qu'on lui donne et remonte
   la liste entière à chaque geste. */

interface ChampsEtapesProps {
  steps: SaisieEtape[];
  erreurs: ErreursRecette;
  onChange: (steps: SaisieEtape[]) => void;
  disabled: boolean;
}

export function ChampsEtapes({ steps, erreurs, onChange, disabled }: ChampsEtapesProps) {
  const handleEtapeChange = (index: number, etape: SaisieEtape) =>
    onChange(steps.map((autre, i) => (i === index ? etape : autre)));

  const handleDeplacer = (index: number, sens: -1 | 1) => onChange(deplacer(steps, index, sens));

  const handleRetirer = (index: number) => onChange(steps.filter((_, i) => i !== index));

  return (
    <div className="formulaire-recette__lignes">
      {steps.length === 0 && <p className="formulaire-recette__aide">Aucune étape pour l'instant.</p>}
      {steps.map((etape, index) => (
        <div
          key={etape.cle}
          className="formulaire-recette__ligne"
          role="group"
          aria-labelledby={`etape-${etape.cle}`}
        >
          <div className="formulaire-recette__tete-ligne">
            <h3 id={`etape-${etape.cle}`} className="formulaire-recette__nom-ligne">
              Étape {index + 1}
            </h3>
            <ActionMenu
              label={`Actions sur l'étape ${index + 1}`}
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
                  disabled: disabled || index === steps.length - 1,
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
          {/* Un identifiant propre à l'étape : tiré du seul libellé, il serait le même d'une étape à
              l'autre, et le libellé de la deuxième désignerait le champ de la première. */}
          <Textarea
            id={`etape-${etape.cle}-texte`}
            label="Ce qu'il faut faire"
            value={etape.text}
            onChange={(text) => handleEtapeChange(index, { ...etape, text })}
            error={erreurs[cleDErreur("text", etape.cle)]}
            rows={3}
            maxLength={ETAPE_MAX}
            disabled={disabled}
          />
          <div className="formulaire-recette__minuteur">
            <NumberInput
              id={`etape-${etape.cle}-minuteur`}
              label="Minuteur en minutes (facultatif)"
              value={etape.timer_minutes}
              onChange={(timer_minutes) => handleEtapeChange(index, { ...etape, timer_minutes })}
              error={erreurs[cleDErreur("timer_minutes", etape.cle)]}
              min={1}
              max={MINUTES_MAX}
              step={1}
              disabled={disabled}
            />
          </div>
        </div>
      ))}
      {erreurs.steps && (
        <p className="formulaire-recette__erreur" role="alert">
          {erreurs.steps}
        </p>
      )}
      <div className="formulaire-recette__ajout">
        <Button
          title="Ajouter une étape"
          icon={<PlusIcon />}
          variant="secondary"
          onClick={() => onChange([...steps, etapeVide()])}
          disabled={disabled}
        />
      </div>
    </div>
  );
}
