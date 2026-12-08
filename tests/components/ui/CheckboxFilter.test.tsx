// Tests unitaires du filtre à cases à cocher (src/components/ui/CheckboxFilter.tsx) : menu avec
// recherche, sélection multiple, remise à zéro et fermeture au clic extérieur.
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import CheckboxFilter from "../../../src/components/ui/CheckboxFilter";
import type { CheckboxFilterOption } from "../../../src/components/ui/CheckboxFilter";

const OPTIONS: CheckboxFilterOption[] = [
  { value: "CD01", label: "Nord" },
  { value: "CD02", label: "Sud-Ouest" },
  { value: "CD03", label: "Île-de-France" },
];

// Enveloppe contrôlée : le parent détient la liste des codes cochés.
function FiltreControle({
  options = OPTIONS,
  initial = [],
  align,
  searchLabel,
  ariaLabel,
  onChange,
}: {
  options?: CheckboxFilterOption[];
  initial?: string[];
  align?: "left" | "right";
  searchLabel?: string;
  ariaLabel?: string;
  onChange?: (v: string[]) => void;
}) {
  const [valeur, setValeur] = useState(initial);
  return (
    <CheckboxFilter
      options={options}
      value={valeur}
      align={align}
      searchLabel={searchLabel}
      ariaLabel={ariaLabel}
      onChange={(v) => {
        setValeur(v);
        onChange?.(v);
      }}
    />
  );
}

function declencheur() {
  return document.querySelector(".cbf__trigger") as HTMLButtonElement;
}

function menu() {
  return document.querySelector(".cbf__dropdown") as HTMLElement;
}

function recherche() {
  return document.querySelector(".search-bar__input") as HTMLInputElement;
}

describe("déclencheur", () => {
  it("affiche l'entonnoir fermé avec le libellé accessible par défaut", () => {
    render(<FiltreControle />);
    const bouton = screen.getByRole("button", { name: "Filtrer" });
    expect(bouton).toHaveAttribute("aria-expanded", "false");
    expect(bouton).not.toHaveClass("cbf__trigger--active");
    expect(bouton.querySelector("svg polygon")).toBeInTheDocument();
    expect(menu()).not.toBeInTheDocument();
  });

  it("respecte le libellé accessible fourni", () => {
    render(<FiltreControle ariaLabel="Filtrer par catégorie" />);
    expect(screen.getByRole("button", { name: "Filtrer par catégorie" })).toBeInTheDocument();
  });

  it("marque le déclencheur actif dès qu'une option est cochée", () => {
    render(<FiltreControle initial={["CD01"]} />);
    expect(declencheur()).toHaveClass("cbf__trigger--active");
  });

  it("ouvre puis referme le menu au clic", async () => {
    render(<FiltreControle />);
    await userEvent.click(declencheur());
    expect(declencheur()).toHaveClass("cbf__trigger--open");
    expect(declencheur()).toHaveAttribute("aria-expanded", "true");
    expect(menu()).toBeInTheDocument();
    await userEvent.click(declencheur());
    expect(menu()).not.toBeInTheDocument();
  });
});

describe("contenu du menu", () => {
  it("affiche la barre de recherche et une case par option", async () => {
    render(<FiltreControle />);
    await userEvent.click(declencheur());
    expect(screen.getByLabelText("Rechercher")).toBe(recherche());
    const cases = screen.getAllByRole("checkbox");
    expect(cases).toHaveLength(3);
    expect(screen.getByRole("group", { name: "Filtrer" })).toBeInTheDocument();
    expect(screen.getByText("Île-de-France")).toBeInTheDocument();
  });

  it("respecte le libellé de recherche fourni", async () => {
    render(<FiltreControle searchLabel="Chercher un code" />);
    await userEvent.click(declencheur());
    expect(screen.getByLabelText("Chercher un code")).toBeInTheDocument();
  });

  it("aligne le menu à droite sur demande", async () => {
    render(<FiltreControle align="right" />);
    await userEvent.click(declencheur());
    expect(menu()).toHaveClass("cbf__dropdown--right");
  });

  it("aligne le menu à gauche par défaut", async () => {
    render(<FiltreControle />);
    await userEvent.click(declencheur());
    expect(menu()).not.toHaveClass("cbf__dropdown--right");
  });

  it("marque la ligne des options cochées", async () => {
    render(<FiltreControle initial={["CD02"]} />);
    await userEvent.click(declencheur());
    const lignes = Array.from(document.querySelectorAll(".cbf__row"));
    expect(lignes[0]).not.toHaveClass("cbf__row--selected");
    expect(lignes[1]).toHaveClass("cbf__row--selected");
    expect(screen.getAllByRole("checkbox")[1]).toBeChecked();
  });
});

describe("sélection", () => {
  it("coche puis décoche une option sans refermer le menu", async () => {
    const onChange = vi.fn();
    render(<FiltreControle onChange={onChange} />);
    await userEvent.click(declencheur());
    await userEvent.click(screen.getByLabelText("Nord"));
    expect(onChange).toHaveBeenLastCalledWith(["CD01"]);
    await userEvent.click(screen.getByLabelText("Nord"));
    expect(onChange).toHaveBeenLastCalledWith([]);
    expect(menu()).toBeInTheDocument();
  });

  it("cumule plusieurs options", async () => {
    const onChange = vi.fn();
    render(<FiltreControle onChange={onChange} />);
    await userEvent.click(declencheur());
    await userEvent.click(screen.getByLabelText("Nord"));
    await userEvent.click(screen.getByLabelText("Sud-Ouest"));
    expect(onChange).toHaveBeenLastCalledWith(["CD01", "CD02"]);
  });
});

describe("recherche", () => {
  it("filtre les options sans tenir compte de la casse", async () => {
    render(<FiltreControle />);
    await userEvent.click(declencheur());
    await userEvent.type(recherche(), "SUD");
    expect(screen.getAllByRole("checkbox")).toHaveLength(1);
    expect(screen.getByLabelText("Sud-Ouest")).toBeInTheDocument();
  });

  it("affiche le message vide quand rien ne correspond", async () => {
    render(<FiltreControle />);
    await userEvent.click(declencheur());
    await userEvent.type(recherche(), "zzz");
    expect(screen.getByText("Aucun résultat.")).toHaveClass("cbf__empty");
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
  });

  it("ignore un terme réduit à des espaces", async () => {
    render(<FiltreControle />);
    await userEvent.click(declencheur());
    await userEvent.type(recherche(), "  ");
    expect(screen.getAllByRole("checkbox")).toHaveLength(3);
  });

  it("repart d'une recherche vide à chaque réouverture", async () => {
    render(<FiltreControle />);
    await userEvent.click(declencheur());
    await userEvent.type(recherche(), "nord");
    await userEvent.click(declencheur());
    await userEvent.click(declencheur());
    expect(recherche()).toHaveValue("");
    expect(screen.getAllByRole("checkbox")).toHaveLength(3);
  });
});

describe("remise à zéro", () => {
  it("n'affiche pas le bouton sans option cochée", async () => {
    render(<FiltreControle />);
    await userEvent.click(declencheur());
    expect(document.querySelector(".cbf__clear")).not.toBeInTheDocument();
  });

  it("décoche tout et affiche le décompte", async () => {
    const onChange = vi.fn();
    render(<FiltreControle initial={["CD01", "CD03"]} onChange={onChange} />);
    await userEvent.click(declencheur());
    const bouton = screen.getByRole("button", { name: "Tout décocher (2)" });
    await userEvent.click(bouton);
    expect(onChange).toHaveBeenCalledWith([]);
    expect(document.querySelector(".cbf__clear")).not.toBeInTheDocument();
  });
});

describe("fermeture au clic extérieur", () => {
  it("referme le menu et vide la recherche", async () => {
    render(<FiltreControle />);
    await userEvent.click(declencheur());
    await userEvent.type(recherche(), "nord");
    fireEvent.mouseDown(document.body);
    expect(menu()).not.toBeInTheDocument();
    await userEvent.click(declencheur());
    expect(recherche()).toHaveValue("");
  });

  it("garde le menu ouvert au clic dans le menu", async () => {
    render(<FiltreControle />);
    await userEvent.click(declencheur());
    fireEvent.mouseDown(menu());
    expect(menu()).toBeInTheDocument();
  });

  it("retire l'écouteur de clic extérieur à la fermeture", async () => {
    const retrait = vi.spyOn(document, "removeEventListener");
    try {
      render(<FiltreControle />);
      await userEvent.click(declencheur());
      await userEvent.click(declencheur());
      expect(retrait.mock.calls.some(([type]) => type === "mousedown")).toBe(true);
    } finally {
      retrait.mockRestore();
    }
  });
});
