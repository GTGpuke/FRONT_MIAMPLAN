import { ExclamationCircleIcon } from "../ui/icons";
import Input from "../ui/Input";
import "../../styles/components/adminModals.scss";

// L'encart qui rappelle, sur chaque écriture, que le mot de passe de gestion est exigé.

interface ChampMotDePasseGestionProps {
  value: string;
  onChange: (value: string) => void;
  // Un mot de passe absent, ou refusé par le serveur, se dit sous le champ.
  error?: string;
  disabled?: boolean;
}

export function ChampMotDePasseGestion({
  value,
  onChange,
  error,
  disabled,
}: ChampMotDePasseGestionProps) {
  return (
    <div className="adm-gestion">
      <p className="adm-gestion__hint">
        <ExclamationCircleIcon />
        Cette action requiert le mot de passe de gestion.
      </p>
      <Input
        label="Mot de passe de gestion"
        type="password"
        revealable
        value={value}
        onChange={onChange}
        error={error}
        disabled={disabled}
      />
    </div>
  );
}
