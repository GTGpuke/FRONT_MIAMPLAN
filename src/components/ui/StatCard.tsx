import { useState } from "react";
import type { ReactNode } from "react";
import Tooltip from "./Tooltip";
import { InfoIcon } from "./icons";
import "../../styles/components/statCard.scss";

/* Carte d'indicateur : un libellé discret, un grand chiffre, une précision à côté, et sous le
 * tout une jauge ou une frise.
 *
 * ⚠ CE N'EST PAS UN SÉLECTEUR. La carte ne fait que montrer : elle ne se clique pas et ne choisit
 * rien pour un autre composant.
 *
 * ⚠ ELLE N'INVENTE RIEN. Chaque part de la jauge est une valeur reçue du serveur : la carte ne
 * calcule rien, et ne doit pas se mettre à le faire. Ce qu'on lui donne est ce qu'elle affiche.
 */

/* Une part de la jauge, en trois teintes : le vert de validation pour ce qui est acquis,
   l'ambre pour ce qui attend, le rouge de refus pour ce qui ne va pas. */
export interface StatCardSegment {
  /** Ce que cette part compte. */
  value: number;
  tone: "success" | "warning" | "danger";
  /** Nommé pour la synthèse lue par les technologies d'assistance : « 873 à valider ». */
  label: string;
}

interface StatCardProps {
  label: string;
  /** Le chiffre principal, DÉJÀ FORMATÉ par l'appelant (ou son animation de chargement). */
  value: ReactNode;
  /** Précision courte à droite du chiffre : « / 1 834 », « +8,4 % ». */
  annotation?: ReactNode;
  /** Teinte de la précision. Par défaut, celle du texte secondaire. */
  annotationTone?: "neutral" | "success" | "warning";
  /** Parts de la jauge. Ce qui reste jusqu'à `total` est laissé en creux. */
  segments?: StatCardSegment[];
  /** Référence de la jauge. Sans elle, ou à zéro, aucune jauge n'est rendue. */
  total?: number;
  /* Frise de périodes, UN BLOC PAR ENTRÉE, À LA PLACE de la jauge. Chaque bloc prend la même
     largeur et monte selon sa valeur rapportée à la plus forte de la série : la forme de la
     courbe se lit d'un coup d'oeil, sans axe ni légende. Exclusive de `segments`. Vide, pendant
     le chargement, elle garde sa place : sans cela, toute la rangée grandirait à l'arrivée des
     chiffres. */
  sparkline?: { label: string; value: number }[];
  /** Explication du libellé, dans une infobulle. */
  tooltip?: string;
}

export default function StatCard({
  label,
  value,
  annotation,
  annotationTone = "neutral",
  segments,
  total,
  sparkline,
  tooltip,
}: StatCardProps) {
  /* La jauge ne se dessine qu'avec une référence exploitable : à zéro, toutes les parts
     vaudraient l'infini et la barre serait un mensonge.
     La référence est retenue dans une constante étroite plutôt que relue sous le rendu : c'est
     elle qui garantit au typage qu'aucune division ne se fait sur `undefined`. */
  const reference = total && total > 0 ? total : null;
  const parts = reference === null ? [] : (segments ?? []);
  const resume = parts.map((p) => `${p.value.toLocaleString("fr-FR")} ${p.label}`).join(", ");

  const maxFrise = Math.max(0, ...(sparkline ?? []).map((p) => p.value));
  /* Période dont on lit le chiffre sous la frise. Rien de choisi au départ : la frise montre une
     forme, et c'est le clic qui demande un nombre. */
  const [choisie, setChoisie] = useState<number | null>(null);
  const periode = choisie !== null ? (sparkline ?? [])[choisie] : undefined;

  return (
    <div className="stat-card">
      <span className="stat-card__label">
        {label}
        {tooltip ? (
          <Tooltip content={tooltip} position="top">
            <span className="tooltip-icon">
              <InfoIcon />
            </span>
          </Tooltip>
        ) : null}
      </span>

      <span className="stat-card__figure">
        <span className="stat-card__value">{value}</span>
        {annotation ? (
          <span className={`stat-card__annotation stat-card__annotation--${annotationTone}`}>
            {annotation}
          </span>
        ) : null}
      </span>

      {sparkline ? (
        /* ⚠ LA HAUTEUR EST RELATIVE À LA SÉRIE, pas à une échelle absolue. Un mois à 900
           touche le haut quand les autres sont à 200, et reste bas quand le voisin est à 5 000 :
           c'est la FORME qu'on montre, pas une mesure. La feuille garde une hauteur minimale,
           sinon « zéro » et « barre manquante » se ressembleraient.

           ⚠ UNE BARRE EST UN BOUTON, et non une image résumée d'une phrase. La forme se
           regarde, le chiffre se demande : un clic écrit le nombre du mois juste en dessous.
           Chaque bouton porte son propre libellé chiffré, ce qui rend la série lisible au
           lecteur d'écran période par période, comme le ferait un résumé, mais sans obliger à
           tout entendre pour atteindre un seul mois. */
        <span className="stat-card__frise">
          {sparkline.map((p, rang) => {
            const estChoisie = choisie === rang;
            return (
              <button
                key={p.label}
                type="button"
                className={[
                  "stat-card__bloc",
                  // Le dernier bloc est le mois EN COURS : incomplet par nature, donc distingué.
                  rang === sparkline.length - 1 ? "stat-card__bloc--courant" : "",
                  estChoisie ? "stat-card__bloc--choisi" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                style={{ height: maxFrise > 0 ? `${(p.value / maxFrise) * 100}%` : 0 }}
                aria-pressed={estChoisie}
                aria-label={`${p.label} : ${p.value.toLocaleString("fr-FR")}`}
                // Recliquer la même barre repose la légende : on sort sans viser ailleurs.
                onClick={() => setChoisie(estChoisie ? null : rang)}
              />
            );
          })}
        </span>
      ) : reference !== null && parts.length > 0 ? (
        /* Une image résumée et non une liste de barres : ce qui compte pour qui n'y voit pas,
           c'est la synthèse chiffrée, pas chaque part annoncée une à une. */
        <span className="stat-card__gauge" role="img" aria-label={resume}>
          {parts.map((p) => (
            <span
              key={p.label}
              className={`stat-card__part stat-card__part--${p.tone}`}
              style={{ width: `${Math.min(100, (p.value / reference) * 100)}%` }}
            />
          ))}
        </span>
      ) : null}

      {/* SOUS LA FRISE, UNE LIGNE RÉSERVÉE au chiffre de la barre cliquée, vide au repos. Sa
          hauteur est tenue même vide : sinon le premier clic ferait grandir la carte, et toute
          la rangée des quatre indicateurs avec elle. */}
      {sparkline ? (
        <span className="stat-card__legende">
          {periode ? `${periode.label} : ${periode.value.toLocaleString("fr-FR")}` : null}
        </span>
      ) : null}
    </div>
  );
}
