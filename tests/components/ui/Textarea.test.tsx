// Tests unitaires de la zone de texte du design system (src/components/ui/Textarea.tsx).
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import Textarea from "../../../src/components/ui/Textarea";

describe("Textarea", () => {
  it("lie le libellé à la zone de texte avec un identifiant dérivé du libellé", () => {
    render(<Textarea label="Commentaire libre" value="" onChange={vi.fn()} />);
    const zone = screen.getByLabelText("Commentaire libre");
    expect(zone).toHaveAttribute("id", "textarea-commentaire-libre");
    expect(zone).toHaveAttribute("rows", "4");
  });

  it("respecte un identifiant et un nombre de lignes fournis", () => {
    render(<Textarea label="Note" value="" onChange={vi.fn()} id="ma-zone" rows={8} />);
    const zone = screen.getByLabelText("Note");
    expect(zone).toHaveAttribute("id", "ma-zone");
    expect(zone).toHaveAttribute("rows", "8");
  });

  it("remonte la saisie au parent", async () => {
    const onChange = vi.fn();
    render(<Textarea label="Note" value="" onChange={onChange} />);
    await userEvent.type(screen.getByLabelText("Note"), "ok");
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenNthCalledWith(1, "o");
    expect(onChange).toHaveBeenNthCalledWith(2, "k");
  });

  it("pose la classe remplie quand la valeur n'est pas vide", () => {
    const { container, rerender } = render(<Textarea label="Note" value="" onChange={vi.fn()} />);
    expect(container.firstElementChild).not.toHaveClass("textarea-field--filled");
    rerender(<Textarea label="Note" value="texte" onChange={vi.fn()} />);
    expect(container.firstElementChild).toHaveClass("textarea-field--filled");
  });

  it("suit le focus et le blur", async () => {
    const { container } = render(<Textarea label="Note" value="" onChange={vi.fn()} />);
    await userEvent.click(screen.getByLabelText("Note"));
    expect(container.firstElementChild).toHaveClass("textarea-field--focused");
    await userEvent.tab();
    expect(container.firstElementChild).not.toHaveClass("textarea-field--focused");
  });

  it("affiche le message d'erreur et la classe d'erreur", () => {
    const { container } = render(
      <Textarea label="Note" value="" onChange={vi.fn()} error="Champ obligatoire" />,
    );
    expect(container.firstElementChild).toHaveClass("textarea-field--error");
    const message = container.querySelector(".textarea-field__message");
    expect(message).toHaveTextContent("Champ obligatoire");
    expect(message).toHaveClass("textarea-field__message--error");
  });

  it("affiche le message de succès en l'absence d'erreur", () => {
    const { container } = render(
      <Textarea label="Note" value="texte" onChange={vi.fn()} success="Enregistré" />,
    );
    expect(container.firstElementChild).toHaveClass("textarea-field--success");
    const message = container.querySelector(".textarea-field__message");
    expect(message).toHaveTextContent("Enregistré");
    expect(message).toHaveClass("textarea-field__message--success");
  });

  it("donne la priorité à l'erreur sur le succès", () => {
    const { container } = render(
      <Textarea label="Note" value="x" onChange={vi.fn()} error="Trop court" success="Enregistré" />,
    );
    expect(container.firstElementChild).toHaveClass("textarea-field--error");
    expect(container.firstElementChild).not.toHaveClass("textarea-field--success");
    expect(container.querySelector(".textarea-field__message")).toHaveTextContent("Trop court");
  });

  it("laisse la zone de message vide sans erreur ni succès", () => {
    const { container } = render(<Textarea label="Note" value="" onChange={vi.fn()} />);
    const message = container.querySelector(".textarea-field__message");
    expect(message).toBeEmptyDOMElement();
    expect(message).toHaveClass("textarea-field__message");
    expect(message).not.toHaveClass("textarea-field__message--error");
  });

  it("désactive la zone de texte et pose la classe dédiée", () => {
    const { container } = render(<Textarea label="Note" value="" onChange={vi.fn()} disabled />);
    expect(screen.getByLabelText("Note")).toBeDisabled();
    expect(container.firstElementChild).toHaveClass("textarea-field--disabled");
  });

  it("limite la saisie et affiche le compteur quand maxLength est fourni", () => {
    render(<Textarea label="Note" value="abcdef" onChange={vi.fn()} maxLength={10} />);
    expect(screen.getByLabelText("Note")).toHaveAttribute("maxlength", "10");
    expect(screen.getByText("6/10")).toBeInTheDocument();
  });

  it("n'affiche aucun compteur sans maxLength", () => {
    const { container } = render(<Textarea label="Note" value="abc" onChange={vi.fn()} />);
    expect(container.querySelector(".textarea-field__count")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Note")).not.toHaveAttribute("maxlength");
  });

  it("avec maxLength à zéro, écrit « 0 » dans le pied au lieu du compteur", () => {
    const { container } = render(<Textarea label="Note" value="" onChange={vi.fn()} maxLength={0} />);
    expect(container.querySelector(".textarea-field__count")).not.toBeInTheDocument();
    expect(container.querySelector(".textarea-field__footer")?.textContent).toBe("0");
  });
});
