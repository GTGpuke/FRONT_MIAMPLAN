// Tests unitaires de la puce de filtre du design system (src/components/ui/Chip.tsx) : un bouton à
// deux états, qui dit le sien aux lecteurs d'écran.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import Chip from "../../../src/components/ui/Chip";

describe("Chip", () => {
  it("est un bouton nommé par son libellé, qui n'envoie aucun formulaire", () => {
    render(<Chip label="Desserts" pressed={false} onClick={vi.fn()} />);
    const puce = screen.getByRole("button", { name: "Desserts" });
    expect(puce).toHaveAttribute("type", "button");
  });

  // L'état se lit sans la couleur : un lecteur d'écran annonce « enfoncé » ou non.
  it("dit son état par aria-pressed", () => {
    const { rerender } = render(<Chip label="Desserts" pressed={false} onClick={vi.fn()} />);
    const puce = screen.getByRole("button", { name: "Desserts" });
    expect(puce).toHaveAttribute("aria-pressed", "false");
    expect(puce).not.toHaveClass("chip--pressed");

    rerender(<Chip label="Desserts" pressed onClick={vi.fn()} />);
    expect(puce).toHaveAttribute("aria-pressed", "true");
    expect(puce).toHaveClass("chip--pressed");
  });

  it("est pleine par défaut, et pointillée pour un filtre qui s'ajoute aux autres", () => {
    const { rerender } = render(<Chip label="Congelable" pressed={false} onClick={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Congelable" })).toHaveClass("chip", "chip--solid");

    rerender(<Chip label="Congelable" pressed={false} onClick={vi.fn()} variant="dashed" />);
    const puce = screen.getByRole("button", { name: "Congelable" });
    expect(puce).toHaveClass("chip", "chip--dashed");
    expect(puce).not.toHaveClass("chip--solid");
  });

  it("signale le clic, à la souris comme au clavier, sans changer d'état d'elle-même", async () => {
    const onClick = vi.fn();
    render(<Chip label="Desserts" pressed={false} onClick={onClick} />);
    const puce = screen.getByRole("button", { name: "Desserts" });

    await userEvent.click(puce);
    puce.focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");

    expect(onClick).toHaveBeenCalledTimes(3);
    // L'état appartient au parent : la puce attend qu'il le lui rende.
    expect(puce).toHaveAttribute("aria-pressed", "false");
  });
});
