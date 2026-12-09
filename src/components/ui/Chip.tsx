import "../../styles/components/chip.scss";

/* UNE PUCE DE FILTRE, comme celles de la liste des recettes de la maquette : un bouton à deux
   états, qui dit le sien aux lecteurs d'écran (aria-pressed). « solid » pour un choix dans une
   série (le type de plat), « dashed » pour un filtre qui s'ajoute aux autres (« Congelable »). */

interface ChipProps {
  label: string;
  pressed: boolean;
  onClick: () => void;
  variant?: "solid" | "dashed";
}

export default function Chip({ label, pressed, onClick, variant = "solid" }: ChipProps) {
  return (
    <button
      type="button"
      className={`chip chip--${variant}${pressed ? " chip--pressed" : ""}`}
      aria-pressed={pressed}
      onClick={onClick}
    >
      {label}
    </button>
  );
}
