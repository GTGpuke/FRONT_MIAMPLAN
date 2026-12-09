import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { createPortal } from "react-dom";
import "../../styles/components/actionMenu.scss";

export interface ActionMenuItem {
  key: string;
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  disabled?: boolean;
  /* Style « destructif » (rouge) — ex. Supprimer. */
  danger?: boolean;
  /* Teinte de l'ICÔNE SEULE, pour distinguer d'un coup d'oeil la nature des entrées d'un menu
     qui en compte plusieurs.

     ⚠ LE VOCABULAIRE EST CELUI DES PASTILLES (`Badge`), au mot et à la couleur près : succès,
     attention, danger. Inventer des teintes propres au menu aurait fait dire à un vert d'ici
     autre chose qu'à un vert d'ailleurs. « accent » complète le trio avec le vert d'eau de la
     maison, pour une action ordinaire qu'on veut marquer sans rien signaler.

     ⚠ NE TOUCHE NI AU LIBELLÉ NI AU SURVOL, et c'est tout l'intérêt par rapport à `danger` : le
     texte garde sa couleur de lecture et le fond reste celui de tout le menu. Une entrée dont le
     libellé change de couleur se lit comme un avertissement ; on veut seulement un repère.
     `danger`, lui, colore la ligne entière et reste réservé aux actions vraiment destructrices. */
  iconTone?: "accent" | "success" | "warning" | "danger";
  /* Trait de séparation au-dessus de cette entrée. */
  separatorBefore?: boolean;
}

interface ActionMenuProps {
  items: ActionMenuItem[];
  /* Libellé accessible du déclencheur « ⋮ », ou de celui que donne `trigger`. Avec
     `triggerLabel`, c'est le texte visible qui nomme le bouton : un nom différent de ce qu'on
     lit gênerait la commande vocale (WCAG 2.5.3). */
  label?: string;
  /* Déclencheur AVEC libellé visible (bouton compact texte + chevron) au lieu du « ⋮ » —
     pour un menu d'actions hors tableau (ex. actions groupées de la barre d'outils). */
  triggerLabel?: string;
  /* Déclencheur au contenu libre à la place du « ⋮ » : l'avatar du compte, dans la barre de
     navigation. Ce contenu est décoratif, `label` nomme le bouton. */
  trigger?: ReactNode;
}

function KebabIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="12" cy="5" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="12" cy="19" r="2" />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

// Les flèches ne s'arrêtent que sur les entrées qu'on peut choisir : une entrée désactivée se
// saute.
function entreesActives(menu: HTMLElement) {
  return Array.from(menu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)'));
}

/**
 * Menu d'actions « ⋮ » (kebab) réutilisable. Le menu est rendu dans un portal en position fixe,
 * calculée à partir du déclencheur : il n'est donc jamais rogné par le conteneur scrollable
 * d'un tableau. Se ferme au clic extérieur et à tout scroll/redimensionnement. Le déclencheur
 * stoppe la propagation pour cohabiter avec une ligne cliquable (data-table__row--clickable).
 *
 * Au clavier, le patron « menu button » : le focus entre dans le menu à l'ouverture (Flèche
 * bas l'ouvre aussi), les flèches, Début et Fin le déplacent, Échap et Tab referment en le
 * rendant au déclencheur, comme le choix d'une entrée.
 */
export default function ActionMenu({ items, label = "Actions", triggerLabel, trigger }: ActionMenuProps) {
  const [open, setOpen] = useState(false);
  const [style, setStyle] = useState<CSSProperties | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  // Le menu se nomme par son déclencheur.
  const triggerId = useId();
  // Le menu n'est rendu qu'une fois sa position calculée : c'est alors seulement qu'il peut
  // recevoir le focus.
  const menuVisible = open && style !== null;

  const place = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const estHeight = items.length * 38 + 8;
    // Ouvre vers le haut si le bas de fenêtre est trop proche et qu'il y a la place au-dessus.
    const openUp = rect.bottom + estHeight > window.innerHeight && rect.top > estHeight;
    setStyle({
      position: "fixed",
      right: Math.max(8, window.innerWidth - rect.right),
      ...(openUp
        ? { bottom: window.innerHeight - rect.top + 6 }
        : { top: rect.bottom + 6 }),
    });
  }, [items.length]);

  useLayoutEffect(() => {
    if (open) place();
  }, [open, place]);

  /* Le menu vit en fin de body, loin du déclencheur dans l'ordre de tabulation : sans ce focus
     posé à l'ouverture, Tab depuis le déclencheur n'y entrerait jamais. */
  useEffect(() => {
    if (menuVisible) entreesActives(menuRef.current as HTMLDivElement)[0]?.focus();
  }, [menuVisible]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (
        !menuRef.current?.contains(e.target as Node) &&
        !triggerRef.current?.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    /* Fermé par un défilement ou un redimensionnement, le menu rend le focus au déclencheur s'il
       le tenait : sans cela, il tomberait sur la page. */
    const close = () => {
      if (menuRef.current?.contains(document.activeElement)) triggerRef.current?.focus();
      setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("resize", close);
    // capture:true → se ferme dès qu'un conteneur interne scrolle (menu jamais mal positionné).
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [open]);

  const fermerVersDeclencheur = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleTriggerClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setOpen((o) => !o);
  };

  // Le focus revient au déclencheur AVANT l'action : une action qui ouvre une fenêtre peut
  // ainsi le prendre ensuite.
  const handleSelect = (e: React.MouseEvent, item: ActionMenuItem) => {
    e.stopPropagation();
    fermerVersDeclencheur();
    item.onSelect();
  };

  /* Posé sur l'enveloppe : les événements du menu, rendu en portail, remontent par l'arbre React
     jusqu'ici, et le déclencheur comme le menu passent donc par ce seul gestionnaire. */
  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Le menu vit dans des lignes de tableau qui s'ouvrent à Entrée : la touche reste au menu.
    if (e.key === "Enter" || e.key === " ") {
      e.stopPropagation();
      return;
    }
    if (!open) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (e.key === "Escape") {
      /* Échap referme le MENU, et seulement lui : sans l'arrêt de la propagation, la fenêtre qui
         le contient, et qui écoute Échap sur window (Modal), se fermerait avec lui. Menu fermé,
         Échap continue son chemin et ferme la fenêtre. */
      e.stopPropagation();
      fermerVersDeclencheur();
      return;
    }
    // Sans preventDefault : la tabulation repart du déclencheur, là où le menu a été ouvert.
    if (e.key === "Tab") {
      fermerVersDeclencheur();
      return;
    }
    const entrees = entreesActives(menuRef.current as HTMLDivElement);
    // Toutes les entrées peuvent être désactivées (aucune action possible sur la ligne) : rien
    // où aller.
    if (entrees.length === 0) return;
    const rang = entrees.indexOf(document.activeElement as HTMLButtonElement);
    const dernier = entrees.length - 1;
    let cible: number;
    switch (e.key) {
      case "ArrowDown":
        cible = rang === dernier ? 0 : rang + 1;
        break;
      case "ArrowUp":
        cible = rang <= 0 ? dernier : rang - 1;
        break;
      case "Home":
        cible = 0;
        break;
      case "End":
        cible = dernier;
        break;
      default:
        return;
    }
    e.preventDefault();
    entrees[cible].focus();
  };

  return (
    <div className="action-menu" onClick={(e) => e.stopPropagation()} onKeyDown={handleKeyDown}>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        className={`action-menu__trigger${triggerLabel ? " action-menu__trigger--labeled" : ""}${trigger ? " action-menu__trigger--custom" : ""}${open ? " action-menu__trigger--open" : ""}`}
        aria-label={triggerLabel ? undefined : label}
        aria-haspopup="menu"
        aria-expanded={open}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={handleTriggerClick}
      >
        {triggerLabel ? (
          <>
            <span>{triggerLabel}</span>
            <ChevronDownIcon />
          </>
        ) : (
          trigger ?? <KebabIcon />
        )}
      </button>

      {open && style && createPortal(
        <div
          ref={menuRef}
          className="action-menu__menu"
          style={style}
          role="menu"
          aria-labelledby={triggerId}
          onClick={(e) => e.stopPropagation()}
        >
          {items.map((item) => (
            <div key={item.key} className="action-menu__group" role="none">
              {item.separatorBefore && <div className="action-menu__sep" role="separator" />}
              <button
                type="button"
                role="menuitem"
                tabIndex={-1}
                className={`action-menu__item${item.danger ? " action-menu__item--danger" : ""}`}
                disabled={item.disabled}
                onClick={(e) => handleSelect(e, item)}
              >
                {item.icon && (
                  <span
                    className={`action-menu__icon${item.iconTone ? ` action-menu__icon--${item.iconTone}` : ""}`}
                  >
                    {item.icon}
                  </span>
                )}
                <span className="action-menu__label">{item.label}</span>
              </button>
            </div>
          ))}
        </div>,
        document.body
      )}
    </div>
  );
}
