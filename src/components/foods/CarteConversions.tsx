import { useState } from "react";
import { dateLisible, formatGrammes, libelleConversion } from "../../lib/food";
import type { FoodConversion, FoodDetail } from "../../types/FoodType";
import ActionMenu from "../ui/ActionMenu";
import Button from "../ui/Button";
import { PencilIcon, PlusIcon, TrashIcon } from "../ui/icons";
import { ConversionModal } from "./ConversionModal";
import { SupprimerConversionModal } from "./SupprimerConversionModal";
import "../../styles/components/carteAliment.scss";

/* LES CONVERSIONS d'un aliment : le poids d'une cuillère, d'une pièce, d'une tranche. Chacune dit
   quand elle a été saisie (cahier des charges, §17.4 : « 13 g pour 1 c. à s. · valeur confirmée
   le 6 déc. »). Ajout, modification et suppression passent par leurs fenêtres ; la fiche reçoit
   la liste mise à jour d'après la réponse du serveur. Chaque ligne se lit comme un ingrédient de
   la maquette : le poids à gauche, sa date au bout des pointillés. */

interface CarteConversionsProps {
  aliment: FoodDetail;
  // Le jeton vient de la fiche, qui ne s'affiche pas sans lui.
  token: string;
  onUpdated: (aliment: FoodDetail) => void;
}

// Une fenêtre garde sa conversion en se fermant : son titre ne change pas pendant qu'elle s'efface.
interface Fenetre {
  ouverte: boolean;
  conversion: FoodConversion | null;
}

const FERMEE: Fenetre = { ouverte: false, conversion: null };

export function CarteConversions({ aliment, token, onUpdated }: CarteConversionsProps) {
  // ── Fenêtres ─────────────────────────────────────────────────────
  const [edition, setEdition] = useState<Fenetre>(FERMEE);
  const [suppression, setSuppression] = useState<Fenetre>(FERMEE);

  // ── Fenêtre d'ajout ou de modification ──
  const handleEditionClose = () => setEdition({ ...edition, ouverte: false });

  // Une conversion ajoutée va en fin de liste, comme le serveur les range ; une modifiée garde sa place.
  const handleSaved = (enregistree: FoodConversion) => {
    const existe = aliment.conversions.some((c) => c.id === enregistree.id);
    const conversions = existe
      ? aliment.conversions.map((c) => (c.id === enregistree.id ? enregistree : c))
      : [...aliment.conversions, enregistree];
    onUpdated({ ...aliment, conversions });
  };

  // ── Fenêtre de suppression ──
  const handleSuppressionClose = () => setSuppression({ ...suppression, ouverte: false });

  const handleDeleted = (conversionId: string) =>
    onUpdated({ ...aliment, conversions: aliment.conversions.filter((c) => c.id !== conversionId) });

  return (
    <section className="carte-aliment">
      <div className="carte-aliment__tete">
        <h2 className="carte-aliment__titre">Conversions</h2>
        <Button
          title="Ajouter une conversion"
          icon={<PlusIcon />}
          variant="secondary"
          size="sm"
          onClick={() => setEdition({ ouverte: true, conversion: null })}
        />
      </div>

      {aliment.conversions.length === 0 ? (
        <p className="carte-aliment__aide">
          Aucune conversion. Ajoute le poids d'une cuillère ou d'une pièce pour compter cet aliment
          autrement qu'en grammes.
        </p>
      ) : (
        <ul className="carte-aliment__conversions">
          {aliment.conversions.map((conversion) => (
            <li key={conversion.id} className="carte-aliment__conversion">
              <span className="carte-aliment__poids">
                <span className="carte-aliment__grammes">{formatGrammes(conversion.grams)}</span> pour{" "}
                {libelleConversion(conversion)}
              </span>
              <span className="carte-aliment__pointilles" aria-hidden="true" />
              <span className="carte-aliment__date">
                Valeur confirmée le {dateLisible(conversion.updated_at)}
              </span>
              <ActionMenu
                label={`Actions de la conversion ${libelleConversion(conversion)}`}
                items={[
                  {
                    key: "modifier",
                    label: "Modifier le poids",
                    icon: <PencilIcon />,
                    onSelect: () => setEdition({ ouverte: true, conversion }),
                  },
                  {
                    key: "supprimer",
                    label: "Supprimer",
                    icon: <TrashIcon />,
                    danger: true,
                    onSelect: () => setSuppression({ ouverte: true, conversion }),
                  },
                ]}
              />
            </li>
          ))}
        </ul>
      )}

      <ConversionModal
        isOpen={edition.ouverte}
        onClose={handleEditionClose}
        token={token}
        alimentId={aliment.id}
        conversion={edition.conversion}
        onSaved={handleSaved}
      />

      {suppression.conversion && (
        <SupprimerConversionModal
          isOpen={suppression.ouverte}
          onClose={handleSuppressionClose}
          token={token}
          alimentId={aliment.id}
          conversion={suppression.conversion}
          onDeleted={handleDeleted}
        />
      )}
    </section>
  );
}
