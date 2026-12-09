import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FoodsAPI } from "../../../src/api/foods";
import { RecipesAPI } from "../../../src/api/recipes";
import { CarteIngredients } from "../../../src/components/recipes/CarteIngredients";
import { ToastContext } from "../../../src/contexts/toastContextDef";
import { HttpError } from "../../../src/lib/http";
import type { RecipeDetail } from "../../../src/types/RecipeType";
import {
  ID_ALIMENT,
  ID_RECETTE,
  uneConversion,
  uneFicheDeRecette,
  unIngredient,
} from "../../integration/gabarits";

/* Les ingrédients d'une recette sur sa fiche (src/components/recipes/CarteIngredients.tsx).
 *
 * Trois choses se jouent ici :
 *   • le nombre de portions ajuste les quantités affichées SANS rien enregistrer ;
 *   • une ligne sans poids le dit, et ouvre la fenêtre qui ajoute à son aliment la conversion qui
 *     manque, son unité déjà choisie ;
 *   • une fois la conversion enregistrée, la recette est RELUE sur le serveur, qui seul recalcule
 *     ses calories.
 *
 * Branche non couverte, inatteignable : le repli « ?? undefined » de l'unité prévue, quand la ligne
 * visée n'appelle aucune conversion (une masse, g ou kg). Le serveur pèse toujours une masse : une
 * telle ligne n'a jamais un poids inconnu, et n'offre donc jamais « Indiquer le poids ».
 */

vi.mock("../../../src/api/recipes", () => ({ RecipesAPI: { getById: vi.fn() } }));
vi.mock("../../../src/api/foods", () => ({ FoodsAPI: { createConversion: vi.fn() } }));

const relire = vi.mocked(RecipesAPI.getById);
const creerConversion = vi.mocked(FoodsAPI.createConversion);

function rendre(recette: RecipeDetail = uneFicheDeRecette()) {
  const push = vi.fn(() => "");
  const onUpdated = vi.fn();
  render(
    <ToastContext.Provider value={{ push, update: vi.fn(), dismiss: vi.fn() }}>
      <CarteIngredients recette={recette} token="jeton-test" onUpdated={onUpdated} />
    </ToastContext.Provider>
  );
  return { push, onUpdated };
}

function moins() {
  return screen.getByRole("button", { name: "Une portion de moins" });
}

function plus() {
  return screen.getByRole("button", { name: "Une portion de plus" });
}

// Une recette dont la seule ligne n'a pas de poids : deux cuillères à soupe d'huile.
function recetteSansPoids(surcharge: Partial<RecipeDetail["ingredients"][number]> = {}): RecipeDetail {
  return uneFicheDeRecette({
    ingredients: [
      unIngredient({
        food: { id: ID_ALIMENT, name: "Huile d'olive", source: "ciqual" },
        quantity: 2,
        unit: "tbsp",
        grams: null,
        ...surcharge,
      }),
    ],
  });
}

beforeEach(() => {
  relire.mockReset();
  creerConversion.mockReset();
});

describe("portions", () => {
  it("part des portions de la recette, annoncées à chaque changement", () => {
    rendre();

    const compte = screen.getByText("4 portions");
    expect(compte).toHaveAttribute("aria-live", "polite");
    expect(screen.getByText("200 g")).toBeInTheDocument();
    // Tant que rien n'est ajusté, aucune note.
    expect(screen.queryByText(/Quantités ajustées/)).toBeNull();
  });

  it("ajuste les quantités à la baisse et à la hausse, sans rien demander au serveur", async () => {
    rendre();

    await userEvent.click(moins());
    expect(screen.getByText("3 portions")).toBeInTheDocument();
    expect(screen.getByText("150 g")).toBeInTheDocument();
    expect(
      screen.getByText("Quantités ajustées : la recette est écrite pour 4 portions.")
    ).toBeInTheDocument();

    await userEvent.click(plus());
    await userEvent.click(plus());
    expect(screen.getByText("5 portions")).toBeInTheDocument();
    expect(screen.getByText("250 g")).toBeInTheDocument();
    expect(relire).not.toHaveBeenCalled();

    // Revenue aux portions de la recette, la note s'efface.
    await userEvent.click(moins());
    expect(screen.queryByText(/Quantités ajustées/)).toBeNull();
  });

  it("ne descend pas sous une portion, et l'écrit au singulier", async () => {
    rendre(uneFicheDeRecette({ servings: 1 }));

    expect(screen.getByText("1 portion")).toBeInTheDocument();
    expect(moins()).toBeDisabled();

    await userEvent.click(plus());
    expect(screen.getByText("2 portions")).toBeInTheDocument();
    expect(
      screen.getByText("Quantités ajustées : la recette est écrite pour 1 portion.")
    ).toBeInTheDocument();
  });

  // La même borne que la saisie d'une recette (PORTIONS_MAX).
  it("ne monte pas au-delà de cent portions", () => {
    rendre(uneFicheDeRecette({ servings: 100 }));

    expect(plus()).toBeDisabled();
    expect(moins()).toBeEnabled();
  });
});

describe("lignes", () => {
  it("écrit chaque ingrédient avec sa précision et sa quantité", () => {
    rendre(
      uneFicheDeRecette({
        ingredients: [
          unIngredient({ id: "l-1" }),
          unIngredient({
            id: "l-2",
            food: { id: ID_ALIMENT, name: "Oignon", source: "ciqual" },
            quantity: 2,
            unit: "piece",
            size: "medium",
            note: "émincés",
            grams: 300,
          }),
        ],
      })
    );

    const lignes = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(lignes).toHaveLength(2);
    expect(within(lignes[1]).getByText("Oignon")).toBeInTheDocument();
    expect(within(lignes[1]).getByText("(émincés)")).toBeInTheDocument();
    expect(within(lignes[1]).getByText("2 pièces moyennes")).toBeInTheDocument();
    // Un ingrédient pesé ne propose rien.
    expect(screen.queryByRole("button", { name: /Indiquer le poids/ })).toBeNull();
  });

  it("invite à ajouter les ingrédients quand la recette n'en a aucun, sans bloc d'allergènes", () => {
    rendre(uneFicheDeRecette({ ingredients: [] }));

    expect(
      screen.getByText("Aucun ingrédient pour l'instant : ajoute-les en modifiant la recette.")
    ).toBeInTheDocument();
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByText("Allergènes :")).toBeNull();
  });
});

describe("allergènes", () => {
  it("dit qu'il n'y en a aucun, sans rien à vérifier", () => {
    rendre();

    expect(screen.getByText("Allergènes :").closest("p")?.textContent).toBe("Allergènes : aucun.");
    expect(screen.queryByText(/Encore à vérifier/)).toBeNull();
  });

  it("nomme chaque allergène et ce qui l'apporte, puis ce qui reste à vérifier", () => {
    rendre(
      uneFicheDeRecette({
        allergens: [
          { allergen: "milk", via: ["Crème légère", "Chèvre frais"] },
          { allergen: "gluten", via: ["Farine de blé"] },
        ],
        allergens_to_check: ["Pain de mie", "Moutarde"],
      })
    );

    expect(screen.getByText("Allergènes :").closest("p")?.textContent).toBe(
      "Allergènes : Lait (Crème légère, Chèvre frais) ; Gluten (Farine de blé)."
    );
    expect(
      screen.getByText("Encore à vérifier sur la fiche de l'aliment : Pain de mie, Moutarde.")
    ).toBeInTheDocument();
  });
});

describe("ligne sans poids", () => {
  it("dit que la ligne ne compte pas, et propose d'indiquer son poids", () => {
    rendre(recetteSansPoids());

    expect(screen.getByText("Poids inconnu : pas compté dans les calories.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Indiquer le poids de Huile d'olive" })).toBeInTheDocument();
    // La fenêtre ne s'ouvre qu'à la demande.
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("ouvre l'ajout d'une conversion sur l'unité de la ligne, puis relit la recette", async () => {
    const relue = uneFicheDeRecette({ title: "Recette relue" });
    creerConversion.mockResolvedValue(uneConversion({ unit: "tbsp", grams: 13 }));
    relire.mockResolvedValue(relue);
    const { onUpdated, push } = rendre(recetteSansPoids());

    await userEvent.click(screen.getByRole("button", { name: "Indiquer le poids de Huile d'olive" }));

    const fenetre = await screen.findByRole("dialog", { name: "Ajouter une conversion" });
    expect(within(fenetre).getByRole("combobox", { name: "Unité" })).toHaveTextContent(
      "Cuillère à soupe"
    );
    expect(within(fenetre).getByLabelText("Poids (g)")).toHaveValue(null);
    fireEvent.change(within(fenetre).getByLabelText("Poids (g)"), { target: { value: "13" } });
    await userEvent.click(within(fenetre).getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => {
      expect(onUpdated).toHaveBeenCalledWith(relue);
    });
    expect(creerConversion).toHaveBeenCalledWith("jeton-test", ID_ALIMENT, {
      unit: "tbsp",
      size: null,
      grams: 13,
    });
    expect(relire).toHaveBeenCalledWith("jeton-test", ID_RECETTE);
    expect(push).toHaveBeenCalledWith({ variant: "success", message: "Conversion enregistrée." });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  // Un volume se pèse par la densité de l'aliment : c'est sa conversion « ml » qui manque.
  it("demande la densité pour une ligne en centilitres", async () => {
    rendre(recetteSansPoids({ quantity: 20, unit: "cl" }));

    await userEvent.click(screen.getByRole("button", { name: "Indiquer le poids de Huile d'olive" }));

    const fenetre = await screen.findByRole("dialog", { name: "Ajouter une conversion" });
    expect(within(fenetre).getByRole("combobox", { name: "Unité" })).toHaveTextContent("Millilitre");
    expect(within(fenetre).queryByRole("combobox", { name: "Taille" })).toBeNull();
  });

  // Une petite pomme ne pèse pas une grosse : la taille de la pièce vient avec elle.
  it("garde la taille d'une pièce", async () => {
    rendre(recetteSansPoids({ quantity: 2, unit: "piece", size: "medium" }));

    await userEvent.click(screen.getByRole("button", { name: "Indiquer le poids de Huile d'olive" }));

    const fenetre = await screen.findByRole("dialog", { name: "Ajouter une conversion" });
    expect(within(fenetre).getByRole("combobox", { name: "Unité" })).toHaveTextContent("Pièce");
    expect(within(fenetre).getByRole("combobox", { name: "Taille" })).toHaveTextContent("Moyenne");
  });

  it("se referme par « Annuler » sans rien enregistrer ni relire", async () => {
    const { onUpdated } = rendre(recetteSansPoids());
    await userEvent.click(screen.getByRole("button", { name: "Indiquer le poids de Huile d'olive" }));
    const fenetre = await screen.findByRole("dialog", { name: "Ajouter une conversion" });

    await userEvent.click(within(fenetre).getByRole("button", { name: "Annuler" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(creerConversion).not.toHaveBeenCalled();
    expect(relire).not.toHaveBeenCalled();
    expect(onUpdated).not.toHaveBeenCalled();
  });

  async function enregistrerUnPoids() {
    await userEvent.click(screen.getByRole("button", { name: "Indiquer le poids de Huile d'olive" }));
    const fenetre = await screen.findByRole("dialog", { name: "Ajouter une conversion" });
    fireEvent.change(within(fenetre).getByLabelText("Poids (g)"), { target: { value: "13" } });
    await userEvent.click(within(fenetre).getByRole("button", { name: "Enregistrer" }));
  }

  it("dit l'échec de la relecture, sans toucher à la fiche", async () => {
    creerConversion.mockResolvedValue(uneConversion());
    relire.mockRejectedValue(new HttpError(500, "Erreur serveur"));
    const { onUpdated, push } = rendre(recetteSansPoids());

    await enregistrerUnPoids();

    await waitFor(() => {
      expect(push).toHaveBeenCalledWith({
        variant: "error",
        message: "Erreur lors du chargement de la recette.",
      });
    });
    expect(onUpdated).not.toHaveBeenCalled();
  });

  // Un 401 ferme déjà la session (AuthContext) : pas de toast par-dessus la déconnexion.
  it("ne dit rien de plus quand la session a expiré pendant la relecture", async () => {
    creerConversion.mockResolvedValue(uneConversion());
    relire.mockRejectedValue(new HttpError(401, "Jeton invalide ou expiré."));
    const { onUpdated, push } = rendre(recetteSansPoids());

    await enregistrerUnPoids();

    await waitFor(() => {
      expect(relire).toHaveBeenCalledTimes(1);
    });
    expect(push).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith({ variant: "success", message: "Conversion enregistrée." });
    expect(onUpdated).not.toHaveBeenCalled();
  });
});
