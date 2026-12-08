// Tests unitaires de la barre de recherche du design system (src/components/ui/SearchBar.tsx).
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import SearchBar from "../../../src/components/ui/SearchBar";

describe("SearchBar", () => {
  it("rend un champ de recherche étiqueté « Recherche » par défaut", () => {
    const { container } = render(<SearchBar value="" onChange={vi.fn()} />);
    const champ = screen.getByRole("searchbox", { name: "Recherche" });
    expect(champ).toHaveAttribute("id", "search-bar-recherche");
    expect(champ).toHaveAttribute("type", "search");
    expect(champ).toHaveAttribute("autocomplete", "off");
    expect(champ).toHaveAttribute("placeholder", " ");
    expect(container.querySelector(".search-bar__icon svg")).toBeInTheDocument();
  });

  it("dérive l'identifiant d'un libellé personnalisé", () => {
    render(<SearchBar value="" onChange={vi.fn()} label="Rechercher un article" />);
    expect(screen.getByLabelText("Rechercher un article")).toHaveAttribute(
      "id",
      "search-bar-rechercher-un-article",
    );
  });

  it("respecte un identifiant fourni en props", () => {
    render(<SearchBar value="" onChange={vi.fn()} id="ma-recherche" />);
    expect(screen.getByRole("searchbox")).toHaveAttribute("id", "ma-recherche");
  });

  it("remonte la saisie au parent", async () => {
    const onChange = vi.fn();
    render(<SearchBar value="" onChange={onChange} />);
    await userEvent.type(screen.getByRole("searchbox"), "du");
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenNthCalledWith(1, "d");
    expect(onChange).toHaveBeenNthCalledWith(2, "u");
  });

  it("pose la classe remplie quand la valeur n'est pas vide", () => {
    const { container, rerender } = render(<SearchBar value="" onChange={vi.fn()} />);
    expect(container.firstElementChild).not.toHaveClass("field--filled");
    rerender(<SearchBar value="dupont" onChange={vi.fn()} />);
    expect(container.firstElementChild).toHaveClass("field--filled");
  });

  it("suit le focus et le blur", async () => {
    const { container } = render(<SearchBar value="" onChange={vi.fn()} />);
    await userEvent.click(screen.getByRole("searchbox"));
    expect(container.firstElementChild).toHaveClass("field--focused");
    await userEvent.tab();
    expect(container.firstElementChild).not.toHaveClass("field--focused");
  });

  it("déclenche onSubmit à la touche Entrée", async () => {
    const onSubmit = vi.fn();
    render(<SearchBar value="dupont" onChange={vi.fn()} onSubmit={onSubmit} />);
    await userEvent.type(screen.getByRole("searchbox"), "{Enter}");
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("ne déclenche pas onSubmit sur une autre touche", async () => {
    const onSubmit = vi.fn();
    render(<SearchBar value="" onChange={vi.fn()} onSubmit={onSubmit} />);
    await userEvent.type(screen.getByRole("searchbox"), "a");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("supporte la touche Entrée sans gestionnaire de soumission", async () => {
    render(<SearchBar value="" onChange={vi.fn()} />);
    const champ = screen.getByRole("searchbox");
    await userEvent.type(champ, "{Enter}");
    expect(champ).toBeInTheDocument();
  });

  it("désactive le champ et pose la classe dédiée", () => {
    const { container } = render(<SearchBar value="" onChange={vi.fn()} disabled />);
    expect(screen.getByRole("searchbox")).toBeDisabled();
    expect(container.firstElementChild).toHaveClass("field--disabled");
  });
});
