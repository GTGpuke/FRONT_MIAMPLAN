// Tests unitaires de la case à cocher du design system (src/components/ui/Checkbox.tsx).
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import Checkbox from "../../../src/components/ui/Checkbox";

describe("Checkbox", () => {
  it("reflète l'état coché et affiche le libellé", () => {
    const { container } = render(
      <Checkbox checked onChange={vi.fn()} label="Tout sélectionner" />,
    );
    expect(screen.getByRole("checkbox")).toBeChecked();
    expect(container.firstElementChild).toHaveClass("checkbox", "checkbox--checked");
    expect(screen.getByText("Tout sélectionner")).toHaveClass("checkbox__label");
    expect(container.querySelector(".checkbox__box")).toBeInTheDocument();
  });

  it("remonte true quand la case est décochée puis cochée", async () => {
    const onChange = vi.fn();
    render(<Checkbox checked={false} onChange={onChange} />);
    await userEvent.click(screen.getByRole("checkbox"));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("remonte false quand la case cochée est cliquée", async () => {
    const onChange = vi.fn();
    render(<Checkbox checked onChange={onChange} />);
    await userEvent.click(screen.getByRole("checkbox"));
    expect(onChange).toHaveBeenCalledWith(false);
  });

  it("lie l'étiquette à la case par un identifiant généré", async () => {
    const onChange = vi.fn();
    const { container } = render(<Checkbox checked={false} onChange={onChange} label="Actif" />);
    const etiquette = container.firstElementChild as HTMLLabelElement;
    const boite = screen.getByRole("checkbox");
    expect(etiquette.htmlFor).not.toBe("");
    expect(etiquette.htmlFor).toBe(boite.id);

    await userEvent.click(screen.getByText("Actif"));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("respecte un identifiant fourni en props", () => {
    const { container } = render(<Checkbox checked={false} onChange={vi.fn()} id="ma-case" />);
    expect(screen.getByRole("checkbox")).toHaveAttribute("id", "ma-case");
    expect((container.firstElementChild as HTMLLabelElement).htmlFor).toBe("ma-case");
  });

  it("propage l'état indéterminé au DOM et à la classe", () => {
    const { container, rerender } = render(
      <Checkbox checked={false} onChange={vi.fn()} indeterminate />,
    );
    const boite = screen.getByRole("checkbox") as HTMLInputElement;
    expect(boite.indeterminate).toBe(true);
    expect(container.firstElementChild).toHaveClass("checkbox--indeterminate");

    rerender(<Checkbox checked={false} onChange={vi.fn()} />);
    expect((screen.getByRole("checkbox") as HTMLInputElement).indeterminate).toBe(false);
    expect(container.firstElementChild).not.toHaveClass("checkbox--indeterminate");
  });

  it("désactive la case, pose la classe et n'appelle plus onChange", async () => {
    const onChange = vi.fn();
    const { container } = render(<Checkbox checked={false} onChange={onChange} disabled />);
    expect(screen.getByRole("checkbox")).toBeDisabled();
    expect(container.firstElementChild).toHaveClass("checkbox--disabled");
    await userEvent.click(screen.getByRole("checkbox"));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("n'affiche aucun libellé quand il n'est pas fourni", () => {
    const { container } = render(<Checkbox checked={false} onChange={vi.fn()} />);
    expect(container.querySelector(".checkbox__label")).not.toBeInTheDocument();
  });
});
