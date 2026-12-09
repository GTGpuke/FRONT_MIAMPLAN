import type { ReactNode } from "react";
import { CheckIcon, ClockIcon, XIcon } from "./icons";
import "../../styles/components/badge.scss";

type BadgeVariant = "default" | "success" | "warning" | "danger";

interface BadgeProps {
  /* Du texte, le plus souvent. Un libellé composé sert quand une partie doit pouvoir s'effacer
     selon la place (« En attente de validation » → « En attente »). */
  label: ReactNode;
  variant?: BadgeVariant;
  // ReactNode pour remplacer l'icône de la variante, null pour n'en afficher aucune.
  icon?: ReactNode | null;
  // Le nom d'une pastille sans texte : sans lui, elle ne dirait rien au lecteur d'écran.
  ariaLabel?: string;
}

function HourglassIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 22h14" />
      <path d="M5 2h14" />
      <path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22" />
      <path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2" />
    </svg>
  );
}

const defaultIcons: Record<BadgeVariant, ReactNode> = {
  default: <ClockIcon />,
  warning: <HourglassIcon />,
  success: <CheckIcon />,
  danger: <XIcon />,
};

function Badge({ label, variant = "default", icon, ariaLabel }: BadgeProps) {
  /* icon={null} demande explicitement AUCUNE icône : une pastille qui ne porte pas un statut
     (un code de catégorie, par exemple) n'a rien à faire d'une horloge. Ne rien passer garde
     l'icône par défaut de la variante. */
  const resolvedIcon = icon === undefined ? defaultIcons[variant] : icon;

  return (
    <span
      className={`badge badge--${variant}`}
      role={ariaLabel ? "img" : undefined}
      aria-label={ariaLabel}
    >
      <span className="badge__icon">{resolvedIcon}</span>
      {/* Pastille sans texte (label vide) : pas de span vide qui déséquilibrerait le padding (gap). */}
      {label && <span className="badge__label">{label}</span>}
    </span>
  );
}

export default Badge;
export type { BadgeVariant };
