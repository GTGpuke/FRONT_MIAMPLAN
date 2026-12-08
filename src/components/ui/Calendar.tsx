import { useState } from "react";
import { ArrowLeftIcon, ChevronRightIcon, PencilIcon } from "./icons";
import "../../styles/components/calendar.scss";

const WEEKDAYS = ["D", "L", "M", "M", "J", "V", "S"];
const MONTHS = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
];

interface CalendarProps {
  value: string | null;
  onConfirm: (date: string | null) => void;
  onCancel: () => void;
  label?: string;
}

function parseIso(iso: string | null): Date | null {
  if (!iso) return null;
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function toIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// La date choisie, en tête, à la française : « dim. 10 mai ».
function formatDisplay(d: Date): string {
  return d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
}

// Le nom d'un jour de la grille pour un lecteur d'écran : « dimanche 10 mai 2026 », pas « 10 ».
function nomDuJour(d: Date): string {
  return d.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function Calendar({ value, onConfirm, onCancel, label = "Sélectionner une date" }: CalendarProps) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [selected, setSelected] = useState<Date | null>(() => parseIso(value));
  const [viewYear, setViewYear] = useState(() => (parseIso(value) ?? today).getFullYear());
  const [viewMonth, setViewMonth] = useState(() => (parseIso(value) ?? today).getMonth());
  const [textMode, setTextMode] = useState(false);
  const [textValue, setTextValue] = useState(value ?? "");

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear((y) => y - 1); }
    else setViewMonth((m) => m - 1);
  };

  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear((y) => y + 1); }
    else setViewMonth((m) => m + 1);
  };

  const handleDayClick = (day: number) => {
    setSelected(new Date(viewYear, viewMonth, day));
  };

  const handleConfirm = () => {
    if (textMode) {
      const parsed = parseIso(textValue || null);
      onConfirm(parsed ? toIso(parsed) : null);
    } else {
      onConfirm(selected ? toIso(selected) : null);
    }
  };

  const handleClear = () => {
    setSelected(null);
    setTextValue("");
  };

  const handleTextConfirm = () => {
    const parsed = parseIso(textValue || null);
    if (parsed) {
      setSelected(parsed);
      setViewYear(parsed.getFullYear());
      setViewMonth(parsed.getMonth());
    }
    setTextMode(false);
  };

  const isToday = (day: number) =>
    today.getFullYear() === viewYear &&
    today.getMonth() === viewMonth &&
    today.getDate() === day;

  const isSelected = (day: number) =>
    !!selected &&
    selected.getFullYear() === viewYear &&
    selected.getMonth() === viewMonth &&
    selected.getDate() === day;

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDayOfWeek; i++) cells.push(null);
  for (let i = 1; i <= daysInMonth; i++) cells.push(i);

  return (
    <div className="calendar">
      {/* En-tête. */}
      <div className="calendar__header">
        <span className="calendar__label">{label}</span>
        <div className="calendar__selected-row">
          {textMode ? (
            <input
              type="date"
              className="calendar__text-input"
              aria-label="Saisir la date"
              value={textValue}
              onChange={(e) => setTextValue(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleTextConfirm()}
              autoFocus
            />
          ) : (
            <span className="calendar__selected-date">
              {selected ? formatDisplay(selected) : " "}
            </span>
          )}
          <button
            className="calendar__edit-btn"
            type="button"
            onClick={() => setTextMode((v) => !v)}
            aria-label="Saisir manuellement"
            aria-pressed={textMode}
          >
            <PencilIcon />
          </button>
        </div>
      </div>

      <div className="calendar__divider" />

      {/* Corps. */}
      <div className="calendar__body">
        <div className="calendar__nav">
          {/* Le mois affiché est un texte, annoncé quand les flèches le changent : aucun menu de
              mois ne s'ouvre, un bouton qui ne fait rien n'a pas lieu d'être. */}
          <span className="calendar__month" aria-live="polite">
            {MONTHS[viewMonth]} {viewYear}
          </span>
          <div className="calendar__arrows">
            <button className="calendar__arrow" type="button" onClick={prevMonth} aria-label="Mois précédent">
              <ArrowLeftIcon />
            </button>
            <button className="calendar__arrow" type="button" onClick={nextMonth} aria-label="Mois suivant">
              <ChevronRightIcon />
            </button>
          </div>
        </div>

        <div className="calendar__grid">
          {/* Les initiales ne disent rien à un lecteur d'écran (deux « M ») : chaque jour porte
              son nom complet. */}
          {WEEKDAYS.map((d, i) => (
            <span key={i} className="calendar__weekday" aria-hidden="true">{d}</span>
          ))}
          {cells.map((day, i) =>
            day === null ? (
              <span key={`e-${i}`} />
            ) : (
              <button
                key={day}
                type="button"
                className={[
                  "calendar__day",
                  isSelected(day) ? "calendar__day--selected" : "",
                  isToday(day) && !isSelected(day) ? "calendar__day--today" : "",
                ].filter(Boolean).join(" ")}
                aria-label={nomDuJour(new Date(viewYear, viewMonth, day))}
                aria-pressed={isSelected(day)}
                aria-current={isToday(day) ? "date" : undefined}
                onClick={() => handleDayClick(day)}
              >
                {day}
              </button>
            )
          )}
        </div>
      </div>

      {/* Pied de page. */}
      <div className="calendar__footer">
        <button className="calendar__footer-btn" type="button" onClick={handleClear}>
          Effacer
        </button>
        <div className="calendar__footer-actions">
          <button className="calendar__footer-btn" type="button" onClick={onCancel}>
            Annuler
          </button>
          <button className="calendar__footer-btn calendar__footer-btn--ok" type="button" onClick={handleConfirm}>
            OK
          </button>
        </div>
      </div>
    </div>
  );
}

export default Calendar;
