// Tests unitaires de la cellule tronquée (src/components/table/TruncatedCell.tsx), qui reprend
// TruncatedText : la mesure du débordement y est éprouvée en détail (TruncatedText.test).
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TruncatedCell from "../../../src/components/table/TruncatedCell";

const TEXTE = "Atelier du Centre Logistique de la Part-Dieu";

// Observateur pilotable : le gabarit global des tests n'appelle jamais son rappel, or la
// troncature se décide précisément dans ce rappel.
let rappel: ResizeObserverCallback = () => {};
class ObservateurFactice {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  constructor(r: ResizeObserverCallback) {
    rappel = r;
  }
}

// Le gabarit global est réaffecté puis remis en place : il est déclaré non reconfigurable.
const ObservateurInitial = window.ResizeObserver;

beforeEach(() => {
  window.ResizeObserver = ObservateurFactice as unknown as typeof ResizeObserver;
});

afterEach(() => {
  window.ResizeObserver = ObservateurInitial;
  vi.restoreAllMocks();
});

// jsdom ne fait aucune mise en page : les largeurs sont imposées, puis la mesure rejouée.
function mesurer(largeurTexte: number, largeurVisible: number) {
  vi.spyOn(Element.prototype, "scrollWidth", "get").mockReturnValue(largeurTexte);
  vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(largeurVisible);
  act(() => rappel([], {} as ResizeObserver));
}

describe("TruncatedCell", () => {
  it("affiche le texte entier, sans infobulle tant qu'il tient", () => {
    render(<TruncatedCell text={TEXTE} />);
    mesurer(100, 120);
    expect(screen.getByText(TEXTE)).toHaveClass("texte-tronque");
    expect(document.querySelector(".tooltip-trigger")).not.toBeInTheDocument();
  });

  // Le texte coupé se lit au CLAVIER : l'infobulle prend le focus et s'ouvre avec lui.
  it("donne le texte entier au focus quand il déborde", async () => {
    render(<TruncatedCell text={TEXTE} />);
    mesurer(300, 80);
    const declencheur = document.querySelector(".tooltip-trigger") as HTMLElement;
    expect(declencheur).toHaveAttribute("tabindex", "0");
    act(() => declencheur.focus());
    expect(await screen.findByRole("tooltip")).toHaveTextContent(TEXTE);
  });
});
