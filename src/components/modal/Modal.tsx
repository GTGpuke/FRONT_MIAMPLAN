import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ReactNode } from "react";

import "../../styles/components/modal.scss";

/* Compteur global — tant qu'au moins une modale est ouverte : scroll d'arrière-plan verrouillé
   et #root rendu INERTE (ni clic, ni tabulation, ni lecture d'écran derrière le voile). Les
   modales vivent dans un portail sur document.body, hors de #root, et restent donc pleinement
   utilisables — les toasts aussi, portés eux aussi sur document.body. */
let openCount = 0;
function lockScroll() {
  if (++openCount === 1) {
    document.body.style.overflow = "hidden";
    document.getElementById("root")?.setAttribute("inert", "");
  }
}
function unlockScroll() {
  if (--openCount === 0) {
    document.body.style.overflow = "";
    document.getElementById("root")?.removeAttribute("inert");
  }
}

/* Pile des modales ouvertes : Échap ne ferme que celle du DESSUS. Sans elle, chaque modale
   écouterait la touche et une confirmation posée par-dessus une autre fenêtre fermerait toute
   la pile d'un coup. */
const pileModales: symbol[] = [];

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
  closeOnBackdropClick?: boolean;
  // Fermeture par Échap. Par défaut, SUIT closeOnBackdropClick : une fenêtre qui refuse le
  // clic sur le fond (traitement en cours…) refuse aussi Échap, sans rien câbler de plus.
  closeOnEscape?: boolean;
  className?: string;
}

export function Modal({ isOpen, onClose, title, children, footer, size, closeOnBackdropClick = true, closeOnEscape, className }: ModalProps) {
  const [visible, setVisible] = useState(isOpen);
  const [leaving, setLeaving] = useState(false);
  const prevOpenRef = useRef(isOpen);
  const conteneurRef = useRef<HTMLDivElement>(null);
  // Jeton d'identité de cette modale dans la pile des modales ouvertes.
  const jetonRef = useRef(Symbol("modale"));
  // Élément qui portait le focus à l'ouverture : il le retrouve à la fermeture.
  const focusOrigineRef = useRef<HTMLElement | null>(null);
  // Identifiant unique du titre : deux modales superposées gardent chacune le leur.
  const titleId = useId();
  const escapeFerme = closeOnEscape ?? closeOnBackdropClick;

  /* Gestion de l'animation d'ouverture et de fermeture. */
  useEffect(() => {
    const wasOpen = prevOpenRef.current;
    prevOpenRef.current = isOpen;

    if (isOpen && !wasOpen) {
      const t = setTimeout(() => {
        setLeaving(false);
        setVisible(true);
      }, 0);
      return () => clearTimeout(t);
    }
    if (!isOpen && wasOpen) {
      const t1 = setTimeout(() => setLeaving(true), 0);
      const t2 = setTimeout(() => {
        setVisible(false);
        setLeaving(false);
      }, 200);
      return () => { clearTimeout(t1); clearTimeout(t2); };
    }
  }, [isOpen]);

  /* Cycle d'une ouverture : scroll verrouillé + arrière-plan inerte + entrée dans la pile,
     et le FOCUS entre dans la modale (Échap et la tabulation fonctionnent sans premier clic,
     les lecteurs d'écran annoncent le dialogue) puis revient à son origine à la fermeture. */
  useEffect(() => {
    if (!visible) return;
    // Mémorisé AVANT lockScroll : poser inert sur #root fait perdre son focus à l'élément
    // d'origine (blur forcé par le navigateur), il serait trop tard pour le retenir.
    focusOrigineRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    lockScroll();
    const jeton = jetonRef.current;
    pileModales.push(jeton);
    // Le conteneur ne prend le focus que si personne ne l'a déjà DANS la modale : un contenu
    // à autoFocus (champ de confirmation d'une suppression…) garde le sien.
    const conteneur = conteneurRef.current;
    if (conteneur && !conteneur.contains(document.activeElement)) {
      conteneur.focus({ preventScroll: true });
    }
    return () => {
      unlockScroll();
      const position = pileModales.indexOf(jeton);
      if (position !== -1) pileModales.splice(position, 1);
      // Rend le focus au déclencheur, s'il est toujours affiché.
      const origine = focusOrigineRef.current;
      if (origine?.isConnected) origine.focus({ preventScroll: true });
    };
  }, [visible]);

  /* Fermeture au clavier : seule la modale au SOMMET de la pile réagit à Échap. */
  useEffect(() => {
    if (!visible || !escapeFerme) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (pileModales[pileModales.length - 1] !== jetonRef.current) return;
      onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [visible, escapeFerme, onClose]);

  if (!visible) return null;

  return createPortal(
    <div
      className={`modal-backdrop ${leaving ? "modal-backdrop--leaving" : ""}`}
      onClick={closeOnBackdropClick ? onClose : undefined}
    >
      <div
        className={[
          "modal-container",
          leaving ? "modal-container--leaving" : "",
          size === "md" ? "modal-container--medium" : size === "lg" ? "modal-container--wide" : "",
          className ?? "",
        ].filter(Boolean).join(" ")}
        ref={conteneurRef}
        // Cible du focus initial (jamais atteignable à la tabulation).
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          {title && (
            <h2 id={titleId} className="modal-title">
              {title}
            </h2>
          )}
          <button
            type="button"
            className="modal-close-button"
            onClick={onClose}
            aria-label="Fermer la fenêtre"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-actions">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}
