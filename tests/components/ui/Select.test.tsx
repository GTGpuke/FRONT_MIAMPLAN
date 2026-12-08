import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Select from "../../../src/components/ui/Select";
import type { SelectOption } from "../../../src/components/ui/Select";

/* Tests unitaires du sélecteur du design system (src/components/ui/Select.tsx) : mode simple,
   mode multiple, recherche par libellé et mots-clés, ligne « Tout sélectionner », pastilles,
   navigation clavier, positionnement du menu et fermeture au clic extérieur.
   Branches non couvertes, inatteignables : « if (!rect) return » de computeDropdownStyle (la
   référence du déclencheur est posée au rendu, et l'écouteur de repositionnement est retiré au
   démontage) ; les deux gardes « if (!multiple) return » de handleToggleAll et removeTag, dont
   les commandes ne sont RENDUES qu'en mode multiple (showSelectAll et la liste des étiquettes). */

const OPTIONS: SelectOption[] = [
  { value: "a", label: "Alpha" },
  { value: "b", label: "Bravo" },
  { value: "c", label: "Charlie" },
];

interface ReglagesCommuns {
  searchable?: boolean;
  error?: string;
  success?: string;
  disabled?: boolean;
  loading?: boolean;
  selectAll?: boolean;
  id?: string;
}

// Enveloppe contrôlée du mode simple : le parent conserve la valeur, comme dans les vues.
function SelectSimple({
  initial = "",
  onChange,
  label = "Statut",
  options = OPTIONS,
  ...reste
}: ReglagesCommuns & {
  initial?: string;
  onChange?: (v: string) => void;
  label?: string;
  options?: SelectOption[];
}) {
  const [valeur, setValeur] = useState(initial);
  return (
    <Select
      {...reste}
      label={label}
      options={options}
      value={valeur}
      onChange={(v) => {
        setValeur(v);
        onChange?.(v);
      }}
    />
  );
}

// Enveloppe contrôlée du mode multiple.
function SelectMultiple({
  initial = [],
  onChange,
  label = "Statuts",
  options = OPTIONS,
  ...reste
}: ReglagesCommuns & {
  initial?: string[];
  onChange?: (v: string[]) => void;
  label?: string;
  options?: SelectOption[];
}) {
  const [valeur, setValeur] = useState(initial);
  return (
    <Select
      {...reste}
      multiple
      label={label}
      options={options}
      value={valeur}
      onChange={(v) => {
        setValeur(v);
        onChange?.(v);
      }}
    />
  );
}

function declencheur() {
  return document.querySelector(".field__select-trigger") as HTMLButtonElement;
}

function champ() {
  return document.querySelector(".field") as HTMLElement;
}

// Le menu flottant, qui porte la position ; la liste en est une partie.
function menu() {
  return document.querySelector(".select-dropdown") as HTMLElement;
}

function message() {
  return document.querySelector(".field__message") as HTMLElement;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("rendu de base", () => {
  it("affiche le libellé, un déclencheur fermé et aucun menu", () => {
    render(<SelectSimple />);
    expect(screen.getByText("Statut")).toHaveClass("field__label");
    expect(declencheur()).toHaveAttribute("aria-haspopup", "listbox");
    expect(declencheur()).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("dérive l'identifiant du libellé et le relie au label", () => {
    render(<SelectSimple label="Type de compte" />);
    expect(declencheur()).toHaveAttribute("id", "select-type-de-compte");
    expect(screen.getByText("Type de compte")).toHaveAttribute("for", "select-type-de-compte");
  });

  it("respecte l'identifiant fourni en props", () => {
    render(<SelectSimple id="mon-select" />);
    expect(declencheur()).toHaveAttribute("id", "mon-select");
  });

  it("affiche le libellé de l'option sélectionnée", () => {
    render(<SelectSimple initial="b" />);
    expect(document.querySelector(".field__select-value")).toHaveTextContent("Bravo");
    expect(champ()).toHaveClass("field--filled");
  });

  it("n'affiche rien quand la valeur ne correspond à aucune option", () => {
    render(<SelectSimple initial="inconnu" />);
    expect(document.querySelector(".field__select-value")).toHaveTextContent("");
    expect(champ()).toHaveClass("field--filled");
  });

  it("affiche la flèche fermée par défaut et ouverte à l'ouverture", async () => {
    render(<SelectSimple />);
    expect(document.querySelector(".field__arrow")).not.toHaveClass("field__arrow--open");
    await userEvent.click(declencheur());
    expect(document.querySelector(".field__arrow")).toHaveClass("field__arrow--open");
  });
});

describe("états du champ", () => {
  it("pose la classe et le message d'erreur", () => {
    render(<SelectSimple error="Champ obligatoire." />);
    expect(champ()).toHaveClass("field--error");
    expect(message()).toHaveClass("field__message--error");
    expect(message()).toHaveTextContent("Champ obligatoire.");
  });

  it("pose la classe et le message de succès en l'absence d'erreur", () => {
    render(<SelectSimple success="Valeur enregistrée." />);
    expect(champ()).toHaveClass("field--success");
    expect(message()).toHaveClass("field__message--success");
    expect(message()).toHaveTextContent("Valeur enregistrée.");
  });

  it("donne la priorité à l'erreur sur le succès", () => {
    render(<SelectSimple error="Erreur." success="Succès." />);
    expect(champ()).toHaveClass("field--error");
    expect(champ()).not.toHaveClass("field--success");
    expect(message()).toHaveTextContent("Erreur.");
  });

  it("laisse le message vide sans erreur ni succès", () => {
    render(<SelectSimple />);
    expect(message()).toHaveTextContent("");
  });

  it("désactive le déclencheur et pose la classe dédiée", async () => {
    render(<SelectSimple disabled />);
    expect(champ()).toHaveClass("field--disabled");
    expect(declencheur()).toBeDisabled();
    await userEvent.click(declencheur());
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("remplace la flèche par les points de chargement et bloque l'ouverture", async () => {
    render(<SelectSimple initial="a" loading />);
    expect(screen.getByLabelText("Chargement")).toHaveClass("ui-dots");
    expect(document.querySelector(".field__arrow")).not.toBeInTheDocument();
    // La valeur déjà choisie reste visible pendant le chargement.
    expect(document.querySelector(".field__select-value")).toHaveTextContent("Alpha");
    await userEvent.click(declencheur());
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("marque le champ focalisé au focus et le libère au blur menu fermé", () => {
    render(<SelectSimple />);
    fireEvent.focus(declencheur());
    expect(champ()).toHaveClass("field--focused");
    fireEvent.blur(declencheur());
    expect(champ()).not.toHaveClass("field--focused");
  });

  it("garde le champ focalisé au blur quand le menu est ouvert", async () => {
    render(<SelectSimple />);
    await userEvent.click(declencheur());
    fireEvent.blur(declencheur());
    expect(champ()).toHaveClass("field--focused");
  });
});

describe("mode simple", () => {
  it("ouvre le menu avec toutes les options et l'option courante marquée", async () => {
    render(<SelectSimple initial="b" />);
    await userEvent.click(declencheur());
    const liste = screen.getByRole("listbox");
    expect(liste).toHaveAttribute("aria-multiselectable", "false");
    const options = screen.getAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(["Alpha", "Bravo", "Charlie"]);
    expect(options[1]).toHaveAttribute("aria-selected", "true");
    expect(options[1]).toHaveClass("select-dropdown__item--selected");
    // Pas de case à cocher hors mode multiple.
    expect(document.querySelector(".select-dropdown__checkbox")).not.toBeInTheDocument();
  });

  it("choisit une option, remonte la valeur et referme le menu", async () => {
    const onChange = vi.fn();
    render(<SelectSimple onChange={onChange} />);
    await userEvent.click(declencheur());
    await userEvent.click(screen.getByRole("option", { name: "Charlie" }));
    expect(onChange).toHaveBeenCalledWith("c");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(document.querySelector(".field__select-value")).toHaveTextContent("Charlie");
  });

  it("referme le menu au second clic sur le déclencheur", async () => {
    render(<SelectSimple />);
    await userEvent.click(declencheur());
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    await userEvent.click(declencheur());
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("n'affiche aucune pastille en mode simple", async () => {
    render(<SelectSimple initial="a" />);
    expect(document.querySelector(".select-tags")).not.toBeInTheDocument();
  });
});

describe("mode multiple", () => {
  it("n'affiche aucun libellé quand rien n'est choisi", () => {
    render(<SelectMultiple />);
    expect(document.querySelector(".field__select-value")).toHaveTextContent("");
    expect(champ()).not.toHaveClass("field--filled");
  });

  it("affiche le libellé unique pour une seule valeur", () => {
    render(<SelectMultiple initial={["b"]} />);
    expect(document.querySelector(".field__select-value")).toHaveTextContent("Bravo");
    expect(champ()).toHaveClass("field--filled");
  });

  it("affiche le décompte au delà d'une valeur", () => {
    render(<SelectMultiple initial={["a", "c"]} />);
    expect(document.querySelector(".field__select-value")).toHaveTextContent("2 sélectionnés");
  });

  it("affiche des cases à cocher et déclare la liste multi sélectionnable", async () => {
    render(<SelectMultiple initial={["a"]} />);
    await userEvent.click(declencheur());
    expect(screen.getByRole("listbox")).toHaveAttribute("aria-multiselectable", "true");
    expect(document.querySelectorAll(".select-dropdown__checkbox")).toHaveLength(3);
    expect(screen.getAllByRole("option")[0]).toHaveClass("select-dropdown__item--checkable");
  });

  it("ajoute puis retire une valeur sans refermer le menu", async () => {
    const onChange = vi.fn();
    render(<SelectMultiple onChange={onChange} />);
    await userEvent.click(declencheur());
    await userEvent.click(screen.getByRole("option", { name: "Alpha" }));
    expect(onChange).toHaveBeenLastCalledWith(["a"]);
    await userEvent.click(screen.getByRole("option", { name: "Charlie" }));
    expect(onChange).toHaveBeenLastCalledWith(["a", "c"]);
    await userEvent.click(screen.getByRole("option", { name: "Alpha" }));
    expect(onChange).toHaveBeenLastCalledWith(["c"]);
    expect(screen.getByRole("listbox")).toBeInTheDocument();
  });

  it("affiche une pastille par valeur retenue et la retire au clic sur la croix", async () => {
    const onChange = vi.fn();
    render(<SelectMultiple initial={["a", "b"]} onChange={onChange} />);
    expect(document.querySelectorAll(".select-tag")).toHaveLength(2);
    await userEvent.click(screen.getByLabelText("Retirer Alpha"));
    expect(onChange).toHaveBeenCalledWith(["b"]);
    expect(document.querySelectorAll(".select-tag")).toHaveLength(1);
  });

  it("retire une pastille au clavier", async () => {
    const onChange = vi.fn();
    render(<SelectMultiple initial={["a", "b"]} onChange={onChange} />);
    screen.getByLabelText("Retirer Bravo").focus();
    await userEvent.keyboard("{Enter}");
    expect(onChange).toHaveBeenCalledWith(["a"]);
  });

  it("affiche la valeur brute en pastille quand l'option est inconnue", () => {
    render(<SelectMultiple initial={["zz"]} />);
    expect(document.querySelector(".select-tag")).toHaveTextContent("zz");
    expect(screen.getByLabelText("Retirer zz")).toBeInTheDocument();
  });
});

describe("recherche", () => {
  const OPTIONS_PRODUITS: SelectOption[] = [
    { value: "p1", label: "Doliprane 1000", keywords: "3400934 12345" },
    { value: "p2", label: "Efferalgan", keywords: "3400955 99999" },
  ];

  it("n'affiche pas de champ de recherche sans l'option searchable", async () => {
    render(<SelectSimple />);
    await userEvent.click(declencheur());
    expect(document.querySelector(".select-search")).not.toBeInTheDocument();
  });

  it("affiche le champ de recherche et lui donne le focus à l'ouverture", async () => {
    render(<SelectSimple searchable />);
    await userEvent.click(declencheur());
    const recherche = screen.getByPlaceholderText("Rechercher…");
    await waitFor(() => expect(recherche).toHaveFocus());
  });

  it("filtre les options sur le libellé sans tenir compte de la casse", async () => {
    render(<SelectSimple searchable />);
    await userEvent.click(declencheur());
    await userEvent.type(screen.getByPlaceholderText("Rechercher…"), "BRA");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Bravo"]);
  });

  it("retrouve un produit par son code barres même segmenté", async () => {
    render(<SelectSimple searchable options={OPTIONS_PRODUITS} />);
    await userEvent.click(declencheur());
    await userEvent.type(screen.getByPlaceholderText("Rechercher…"), "34009 3412");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Doliprane 1000"]);
  });

  it("garde toute la liste pour un terme fait d'espaces", async () => {
    render(<SelectSimple searchable options={OPTIONS_PRODUITS} />);
    await userEvent.click(declencheur());
    // Un terme réduit à des espaces est vu comme vide après trim : la liste reste complète.
    await userEvent.type(screen.getByPlaceholderText("Rechercher…"), "   ");
    expect(screen.getAllByRole("option")).toHaveLength(2);
  });

  it("affiche le message vide quand aucune option ne correspond", async () => {
    render(<SelectSimple searchable />);
    await userEvent.click(declencheur());
    await userEvent.type(screen.getByPlaceholderText("Rechercher…"), "zzz");
    expect(screen.getByText("Aucun résultat.")).toHaveClass("select-dropdown__empty");
    expect(screen.queryAllByRole("option")).toHaveLength(0);
  });

  it("affiche le message vide quand la liste d'options est vide", async () => {
    render(<SelectMultiple options={[]} selectAll />);
    await userEvent.click(declencheur());
    expect(screen.getByText("Aucun résultat.")).toBeInTheDocument();
    // La ligne « Tout sélectionner » disparaît avec la liste.
    expect(screen.queryByText("Tout sélectionner")).not.toBeInTheDocument();
  });

  it("vide la recherche à la fermeture du menu", async () => {
    render(<SelectSimple searchable />);
    await userEvent.click(declencheur());
    await userEvent.type(screen.getByPlaceholderText("Rechercher…"), "bra");
    fireEvent.keyDown(screen.getByPlaceholderText("Rechercher…"), { key: "Escape" });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    await userEvent.click(declencheur());
    expect(screen.getByPlaceholderText("Rechercher…")).toHaveValue("");
  });
});

describe("ligne Tout sélectionner", () => {
  it("reste absente hors mode multiple", async () => {
    render(<SelectSimple selectAll />);
    await userEvent.click(declencheur());
    expect(screen.queryByText("Tout sélectionner")).not.toBeInTheDocument();
  });

  it("coche toutes les options visibles puis les décoche", async () => {
    const onChange = vi.fn();
    render(<SelectMultiple selectAll onChange={onChange} />);
    await userEvent.click(declencheur());
    const ligne = screen.getByText("Tout sélectionner", { selector: ".select-dropdown__item--all" });
    expect(ligne).toHaveAttribute("aria-selected", "false");
    await userEvent.click(ligne);
    expect(onChange).toHaveBeenLastCalledWith(["a", "b", "c"]);

    const ligneCochee = screen.getByText("Tout désélectionner", {
      selector: ".select-dropdown__item--all",
    });
    expect(ligneCochee).toHaveClass("select-dropdown__item--selected");
    expect(ligneCochee).toHaveAttribute("aria-selected", "true");
    await userEvent.click(ligneCochee);
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it("affiche l'état partiel quand une partie seulement est cochée", async () => {
    render(<SelectMultiple selectAll initial={["a"]} />);
    await userEvent.click(declencheur());
    const ligne = document.querySelector(".select-dropdown__item--all") as HTMLElement;
    expect(ligne).toHaveClass("select-dropdown__item--partial");
    expect(ligne).not.toHaveClass("select-dropdown__item--selected");
    expect(ligne).toHaveTextContent("Tout sélectionner");
  });

  it("ne porte que sur les options filtrées par la recherche", async () => {
    const onChange = vi.fn();
    render(<SelectMultiple selectAll searchable initial={["c"]} onChange={onChange} />);
    await userEvent.click(declencheur());
    await userEvent.type(screen.getByPlaceholderText("Rechercher…"), "al");
    // Seul « Alpha » reste visible : la bascule ignore Bravo et conserve Charlie déjà coché.
    expect(screen.getAllByRole("option")).toHaveLength(2);
    await userEvent.click(document.querySelector(".select-dropdown__item--all") as HTMLElement);
    expect(onChange).toHaveBeenLastCalledWith(["c", "a"]);
  });

  it("ne décoche que les options visibles", async () => {
    const onChange = vi.fn();
    render(<SelectMultiple selectAll searchable initial={["a", "b"]} onChange={onChange} />);
    await userEvent.click(declencheur());
    await userEvent.type(screen.getByPlaceholderText("Rechercher…"), "bravo");
    const ligne = document.querySelector(".select-dropdown__item--all") as HTMLElement;
    expect(ligne).toHaveTextContent("Tout désélectionner");
    await userEvent.click(ligne);
    expect(onChange).toHaveBeenLastCalledWith(["a"]);
  });
});

describe("navigation clavier", () => {
  it("ouvre le menu avec Entrée et avec Espace", () => {
    render(<SelectSimple />);
    fireEvent.keyDown(declencheur(), { key: "Enter" });
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    fireEvent.keyDown(declencheur(), { key: "Enter" });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    fireEvent.keyDown(declencheur(), { key: " " });
    expect(screen.getByRole("listbox")).toBeInTheDocument();
  });

  it("referme le menu avec Échap", () => {
    render(<SelectSimple />);
    fireEvent.keyDown(declencheur(), { key: "Enter" });
    fireEvent.keyDown(declencheur(), { key: "Escape" });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  /* Échap ne referme que la LISTE : la fenêtre qui la contient écoute Échap sur window, et se
     fermerait avec elle. Liste fermée, Échap continue son chemin vers la fenêtre. */
  it("garde Échap pour lui quand le menu est ouvert, et le laisse passer sinon", () => {
    const fenetre = vi.fn();
    window.addEventListener("keydown", fenetre);
    try {
      render(<SelectSimple searchable />);

      fireEvent.keyDown(declencheur(), { key: "Enter" });
      // Entrée, qui ouvre la liste, remonte elle aussi jusqu'à window : seul Échap compte ici.
      fenetre.mockClear();
      fireEvent.keyDown(screen.getByPlaceholderText("Rechercher…"), { key: "Escape" });
      expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
      expect(fenetre).not.toHaveBeenCalled();

      fireEvent.keyDown(declencheur(), { key: "Escape" });
      expect(fenetre).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener("keydown", fenetre);
    }
  });

  /* Les flèches déplacent l'option ACTIVE, annoncée par aria-activedescendant, sans changer la
     valeur : dans l'historique, chaque valeur choisie relance la lecture du serveur. */
  it("annonce l'option active sans changer la valeur, et Entrée la choisit", () => {
    const onChange = vi.fn();
    render(<SelectSimple initial="b" onChange={onChange} />);
    fireEvent.keyDown(declencheur(), { key: "Enter" });
    const bravo = screen.getByRole("option", { name: "Bravo" });
    expect(declencheur()).toHaveAttribute("aria-activedescendant", bravo.id);
    expect(declencheur()).toHaveAttribute("aria-controls", screen.getByRole("listbox").id);

    fireEvent.keyDown(declencheur(), { key: "ArrowDown" });
    const charlie = screen.getByRole("option", { name: "Charlie" });
    expect(declencheur()).toHaveAttribute("aria-activedescendant", charlie.id);
    expect(charlie).toHaveClass("select-dropdown__item--active");
    expect(bravo).not.toHaveClass("select-dropdown__item--active");
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.keyDown(declencheur(), { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith("c");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(declencheur()).not.toHaveAttribute("aria-activedescendant");
  });

  it("ne dépasse ni la première ni la dernière option", () => {
    render(<SelectSimple initial="a" />);
    fireEvent.keyDown(declencheur(), { key: "Enter" });
    fireEvent.keyDown(declencheur(), { key: "ArrowUp" });
    expect(declencheur()).toHaveAttribute(
      "aria-activedescendant",
      screen.getByRole("option", { name: "Alpha" }).id
    );

    for (let i = 0; i < 5; i++) fireEvent.keyDown(declencheur(), { key: "ArrowDown" });
    expect(declencheur()).toHaveAttribute(
      "aria-activedescendant",
      screen.getByRole("option", { name: "Charlie" }).id
    );
  });

  it("ouvre le menu avec les flèches, sans rien choisir", () => {
    const onChange = vi.fn();
    const { unmount } = render(<SelectSimple initial="a" onChange={onChange} />);
    fireEvent.keyDown(declencheur(), { key: "ArrowDown" });
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    unmount();

    render(<SelectSimple initial="a" onChange={onChange} />);
    fireEvent.keyDown(declencheur(), { key: "ArrowUp" });
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("laisse passer les autres touches menu fermé", () => {
    render(<SelectSimple />);
    fireEvent.keyDown(declencheur(), { key: "a" });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("referme le menu avec Tab", () => {
    render(<SelectSimple />);
    fireEvent.keyDown(declencheur(), { key: "Enter" });
    fireEvent.keyDown(declencheur(), { key: "Tab" });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("ignore les autres touches menu ouvert", () => {
    const onChange = vi.fn();
    render(<SelectSimple onChange={onChange} />);
    fireEvent.keyDown(declencheur(), { key: "Enter" });
    fireEvent.keyDown(declencheur(), { key: "a" });
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("coche et décoche au clavier en mode multiple, menu gardé ouvert", () => {
    const onChange = vi.fn();
    render(<SelectMultiple selectAll onChange={onChange} />);
    fireEvent.keyDown(declencheur(), { key: "Enter" });
    // La première ligne active est « Tout sélectionner ».
    expect(declencheur()).toHaveAttribute(
      "aria-activedescendant",
      screen.getByRole("option", { name: "Tout sélectionner" }).id
    );

    fireEvent.keyDown(declencheur(), { key: "ArrowDown" });
    fireEvent.keyDown(declencheur(), { key: " " });
    expect(onChange).toHaveBeenLastCalledWith(["a"]);
    expect(screen.getByRole("listbox")).toBeInTheDocument();

    fireEvent.keyDown(declencheur(), { key: "ArrowUp" });
    fireEvent.keyDown(declencheur(), { key: "Enter" });
    expect(onChange).toHaveBeenLastCalledWith(["a", "b", "c"]);
    expect(screen.getByRole("listbox")).toBeInTheDocument();
  });

  it("fait défiler l'option active jusque dans la vue", () => {
    const defiler = vi.mocked(Element.prototype.scrollIntoView);
    render(<SelectSimple />);
    fireEvent.keyDown(declencheur(), { key: "Enter" });
    defiler.mockClear();
    fireEvent.keyDown(declencheur(), { key: "ArrowDown" });
    expect(defiler).toHaveBeenCalledWith({ block: "nearest" });
  });

  it("nomme la liste et la recherche par le libellé du champ", async () => {
    render(<SelectSimple searchable />);
    expect(screen.getByRole("combobox", { name: "Statut" })).toBe(declencheur());
    await userEvent.click(declencheur());
    expect(screen.getByRole("listbox")).toHaveAccessibleName("Statut");
    expect(screen.getByPlaceholderText("Rechercher…")).toHaveAccessibleName(
      "Rechercher dans la liste « Statut »"
    );
  });

  it("choisit depuis la recherche avec les flèches et Entrée, puis rend le focus au déclencheur", async () => {
    const onChange = vi.fn();
    render(<SelectSimple searchable onChange={onChange} />);
    await userEvent.click(declencheur());
    const recherche = screen.getByPlaceholderText("Rechercher…");
    await waitFor(() => expect(recherche).toHaveFocus());

    // Espace reste une lettre dans la recherche : il ne choisit rien.
    await userEvent.keyboard("h a");
    expect(recherche).toHaveValue("h a");
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.clear(recherche);
    await userEvent.keyboard("ha");
    expect(recherche).toHaveAttribute(
      "aria-activedescendant",
      screen.getByRole("option", { name: "Alpha" }).id
    );

    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(onChange).toHaveBeenCalledWith("c");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(declencheur()).toHaveFocus();
  });

  it("ne choisit rien à Entrée quand la recherche ne trouve rien", async () => {
    const onChange = vi.fn();
    render(<SelectSimple searchable onChange={onChange} />);
    await userEvent.click(declencheur());
    const recherche = screen.getByPlaceholderText("Rechercher…");
    await waitFor(() => expect(recherche).toHaveFocus());

    await userEvent.keyboard("zzz{Enter}");
    expect(onChange).not.toHaveBeenCalled();
    expect(recherche).not.toHaveAttribute("aria-activedescendant");
    expect(screen.getByRole("listbox")).toBeInTheDocument();
  });

  it("ignore le clavier pendant le chargement", () => {
    render(<SelectSimple loading />);
    fireEvent.keyDown(declencheur(), { key: "Enter" });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });
});

describe("fermeture au clic extérieur", () => {
  it("referme le menu au clic hors du champ et hors du menu", async () => {
    render(<SelectSimple />);
    await userEvent.click(declencheur());
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("garde le menu ouvert au clic dans le menu", async () => {
    render(<SelectSimple searchable />);
    await userEvent.click(declencheur());
    fireEvent.mouseDown(screen.getByPlaceholderText("Rechercher…"));
    expect(screen.getByRole("listbox")).toBeInTheDocument();
  });

  it("garde le menu ouvert au clic dans le champ", async () => {
    render(<SelectSimple />);
    await userEvent.click(declencheur());
    fireEvent.mouseDown(screen.getByText("Statut"));
    expect(screen.getByRole("listbox")).toBeInTheDocument();
  });
});

describe("positionnement du menu", () => {
  it("applique une largeur minimale lisible sous le déclencheur", async () => {
    render(<SelectSimple />);
    await userEvent.click(declencheur());
    expect(menu()).toHaveStyle({ position: "fixed", width: "260px" });
  });

  it("recale le menu pour ne pas déborder du bord droit", async () => {
    // window.innerWidth vaut 1024 dans jsdom : un déclencheur collé au bord droit doit être recalé.
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
      x: 1000,
      y: 100,
      left: 1000,
      top: 100,
      right: 1010,
      bottom: 130,
      width: 10,
      height: 30,
      toJSON: () => ({}),
    } as DOMRect);
    render(<SelectSimple />);
    await userEvent.click(declencheur());
    // 1024 - 8 (marge) - 260 (largeur) = 756.
    expect(menu()).toHaveStyle({ left: "756px", top: "134px" });
  });

  it("borne le menu à la marge gauche quand le déclencheur sort à gauche", async () => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
      x: -50,
      y: 40,
      left: -50,
      top: 40,
      right: -20,
      bottom: 70,
      width: 30,
      height: 30,
      toJSON: () => ({}),
    } as DOMRect);
    render(<SelectSimple />);
    await userEvent.click(declencheur());
    expect(menu()).toHaveStyle({ left: "8px" });
  });

  it("recalcule la position au redimensionnement de la fenêtre", async () => {
    let haut = 100;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
      () =>
        ({
          x: 10,
          y: haut,
          left: 10,
          top: haut,
          right: 210,
          bottom: haut + 30,
          width: 200,
          height: 30,
          toJSON: () => ({}),
        }) as DOMRect
    );
    render(<SelectSimple />);
    await userEvent.click(declencheur());
    expect(menu()).toHaveStyle({ top: "134px" });
    haut = 300;
    fireEvent(window, new Event("resize"));
    expect(menu()).toHaveStyle({ top: "334px" });
  });

  it("recalcule la position au scroll", async () => {
    let haut = 100;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
      () =>
        ({
          x: 10,
          y: haut,
          left: 10,
          top: haut,
          right: 210,
          bottom: haut + 30,
          width: 200,
          height: 30,
          toJSON: () => ({}),
        }) as DOMRect
    );
    render(<SelectSimple />);
    await userEvent.click(declencheur());
    haut = 50;
    fireEvent.scroll(window);
    expect(menu()).toHaveStyle({ top: "84px" });
  });

  it("retire les écouteurs de position à la fermeture", async () => {
    const ajout = vi.spyOn(window, "addEventListener");
    const retrait = vi.spyOn(window, "removeEventListener");
    render(<SelectSimple />);
    await userEvent.click(declencheur());
    expect(ajout.mock.calls.some(([type]) => type === "resize")).toBe(true);
    await userEvent.click(declencheur());
    expect(retrait.mock.calls.some(([type]) => type === "resize")).toBe(true);
  });
});
