import Button from "../ui/Button";
import "../../styles/components/serverError.scss";

function WifiOffIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="1" y1="1" x2="23" y2="23" />
      <path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55" />
      <path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39" />
      <path d="M10.71 5.05A16 16 0 0 1 22.56 9" />
      <path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88" />
      <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
      <line x1="12" y1="20" x2="12.01" y2="20" />
    </svg>
  );
}

interface ServerErrorProps {
  onRetry: () => void;
  onLogout: () => void;
}

export default function ServerError({ onRetry, onLogout }: ServerErrorProps) {
  return (
    <div className="server-error">
      <div className="server-error__icon">
        <WifiOffIcon />
      </div>
      <div className="server-error__content">
        <h1 className="server-error__title">Service indisponible</h1>
        <p className="server-error__message">
          Impossible de joindre le serveur.<br />
          Nous nous excusons pour la gêne occasionnée.<br />
          Vérifie ta connexion et réessaie.
        </p>
      </div>
      {/* Les deux actions passent par le bouton du design system, comme partout ailleurs, jamais
          par un bouton repeint à la main. « Réessayer » prend sa variante vert d'eau, la même
          dans les deux thèmes. */}
      <div className="server-error__actions">
        <Button title="Réessayer" variant="accent" onClick={onRetry} />
        <Button title="Se déconnecter" variant="text" size="sm" onClick={onLogout} />
      </div>
    </div>
  );
}
