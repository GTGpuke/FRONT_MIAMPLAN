import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TruncatedText from "../../../src/components/ui/TruncatedText";

/* Tests unitaires du texte tronqué à la mesure (src/components/ui/TruncatedText.tsx).
   Branche non couverte, inatteignable : « if (!el) return » dans un effet qui ne s'exécute
   qu'après le montage du span, donc avec sa référence posée. */

// Observateur pilotable : le gabarit global des tests n'appelle jamais son rappel, or la
// troncature se décide précisément dans ce rappel.
class ObservateurFactice {
  static instances: ObservateurFactice[] = [];
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();

  rappel: ResizeObserverCallback;

  constructor(rappel: ResizeObserverCallback) {
    this.rappel = rappel;
    ObservateurFactice.instances.push(this);
  }

  static dernier() {
    return ObservateurFactice.instances[ObservateurFactice.instances.length - 1];
  }

  declencher() {
    this.rappel([], this as unknown as ResizeObserver);
  }
}

// Largeurs mesurées : jsdom ne fait aucune mise en page, elles sont donc pilotées à la main.
let largeurTexte = 100;
let largeurVisible = 100;

// Rejoue la mesure comme le ferait le navigateur au redimensionnement.
function mesurer() {
  act(() => {
    ObservateurFactice.dernier().declencher();
  });
}

// Le gabarit global est simplement réaffecté puis remis en place : il est déclaré non
// reconfigurable, donc hors de portée de vi.stubGlobal.
const ObservateurInitial = window.ResizeObserver;

beforeEach(() => {
  ObservateurFactice.instances = [];
  largeurTexte = 100;
  largeurVisible = 100;
  vi.spyOn(Element.prototype, "scrollWidth", "get").mockImplementation(() => largeurTexte);
  vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(() => largeurVisible);
  window.ResizeObserver = ObservateurFactice as unknown as typeof ResizeObserver;
});

afterEach(() => {
  window.ResizeObserver = ObservateurInitial;
  vi.restoreAllMocks();
});

describe("TruncatedText", () => {
  it("affiche le texte sur une seule ligne et observe sa largeur", () => {
    const { container } = render(<TruncatedText text="Atelier du Centre" />);
    expect(screen.getByText("Atelier du Centre")).toHaveClass("texte-tronque");
    expect(ObservateurFactice.instances).toHaveLength(1);
    expect(ObservateurFactice.dernier().observe).toHaveBeenCalledWith(
      container.querySelector(".texte-tronque"),
    );
  });

  it("n'ajoute aucune infobulle tant que le texte tient dans la place disponible", () => {
    const { container } = render(<TruncatedText text="Atelier du Centre" />);
    mesurer();
    expect(container.querySelector(".tooltip-trigger")).not.toBeInTheDocument();
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("tolère un pixel de débordement sans déclencher l'infobulle", () => {
    largeurTexte = 101;
    largeurVisible = 100;
    const { container } = render(<TruncatedText text="Atelier du Centre" />);
    mesurer();
    expect(container.querySelector(".tooltip-trigger")).not.toBeInTheDocument();
  });

  it("ajoute l'infobulle du texte complet quand la place manque vraiment", async () => {
    largeurTexte = 300;
    largeurVisible = 100;
    const { container } = render(<TruncatedText text="Atelier de la Grande Place" />);
    mesurer();

    const declencheur = container.querySelector(".tooltip-trigger");
    expect(declencheur).toBeInTheDocument();

    await userEvent.hover(declencheur as Element);
    expect(screen.getByRole("tooltip")).toHaveTextContent("Atelier de la Grande Place");
  });

  it("retire l'infobulle quand la largeur redevient suffisante", () => {
    largeurTexte = 300;
    largeurVisible = 100;
    const { container } = render(<TruncatedText text="Atelier de la Grande Place" />);
    mesurer();
    expect(container.querySelector(".tooltip-trigger")).toBeInTheDocument();

    largeurTexte = 100;
    mesurer();
    expect(container.querySelector(".tooltip-trigger")).not.toBeInTheDocument();
  });

  it("déconnecte l'observateur au démontage", () => {
    const { unmount } = render(<TruncatedText text="Atelier du Centre" />);
    const observateur = ObservateurFactice.dernier();
    unmount();
    expect(observateur.disconnect).toHaveBeenCalledTimes(1);
  });
});
