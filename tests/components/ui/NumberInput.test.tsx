import { createEvent, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import NumberInput from "../../../src/components/ui/NumberInput";

/* Tests unitaires du champ numérique du design system (src/components/ui/NumberInput.tsx) :
   bornes, touches bloquées, normalisation à deux décimales et états du champ.
   Branche non couverte, inatteignable : la garde « if (!Number.isFinite(n)) return » de
   handleChange (NumberInput.tsx). Le champ est un <input type="number"> : jsdom, comme les
   navigateurs, assainit toute valeur non finie (« 1e999 ») en chaîne vide AVANT que React ne
   remonte l'événement, et React n'appelle pas le gestionnaire quand la valeur n'a pas changé.
   Le test « ignore une valeur numériquement infinie » vérifie donc le refus par le CHAMP
   lui-même, pas par la garde, qui reste un filet sans chemin depuis l'interface. */

function saisie() {
  return document.querySelector(".field__input") as HTMLInputElement;
}

function champ() {
  return document.querySelector(".field") as HTMLElement;
}

describe("rendu de base", () => {
  it("affiche le libellé, un champ numérique et les attributs par défaut", () => {
    render(<NumberInput label="Prix" value="" onChange={vi.fn()} />);
    expect(screen.getByText("Prix")).toHaveClass("field__label");
    const input = saisie();
    expect(input).toHaveAttribute("type", "number");
    expect(input).toHaveAttribute("inputmode", "decimal");
    expect(input).toHaveAttribute("min", "0");
    expect(input).toHaveAttribute("step", "0.01");
    expect(input).not.toHaveAttribute("max");
    expect(input).toHaveAttribute("placeholder", " ");
  });

  it("dérive l'identifiant du libellé et le relie au label", () => {
    render(<NumberInput label="Gain unitaire" value="" onChange={vi.fn()} />);
    expect(saisie()).toHaveAttribute("id", "number-gain-unitaire");
    expect(screen.getByText("Gain unitaire")).toHaveAttribute("for", "number-gain-unitaire");
  });

  it("respecte l'identifiant, les bornes et le pas fournis", () => {
    render(
      <NumberInput label="Pourcentage" value="" onChange={vi.fn()} id="pct" min={5} max={50} step={1} />
    );
    const input = saisie();
    expect(input).toHaveAttribute("id", "pct");
    expect(input).toHaveAttribute("min", "5");
    expect(input).toHaveAttribute("max", "50");
    expect(input).toHaveAttribute("step", "1");
  });

  it("affiche la valeur fournie et marque le champ rempli", () => {
    render(<NumberInput label="Prix" value="12.50" onChange={vi.fn()} />);
    expect(saisie()).toHaveValue(12.5);
    expect(champ()).toHaveClass("field--filled");
  });

  it("ne marque pas le champ rempli quand la valeur est vide", () => {
    render(<NumberInput label="Prix" value="" onChange={vi.fn()} />);
    expect(champ()).not.toHaveClass("field--filled");
  });
});

describe("états du champ", () => {
  it("marque le champ focalisé pendant la saisie", () => {
    render(<NumberInput label="Prix" value="" onChange={vi.fn()} />);
    fireEvent.focus(saisie());
    expect(champ()).toHaveClass("field--focused");
    fireEvent.blur(saisie());
    expect(champ()).not.toHaveClass("field--focused");
  });

  it("affiche l'erreur et sa classe", () => {
    render(<NumberInput label="Prix" value="" onChange={vi.fn()} error="Prix obligatoire." />);
    expect(champ()).toHaveClass("field--error");
    const message = document.querySelector(".field__message") as HTMLElement;
    expect(message).toHaveClass("field__message--error");
    expect(message).toHaveTextContent("Prix obligatoire.");
  });

  it("laisse le message vide sans erreur", () => {
    render(<NumberInput label="Prix" value="" onChange={vi.fn()} />);
    const message = document.querySelector(".field__message") as HTMLElement;
    expect(message).not.toHaveClass("field__message--error");
    expect(message).toHaveTextContent("");
  });

  it("désactive le champ", () => {
    render(<NumberInput label="Prix" value="" onChange={vi.fn()} disabled />);
    expect(champ()).toHaveClass("field--disabled");
    expect(saisie()).toBeDisabled();
  });
});

describe("saisie et bornes", () => {
  it("remonte la valeur saisie telle quelle", () => {
    const onChange = vi.fn();
    render(<NumberInput label="Prix" value="" onChange={onChange} />);
    fireEvent.change(saisie(), { target: { value: "12.34" } });
    expect(onChange).toHaveBeenCalledWith("12.34");
  });

  it("autorise le champ vide", () => {
    const onChange = vi.fn();
    render(<NumberInput label="Prix" value="12" onChange={onChange} />);
    fireEvent.change(saisie(), { target: { value: "" } });
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("ramène une valeur sous le minimum au minimum", () => {
    const onChange = vi.fn();
    render(<NumberInput label="Prix" value="" onChange={onChange} min={5} />);
    fireEvent.change(saisie(), { target: { value: "2" } });
    expect(onChange).toHaveBeenCalledWith("5");
  });

  it("ramène une valeur au dessus du maximum au maximum", () => {
    const onChange = vi.fn();
    render(<NumberInput label="Prix" value="" onChange={onChange} max={100} />);
    fireEvent.change(saisie(), { target: { value: "250" } });
    expect(onChange).toHaveBeenCalledWith("100");
  });

  it("accepte une valeur sur les bornes", () => {
    const onChange = vi.fn();
    render(<NumberInput label="Prix" value="" onChange={onChange} min={5} max={100} />);
    fireEvent.change(saisie(), { target: { value: "5" } });
    expect(onChange).toHaveBeenLastCalledWith("5");
    fireEvent.change(saisie(), { target: { value: "100" } });
    expect(onChange).toHaveBeenLastCalledWith("100");
  });

  it("ne borne pas vers le haut sans maximum", () => {
    const onChange = vi.fn();
    render(<NumberInput label="Prix" value="" onChange={onChange} />);
    fireEvent.change(saisie(), { target: { value: "999999" } });
    expect(onChange).toHaveBeenCalledWith("999999");
  });

  it("ignore une valeur numériquement infinie", () => {
    const onChange = vi.fn();
    render(<NumberInput label="Prix" value="" onChange={onChange} />);
    const input = screen.getByLabelText("Prix");
    fireEvent.change(input, { target: { value: "1e999" } });
    // C'est le CHAMP qui refuse : la valeur est assainie avant tout gestionnaire, il ne reste
    // rien à afficher, donc rien à remonter.
    expect(input).toHaveValue(null);
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("touches bloquées", () => {
  it.each(["-", "+", "e", "E"])("empêche la frappe de « %s »", (touche) => {
    render(<NumberInput label="Prix" value="" onChange={vi.fn()} />);
    const evenement = createEvent.keyDown(saisie(), { key: touche });
    fireEvent(saisie(), evenement);
    expect(evenement.defaultPrevented).toBe(true);
  });

  it("laisse passer les chiffres et le séparateur décimal", () => {
    render(<NumberInput label="Prix" value="" onChange={vi.fn()} />);
    for (const touche of ["5", ".", "Backspace"]) {
      const evenement = createEvent.keyDown(saisie(), { key: touche });
      fireEvent(saisie(), evenement);
      expect(evenement.defaultPrevented).toBe(false);
    }
  });
});

describe("normalisation à la perte du focus", () => {
  it("complète la valeur sur deux décimales", () => {
    const onChange = vi.fn();
    render(<NumberInput label="Prix" value="4" onChange={onChange} />);
    fireEvent.blur(saisie());
    expect(onChange).toHaveBeenCalledWith("4.00");
  });

  it("arrondit une valeur trop précise", () => {
    const onChange = vi.fn();
    render(<NumberInput label="Prix" value="4.567" onChange={onChange} />);
    fireEvent.blur(saisie());
    expect(onChange).toHaveBeenCalledWith("4.57");
  });

  it("laisse le champ vide intact", () => {
    const onChange = vi.fn();
    render(<NumberInput label="Prix" value="" onChange={onChange} />);
    fireEvent.focus(saisie());
    expect(champ()).toHaveClass("field--focused");

    fireEvent.blur(saisie());

    /* La classe de focus retombe : le gestionnaire de perte de focus a bien tourné, et c'est
       lui qui renonce sur un champ vide. Sans cette preuve, le test passerait aussi si
       l'événement n'avait jamais atteint le champ. */
    expect(champ()).not.toHaveClass("field--focused");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("ne normalise pas une valeur non finie", () => {
    const onChange = vi.fn();
    render(<NumberInput label="Prix" value="1e999" onChange={onChange} />);
    fireEvent.focus(saisie());
    // Le focus a bien été pris : la perte de focus qui suit passe donc réellement par le
    // gestionnaire de normalisation, qui renonce ici.
    expect(champ()).toHaveClass("field--focused");
    fireEvent.blur(saisie());
    expect(onChange).not.toHaveBeenCalled();
    expect(champ()).not.toHaveClass("field--focused");
  });
});
