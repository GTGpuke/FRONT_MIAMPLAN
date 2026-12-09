import type { ReactNode } from "react";
import "../../styles/components/button.scss";

function SpinnerIcon() {
  return (
    <svg className="btn__spinner" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="32" strokeDashoffset="12" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg className="btn__check" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

interface ButtonProps {
  title: string;
  icon?: ReactNode;
  iconPosition?: "left" | "right";
  // Affiche uniquement l'icône ; `title` sert alors d'aria-label et d'infobulle.
  iconOnly?: boolean;
  isLoading?: boolean;
  isSuccess?: boolean;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  /* « ghost » : discret au repos (ni fond ni bordure visibles), franc au survol. Pour les
     boutons qui accompagnent une ligne de tableau sans se mettre devant elle.
     « accent » : plein, en potiron ; celui de l'écran « Service indisponible ».
     « cta » : plein, en tomate ; l'appel à l'action de la barre du haut (« + Recette »). */
  variant?: "primary" | "secondary" | "text" | "danger" | "ghost" | "accent" | "cta";
  size?: "sm" | "md" | "lg";
  className?: string;
  type?: "button" | "submit" | "reset";
  // Libellé pour les lecteurs d'écran, quand le titre visible se répète d'une ligne à l'autre :
  // « Fiche » sur quinze lignes ne distingue rien, « Voir la fiche de X » si.
  ariaLabel?: string;
}

function Button({
  title,
  icon,
  iconPosition = "left",
  iconOnly = false,
  isLoading = false,
  isSuccess = false,
  onClick,
  disabled = false,
  variant = "primary",
  size = "md",
  className = "",
  type,
  ariaLabel,
}: ButtonProps) {
  const isDisabled = disabled || isLoading || isSuccess;

  const classes = [
    "btn",
    `btn--${variant}`,
    `btn--${size}`,
    isSuccess ? "btn--success" : "",
    iconOnly ? "btn--icon-only" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const resolvedIcon = isLoading
    ? <SpinnerIcon />
    : isSuccess
      ? <CheckIcon />
      : icon;

  return (
    <button
      className={classes}
      onClick={onClick}
      disabled={isDisabled}
      type={type ?? "button"}
      aria-label={ariaLabel ?? (iconOnly ? title : undefined)}
      title={iconOnly ? title : undefined}
    >
      {iconOnly ? (
        <span className="btn__icon">{resolvedIcon}</span>
      ) : (
        <>
          {resolvedIcon && iconPosition === "left" && (
            <span className="btn__icon">{resolvedIcon}</span>
          )}
          <span className="btn__label">{title}</span>
          {resolvedIcon && iconPosition === "right" && (
            <span className="btn__icon">{resolvedIcon}</span>
          )}
        </>
      )}
    </button>
  );
}

export default Button;
