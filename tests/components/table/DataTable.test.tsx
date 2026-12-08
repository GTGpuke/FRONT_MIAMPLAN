import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import DataTable from "../../../src/components/table/DataTable";
import type { DataTableColumn } from "../../../src/components/table/DataTable";

/* Tests unitaires du tableau générique du design system (src/components/table/DataTable.tsx).
   Branche non couverte, inatteignable : la garde « if (!pagination) return » de changePage. Seuls
   les boutons et le champ de la pagination l'appellent, et ils ne sont RENDUS que si une
   pagination est fournie. Le typage l'impose, l'exécution non. */

interface Ligne {
  id: string;
  nom: string;
  ville: string;
}

const LIGNES: Ligne[] = [
  { id: "a", nom: "Atelier du Centre", ville: "Lyon" },
  { id: "b", nom: "Atelier des Halles", ville: "Nantes" },
];

const COLONNES: DataTableColumn<Ligne>[] = [
  { key: "nom", label: "Nom", render: (l) => l.nom },
  { key: "ville", label: "Ville", render: (l) => l.ville },
];

function largeurMini(container: HTMLElement) {
  const table = container.querySelector("table") as HTMLTableElement;
  return table.style.getPropertyValue("--data-table-min-width");
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("rendu de base", () => {
  it("affiche les en-têtes et une cellule par colonne et par ligne", () => {
    render(<DataTable columns={COLONNES} rows={LIGNES} getRowKey={(l) => l.id} />);
    expect(screen.getByRole("columnheader", { name: "Nom" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Ville" })).toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(3);
    expect(screen.getByText("Atelier du Centre")).toBeInTheDocument();
    expect(screen.getByText("Nantes")).toBeInTheDocument();
  });

  it("pose la classe de colonne sur les cellules et celle d'en-tête sur le th", () => {
    const colonnes: DataTableColumn<Ligne>[] = [
      { key: "nom", label: "Nom", className: "cellule-nom", headerClassName: "entete-nom", render: (l) => l.nom },
    ];
    render(<DataTable columns={colonnes} rows={LIGNES} getRowKey={(l) => l.id} />);
    expect(screen.getByRole("columnheader", { name: "Nom" })).toHaveClass("entete-nom");
    expect(screen.getByText("Atelier du Centre")).toHaveClass("cellule-nom");
  });

  it("affiche le contenu d'en-tête additionnel d'une colonne non triable", () => {
    const colonnes: DataTableColumn<Ligne>[] = [
      { key: "nom", label: "Nom", headerExtra: <span data-testid="extra" />, render: (l) => l.nom },
    ];
    render(<DataTable columns={colonnes} rows={LIGNES} getRowKey={(l) => l.id} />);
    expect(screen.getByTestId("extra")).toBeInTheDocument();
  });

  it("place le contenu additionnel DANS le bouton de tri d'une colonne triable", () => {
    const colonnes: DataTableColumn<Ligne>[] = [
      { key: "nom", label: "Nom", sortable: true, headerExtra: <span data-testid="extra" />, render: (l) => l.nom },
    ];
    render(<DataTable columns={colonnes} rows={LIGNES} getRowKey={(l) => l.id} onSortChange={vi.fn()} />);
    const bouton = screen.getByRole("button");
    expect(within(bouton).getByTestId("extra")).toBeInTheDocument();
  });

  it("génère un élément de colgroup par colonne, avec la largeur demandée", () => {
    const colonnes: DataTableColumn<Ligne>[] = [
      { key: "nom", label: "Nom", width: 120, render: (l) => l.nom },
      { key: "ville", label: "Ville", width: "30%", render: (l) => l.ville },
      { key: "vide", label: "Vide", render: () => null },
    ];
    const { container } = render(<DataTable columns={colonnes} rows={LIGNES} getRowKey={(l) => l.id} />);
    const cols = Array.from(container.querySelectorAll("col"));
    expect(cols).toHaveLength(3);
    expect(cols[0].style.width).toBe("120px");
    expect(cols[1].style.width).toBe("30%");
    expect(cols[2].style.width).toBe("");
  });
});

describe("largeur minimale calculée", () => {
  it("somme les largeurs en pixels, les largeurs texte en px et 80 par défaut", () => {
    const colonnes: DataTableColumn<Ligne>[] = [
      { key: "a", width: 100, render: () => null },
      { key: "b", width: "120px", render: () => null },
      { key: "c", minWidth: 50, render: () => null },
      { key: "d", render: () => null },
    ];
    const { container } = render(<DataTable columns={colonnes} rows={[]} getRowKey={() => "x"} />);
    expect(largeurMini(container)).toBe("350px");
  });

  it("retombe sur la largeur mini ou 80 quand la largeur n'est pas exprimée en pixels", () => {
    const colonnes: DataTableColumn<Ligne>[] = [
      { key: "a", width: "30%", minWidth: 200, render: () => null },
      { key: "b", width: "2rem", render: () => null },
    ];
    const { container } = render(<DataTable columns={colonnes} rows={[]} getRowKey={() => "x"} />);
    expect(largeurMini(container)).toBe("280px");
  });

  it("privilégie la largeur mini passée en props, en nombre comme en texte", () => {
    const { container, rerender } = render(
      <DataTable columns={COLONNES} rows={[]} getRowKey={() => "x"} minWidth={900} />,
    );
    expect(largeurMini(container)).toBe("900px");
    rerender(<DataTable columns={COLONNES} rows={[]} getRowKey={() => "x"} minWidth="60rem" />);
    expect(largeurMini(container)).toBe("60rem");
  });

  it("vaut 0px sans aucune colonne", () => {
    const { container } = render(<DataTable columns={[]} rows={[]} getRowKey={() => "x"} />);
    expect(largeurMini(container)).toBe("0px");
  });
});

describe("état vide et chargement", () => {
  it("affiche le message vide par défaut sur une seule cellule de la largeur du tableau", () => {
    render(<DataTable columns={COLONNES} rows={[]} getRowKey={(l: Ligne) => l.id} />);
    const cellule = screen.getByText("Aucun résultat trouvé.");
    expect(cellule).toHaveAttribute("colspan", "2");
    expect(cellule).toHaveClass("data-table__empty");
  });

  it("respecte le message vide fourni", () => {
    render(<DataTable columns={COLONNES} rows={[]} getRowKey={(l: Ligne) => l.id} emptyMessage="Aucun atelier." />);
    expect(screen.getByText("Aucun atelier.")).toBeInTheDocument();
  });

  it("remplace le message vide par le message de chargement pendant le chargement", () => {
    render(<DataTable columns={COLONNES} rows={[]} getRowKey={(l: Ligne) => l.id} loading />);
    expect(screen.getByText("Chargement…")).toBeInTheDocument();
    expect(screen.queryByText("Aucun résultat trouvé.")).not.toBeInTheDocument();
  });

  it("respecte le message de chargement fourni", () => {
    render(
      <DataTable columns={COLONNES} rows={[]} getRowKey={(l: Ligne) => l.id} loading loadingMessage="Lecture..." />,
    );
    expect(screen.getByText("Lecture...")).toBeInTheDocument();
  });

  it("marque le tableau en chargement, y compris avec des lignes déjà affichées", () => {
    const { container, rerender } = render(
      <DataTable columns={COLONNES} rows={LIGNES} getRowKey={(l) => l.id} />,
    );
    expect(container.querySelector("table")).not.toHaveClass("data-table--loading");
    rerender(<DataTable columns={COLONNES} rows={LIGNES} getRowKey={(l) => l.id} loading />);
    expect(container.querySelector("table")).toHaveClass("data-table--loading");
    // Les lignes déjà chargées restent visibles sous le voile de chargement.
    expect(screen.getByText("Atelier du Centre")).toBeInTheDocument();
  });
});

describe("clé de ligne", () => {
  it("demande sa clé à chaque ligne affichée", () => {
    const getRowKey = vi.fn((l: Ligne) => l.id);
    render(<DataTable columns={COLONNES} rows={LIGNES} getRowKey={getRowKey} />);
    expect(getRowKey).toHaveBeenCalledWith(LIGNES[0]);
    expect(getRowKey).toHaveBeenCalledWith(LIGNES[1]);
  });

  it("retire toutes les anciennes lignes au changement de jeu de données", () => {
    const { rerender } = render(<DataTable columns={COLONNES} rows={LIGNES} getRowKey={(l) => l.id} />);
    rerender(
      <DataTable
        columns={COLONNES}
        rows={[{ id: "c", nom: "Atelier Neuf", ville: "Brest" }]}
        getRowKey={(l) => l.id}
      />,
    );
    expect(screen.getByText("Atelier Neuf")).toBeInTheDocument();
    expect(screen.queryByText("Atelier du Centre")).not.toBeInTheDocument();
    expect(screen.queryByText("Atelier des Halles")).not.toBeInTheDocument();
  });

  it("signale une clé de ligne dupliquée : React refuse de garantir le rendu", () => {
    const erreur = vi.spyOn(console, "error").mockImplementation(() => {});
    render(<DataTable columns={COLONNES} rows={LIGNES} getRowKey={() => "meme-cle"} />);
    expect(erreur).toHaveBeenCalled();
    expect(erreur.mock.calls.flat().join(" ")).toContain("same key");
  });

  it("accepte une clé numérique", () => {
    render(<DataTable columns={COLONNES} rows={LIGNES} getRowKey={(l) => LIGNES.indexOf(l)} />);
    expect(screen.getAllByRole("row")).toHaveLength(3);
  });
});

describe("tri", () => {
  it("ne rend un bouton de tri que sur les colonnes triables", () => {
    const colonnes: DataTableColumn<Ligne>[] = [
      { key: "nom", label: "Nom", sortable: true, render: (l) => l.nom },
      { key: "ville", label: "Ville", render: (l) => l.ville },
    ];
    render(<DataTable columns={colonnes} rows={LIGNES} getRowKey={(l) => l.id} onSortChange={vi.fn()} />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("trie en ascendant au premier clic", async () => {
    const onSortChange = vi.fn();
    const colonnes: DataTableColumn<Ligne>[] = [
      { key: "nom", label: "Nom", sortable: true, render: (l) => l.nom },
    ];
    render(<DataTable columns={colonnes} rows={LIGNES} getRowKey={(l) => l.id} onSortChange={onSortChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Nom" }));
    expect(onSortChange).toHaveBeenCalledWith({ column: "nom", direction: "asc" });
  });

  it("bascule en descendant quand la colonne est déjà triée en ascendant", async () => {
    const onSortChange = vi.fn();
    const colonnes: DataTableColumn<Ligne>[] = [
      { key: "nom", label: "Nom", sortable: true, render: (l) => l.nom },
    ];
    render(
      <DataTable
        columns={colonnes}
        rows={LIGNES}
        getRowKey={(l) => l.id}
        sort={{ column: "nom", direction: "asc" }}
        onSortChange={onSortChange}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Nom" }));
    expect(onSortChange).toHaveBeenCalledWith({ column: "nom", direction: "desc" });
  });

  it("repart en ascendant depuis un tri descendant", async () => {
    const onSortChange = vi.fn();
    const colonnes: DataTableColumn<Ligne>[] = [
      { key: "nom", label: "Nom", sortable: true, render: (l) => l.nom },
    ];
    render(
      <DataTable
        columns={colonnes}
        rows={LIGNES}
        getRowKey={(l) => l.id}
        sort={{ column: "nom", direction: "desc" }}
        onSortChange={onSortChange}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Nom" }));
    expect(onSortChange).toHaveBeenCalledWith({ column: "nom", direction: "asc" });
  });

  it("utilise la clé de tri dédiée quand elle diffère de la clé de colonne", async () => {
    const onSortChange = vi.fn();
    const colonnes: DataTableColumn<Ligne>[] = [
      { key: "nom", label: "Nom", sortable: true, sortKey: "name", render: (l) => l.nom },
    ];
    render(<DataTable columns={colonnes} rows={LIGNES} getRowKey={(l) => l.id} onSortChange={onSortChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Nom" }));
    expect(onSortChange).toHaveBeenCalledWith({ column: "name", direction: "asc" });
  });

  it("ignore le clic quand aucun gestionnaire de tri n'est fourni", async () => {
    const colonnes: DataTableColumn<Ligne>[] = [
      { key: "nom", label: "Nom", sortable: true, render: (l) => l.nom },
    ];
    render(<DataTable columns={colonnes} rows={LIGNES} getRowKey={(l) => l.id} />);
    await userEvent.click(screen.getByRole("button", { name: "Nom" }));
    expect(screen.getByRole("button", { name: "Nom" })).toBeInTheDocument();
  });

  it("renseigne aria-sort seulement sur les colonnes triables", () => {
    const colonnes: DataTableColumn<Ligne>[] = [
      { key: "nom", label: "Nom", sortable: true, render: (l) => l.nom },
      { key: "ville", label: "Ville", render: (l) => l.ville },
    ];
    render(<DataTable columns={colonnes} rows={LIGNES} getRowKey={(l) => l.id} onSortChange={vi.fn()} />);
    expect(screen.getByRole("columnheader", { name: "Nom" })).toHaveAttribute("aria-sort", "none");
    expect(screen.getByRole("columnheader", { name: "Ville" })).not.toHaveAttribute("aria-sort");
  });

  it("annonce la direction du tri actif", () => {
    const colonnes: DataTableColumn<Ligne>[] = [
      { key: "nom", label: "Nom", sortable: true, render: (l) => l.nom },
    ];
    const { rerender } = render(
      <DataTable
        columns={colonnes}
        rows={LIGNES}
        getRowKey={(l) => l.id}
        sort={{ column: "nom", direction: "asc" }}
        onSortChange={vi.fn()}
      />,
    );
    expect(screen.getByRole("columnheader", { name: "Nom" })).toHaveAttribute("aria-sort", "ascending");
    rerender(
      <DataTable
        columns={colonnes}
        rows={LIGNES}
        getRowKey={(l) => l.id}
        sort={{ column: "nom", direction: "desc" }}
        onSortChange={vi.fn()}
      />,
    );
    expect(screen.getByRole("columnheader", { name: "Nom" })).toHaveAttribute("aria-sort", "descending");
  });

  it("met en avant la flèche correspondant à la direction active", () => {
    const colonnes: DataTableColumn<Ligne>[] = [
      { key: "nom", label: "Nom", sortable: true, render: (l) => l.nom },
    ];
    const { container, rerender } = render(
      <DataTable columns={colonnes} rows={LIGNES} getRowKey={(l) => l.id} onSortChange={vi.fn()} />,
    );
    expect(container.querySelectorAll(".data-table__sort-path--active")).toHaveLength(0);

    rerender(
      <DataTable
        columns={colonnes}
        rows={LIGNES}
        getRowKey={(l) => l.id}
        sort={{ column: "nom", direction: "asc" }}
        onSortChange={vi.fn()}
      />,
    );
    let actives = container.querySelectorAll(".data-table__sort-path--active");
    expect(actives).toHaveLength(1);
    expect(actives[0]).toHaveAttribute("d", "M1 6L5 2L9 6");

    rerender(
      <DataTable
        columns={colonnes}
        rows={LIGNES}
        getRowKey={(l) => l.id}
        sort={{ column: "nom", direction: "desc" }}
        onSortChange={vi.fn()}
      />,
    );
    actives = container.querySelectorAll(".data-table__sort-path--active");
    expect(actives).toHaveLength(1);
    expect(actives[0]).toHaveAttribute("d", "M1 10L5 14L9 10");
  });
});

describe("clic sur une ligne", () => {
  it("rend les lignes cliquables et transmet la ligne cliquée", async () => {
    const onRowClick = vi.fn();
    const { container } = render(
      <DataTable columns={COLONNES} rows={LIGNES} getRowKey={(l) => l.id} onRowClick={onRowClick} />,
    );
    const lignes = container.querySelectorAll("tbody tr");
    expect(lignes[0]).toHaveClass("data-table__row", "data-table__row--clickable");
    await userEvent.click(screen.getByText("Atelier des Halles"));
    expect(onRowClick).toHaveBeenCalledWith(LIGNES[1]);
  });

  it("laisse les lignes non cliquables sans le modificateur dédié", () => {
    const { container } = render(<DataTable columns={COLONNES} rows={LIGNES} getRowKey={(l) => l.id} />);
    expect(container.querySelector("tbody tr")).not.toHaveClass("data-table__row--clickable");
    // Ni atteignable au clavier : seule une ligne qui s'ouvre prend place dans la tabulation.
    expect(container.querySelector("tbody tr")).not.toHaveAttribute("tabindex");
  });

  /* Une ligne cliquable s'ouvre aussi au clavier : Tab l'atteint, Entrée l'ouvre. Entrée
     sur un élément DE la ligne (ici un champ, qui reçoit Entrée sans produire de clic) n'ouvre rien. */
  it("ouvre une ligne au clavier, mais pas depuis un élément de la ligne", async () => {
    const onRowClick = vi.fn();
    const colonnes: DataTableColumn<Ligne>[] = [
      ...COLONNES,
      { key: "action", label: "", render: () => <input aria-label="Saisie de la ligne" /> },
    ];
    const { container } = render(
      <DataTable columns={colonnes} rows={LIGNES} getRowKey={(l) => l.id} onRowClick={onRowClick} />,
    );
    const premiere = container.querySelector("tbody tr") as HTMLElement;
    expect(premiere).toHaveAttribute("tabindex", "0");

    premiere.focus();
    await userEvent.keyboard("{Enter}");
    expect(onRowClick).toHaveBeenCalledWith(LIGNES[0]);

    onRowClick.mockClear();
    (screen.getAllByLabelText("Saisie de la ligne")[0] as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    expect(onRowClick).not.toHaveBeenCalled();
  });

  /* Quand toutes les lignes ne s'ouvrent pas : une ligne inerte n'a ni main au
     survol, ni place dans la tabulation, et ne réagit ni au clic ni à Entrée. */
  it("laisse inertes les lignes qui ne s'ouvrent pas", async () => {
    const onRowClick = vi.fn();
    const { container } = render(
      <DataTable
        columns={COLONNES}
        rows={LIGNES}
        getRowKey={(l) => l.id}
        onRowClick={onRowClick}
        isRowClickable={(l) => l.id === "b"}
      />,
    );
    const [inerte, ouvrable] = container.querySelectorAll<HTMLElement>("tbody tr");
    expect(inerte).not.toHaveClass("data-table__row--clickable");
    expect(inerte).not.toHaveAttribute("tabindex");
    expect(ouvrable).toHaveClass("data-table__row--clickable");
    expect(ouvrable).toHaveAttribute("tabindex", "0");

    await userEvent.click(screen.getByText("Atelier du Centre"));
    inerte.focus();
    await userEvent.keyboard("{Enter}");
    expect(onRowClick).not.toHaveBeenCalled();

    await userEvent.click(screen.getByText("Atelier des Halles"));
    expect(onRowClick).toHaveBeenCalledWith(LIGNES[1]);
  });

  it("ajoute la classe de ligne fournie et ignore une valeur absente", () => {
    const { container } = render(
      <DataTable
        columns={COLONNES}
        rows={LIGNES}
        getRowKey={(l) => l.id}
        rowClassName={(l) => (l.id === "a" ? "ligne-grisee" : undefined)}
      />,
    );
    const lignes = container.querySelectorAll("tbody tr");
    expect(lignes[0]).toHaveClass("data-table__row", "ligne-grisee");
    expect(lignes[1]).toHaveClass("data-table__row");
    expect(lignes[1].className).toBe("data-table__row");
  });
});

describe("lignes de remplissage", () => {
  it("complète la page jusqu'à la taille de page, hors lecture d'écran", () => {
    const { container } = render(
      <DataTable
        columns={COLONNES}
        rows={LIGNES}
        getRowKey={(l) => l.id}
        pagination={{ page: 1, pageSize: 5, totalItems: 12, onPageChange: vi.fn() }}
      />,
    );
    const remplissage = container.querySelectorAll(".data-table__row--placeholder");
    expect(remplissage).toHaveLength(3);
    expect(remplissage[0]).toHaveAttribute("aria-hidden", "true");
    expect(remplissage[0].querySelectorAll("td")).toHaveLength(2);
  });

  it("n'ajoute aucun remplissage quand la page est pleine ou débordante", () => {
    const { container } = render(
      <DataTable
        columns={COLONNES}
        rows={LIGNES}
        getRowKey={(l) => l.id}
        pagination={{ page: 1, pageSize: 1, totalItems: 12, onPageChange: vi.fn() }}
      />,
    );
    expect(container.querySelectorAll(".data-table__row--placeholder")).toHaveLength(0);
  });

  it("n'ajoute aucun remplissage quand tout tient sur une seule page", () => {
    /* Le remplissage n'existe que pour éviter un saut de hauteur d'une page à l'autre. Sans autre
       page, il ne fait que pousser l'écran au-delà de la fenêtre : une barre de défilement
       apparaît alors qu'il n'y a rien à faire défiler. */
    const { container } = render(
      <DataTable
        columns={COLONNES}
        rows={LIGNES}
        getRowKey={(l) => l.id}
        pagination={{ page: 1, pageSize: 25, totalItems: LIGNES.length, onPageChange: vi.fn() }}
      />,
    );
    expect(container.querySelectorAll(".data-table__row--placeholder")).toHaveLength(0);
  });

  it("n'ajoute aucun remplissage sans pagination", () => {
    const { container } = render(<DataTable columns={COLONNES} rows={LIGNES} getRowKey={(l) => l.id} />);
    expect(container.querySelectorAll(".data-table__row--placeholder")).toHaveLength(0);
  });

  it("n'ajoute aucun remplissage sur un tableau vide", () => {
    const { container } = render(
      <DataTable
        columns={COLONNES}
        rows={[]}
        getRowKey={(l: Ligne) => l.id}
        pagination={{ page: 1, pageSize: 5, totalItems: 0, onPageChange: vi.fn() }}
      />,
    );
    expect(container.querySelectorAll(".data-table__row--placeholder")).toHaveLength(0);
  });
});

describe("pied de sélection", () => {
  it("reste masqué sans compte de sélection ou avec une sélection vide", () => {
    const { container, rerender } = render(
      <DataTable columns={COLONNES} rows={LIGNES} getRowKey={(l) => l.id} />,
    );
    expect(container.querySelector(".data-table-selection")).not.toBeInTheDocument();
    rerender(<DataTable columns={COLONNES} rows={LIGNES} getRowKey={(l) => l.id} selectedCount={0} />);
    expect(container.querySelector(".data-table-selection")).not.toBeInTheDocument();
  });

  it("accorde le libellé au singulier puis au pluriel", () => {
    const { rerender } = render(
      <DataTable columns={COLONNES} rows={LIGNES} getRowKey={(l) => l.id} selectedCount={1} />,
    );
    expect(screen.getByText("1 sélectionné")).toBeInTheDocument();
    rerender(<DataTable columns={COLONNES} rows={LIGNES} getRowKey={(l) => l.id} selectedCount={3} />);
    expect(screen.getByText("3 sélectionnés")).toBeInTheDocument();
  });

  it("affiche le résumé de sélection à côté du compteur", () => {
    const { container, rerender } = render(
      <DataTable
        columns={COLONNES}
        rows={LIGNES}
        getRowKey={(l) => l.id}
        selectedCount={2}
        selectionSummary={<strong>120 EUR</strong>}
      />,
    );
    expect(screen.getByText("120 EUR")).toBeInTheDocument();
    rerender(<DataTable columns={COLONNES} rows={LIGNES} getRowKey={(l) => l.id} selectedCount={2} />);
    expect(container.querySelector(".data-table-selection__summary")).not.toBeInTheDocument();
  });

  /* Le compteur, posé AU-DESSUS de la pagination, la poussait vers le bas dès la première case
     cochée. Il vit désormais dans le même pied qu'elle, à sa gauche :
     le pied et la pagination restent les mêmes nœuds, sélection ou non. */
  it("se range dans le pied de la pagination, sans rien insérer au-dessus d'elle", () => {
    const pagination = { page: 1, pageSize: 1, totalItems: 12, onPageChange: vi.fn() };
    const avecSelection = (selectedCount: number) => (
      <DataTable
        columns={COLONNES}
        rows={LIGNES}
        getRowKey={(l) => l.id}
        selectedCount={selectedCount}
        pagination={pagination}
      />
    );
    const { container, rerender } = render(avecSelection(0));
    const pied = container.querySelector(".data-table-footer");
    const paginationAvant = container.querySelector(".data-table-pagination");
    expect(pied).toContainElement(paginationAvant as HTMLElement);

    rerender(avecSelection(2));
    expect(container.querySelector(".data-table-footer")).toBe(pied);
    expect(container.querySelector(".data-table-pagination")).toBe(paginationAvant);
    expect(pied?.firstElementChild).toHaveClass("data-table-selection");
    expect(pied?.lastElementChild).toBe(paginationAvant);
    // Le pied le dit : c'est lui qui fait passer le compteur sous la pagination quand la place manque.
    expect(pied).toHaveClass("data-table-footer--avec-pagination");
  });

  /* Seul, sans pagination à côté de lui, le compteur reste à sa place sur un écran étroit : le pied
     ne porte pas le modificateur qui le ferait passer dessous. */
  it("ne marque pas le pied d'un compteur seul, sans pagination", () => {
    const { container } = render(
      <DataTable columns={COLONNES} rows={LIGNES} getRowKey={(l) => l.id} selectedCount={1} />,
    );
    expect(container.querySelector(".data-table-footer")).not.toHaveClass(
      "data-table-footer--avec-pagination",
    );
  });

  // Un montant allonge le compteur : il passe sous la pagination plus tôt (cf. dataTable.scss).
  it("marque le compteur qui porte un montant", () => {
    const { container, rerender } = render(
      <DataTable columns={COLONNES} rows={LIGNES} getRowKey={(l) => l.id} selectedCount={2} />,
    );
    const compteur = () => container.querySelector(".data-table-selection");
    expect(compteur()).not.toHaveClass("data-table-selection--avec-resume");
    rerender(
      <DataTable
        columns={COLONNES}
        rows={LIGNES}
        getRowKey={(l) => l.id}
        selectedCount={2}
        selectionSummary="120 EUR"
      />,
    );
    expect(compteur()).toHaveClass("data-table-selection--avec-resume");
  });

  it("n'affiche aucun pied sans sélection ni seconde page", () => {
    const { container } = render(
      <DataTable
        columns={COLONNES}
        rows={LIGNES}
        getRowKey={(l) => l.id}
        selectedCount={0}
        pagination={{ page: 1, pageSize: 25, totalItems: LIGNES.length, onPageChange: vi.fn() }}
      />,
    );
    expect(container.querySelector(".data-table-footer")).not.toBeInTheDocument();
  });
});

describe("pagination", () => {
  const paginee = (page: number, onPageChange = vi.fn(), totalItems = 12, pageSize = 5) => {
    const rendu = render(
      <DataTable
        columns={COLONNES}
        rows={LIGNES}
        getRowKey={(l) => l.id}
        pagination={{ page, pageSize, totalItems, onPageChange }}
      />,
    );
    return { ...rendu, onPageChange };
  };

  it("reste masquée quand il n'y a qu'une seule page", () => {
    const { container } = paginee(1, vi.fn(), 3, 5);
    expect(container.querySelector(".data-table-pagination")).not.toBeInTheDocument();
  });

  it("reste masquée quand il n'y a aucun élément", () => {
    const { container } = paginee(1, vi.fn(), 0, 5);
    expect(container.querySelector(".data-table-pagination")).not.toBeInTheDocument();
  });

  it("affiche le nombre total de pages arrondi au supérieur", () => {
    paginee(1, vi.fn(), 12, 5);
    expect(screen.getByText("/ 3")).toBeInTheDocument();
  });

  it("désactive les commandes de recul sur la première page", () => {
    paginee(1);
    expect(screen.getByRole("button", { name: "Première page" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Page précédente" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Page suivante" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Dernière page" })).toBeEnabled();
  });

  it("désactive les commandes d'avance sur la dernière page", () => {
    paginee(3);
    expect(screen.getByRole("button", { name: "Page suivante" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Dernière page" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Première page" })).toBeEnabled();
  });

  it("navigue d'une page en arrière et en avant", async () => {
    const { onPageChange } = paginee(2);
    await userEvent.click(screen.getByRole("button", { name: "Page suivante" }));
    expect(onPageChange).toHaveBeenLastCalledWith(3);
    await userEvent.click(screen.getByRole("button", { name: "Page précédente" }));
    expect(onPageChange).toHaveBeenLastCalledWith(1);
  });

  it("saute à la première et à la dernière page", async () => {
    const { onPageChange } = paginee(2);
    await userEvent.click(screen.getByRole("button", { name: "Première page" }));
    expect(onPageChange).toHaveBeenLastCalledWith(1);
    await userEvent.click(screen.getByRole("button", { name: "Dernière page" }));
    expect(onPageChange).toHaveBeenLastCalledWith(3);
  });

  it("borne la page affichée à l'intervalle disponible", () => {
    paginee(99);
    expect(screen.getByLabelText("Page actuelle")).toHaveValue("3");
  });

  it("borne la page affichée par le bas", () => {
    paginee(0);
    expect(screen.getByLabelText("Page actuelle")).toHaveValue("1");
  });
});

describe("saisie directe du numéro de page", () => {
  function rendreSaisie(page = 1, totalItems = 50, pageSize = 5) {
    const onPageChange = vi.fn();
    render(
      <DataTable
        columns={COLONNES}
        rows={LIGNES}
        getRowKey={(l) => l.id}
        pagination={{ page, pageSize, totalItems, onPageChange }}
      />,
    );
    return { onPageChange, champ: screen.getByLabelText("Page actuelle") as HTMLInputElement };
  }

  it("part du numéro de page courant", () => {
    const { champ } = rendreSaisie(4);
    expect(champ).toHaveValue("4");
  });

  it("refuse tout caractère non numérique à la frappe", async () => {
    const { champ } = rendreSaisie();
    await userEvent.clear(champ);
    await userEvent.type(champ, "1a2-b");
    expect(champ).toHaveValue("12");
  });

  it("valide la saisie à la perte du focus", async () => {
    const { champ, onPageChange } = rendreSaisie();
    await userEvent.clear(champ);
    await userEvent.type(champ, "7");
    fireEvent.blur(champ);
    expect(onPageChange).toHaveBeenCalledWith(7);
  });

  it("borne la page demandée au nombre de pages disponibles", async () => {
    const { champ, onPageChange } = rendreSaisie();
    await userEvent.clear(champ);
    await userEvent.type(champ, "99");
    fireEvent.blur(champ);
    expect(onPageChange).toHaveBeenCalledWith(10);
  });

  /* Un numéro ramené à la page courante ne change pas de page : le champ gardait le numéro tapé
     (« 99 » affiché sur la page 10). Il reprend le numéro courant. */
  it("reprend le numéro courant quand la saisie bornée retombe sur la page affichée", async () => {
    const { champ, onPageChange } = rendreSaisie(10);
    await userEvent.clear(champ);
    await userEvent.type(champ, "99");
    fireEvent.blur(champ);
    expect(onPageChange).toHaveBeenCalledWith(10);
    expect(champ).toHaveValue("10");
  });

  it("borne une page nulle à la première page", async () => {
    const { champ, onPageChange } = rendreSaisie(3);
    await userEvent.clear(champ);
    await userEvent.type(champ, "0");
    fireEvent.blur(champ);
    expect(onPageChange).toHaveBeenCalledWith(1);
  });

  it("rétablit le numéro courant sur une saisie vidée, sans changer de page", async () => {
    const { champ, onPageChange } = rendreSaisie(2);
    await userEvent.clear(champ);
    fireEvent.blur(champ);
    expect(champ).toHaveValue("2");
    expect(onPageChange).not.toHaveBeenCalled();
  });

  it("rétablit le numéro courant quand la valeur saisie n'est pas un nombre fini", () => {
    const { champ, onPageChange } = rendreSaisie(2);
    fireEvent.change(champ, { target: { value: "9".repeat(400) } });
    fireEvent.blur(champ);
    expect(champ).toHaveValue("2");
    expect(onPageChange).not.toHaveBeenCalled();
  });

  /* Entrée ne valide qu'une fois : retirer le focus PUIS valider ferait partir la validation
     deux fois. */
  it("valide la saisie une seule fois sur Entrée", async () => {
    const { champ, onPageChange } = rendreSaisie();
    await userEvent.clear(champ);
    await userEvent.type(champ, "5{Enter}");
    expect(onPageChange).toHaveBeenCalledWith(5);
    expect(onPageChange).toHaveBeenCalledTimes(1);
  });

  /* Échap rétablit le numéro courant, et le retrait du focus qui suit ne doit pas valider le
     numéro tapé : la page changerait. */
  it("annule la saisie sur Échap : aucune page ne change, le numéro courant revient", async () => {
    const { champ, onPageChange } = rendreSaisie(2);
    await userEvent.clear(champ);
    await userEvent.type(champ, "6{Escape}");
    expect(onPageChange).not.toHaveBeenCalled();
    expect(champ).toHaveValue("2");
  });

  it("valide de nouveau en quittant le champ après une annulation", async () => {
    const { champ, onPageChange } = rendreSaisie(2);
    await userEvent.clear(champ);
    await userEvent.type(champ, "6{Escape}");
    await userEvent.clear(champ);
    await userEvent.type(champ, "4");
    fireEvent.blur(champ);
    expect(onPageChange).toHaveBeenCalledWith(4);
  });

  it("repart du numéro de page à chaque changement de page", () => {
    const onPageChange = vi.fn();
    const { rerender } = render(
      <DataTable
        columns={COLONNES}
        rows={LIGNES}
        getRowKey={(l) => l.id}
        pagination={{ page: 1, pageSize: 5, totalItems: 50, onPageChange }}
      />,
    );
    fireEvent.change(screen.getByLabelText("Page actuelle"), { target: { value: "8" } });
    expect(screen.getByLabelText("Page actuelle")).toHaveValue("8");
    rerender(
      <DataTable
        columns={COLONNES}
        rows={LIGNES}
        getRowKey={(l) => l.id}
        pagination={{ page: 2, pageSize: 5, totalItems: 50, onPageChange }}
      />,
    );
    expect(screen.getByLabelText("Page actuelle")).toHaveValue("2");
  });
});


describe("lignes dépliables", () => {
  const detail = (l: Ligne) => <span data-testid={`detail-${l.id}`}>Détail de {l.nom}</span>;

  it("ne rend aucun détail quand aucune clé n'est dépliée", () => {
    render(
      <DataTable
        columns={COLONNES}
        rows={LIGNES}
        getRowKey={(l) => l.id}
        renderExpanded={detail}
        expandedKeys={new Set()}
      />
    );
    expect(screen.queryByTestId("detail-a")).toBeNull();
    expect(document.querySelectorAll(".data-table__row--expanded")).toHaveLength(0);
  });

  it("rend le détail sous la SEULE ligne dépliée, sur toute la largeur", () => {
    render(
      <DataTable
        columns={COLONNES}
        rows={LIGNES}
        getRowKey={(l) => l.id}
        renderExpanded={detail}
        expandedKeys={new Set(["b"])}
      />
    );
    expect(screen.getByTestId("detail-b")).toBeInTheDocument();
    expect(screen.queryByTestId("detail-a")).toBeNull();
    // La cellule couvre toutes les colonnes : le détail n'est pas coincé sous la première.
    const cellule = document.querySelector(".data-table__row--expanded td") as HTMLTableCellElement;
    expect(cellule.colSpan).toBe(COLONNES.length);
  });

  it("le détail suit immédiatement sa ligne, jamais une autre", () => {
    render(
      <DataTable
        columns={COLONNES}
        rows={LIGNES}
        getRowKey={(l) => l.id}
        renderExpanded={detail}
        expandedKeys={new Set(["a"])}
      />
    );
    const lignes = [...document.querySelectorAll("tbody tr")];
    expect(lignes[0].textContent).toContain("Atelier du Centre");
    expect(lignes[1]).toHaveClass("data-table__row--expanded");
    expect(lignes[1].textContent).toContain("Détail de Atelier du Centre");
  });

  it("sans fonction de rendu, une clé dépliée n'ajoute rien", () => {
    // Les deux propriétés vont ensemble : l'une sans l'autre ne doit pas casser le tableau.
    render(
      <DataTable
        columns={COLONNES}
        rows={LIGNES}
        getRowKey={(l) => l.id}
        expandedKeys={new Set(["a"])}
      />
    );
    expect(document.querySelectorAll(".data-table__row--expanded")).toHaveLength(0);
    expect(screen.getByText("Atelier du Centre")).toBeInTheDocument();
  });

  it("une fonction de rendu sans clés ne déplie rien", () => {
    render(
      <DataTable columns={COLONNES} rows={LIGNES} getRowKey={(l) => l.id} renderExpanded={detail} />
    );
    expect(document.querySelectorAll(".data-table__row--expanded")).toHaveLength(0);
  });
});
