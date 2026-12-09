import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FoodsAPI } from "../../../src/api/foods";
import { ChampsIngredients } from "../../../src/components/recipes/ChampsIngredients";
import { AuthProvider } from "../../../src/contexts/AuthContext";
import { CLE_JETON } from "../../../src/lib/identite";
import { cleDErreur } from "../../../src/lib/recipe";
import type { ErreursRecette, SaisieIngredient } from "../../../src/lib/recipe";
import {
  ID_ALIMENT,
  ID_AUTRE_ALIMENT,
  unAliment,
  uneFicheDAliment,
  unePageDAliments,
} from "../../integration/gabarits";

/* Les ingrédients d'une recette en saisie (src/components/recipes/ChampsIngredients.tsx).
 *
 * Le composant ne tient que ses deux fenêtres : il affiche les lignes reçues et remonte la liste
 * ENTIÈRE à chaque geste. Un ingrédient s'ajoute en choisissant son aliment ; un aliment absent se
 * crée sans quitter le formulaire, et devient aussitôt l'ingrédient. Les champs d'une ligne se
 * cherchent dans son groupe, nommé par son aliment.
 */

vi.mock("../../../src/api/foods", () => ({ FoodsAPI: { getAll: vi.fn(), create: vi.fn() } }));

const chercher = vi.mocked(FoodsAPI.getAll);
const creer = vi.mocked(FoodsAPI.create);

const LENTILLE: SaisieIngredient = {
  cle: "i-1",
  id_food: ID_ALIMENT,
  food_name: "Lentille corail, sèche",
  quantity: "200",
  unit: "g",
  size: "",
  note: "",
};
const OIGNON: SaisieIngredient = {
  cle: "i-2",
  id_food: ID_AUTRE_ALIMENT,
  food_name: "Oignon",
  quantity: "2",
  unit: "piece",
  size: "medium",
  note: "émincés",
};

function rendre({
  ingredients = [LENTILLE, OIGNON],
  erreurs = {},
  disabled = false,
}: { ingredients?: SaisieIngredient[]; erreurs?: ErreursRecette; disabled?: boolean } = {}) {
  localStorage.setItem(CLE_JETON, "jeton-test");
  const onChange = vi.fn();
  render(
    <AuthProvider>
      <ChampsIngredients ingredients={ingredients} erreurs={erreurs} onChange={onChange} disabled={disabled} />
    </AuthProvider>
  );
  return { onChange };
}

function ligne(aliment: string) {
  return within(screen.getByRole("group", { name: aliment }));
}

async function ouvrirLeMenu(aliment: string) {
  await userEvent.click(screen.getByRole("button", { name: `Actions sur l'ingrédient ${aliment}` }));
}

async function choisirOption(liste: HTMLElement, option: string) {
  await userEvent.click(liste);
  await userEvent.click(await screen.findByRole("option", { name: option }));
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  chercher.mockReset();
  creer.mockReset();
  chercher.mockResolvedValue(unePageDAliments([unAliment()]));
});

describe("lignes", () => {
  it("présente chaque ingrédient dans un groupe nommé par son aliment, avec ses champs", () => {
    rendre();

    expect(ligne("Lentille corail, sèche").getByRole("spinbutton", { name: "Quantité" })).toHaveValue(200);
    expect(ligne("Lentille corail, sèche").getByRole("combobox", { name: "Unité" })).toHaveTextContent(
      "Gramme"
    );
    expect(ligne("Oignon").getByRole("textbox", { name: "Précision (facultative)" })).toHaveValue("émincés");
  });

  // Seule une pièce a une taille : une petite pomme ne pèse pas une grosse.
  it("ne propose la taille qu'à une pièce", () => {
    rendre();

    expect(ligne("Lentille corail, sèche").queryByRole("combobox", { name: "Taille" })).toBeNull();
    expect(ligne("Oignon").getByRole("combobox", { name: "Taille" })).toHaveTextContent("Moyenne");
  });

  it("dit qu'il n'y a encore aucun ingrédient", () => {
    rendre({ ingredients: [] });

    expect(screen.getByText("Aucun ingrédient pour l'instant.")).toBeInTheDocument();
    expect(screen.queryByRole("group")).toBeNull();
  });

  it("remonte la liste entière, la ligne modifiée à sa place", () => {
    const { onChange } = rendre();

    fireEvent.change(ligne("Lentille corail, sèche").getByRole("spinbutton"), { target: { value: "250" } });
    expect(onChange).toHaveBeenLastCalledWith([{ ...LENTILLE, quantity: "250" }, OIGNON]);

    fireEvent.change(ligne("Oignon").getByRole("textbox"), { target: { value: "en dés" } });
    expect(onChange).toHaveBeenLastCalledWith([LENTILLE, { ...OIGNON, note: "en dés" }]);
  });

  it("change l'unité et la taille d'une ligne", async () => {
    const { onChange } = rendre();

    await choisirOption(ligne("Lentille corail, sèche").getByRole("combobox"), "Pièce");
    expect(onChange).toHaveBeenLastCalledWith([{ ...LENTILLE, unit: "piece" }, OIGNON]);

    await choisirOption(ligne("Oignon").getByRole("combobox", { name: "Taille" }), "Grosse");
    expect(onChange).toHaveBeenLastCalledWith([LENTILLE, { ...OIGNON, size: "large" }]);
  });

  /* Un identifiant tiré du seul libellé serait le même à chaque ligne : le libellé de la deuxième
     désignerait le champ de la première, et la deuxième n'aurait plus de nom pour un lecteur
     d'écran. */
  it("donne à chaque champ de chaque ligne son propre identifiant, et son propre libellé", () => {
    rendre();

    const champs = [...screen.getAllByRole("spinbutton"), ...screen.getAllByRole("textbox")];
    expect(new Set(champs.map((champ) => champ.id)).size).toBe(champs.length);
    for (const aliment of ["Lentille corail, sèche", "Oignon"]) {
      expect(ligne(aliment).getByRole("spinbutton")).toHaveAccessibleName("Quantité");
      expect(ligne(aliment).getByRole("textbox")).toHaveAccessibleName("Précision (facultative)");
    }
    const listes = screen.getAllByRole("combobox");
    expect(new Set(listes.map((liste) => liste.id)).size).toBe(listes.length);
  });
});

describe("erreurs", () => {
  it("dit chaque erreur sous le champ de sa ligne", () => {
    rendre({
      ingredients: [LENTILLE],
      erreurs: {
        [cleDErreur("quantity", "i-1")]: "Saisis une quantité.",
        [cleDErreur("note", "i-1")]: "255 caractères au plus.",
      },
    });

    expect(screen.getByRole("spinbutton", { name: "Quantité" })).toHaveAccessibleDescription(
      "Saisis une quantité."
    );
    expect(screen.getByRole("textbox", { name: "Précision (facultative)" })).toHaveAccessibleDescription(
      "255 caractères au plus."
    );
  });

  it("dit l'erreur de la liste entière sous la liste", () => {
    rendre({ erreurs: { ingredients: "60 ingrédients au plus." } });

    expect(screen.getByRole("alert")).toHaveTextContent("60 ingrédients au plus.");
  });

  it("n'annonce rien sans erreur de liste", () => {
    rendre();

    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("menu d'une ligne", () => {
  it("ne propose pas de monter la première ni de descendre la dernière", async () => {
    rendre();

    await ouvrirLeMenu("Lentille corail, sèche");
    expect(screen.getByRole("menuitem", { name: "Monter" })).toBeDisabled();
    expect(screen.getByRole("menuitem", { name: "Descendre" })).toBeEnabled();
    await userEvent.keyboard("{Escape}");

    await ouvrirLeMenu("Oignon");
    expect(screen.getByRole("menuitem", { name: "Monter" })).toBeEnabled();
    expect(screen.getByRole("menuitem", { name: "Descendre" })).toBeDisabled();
  });

  it("descend une ligne d'un rang", async () => {
    const { onChange } = rendre();

    await ouvrirLeMenu("Lentille corail, sèche");
    await userEvent.click(screen.getByRole("menuitem", { name: "Descendre" }));

    expect(onChange).toHaveBeenCalledWith([OIGNON, LENTILLE]);
  });

  it("monte une ligne d'un rang", async () => {
    const { onChange } = rendre();

    await ouvrirLeMenu("Oignon");
    await userEvent.click(screen.getByRole("menuitem", { name: "Monter" }));

    expect(onChange).toHaveBeenCalledWith([OIGNON, LENTILLE]);
  });

  it("retire la ligne visée, et elle seule", async () => {
    const { onChange } = rendre();

    await ouvrirLeMenu("Oignon");
    await userEvent.click(screen.getByRole("menuitem", { name: "Retirer" }));

    expect(onChange).toHaveBeenCalledWith([LENTILLE]);
  });
});

describe("ajout d'un ingrédient", () => {
  it("ajoute en fin de liste l'aliment choisi, en grammes, la quantité à saisir", async () => {
    const { onChange } = rendre();

    await userEvent.click(screen.getByRole("button", { name: "Ajouter un ingrédient" }));
    const fenetre = await screen.findByRole("dialog", { name: "Ajouter un ingrédient" });
    fireEvent.change(within(fenetre).getByLabelText("Rechercher un aliment"), { target: { value: "abri" } });
    await userEvent.click(await within(fenetre).findByRole("button", { name: "Abricot, cru" }));

    expect(onChange).toHaveBeenCalledWith([
      LENTILLE,
      OIGNON,
      {
        cle: expect.any(String),
        id_food: ID_ALIMENT,
        food_name: "Abricot, cru",
        quantity: "",
        unit: "g",
        size: "",
        note: "",
      },
    ]);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  it("se referme par « Annuler » sans rien ajouter", async () => {
    const { onChange } = rendre();
    await userEvent.click(screen.getByRole("button", { name: "Ajouter un ingrédient" }));
    const fenetre = await screen.findByRole("dialog", { name: "Ajouter un ingrédient" });

    await userEvent.click(within(fenetre).getByRole("button", { name: "Annuler" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(onChange).not.toHaveBeenCalled();
  });

  // Un aliment absent se crée sans quitter le formulaire, et devient aussitôt l'ingrédient.
  it("crée l'aliment qui manque, puis l'ajoute comme ingrédient", async () => {
    creer.mockResolvedValue(uneFicheDAliment({ id: "c-1", name: "Lait d'avoine", source: "personal" }));
    const { onChange } = rendre({ ingredients: [LENTILLE] });

    await userEvent.click(screen.getByRole("button", { name: "Ajouter un ingrédient" }));
    const choix = await screen.findByRole("dialog", { name: "Ajouter un ingrédient" });
    await userEvent.click(within(choix).getByRole("button", { name: "Créer un aliment" }));

    const creation = await screen.findByRole("dialog", { name: "Ajouter un aliment" });
    // Une fenêtre à la fois : le choix laisse la place à la création.
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Ajouter un ingrédient" })).toBeNull();
    });
    fireEvent.change(within(creation).getByLabelText("Nom"), { target: { value: "Lait d'avoine" } });
    await userEvent.click(within(creation).getByRole("button", { name: "Créer" }));

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith([
        LENTILLE,
        expect.objectContaining({ id_food: "c-1", food_name: "Lait d'avoine", unit: "g", quantity: "" }),
      ]);
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  it("abandonne la création sans rien ajouter", async () => {
    const { onChange } = rendre();
    await userEvent.click(screen.getByRole("button", { name: "Ajouter un ingrédient" }));
    const choix = await screen.findByRole("dialog", { name: "Ajouter un ingrédient" });
    await userEvent.click(within(choix).getByRole("button", { name: "Créer un aliment" }));
    const creation = await screen.findByRole("dialog", { name: "Ajouter un aliment" });

    await userEvent.click(within(creation).getByRole("button", { name: "Annuler" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(creer).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });
});

// Pendant l'enregistrement de la recette, rien ne se saisit, ne se déplace ni ne s'ajoute.
describe("pendant l'envoi", () => {
  it("désactive les champs, l'ajout et chaque action du menu", async () => {
    rendre({ ingredients: [OIGNON], disabled: true });

    expect(screen.getByRole("spinbutton", { name: "Quantité" })).toBeDisabled();
    expect(screen.getByRole("combobox", { name: "Unité" })).toBeDisabled();
    expect(screen.getByRole("combobox", { name: "Taille" })).toBeDisabled();
    expect(screen.getByRole("textbox", { name: "Précision (facultative)" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Ajouter un ingrédient" })).toBeDisabled();

    await ouvrirLeMenu("Oignon");
    for (const action of ["Monter", "Descendre", "Retirer"]) {
      expect(screen.getByRole("menuitem", { name: action })).toBeDisabled();
    }
  });
});
