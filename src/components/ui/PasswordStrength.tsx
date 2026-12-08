import { CRITERES } from "../../lib/motDePasse";
import "../../styles/components/passwordStrength.scss";

interface PasswordStrengthProps {
  password: string;
}

// Le nom de chaque icône dit l'état du critère : sans lui, il ne passerait que par la couleur.
function CheckIcon() {
  return (
    <svg className="pwd-strength__icon" role="img" aria-label="rempli" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function CrossIcon() {
  return (
    <svg className="pwd-strength__icon" role="img" aria-label="manquant" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

// Jauge de robustesse du mot de passe : barre de niveau + checklist des critères.
export default function PasswordStrength({ password }: PasswordStrengthProps) {
  const results = CRITERES.map((c) => ({ label: c.label, ok: c.test(password) }));
  const passed = results.filter((r) => r.ok).length;
  const pct = (passed / CRITERES.length) * 100;
  const level = passed <= 2 ? "weak" : passed < CRITERES.length ? "medium" : "strong";

  return (
    <div className="pwd-strength">
      <div className="pwd-strength__head">
        <span className="pwd-strength__title">Niveau de sécurité</span>
        <div className="pwd-strength__bar">
          <div
            className={`pwd-strength__bar-fill pwd-strength__bar-fill--${level}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <ul className="pwd-strength__list">
        {results.map((r) => (
          <li key={r.label} className={`pwd-strength__item${r.ok ? " pwd-strength__item--ok" : ""}`}>
            {r.ok ? <CheckIcon /> : <CrossIcon />}
            {r.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
