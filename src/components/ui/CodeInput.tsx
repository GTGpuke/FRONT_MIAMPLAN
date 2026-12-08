import { useId, useRef } from "react";
import "../../styles/components/codeInput.scss";

interface CodeInputProps {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  autoFocus?: boolean;
  disabled?: boolean;
  // Le message d'erreur, affiché sous les cases et lu avec chacune d'elles.
  error?: string;
}

// Saisie d'un code numérique : une case par chiffre, avec navigation automatique
// entre les cases (saisie, effacement, flèches) et prise en charge du collage.
export default function CodeInput({
  value,
  onChange,
  length = 6,
  autoFocus = false,
  disabled = false,
  error,
}: CodeInputProps) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const messageId = useId();

  const focusBox = (index: number) => {
    refs.current[Math.min(Math.max(index, 0), length - 1)]?.focus();
  };

  // Frappe au clavier (ou autofill) : répartit les chiffres à partir de la case courante.
  // Le collage manuel est géré séparément par handlePaste (il peut contenir des séparateurs).
  const handleChange = (index: number, raw: string) => {
    const digits = raw.replace(/\D/g, "");
    if (!digits) return;
    const next = (value.slice(0, index) + digits + value.slice(index + digits.length)).slice(
      0,
      length
    );
    onChange(next);
    focusBox(index + digits.length);
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      e.preventDefault();
      if (value[index]) {
        onChange(value.slice(0, index) + value.slice(index + 1));
      } else if (index > 0) {
        // Case vide : efface la case précédente et y replace le focus.
        onChange(value.slice(0, index - 1) + value.slice(index));
        focusBox(index - 1);
      }
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      focusBox(index - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      focusBox(index + 1);
    }
  };

  /* Collage : lit le presse-papier complet (le code reçu par email peut contenir des espaces ou
     des tabulations entre les chiffres) et ne garde que les chiffres avant de les répartir.
     preventDefault évite que maxLength tronque le contenu collé avant qu'on retire les séparateurs. */
  const handlePaste = (index: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const digits = e.clipboardData.getData("text").replace(/\D/g, "");
    if (!digits) return;
    const next = (value.slice(0, index) + digits + value.slice(index + digits.length)).slice(
      0,
      length
    );
    onChange(next);
    focusBox(index + digits.length);
  };

  return (
    <>
      <div className="code-input">
        {Array.from({ length }, (_, i) => (
          <input
            key={`code-box-${i}`}
            ref={(el) => {
              refs.current[i] = el;
            }}
            className="code-input__box"
            type="text"
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            maxLength={length}
            value={value[i] ?? ""}
            onChange={(e) => handleChange(i, e.target.value)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            onPaste={(e) => handlePaste(i, e)}
            onFocus={(e) => e.target.select()}
            disabled={disabled}
            aria-label={`Chiffre ${i + 1} du code`}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? messageId : undefined}
            autoFocus={autoFocus && i === 0}
          />
        ))}
      </div>
      {error && (
        <span id={messageId} className="code-input__message">
          {error}
        </span>
      )}
    </>
  );
}
