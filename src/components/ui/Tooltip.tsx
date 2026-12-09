import { useState, useRef, useCallback, useEffect, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import type { ReactNode } from "react";
import "../../styles/components/tooltip.scss";

type TooltipPosition = "top" | "bottom" | "left" | "right";

interface TooltipProps {
  /* Un texte dans le cas courant. Un contenu composé reste possible quand le détail se lit mieux
     en tableau qu'en phrase (une répartition par état, avec la teinte de chacun). */
  content: ReactNode;
  children: ReactNode;
  position?: TooltipPosition;
  maxWidth?: number;
  /* false : trigger NON focalisable (survol seulement) — indispensable quand l'infobulle vit à
     l'intérieur d'un élément interactif (ex. bouton de tri d'en-tête de tableau) : un élément
     focalisable imbriqué dans un bouton est invalide. */
  focusable?: boolean;
}

const GAP = 10;

// Marge minimale entre la bulle et le bord de la fenêtre, la même que celle du menu d'actions.
const MARGE_BORD = 8;

// Marge minimale entre la flèche et le bord de la bulle, pour qu'elle reste dessous.
const MARGE_FLECHE = 10;

// Le temps laissé au pointeur pour aller du déclencheur à la bulle, en millisecondes.
const DELAI_FERMETURE = 150;

/* Ce dont la bulle a dû bouger pour rentrer dans la fenêtre, et où sa flèche se pose en
   conséquence, en pixels depuis le bord gauche de la bulle. Nul dans le cas courant. */
interface Recentrage {
  decalage: number;
  fleche: number;
}

/* ⚠ LA LARGEUR VIENT DU CONTENU pour les orientations CENTRÉES. Une bulle posée en
   « position: fixed » avec un « left » n'a pour largeur disponible que « fenêtre moins left ».
   Or « top » et « bottom » posent ce left au CENTRE du déclencheur : près du bord droit, la
   moitié de la bulle n'a donc nulle part où aller, et elle ne déborde même pas, elle est
   ÉCRASÉE. Mesuré dans Chrome sur la dernière colonne d'un tableau : 38 px de large au lieu de
   244, soit deux ou trois lettres par ligne. Le « transform » qui la recentre n'y change rien,
   il s'applique après la mise en page.
   « max-content » la libère de cette contrainte ; « maxWidth » continue de la borner, et le
   recentrage plus bas la ramène dans la fenêtre. Sans effet loin des bords, où la place
   disponible dépasse de toute façon la largeur du texte.

   ⚠ PAS pour « left » ni « right », et ce n'est pas un oubli : ces deux-là posent la bulle CONTRE
   un côté du déclencheur, si bien que la place restante de ce côté EST la contrainte à respecter.
   Les libérer les ferait sortir de la fenêtre au lieu de se tasser, et le recentrage ne les
   rattrape pas non plus, puisque les décaler les détacherait de ce qu'elles désignent. */
function computeStyle(
  rect: DOMRect,
  position: TooltipPosition,
  maxWidth: number
): React.CSSProperties {
  switch (position) {
    case "top":
      return {
        position: "fixed",
        width: "max-content",
        left: rect.left + rect.width / 2,
        top: rect.top - GAP,
        transform: "translateX(-50%) translateY(-100%)",
        maxWidth,
      };
    case "bottom":
      return {
        position: "fixed",
        width: "max-content",
        left: rect.left + rect.width / 2,
        top: rect.bottom + GAP,
        transform: "translateX(-50%)",
        maxWidth,
      };
    case "left":
      return {
        position: "fixed",
        left: rect.left - GAP,
        top: rect.top + rect.height / 2,
        transform: "translateY(-50%) translateX(-100%)",
        maxWidth,
      };
    case "right":
      return {
        position: "fixed",
        left: rect.right + GAP,
        top: rect.top + rect.height / 2,
        transform: "translateY(-50%)",
        maxWidth,
      };
  }
}

function Tooltip({
  content,
  children,
  position = "top",
  maxWidth = 220,
  focusable = true,
}: TooltipProps) {
  const [visible, setVisible] = useState(false);
  const [style, setStyle] = useState<React.CSSProperties>({});
  const [recentrage, setRecentrage] = useState<Recentrage | null>(null);
  // La bulle « top » passée sous son déclencheur, faute de place au-dessus (voir plus bas).
  const [dessous, setDessous] = useState(false);
  const triggerRef = useRef<HTMLSpanElement>(null);
  const bulleRef = useRef<HTMLDivElement>(null);

  const show = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setStyle(computeStyle(rect, position, maxWidth));
    setVisible(true);
  }, [position, maxWidth]);

  const hide = useCallback(() => {
    setVisible(false);
    // Le recentrage appartient à l'affichage qui s'achève : le garder fausserait le suivant.
    setRecentrage(null);
    setDessous(false);
  }, []);

  /* LA BULLE RESTE AU SURVOL (WCAG 1.4.13) : le pointeur qui quitte le déclencheur pour la lire
     traverse un vide. La fermeture attend donc un instant, et s'annule si le pointeur entre dans
     la bulle ou revient sur le déclencheur. */
  const fermeture = useRef<ReturnType<typeof setTimeout> | null>(null);
  const annulerFermeture = useCallback(() => {
    if (fermeture.current) clearTimeout(fermeture.current);
    fermeture.current = null;
  }, []);
  const fermerBientot = useCallback(() => {
    annulerFermeture();
    fermeture.current = setTimeout(hide, DELAI_FERMETURE);
  }, [annulerFermeture, hide]);
  const handleMouseEnter = useCallback(() => {
    annulerFermeture();
    show();
  }, [annulerFermeture, show]);
  useEffect(() => annulerFermeture, [annulerFermeture]);

  /* Échap ferme la bulle (WCAG 1.4.13), et SEULEMENT elle : l'événement s'arrête avant d'atteindre
     la fenêtre qui la contient (Modal écoute Échap sur window). */
  useEffect(() => {
    if (!visible) return;
    const fermerParEchap = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      annulerFermeture();
      hide();
    };
    document.addEventListener("keydown", fermerParEchap, true);
    return () => document.removeEventListener("keydown", fermerParEchap, true);
  }, [visible, annulerFermeture, hide]);

  /* ⚠ LA BULLE EST RAMENÉE DANS LA FENÊTRE, en seconde passe. Elle est centrée sur son
     déclencheur sans autre calcul : une fois sa largeur libérée juste au-dessus, elle sort donc
     par le bord dès que celui-ci en est proche. Mesuré dans Chrome sur un déclencheur à 44 px du
     bord : de 13 à 84 px dehors selon le texte. Les deux corrections vont ensemble, et l'une
     sans l'autre ne donnerait rien de bon.

     La largeur de la bulle dépend de son texte : rien ne permet de la connaître avant de l'avoir
     rendue, d'où cette mesure faite APRÈS le rendu mais AVANT la peinture, seule façon que le
     recentrage ne se voie pas. Sans objet pour « left » et « right », qui ne centrent pas la
     bulle sur son déclencheur et n'ont donc rien à corriger horizontalement. */
  useLayoutEffect(() => {
    if (!visible || (position !== "top" && position !== "bottom")) return;
    const bulle = bulleRef.current?.getBoundingClientRect();
    if (!bulle) return;
    /* ⚠ UNE BULLE QUI SORTIRAIT PAR LE HAUT PASSE SOUS SON DÉCLENCHEUR. Un texte long fait
       jusqu'à huit lignes : au survol d'une ligne en haut de l'écran, la bulle posée au-dessus
       serait coupée par le bord de la fenêtre. Elle se pose alors dessous, et ce même effet
       repart de sa nouvelle place pour la ramener horizontalement. */
    if (position === "top" && !dessous && bulle.top < MARGE_BORD && triggerRef.current) {
      setStyle(computeStyle(triggerRef.current.getBoundingClientRect(), "bottom", maxWidth));
      setDessous(true);
      return;
    }
    const sortieDroite = bulle.right - (window.innerWidth - MARGE_BORD);
    const sortieGauche = MARGE_BORD - bulle.left;
    const correction = sortieDroite > 0 ? -sortieDroite : sortieGauche > 0 ? sortieGauche : 0;
    if (correction === 0) return;

    setRecentrage((actuel) => {
      /* Le décalage déjà appliqué est COMPRIS dans la mesure : on le corrige, on ne le remplace
         pas. C'est aussi ce qui fait converger en une seule passe, sans boucle de rendu. */
      const decalage = (actuel?.decalage ?? 0) + correction;
      /* La flèche revient d'autant à l'intérieur de la bulle, sinon elle ne désignerait plus le
         déclencheur ; bornée pour ne jamais sortir de la bulle, où elle ne montrerait rien. */
      const fleche = Math.min(
        Math.max(MARGE_FLECHE, bulle.width / 2 - decalage),
        bulle.width - MARGE_FLECHE
      );
      return { decalage, fleche };
    });
  }, [visible, position, dessous, maxWidth]);

  /* Rien n'est touché tant que la bulle rentre : le cas courant rend le style déjà calculé, tel
     quel, et la flèche garde le « left: 50% » de la feuille de style. Le décalage s'ajoute au
     « left » déjà calculé, en pixels : le « translateX(-50%) » qui centre la bulle reste le même,
     et il n'y a aucun calc() à faire porter au moteur. */
  const styleFinal =
    recentrage === null
      ? style
      : { ...style, left: (style.left as number) + recentrage.decalage };

  return (
    <>
      <span
        ref={triggerRef}
        className="tooltip-trigger"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={fermerBientot}
        onFocus={show}
        onBlur={hide}
        tabIndex={focusable ? 0 : undefined}
      >
        {children}
      </span>
      {visible &&
        createPortal(
          <div
            ref={bulleRef}
            className={`tooltip tooltip--${dessous ? "bottom" : position}`}
            style={styleFinal}
            role="tooltip"
            onMouseEnter={annulerFermeture}
            onMouseLeave={fermerBientot}
          >
            {content}
            <span
              className="tooltip__arrow"
              style={recentrage === null ? undefined : { left: recentrage.fleche }}
            />
          </div>,
          document.body
        )}
    </>
  );
}

export default Tooltip;
