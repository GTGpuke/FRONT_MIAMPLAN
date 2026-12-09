// Tests unitaires du champ de saisie du design system (src/components/ui/Input.tsx).
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { useState } from "react";
import Input from "../../../src/components/ui/Input";

/* jsdom n'implémente pas AnimationEvent : l'événement est fabriqué à la main pour porter le
   nom d'animation lu par la détection de pré-remplissage navigateur. Faute d'AnimationEvent,
   React s'abonne au nom préfixé « webkitAnimationStart » : les deux noms sont émis pour que le
   test reste valable quel que soit celui retenu. */
function declencherAnimation(cible: Element, nom: string) {
  for (const type of ["animationstart", "webkitAnimationStart"]) {
    const evenement = new Event(type, { bubbles: true });
    Object.defineProperty(evenement, "animationName", { value: nom });
    fireEvent(cible, evenement);
  }
}

describe("Input", () => {
  it("lie le libellé au champ avec un identifiant dérivé du libellé", () => {
    render(<Input label="Adresse e-mail Pro" value="" onChange={vi.fn()} />);
    const champ = screen.getByLabelText("Adresse e-mail Pro");
    expect(champ).toHaveAttribute("id", "input-adresse-e-mail-pro");
    expect(champ).toHaveAttribute("type", "text");
    expect(champ).toHaveAttribute("placeholder", " ");
  });

  it("respecte un identifiant fourni en props", () => {
    render(<Input label="Nom" value="" onChange={vi.fn()} id="mon-champ" />);
    expect(screen.getByLabelText("Nom")).toHaveAttribute("id", "mon-champ");
  });

  it("remonte chaque frappe au parent", async () => {
    const onChange = vi.fn();
    render(<Input label="Nom" value="" onChange={onChange} />);
    await userEvent.type(screen.getByLabelText("Nom"), "ab");
    // Champ contrôlé sans état local dans le test : chaque frappe repart de la valeur vide.
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenNthCalledWith(1, "a");
    expect(onChange).toHaveBeenNthCalledWith(2, "b");
  });

  it("pose field--filled dès que la valeur n'est pas vide", () => {
    const { container, rerender } = render(<Input label="Nom" value="" onChange={vi.fn()} />);
    expect(container.firstElementChild).not.toHaveClass("field--filled");
    rerender(<Input label="Nom" value="Rousseau" onChange={vi.fn()} />);
    expect(container.firstElementChild).toHaveClass("field--filled");
  });

  it("suit le focus et le blur du champ", async () => {
    const { container } = render(<Input label="Nom" value="" onChange={vi.fn()} />);
    const champ = screen.getByLabelText("Nom");
    await userEvent.click(champ);
    expect(container.firstElementChild).toHaveClass("field--focused");
    await userEvent.tab();
    expect(container.firstElementChild).not.toHaveClass("field--focused");
  });

  it("affiche le message d'erreur et la classe d'erreur", () => {
    const { container } = render(
      <Input label="Nom" value="" onChange={vi.fn()} error="Champ obligatoire" />,
    );
    expect(container.firstElementChild).toHaveClass("field--error");
    const message = container.querySelector(".field__message");
    expect(message).toHaveTextContent("Champ obligatoire");
    expect(message).toHaveClass("field__message--error");
  });

  it("affiche le message de succès en l'absence d'erreur", () => {
    const { container } = render(
      <Input label="Nom" value="Rousseau" onChange={vi.fn()} success="Nom valide" />,
    );
    expect(container.firstElementChild).toHaveClass("field--success");
    const message = container.querySelector(".field__message");
    expect(message).toHaveTextContent("Nom valide");
    expect(message).toHaveClass("field__message--success");
  });

  it("donne la priorité à l'erreur sur le succès", () => {
    const { container } = render(
      <Input label="Nom" value="x" onChange={vi.fn()} error="Trop court" success="Nom valide" />,
    );
    expect(container.firstElementChild).toHaveClass("field--error");
    expect(container.firstElementChild).not.toHaveClass("field--success");
    expect(container.querySelector(".field__message")).toHaveTextContent("Trop court");
  });

  it("affiche un point à vérifier en ambre, sans mettre le champ en erreur", () => {
    const { container } = render(
      <Input label="Nom" value="x" onChange={vi.fn()} warning="Homonyme" hint="Aide" />,
    );
    expect(container.firstElementChild).not.toHaveClass("field--error");
    const message = container.querySelector(".field__message");
    expect(message).toHaveClass("field__message--warning");
    expect(message).toHaveTextContent("Homonyme");
    expect(screen.getByLabelText("Nom")).not.toHaveAttribute("aria-invalid");
  });

  it("donne la priorité à l'erreur sur le point à vérifier, et à celui-ci sur le succès", () => {
    const { container, rerender } = render(
      <Input label="Nom" value="x" onChange={vi.fn()} error="Pris" warning="Homonyme" />,
    );
    expect(container.querySelector(".field__message")).toHaveTextContent("Pris");
    rerender(<Input label="Nom" value="x" onChange={vi.fn()} warning="Homonyme" success="OK" />);
    expect(container.querySelector(".field__message")).toHaveTextContent("Homonyme");
  });

  it("laisse la zone de message vide sans erreur ni succès", () => {
    const { container } = render(<Input label="Nom" value="" onChange={vi.fn()} />);
    const message = container.querySelector(".field__message");
    expect(message).toBeInTheDocument();
    expect(message).toBeEmptyDOMElement();
  });

  it("désactive le champ et pose la classe dédiée", () => {
    const { container } = render(<Input label="Nom" value="" onChange={vi.fn()} disabled />);
    expect(screen.getByLabelText("Nom")).toBeDisabled();
    expect(container.firstElementChild).toHaveClass("field--disabled");
  });

  it("transmet le type, l'autocomplétion, les bornes et le focus automatique", () => {
    render(
      <Input
        label="Quantité"
        value="3"
        onChange={vi.fn()}
        type="number"
        autoComplete="off"
        min={1}
        max={10}
        autoFocus
      />,
    );
    const champ = screen.getByLabelText("Quantité");
    expect(champ).toHaveAttribute("type", "number");
    expect(champ).toHaveAttribute("autocomplete", "off");
    expect(champ).toHaveAttribute("min", "1");
    expect(champ).toHaveAttribute("max", "10");
    expect(champ).toHaveFocus();
  });

  it("révèle et masque le mot de passe avec le bouton œil", async () => {
    const { container } = render(
      <Input label="Mot de passe" value="secret" onChange={vi.fn()} type="password" revealable />,
    );
    expect(container.firstElementChild).toHaveClass("field--revealable");
    const champ = screen.getByLabelText("Mot de passe");
    expect(champ).toHaveAttribute("type", "password");

    await userEvent.click(screen.getByRole("button", { name: "Afficher le mot de passe" }));
    expect(champ).toHaveAttribute("type", "text");

    await userEvent.click(screen.getByRole("button", { name: "Masquer le mot de passe" }));
    expect(champ).toHaveAttribute("type", "password");
  });

  it("n'affiche le bouton œil ni hors type password ni sans l'option revealable", () => {
    const { container, rerender } = render(
      <Input label="Nom" value="" onChange={vi.fn()} type="text" revealable />,
    );
    expect(container.querySelector(".field__reveal")).not.toBeInTheDocument();
    expect(container.firstElementChild).not.toHaveClass("field--revealable");

    rerender(<Input label="Mot de passe" value="" onChange={vi.fn()} type="password" />);
    expect(container.querySelector(".field__reveal")).not.toBeInTheDocument();
  });

  it("considère le champ rempli quand le navigateur le pré-remplit", () => {
    const { container } = render(<Input label="Nom" value="" onChange={vi.fn()} />);
    const champ = screen.getByLabelText("Nom");

    declencherAnimation(champ, "field-autofill-detecte");
    expect(container.firstElementChild).toHaveClass("field--filled");

    declencherAnimation(champ, "field-autofill-efface");
    expect(container.firstElementChild).not.toHaveClass("field--filled");
  });

  it("ignore une animation étrangère à la détection de pré-remplissage", () => {
    const { container } = render(<Input label="Nom" value="" onChange={vi.fn()} />);
    declencherAnimation(screen.getByLabelText("Nom"), "autre-animation");
    expect(container.firstElementChild).not.toHaveClass("field--filled");
  });

  it("rend la main à l'état React dès la première frappe après un pré-remplissage", async () => {
    const onChange = vi.fn();
    const { container } = render(<Input label="Nom" value="" onChange={onChange} />);
    const champ = screen.getByLabelText("Nom");

    declencherAnimation(champ, "field-autofill-detecte");
    expect(container.firstElementChild).toHaveClass("field--filled");

    await userEvent.type(champ, "a");
    expect(onChange).toHaveBeenCalledWith("a");
    expect(container.firstElementChild).not.toHaveClass("field--filled");
  });

  /* Un nom saisi en capitales. La correction au milieu du nom garde le curseur
     juste après la lettre tapée, au lieu de le renvoyer en fin de champ. */
  it("en majuscules, chaque frappe passe en capitales et le curseur reste où l'on corrige", async () => {
    function Champ() {
      const [valeur, setValeur] = useState("");
      return <Input label="Nom" value={valeur} onChange={setValeur} majuscules />;
    }
    render(<Champ />);
    const champ = screen.getByLabelText("Nom") as HTMLInputElement;
    expect(champ).toHaveAttribute("autocapitalize", "characters");

    await userEvent.type(champ, "atelier été");
    expect(champ.value).toBe("ATELIER ÉTÉ");

    await userEvent.type(champ, "h", { initialSelectionStart: 1, initialSelectionEnd: 1 });
    expect(champ.value).toBe("AHTELIER ÉTÉ");
    expect(champ.selectionStart).toBe(2);
  });

  it("sans l'option, la saisie reste telle quelle", async () => {
    function Champ() {
      const [valeur, setValeur] = useState("");
      return <Input label="Nom" value={valeur} onChange={setValeur} />;
    }
    render(<Champ />);
    const champ = screen.getByLabelText("Nom") as HTMLInputElement;
    expect(champ).not.toHaveAttribute("autocapitalize");
    await userEvent.type(champ, "Atelier");
    expect(champ.value).toBe("Atelier");
  });
});
