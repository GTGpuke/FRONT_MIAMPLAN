// Tests unitaires de la saisie de code à cases (src/components/ui/CodeInput.tsx) : répartition des
// chiffres, navigation automatique, effacement, flèches et collage avec séparateurs.
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import CodeInput from "../../../src/components/ui/CodeInput";

// Enveloppe contrôlée : le parent détient le code, comme sur l'écran de connexion.
function CodeControle({
  initial = "",
  length,
  onChange,
}: {
  initial?: string;
  length?: number;
  onChange?: (v: string) => void;
}) {
  const [code, setCode] = useState(initial);
  return (
    <CodeInput
      value={code}
      length={length}
      onChange={(v) => {
        setCode(v);
        onChange?.(v);
      }}
    />
  );
}

function cases() {
  return Array.from(document.querySelectorAll(".code-input__box")) as HTMLInputElement[];
}

function presse(texte: string) {
  return { clipboardData: { getData: () => texte } };
}

describe("rendu de base", () => {
  it("rend six cases numériques annoncées une à une", () => {
    render(<CodeInput value="" onChange={vi.fn()} />);
    const boites = cases();
    expect(boites).toHaveLength(6);
    expect(screen.getByLabelText("Chiffre 1 du code")).toBe(boites[0]);
    expect(screen.getByLabelText("Chiffre 6 du code")).toBe(boites[5]);
    boites.forEach((boite) => {
      expect(boite).toHaveAttribute("type", "text");
      expect(boite).toHaveAttribute("inputmode", "numeric");
      expect(boite).toHaveAttribute("maxlength", "6");
    });
  });

  it("respecte la longueur demandée", () => {
    render(<CodeInput value="" onChange={vi.fn()} length={4} />);
    expect(cases()).toHaveLength(4);
    expect(cases()[0]).toHaveAttribute("maxlength", "4");
    expect(screen.queryByLabelText("Chiffre 5 du code")).not.toBeInTheDocument();
  });

  it("réserve le remplissage automatique du code à la première case", () => {
    render(<CodeInput value="" onChange={vi.fn()} />);
    expect(cases()[0]).toHaveAttribute("autocomplete", "one-time-code");
    expect(cases()[1]).toHaveAttribute("autocomplete", "off");
  });

  it("répartit la valeur un chiffre par case et laisse les suivantes vides", () => {
    render(<CodeInput value="123" onChange={vi.fn()} />);
    expect(cases().map((c) => c.value)).toEqual(["1", "2", "3", "", "", ""]);
  });

  it("place le focus sur la première case quand le focus initial est demandé", () => {
    render(<CodeInput value="" onChange={vi.fn()} autoFocus />);
    expect(cases()[0]).toHaveFocus();
  });

  it("dit son erreur sous les cases, lue avec chacune d'elles", () => {
    const { rerender } = render(<CodeInput value="12" onChange={vi.fn()} error="Le code doit contenir 6 chiffres." />);
    cases().forEach((boite) => {
      expect(boite).toHaveAttribute("aria-invalid", "true");
      expect(boite).toHaveAccessibleDescription("Le code doit contenir 6 chiffres.");
    });

    rerender(<CodeInput value="12" onChange={vi.fn()} />);
    expect(screen.queryByText("Le code doit contenir 6 chiffres.")).toBeNull();
    cases().forEach((boite) => {
      expect(boite).not.toHaveAttribute("aria-invalid");
      expect(boite).not.toHaveAccessibleDescription();
    });
  });

  it("désactive toutes les cases", () => {
    render(<CodeInput value="" onChange={vi.fn()} disabled />);
    cases().forEach((boite) => expect(boite).toBeDisabled());
  });

  it("sélectionne le contenu de la case au focus", () => {
    render(<CodeInput value="123456" onChange={vi.fn()} />);
    const select = vi.spyOn(cases()[2], "select");
    try {
      fireEvent.focus(cases()[2]);
      expect(select).toHaveBeenCalledTimes(1);
    } finally {
      select.mockRestore();
    }
  });
});

describe("frappe des chiffres", () => {
  it("place le chiffre saisi et avance d'une case", async () => {
    const onChange = vi.fn();
    render(<CodeControle onChange={onChange} />);
    await userEvent.type(cases()[0], "7");
    expect(onChange).toHaveBeenLastCalledWith("7");
    expect(cases()[1]).toHaveFocus();
  });

  it("remplit le code case après case", async () => {
    const onChange = vi.fn();
    render(<CodeControle onChange={onChange} />);
    await userEvent.type(cases()[0], "123456");
    expect(onChange).toHaveBeenLastCalledWith("123456");
    expect(cases().map((c) => c.value)).toEqual(["1", "2", "3", "4", "5", "6"]);
    // Le focus reste sur la dernière case au delà de la longueur.
    expect(cases()[5]).toHaveFocus();
  });

  it("remplace le chiffre d'une case déjà remplie", () => {
    const onChange = vi.fn();
    render(<CodeControle initial="123456" onChange={onChange} />);
    fireEvent.change(cases()[2], { target: { value: "9" } });
    expect(onChange).toHaveBeenCalledWith("129456");
  });

  it("répartit un remplissage automatique de plusieurs chiffres", () => {
    const onChange = vi.fn();
    render(<CodeControle onChange={onChange} />);
    fireEvent.change(cases()[0], { target: { value: "1234" } });
    expect(onChange).toHaveBeenCalledWith("1234");
    expect(cases()[4]).toHaveFocus();
  });

  it("tronque à la longueur du code", () => {
    const onChange = vi.fn();
    render(<CodeControle length={4} onChange={onChange} />);
    fireEvent.change(cases()[0], { target: { value: "1234567" } });
    expect(onChange).toHaveBeenCalledWith("1234");
    expect(cases()[3]).toHaveFocus();
  });

  it("ignore une saisie sans aucun chiffre", () => {
    const onChange = vi.fn();
    render(<CodeControle onChange={onChange} />);
    const premiere = screen.getByLabelText("Chiffre 1 du code");
    fireEvent.change(premiere, { target: { value: "ab" } });
    // La case a bien reçu la saisie et l'a refusée : elle reste vide, alors qu'un chiffre s'y
    // afficherait.
    expect(premiere).toHaveValue("");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("ne garde que les chiffres d'une saisie mixte", () => {
    const onChange = vi.fn();
    render(<CodeControle onChange={onChange} />);
    fireEvent.change(cases()[0], { target: { value: "a1b2" } });
    expect(onChange).toHaveBeenCalledWith("12");
  });
});

describe("effacement", () => {
  it("efface le chiffre de la case courante sans bouger le focus", () => {
    const onChange = vi.fn();
    render(<CodeControle initial="123456" onChange={onChange} />);
    cases()[2].focus();
    fireEvent.keyDown(cases()[2], { key: "Backspace" });
    expect(onChange).toHaveBeenCalledWith("12456");
    expect(cases()[2]).toHaveFocus();
  });

  it("efface la case précédente et y revient quand la case est vide", () => {
    const onChange = vi.fn();
    render(<CodeControle initial="12" onChange={onChange} />);
    fireEvent.keyDown(cases()[2], { key: "Backspace" });
    expect(onChange).toHaveBeenCalledWith("1");
    expect(cases()[1]).toHaveFocus();
  });

  it("ne fait rien sur la première case vide", () => {
    const onChange = vi.fn();
    render(<CodeControle onChange={onChange} />);
    // La touche est bien PARVENUE au composant : il l'intercepte (comportement natif empêché,
    // d'où false), et n'a pourtant rien à effacer.
    expect(fireEvent.keyDown(cases()[0], { key: "Backspace" })).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("empêche le comportement natif de la touche d'effacement", () => {
    render(<CodeControle initial="123456" />);
    expect(fireEvent.keyDown(cases()[0], { key: "Backspace" })).toBe(false);
  });
});

describe("navigation aux flèches", () => {
  it("recule et avance d'une case", () => {
    render(<CodeControle initial="123456" />);
    cases()[3].focus();
    fireEvent.keyDown(cases()[3], { key: "ArrowLeft" });
    expect(cases()[2]).toHaveFocus();
    fireEvent.keyDown(cases()[2], { key: "ArrowRight" });
    expect(cases()[3]).toHaveFocus();
  });

  it("reste sur la première case à gauche et sur la dernière à droite", () => {
    render(<CodeControle initial="123456" />);
    fireEvent.keyDown(cases()[0], { key: "ArrowLeft" });
    expect(cases()[0]).toHaveFocus();
    fireEvent.keyDown(cases()[5], { key: "ArrowRight" });
    expect(cases()[5]).toHaveFocus();
  });

  it("laisse passer les autres touches", () => {
    const onChange = vi.fn();
    render(<CodeControle initial="123456" onChange={onChange} />);
    expect(fireEvent.keyDown(cases()[0], { key: "ArrowUp" })).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("collage", () => {
  it("colle un code contenant des séparateurs", () => {
    const onChange = vi.fn();
    render(<CodeControle onChange={onChange} />);
    fireEvent.paste(cases()[0], presse("12 34-56"));
    expect(onChange).toHaveBeenCalledWith("123456");
    expect(cases()[5]).toHaveFocus();
  });

  it("colle à partir de la case courante", () => {
    const onChange = vi.fn();
    render(<CodeControle initial="99" onChange={onChange} />);
    fireEvent.paste(cases()[2], presse("777"));
    expect(onChange).toHaveBeenCalledWith("99777");
    expect(cases()[5]).toHaveFocus();
  });

  it("tronque un collage trop long", () => {
    const onChange = vi.fn();
    render(<CodeControle length={4} onChange={onChange} />);
    fireEvent.paste(cases()[0], presse("1234567890"));
    expect(onChange).toHaveBeenCalledWith("1234");
  });

  it("ignore un collage sans chiffre", () => {
    const onChange = vi.fn();
    render(<CodeControle onChange={onChange} />);
    // Le collage est bien PARVENU au composant : il l'intercepte (comportement natif empêché,
    // d'où false), et n'en retire aucun chiffre.
    expect(fireEvent.paste(cases()[0], presse("code envoyé"))).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("empêche le comportement natif du collage", () => {
    render(<CodeControle />);
    expect(fireEvent.paste(cases()[0], presse("123456"))).toBe(false);
  });
});
