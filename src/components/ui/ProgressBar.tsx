import "../../styles/components/progressBar.scss";

/* Barre d'avancement : une part remplie sur un fond neutre.

   Un seul composant, avec son markup et son SCSS, pour que les écrans ne divergent pas.

   Par défaut la barre est DÉCORATIVE : elle accompagne un chiffre déjà écrit à côté, et un
   lecteur d'écran qui la répéterait n'apprendrait rien. Un `label` la rend au contraire lisible,
   quand elle porte l'information seule.

   ⚠ UNE BARRE D'ÉTATS AUSSI : une teinte de statut, plusieurs parts à la suite, une épaisseur
   fine sous un chiffre. Ces trois possibilités vivent ici, en options : sans elles, la barre se
   dessine comme une simple barre d'avancement. */

/* Les teintes d'une barre d'états. « fini » : une durée écoulée qui n'appelle plus rien, sans
   l'alarme d'une couleur. « success » : le vert de VALIDATION, celui des pastilles de succès,
   réservé à ce qui l'est. « successDark » et « successLight » : ce même vert, plus soutenu et
   plus clair, pour distinguer deux validations voisines (aboutie, à suivre). « primary » : le bleu
   nuit de la maison, pour une quantité ni bonne ni mauvaise. */
export type ProgressTone =
  | "accent"
  | "success"
  | "successDark"
  | "successLight"
  | "primary"
  | "warning"
  | "danger"
  | "neutral"
  | "fini";

// Une part d'une barre d'états, de 0 à 100, dans sa teinte.
export interface ProgressSegment {
  value: number;
  tone: ProgressTone;
}

interface ProgressBarProps {
  // Part remplie, en pourcentage (0 à 100). Les valeurs hors bornes sont ramenées dedans.
  value?: number;
  // Plusieurs parts posées à la suite, À LA PLACE de `value`. Ce qui reste jusqu'à 100 est en creux.
  segments?: ProgressSegment[];
  // Teinte de statut de la part unique. Avec elle, ou avec `segments`, la barre est une barre d'états.
  tone?: ProgressTone;
  // Couleur du remplissage : la couleur primaire par défaut. Sur une barre d'états, elle prime sur la teinte.
  color?: string;
  // Épaisseur : « xs » sous un chiffre de ligne, « sm » dans un tableau, « md » dans un encart.
  size?: "xs" | "sm" | "md";
  // Nom accessible. Absent, la barre est masquée aux lecteurs d'écran.
  label?: string;
  /* Travail EN COURS : la barre se raye et le motif défile. Les rayures sont sur le fond et non
     sur la part remplie, pour qu'elles se voient dès le début : à zéro pour cent, une part remplie
     n'a aucune largeur, et une barre parfaitement immobile pendant la plus longue attente est
     exactement le moment où l'on se demande si quelque chose tourne encore. */
  animated?: boolean;
  className?: string;
}

/* Une part qui n'est pas un nombre vaut zéro, et ce n'est pas de la précaution gratuite : un
   rapport sur zéro rend « NaN », le navigateur refuse « NaN% » et la barre DISPARAÎT de la
   cellule sans la moindre erreur. Un creux vide dit au moins qu'il n'y a rien. */
function borner(valeur: number): number {
  return Number.isFinite(valeur) ? Math.min(100, Math.max(0, valeur)) : 0;
}

export function ProgressBar({
  value = 0,
  segments,
  tone,
  color,
  size = "sm",
  label,
  animated = false,
  className = "",
}: ProgressBarProps) {
  const part = borner(value);
  const etats = segments !== undefined || tone !== undefined;
  const parts: { value: number; tone?: ProgressTone }[] = segments ?? [{ value, tone }];
  const classes = [
    "progress-bar",
    `progress-bar--${size}`,
    etats ? "progress-bar--etats" : "",
    /* ⚠ PLUSIEURS ÉTATS FONT UNE SEULE BARRE, d'un seul tenant : les couleurs se touchent, seuls
       les deux bouts sont arrondis. Découpée en morceaux, la barre ne se lirait plus comme un
       tout. */
    segments ? "progress-bar--continue" : "",
    animated ? "progress-bar--en-cours" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  /* Nommée, une part unique s'annonce comme une progression, avec sa valeur. Plusieurs parts
     n'ont pas de valeur unique à annoncer : elles s'annoncent comme une image résumée. */
  const accessibilite = !label
    ? { "aria-hidden": "true" as const }
    : segments
      ? { role: "img", "aria-label": label }
      : {
          role: "progressbar",
          "aria-label": label,
          "aria-valuenow": Math.round(part),
          "aria-valuemin": 0,
          "aria-valuemax": 100,
        };

  return (
    <span className={classes} {...accessibilite}>
      {parts.map((p, rang) => {
        const largeur = borner(p.value);
        return (
          <span
            // Les parts sont une suite ordonnée et figée : leur rang EST leur identité.
            key={`${p.tone ?? "part"}-${rang}`}
            className={`progress-bar__fill${p.tone ? ` progress-bar__fill--${p.tone}` : ""}`}
            style={{
              width: `${largeur}%`,
              ...(color ? { background: color } : {}),
              /* ⚠ UNE PART NULLE NE LAISSE AUCUN LISERÉ. La largeur minimale d'une barre d'états
                 garde visible une part infime mais réelle ; appliquée à zéro, elle dessinerait
                 trois pixels d'un état qui ne compte rien. */
              ...(etats && largeur === 0 ? { minWidth: 0 } : {}),
            }}
          />
        );
      })}
    </span>
  );
}
