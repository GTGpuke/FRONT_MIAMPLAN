// Tests unitaires de l'interrupteur du design system (src/components/ui/Toggle.tsx).
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import Toggle from "../../../src/components/ui/Toggle";

describe("Toggle", () => {
  it("rend la piste, le pouce et la classe allumée quand il est actif", () => {
    const { container } = render(<Toggle checked onChange={vi.fn()} />);
    expect(screen.getByRole("checkbox")).toBeChecked();
    expect(container.firstElementChild).toHaveClass("toggle", "toggle--on");
    const piste = container.querySelector(".toggle__track");
    expect(piste).toHaveAttribute("aria-hidden", "true");
    expect(piste?.querySelector(".toggle__thumb")).toBeInTheDocument();
  });

  it("ne pose pas la classe allumée quand il est éteint", () => {
    const { container } = render(<Toggle checked={false} onChange={vi.fn()} />);
    expect(container.firstElementChild).not.toHaveClass("toggle--on");
  });

  it("remonte true à l'allumage et false à l'extinction", async () => {
    const onChange = vi.fn();
    const { rerender } = render(<Toggle checked={false} onChange={onChange} />);
    await userEvent.click(screen.getByRole("checkbox"));
    expect(onChange).toHaveBeenLastCalledWith(true);

    rerender(<Toggle checked onChange={onChange} />);
    await userEvent.click(screen.getByRole("checkbox"));
    expect(onChange).toHaveBeenLastCalledWith(false);
  });

  it("place le libellé après la piste par défaut", () => {
    const { container } = render(<Toggle checked={false} onChange={vi.fn()} label="Mode sombre" />);
    const enfants = Array.from(container.firstElementChild?.children ?? []);
    expect(enfants[0]).toHaveClass("toggle__input");
    expect(enfants[1]).toHaveClass("toggle__track");
    expect(enfants[2]).toHaveClass("toggle__label");
    expect(screen.getByText("Mode sombre")).toBeInTheDocument();
  });

  it("place le libellé avant la piste sur demande", () => {
    const { container } = render(
      <Toggle checked={false} onChange={vi.fn()} label="Mode sombre" labelPosition="left" />,
    );
    const enfants = Array.from(container.firstElementChild?.children ?? []);
    expect(enfants[0]).toHaveClass("toggle__label");
    expect(enfants[1]).toHaveClass("toggle__input");
    expect(enfants[2]).toHaveClass("toggle__track");
  });

  it("accepte un libellé composé de nœuds React", () => {
    render(
      <Toggle
        checked={false}
        onChange={vi.fn()}
        label={
          <>
            Analyse <span data-testid="etoile">*</span>
          </>
        }
      />,
    );
    expect(screen.getByTestId("etoile")).toBeInTheDocument();
  });

  it("n'affiche aucun libellé quand il n'est pas fourni", () => {
    const { container } = render(<Toggle checked={false} onChange={vi.fn()} />);
    expect(container.querySelector(".toggle__label")).not.toBeInTheDocument();
  });

  it("désactive l'interrupteur, pose la classe et n'appelle plus onChange", async () => {
    const onChange = vi.fn();
    const { container } = render(<Toggle checked={false} onChange={onChange} disabled />);
    expect(screen.getByRole("checkbox")).toBeDisabled();
    expect(container.firstElementChild).toHaveClass("toggle--disabled");
    await userEvent.click(screen.getByRole("checkbox"));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("lie l'étiquette à l'entrée, avec un identifiant généré ou fourni", () => {
    const { container, rerender } = render(<Toggle checked={false} onChange={vi.fn()} />);
    let etiquette = container.firstElementChild as HTMLLabelElement;
    expect(etiquette.htmlFor).not.toBe("");
    expect(etiquette.htmlFor).toBe(screen.getByRole("checkbox").id);

    rerender(<Toggle checked={false} onChange={vi.fn()} id="mon-toggle" />);
    etiquette = container.firstElementChild as HTMLLabelElement;
    expect(etiquette.htmlFor).toBe("mon-toggle");
    expect(screen.getByRole("checkbox")).toHaveAttribute("id", "mon-toggle");
  });

  /* La version de barre d'outils : le libellé en petit AU-DESSUS de l'interrupteur,
     quelle que soit la position demandée. */
  it("en version compacte, place le libellé avant l'interrupteur, une seule fois", () => {
    for (const position of ["left", "right"] as const) {
      const { container, unmount } = render(
        <Toggle compact label="Tous les articles" labelPosition={position} checked={false} onChange={vi.fn()} />
      );
      const racine = container.firstElementChild as HTMLElement;
      expect(racine).toHaveClass("toggle--compact");
      const libelles = racine.querySelectorAll(".toggle__label");
      expect(libelles).toHaveLength(1);
      expect(racine.firstElementChild).toBe(libelles[0]);
      expect(screen.getByRole("checkbox", { name: "Tous les articles" })).toBeInTheDocument();
      unmount();
    }
  });

  it("sans version compacte, ne pose pas sa classe", () => {
    const { container } = render(<Toggle label="Actif" checked onChange={vi.fn()} />);
    expect(container.firstElementChild).not.toHaveClass("toggle--compact");
  });
});
