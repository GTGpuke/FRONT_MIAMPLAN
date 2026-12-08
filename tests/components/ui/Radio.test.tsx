// Tests unitaires du bouton radio du design system (src/components/ui/Radio.tsx).
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import Radio from "../../../src/components/ui/Radio";

describe("Radio", () => {
  it("reflète l'état coché, affiche le libellé et le cercle", () => {
    const { container } = render(<Radio checked onChange={vi.fn()} label="Option A" />);
    expect(screen.getByRole("radio")).toBeChecked();
    expect(container.firstElementChild).toHaveClass("radio", "radio--checked");
    expect(screen.getByText("Option A")).toHaveClass("radio__label");
    expect(container.querySelector(".radio__circle")).toBeInTheDocument();
  });

  it("appelle onChange à la sélection d'une option non cochée", async () => {
    const onChange = vi.fn();
    const { container } = render(<Radio checked={false} onChange={onChange} label="Option B" />);
    expect(container.firstElementChild).not.toHaveClass("radio--checked");
    await userEvent.click(screen.getByRole("radio"));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("lie l'étiquette au bouton par un identifiant généré", () => {
    const { container } = render(<Radio checked={false} onChange={vi.fn()} label="Option C" />);
    const etiquette = container.firstElementChild as HTMLLabelElement;
    expect(etiquette.htmlFor).not.toBe("");
    expect(etiquette.htmlFor).toBe(screen.getByRole("radio").id);
  });

  it("respecte l'identifiant et le nom de groupe fournis", () => {
    const { container } = render(
      <Radio checked={false} onChange={vi.fn()} id="mon-radio" name="groupe" />,
    );
    const bouton = screen.getByRole("radio");
    expect(bouton).toHaveAttribute("id", "mon-radio");
    expect(bouton).toHaveAttribute("name", "groupe");
    expect((container.firstElementChild as HTMLLabelElement).htmlFor).toBe("mon-radio");
  });

  it("désactive le bouton, pose la classe et n'appelle plus onChange", async () => {
    const onChange = vi.fn();
    const { container } = render(<Radio checked={false} onChange={onChange} disabled />);
    expect(screen.getByRole("radio")).toBeDisabled();
    expect(container.firstElementChild).toHaveClass("radio--disabled");
    await userEvent.click(screen.getByRole("radio"));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("n'affiche aucun libellé quand il n'est pas fourni", () => {
    const { container } = render(<Radio checked={false} onChange={vi.fn()} />);
    expect(container.querySelector(".radio__label")).not.toBeInTheDocument();
    expect(screen.getByRole("radio")).not.toHaveAttribute("name");
  });
});
