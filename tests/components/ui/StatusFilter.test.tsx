// Tests unitaires du filtre de statuts (src/components/ui/StatusFilter.tsx) : déclencheur avec
// décompte, menu à onglets par dimension, sélection multiple, remise à zéro et clavier.
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import StatusFilter from "../../../src/components/ui/StatusFilter";
import type { StatusOption } from "../../../src/components/ui/StatusFilter";

const PLATES: StatusOption[] = [
  { value: "validated", label: "Validée", variant: "success" },
  { value: "pending", label: "En attente", variant: "warning" },
  { value: "refused", label: "Refusée", variant: "danger" },
];

const GROUPEES: StatusOption[] = [
  { value: "validated", label: "Validée", variant: "success", group: "Validation" },
  { value: "pending", label: "En attente", variant: "warning", group: "Validation" },
  { value: "ai_ok", label: "Contrôle passé", variant: "success", group: "Contrôle qualité" },
  { value: "ai_ko", label: "Contrôle bloqué", variant: "danger", group: "Contrôle qualité" },
];

// Enveloppe contrôlée : le parent détient la liste des statuts retenus.
function FiltreControle({
  options = PLATES,
  initial = [],
  align,
  onChange,
}: {
  options?: StatusOption[];
  initial?: string[];
  align?: "left" | "right";
  onChange?: (v: string[]) => void;
}) {
  const [valeur, setValeur] = useState(initial);
  return (
    <StatusFilter
      options={options}
      value={valeur}
      align={align}
      onChange={(v) => {
        setValeur(v);
        onChange?.(v);
      }}
    />
  );
}

function declencheur() {
  return document.querySelector(".sf__trigger") as HTMLButtonElement;
}

function menu() {
  return document.querySelector(".sf__dropdown") as HTMLElement;
}

// Les boutons du menu, dans l'ordre où on les parcourt à la tabulation.
function boutonsDuMenu() {
  return within(screen.getByRole("group", { name: "Filtrer par statut" })).getAllByRole("button");
}

describe("déclencheur", () => {
  it("affiche l'entonnoir fermé sans décompte", () => {
    render(<FiltreControle />);
    const bouton = screen.getByRole("button", { name: "Filtrer par statut" });
    expect(bouton).toHaveAttribute("aria-expanded", "false");
    expect(bouton).not.toHaveClass("sf__trigger--active");
    expect(bouton.querySelector("svg polygon")).toBeInTheDocument();
    expect(document.querySelector(".sf__count")).not.toBeInTheDocument();
    expect(menu()).not.toBeInTheDocument();
  });

  // Un filtre qui ne porte pas sur des statuts se nomme pour ce qu'il filtre.
  it("se nomme d'après ce qu'il filtre", () => {
    render(
      <StatusFilter options={[]} value={["satisfied"]} onChange={() => {}} ariaLabel="Filtrer par humeur" />
    );
    expect(screen.getByRole("button", { name: "Filtrer par humeur (1 actif)" })).toBeInTheDocument();
  });

  it("affiche le nombre de filtres actifs et le signale dans le libellé", () => {
    render(<FiltreControle initial={["validated", "pending"]} />);
    const bouton = screen.getByRole("button", { name: "Filtrer par statut (2 actifs)" });
    expect(bouton).toHaveClass("sf__trigger--active");
    expect(document.querySelector(".sf__count")).toHaveTextContent("2");
  });

  it("marque le déclencheur ouvert et referme au second clic", async () => {
    render(<FiltreControle />);
    await userEvent.click(declencheur());
    expect(declencheur()).toHaveClass("sf__trigger--open");
    expect(declencheur()).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("group", { name: "Filtrer par statut" })).toBeInTheDocument();
    await userEvent.click(declencheur());
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
  });

  it("désigne le menu qu'il contrôle, seulement quand ce menu est ouvert", async () => {
    render(<FiltreControle />);
    expect(declencheur()).not.toHaveAttribute("aria-controls");
    await userEvent.click(declencheur());
    const groupe = screen.getByRole("group", { name: "Filtrer par statut" });
    expect(groupe.id).not.toBe("");
    expect(declencheur()).toHaveAttribute("aria-controls", groupe.id);
  });

  it("donne au menu le nom du filtre, sans le décompte", async () => {
    render(
      <StatusFilter
        options={PLATES}
        value={["validated"]}
        onChange={() => {}}
        ariaLabel="Filtrer par humeur"
      />
    );
    await userEvent.click(declencheur());
    expect(screen.getByRole("group", { name: "Filtrer par humeur" })).toBeInTheDocument();
  });
});

describe("menu plat", () => {
  it("liste tous les statuts en boutons bascule, sans onglet, avec leurs pastilles", async () => {
    render(<FiltreControle />);
    await userEvent.click(declencheur());
    const statuts = boutonsDuMenu();
    expect(statuts.map((s) => s.textContent)).toEqual(["Validée", "En attente", "Refusée"]);
    for (const statut of statuts) {
      expect(statut).toHaveAttribute("aria-pressed", "false");
    }
    expect(statuts[0].querySelector(".badge")).toHaveClass("badge--success");
    expect(statuts[2].querySelector(".badge")).toHaveClass("badge--danger");
  });

  // L'icône propre à une option remplace celle de sa variante.
  it("pose l'icône propre à une option à la place de celle de sa variante", async () => {
    render(
      <FiltreControle
        options={[
          { ...PLATES[0], icon: <svg data-testid="icone-propre" /> },
          { ...PLATES[1], icon: null },
          PLATES[2],
        ]}
      />
    );
    await userEvent.click(declencheur());
    const [propre, sansIcone, parDefaut] = boutonsDuMenu();
    expect(propre.querySelector("[data-testid='icone-propre']")).toBeInTheDocument();
    expect(sansIcone.querySelector("svg")).toBeNull();
    expect(parDefaut.querySelector("svg")).toBeInTheDocument();
  });

  it("aligne le menu à droite sur demande", async () => {
    render(<FiltreControle align="right" />);
    await userEvent.click(declencheur());
    expect(menu()).toHaveClass("sf__dropdown--right");
  });

  it("aligne le menu à gauche par défaut", async () => {
    render(<FiltreControle />);
    await userEvent.click(declencheur());
    expect(menu()).not.toHaveClass("sf__dropdown--right");
  });

  it("coche puis décoche un statut sans refermer le menu", async () => {
    const onChange = vi.fn();
    render(<FiltreControle onChange={onChange} />);
    await userEvent.click(declencheur());
    await userEvent.click(screen.getByRole("button", { name: "Validée" }));
    expect(onChange).toHaveBeenLastCalledWith(["validated"]);
    const statut = screen.getByRole("button", { name: "Validée" });
    expect(statut).toHaveClass("sf__option--selected");
    expect(statut).toHaveAttribute("aria-pressed", "true");
    expect(statut.querySelector(".sf__coche")).toBeInTheDocument();

    await userEvent.click(statut);
    expect(onChange).toHaveBeenLastCalledWith([]);
    expect(screen.getByRole("button", { name: "Validée" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Validée" })).not.toHaveClass("sf__option--selected");
    expect(screen.getByRole("group", { name: "Filtrer par statut" })).toBeInTheDocument();
  });

  it("cumule plusieurs statuts", async () => {
    const onChange = vi.fn();
    render(<FiltreControle onChange={onChange} />);
    await userEvent.click(declencheur());
    await userEvent.click(screen.getByRole("button", { name: "Validée" }));
    await userEvent.click(screen.getByRole("button", { name: "Refusée" }));
    expect(onChange).toHaveBeenLastCalledWith(["validated", "refused"]);
  });
});

describe("remise à zéro", () => {
  it("n'affiche pas le bouton sans filtre actif", async () => {
    render(<FiltreControle />);
    await userEvent.click(declencheur());
    expect(screen.queryByRole("button", { name: "Tout effacer" })).not.toBeInTheDocument();
  });

  it("vide tous les statuts retenus", async () => {
    const onChange = vi.fn();
    render(<FiltreControle initial={["validated", "refused"]} onChange={onChange} />);
    await userEvent.click(declencheur());
    await userEvent.click(screen.getByRole("button", { name: "Tout effacer" }));
    expect(onChange).toHaveBeenCalledWith([]);
    expect(screen.queryByRole("button", { name: "Tout effacer" })).not.toBeInTheDocument();
  });
});

describe("menu à onglets", () => {
  it("n'affiche que la première dimension et ses statuts", async () => {
    render(<FiltreControle options={GROUPEES} />);
    await userEvent.click(declencheur());
    // Les onglets de dimension d'abord, puis les statuts de la dimension affichée.
    expect(boutonsDuMenu().map((b) => b.textContent)).toEqual([
      "Validation",
      "Contrôle qualité",
      "Validée",
      "En attente",
    ]);
    const validation = screen.getByRole("button", { name: "Validation" });
    expect(validation).toHaveClass("sf__tab--active");
    expect(validation).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Contrôle qualité" })).toHaveAttribute(
      "aria-pressed",
      "false"
    );
  });

  it("bascule sur la seconde dimension", async () => {
    render(<FiltreControle options={GROUPEES} />);
    await userEvent.click(declencheur());
    await userEvent.click(screen.getByRole("button", { name: "Contrôle qualité" }));
    const controle = screen.getByRole("button", { name: "Contrôle qualité" });
    expect(controle).toHaveClass("sf__tab--active");
    expect(controle).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Validation" })).toHaveAttribute("aria-pressed", "false");
    expect(boutonsDuMenu().map((b) => b.textContent)).toEqual([
      "Validation",
      "Contrôle qualité",
      "Contrôle passé",
      "Contrôle bloqué",
    ]);
  });

  it("signale par un point une dimension masquée qui porte des filtres actifs", async () => {
    render(<FiltreControle options={GROUPEES} initial={["ai_ko"]} />);
    await userEvent.click(declencheur());
    const validation = screen.getByRole("button", { name: "Validation" });
    // Le point se dit aussi au lecteur d'écran, dans le nom de l'onglet.
    const controle = screen.getByRole("button", { name: "Contrôle qualité (filtres actifs)" });
    expect(validation.querySelector(".sf__tab-dot")).not.toBeInTheDocument();
    expect(controle.querySelector(".sf__tab-dot")).toBeInTheDocument();
  });

  it("coche un statut de la dimension affichée", async () => {
    const onChange = vi.fn();
    render(<FiltreControle options={GROUPEES} onChange={onChange} />);
    await userEvent.click(declencheur());
    await userEvent.click(screen.getByRole("button", { name: "Contrôle qualité" }));
    await userEvent.click(screen.getByRole("button", { name: "Contrôle bloqué" }));
    expect(onChange).toHaveBeenLastCalledWith(["ai_ko"]);
    expect(screen.getByRole("button", { name: "Contrôle bloqué" })).toHaveAttribute("aria-pressed", "true");
  });

  it("n'affiche pas d'onglet pour une dimension unique et masque les statuts sans dimension", async () => {
    // Comportement constaté : dès qu'une option porte un groupe, les options sans groupe
    // disparaissent du menu, sans onglet pour y accéder.
    render(
      <FiltreControle
        options={[
          { value: "validated", label: "Validée", variant: "success", group: "Validation" },
          { value: "orpheline", label: "Sans dimension", variant: "default" },
        ]}
      />
    );
    await userEvent.click(declencheur());
    expect(boutonsDuMenu().map((b) => b.textContent)).toEqual(["Validée"]);
  });
});

describe("clavier", () => {
  it("referme le menu à Échap et rend le focus au déclencheur", async () => {
    render(<FiltreControle />);
    await userEvent.click(declencheur());
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Validée" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
    expect(declencheur()).toHaveFocus();
  });

  // La fenêtre qui contient le filtre écoute Échap sur window (Modal) : seul le menu doit se
  // fermer.
  it("ne laisse pas remonter Échap à la fenêtre quand le menu est ouvert", async () => {
    const onFenetre = vi.fn();
    window.addEventListener("keydown", onFenetre);
    try {
      render(<FiltreControle />);
      await userEvent.click(declencheur());
      await userEvent.keyboard("{Escape}");
      expect(screen.queryByRole("group")).not.toBeInTheDocument();
      expect(onFenetre).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener("keydown", onFenetre);
    }
  });

  it("laisse remonter Échap à la fenêtre quand le menu est fermé", async () => {
    const onFenetre = vi.fn();
    window.addEventListener("keydown", onFenetre);
    try {
      render(<FiltreControle />);
      declencheur().focus();
      await userEvent.keyboard("{Escape}");
      expect(onFenetre).toHaveBeenCalledTimes(1);
      expect(onFenetre.mock.calls[0][0]).toHaveProperty("key", "Escape");
    } finally {
      window.removeEventListener("keydown", onFenetre);
    }
  });

  it("ignore les autres touches quand le menu est ouvert", async () => {
    render(<FiltreControle />);
    await userEvent.click(declencheur());
    await userEvent.keyboard("a");
    expect(screen.getByRole("group", { name: "Filtrer par statut" })).toBeInTheDocument();
  });
});

describe("fermeture au clic extérieur", () => {
  it("referme le menu au clic hors du composant", async () => {
    render(<FiltreControle />);
    await userEvent.click(declencheur());
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
  });

  it("garde le menu ouvert au clic dans le composant", async () => {
    render(<FiltreControle />);
    await userEvent.click(declencheur());
    fireEvent.mouseDown(screen.getByRole("group", { name: "Filtrer par statut" }));
    expect(screen.getByRole("group", { name: "Filtrer par statut" })).toBeInTheDocument();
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
