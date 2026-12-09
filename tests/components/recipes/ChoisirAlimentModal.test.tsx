import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FoodsAPI } from "../../../src/api/foods";
import { ChoisirAlimentModal } from "../../../src/components/recipes/ChoisirAlimentModal";
import { AuthProvider } from "../../../src/contexts/AuthContext";
import { HttpError } from "../../../src/lib/http";
import { CLE_JETON } from "../../../src/lib/identite";
import type { PageFoods } from "../../../src/types/FoodType";
import {
  ID_AUTRE_ALIMENT,
  reponseRetenue,
  unAliment,
  unePageDAliments,
} from "../../integration/gabarits";

/* Le choix de l'aliment d'un ingrédient (src/components/recipes/ChoisirAlimentModal.tsx).
 *
 * La recherche part AU SERVEUR, qui ignore les accents, après une pause dans la frappe : une
 * requête par touche serait inutile, et la liste clignoterait à chaque lettre. Avant toute
 * recherche, la fenêtre ne demande rien : elle invite à taper. Un chargement, une liste vide et
 * une panne se disent chacun autrement.
 */

vi.mock("../../../src/api/foods", () => ({ FoodsAPI: { getAll: vi.fn() } }));

const chercher = vi.mocked(FoodsAPI.getAll);

const ABRICOT = unAliment();
const AMANDE = unAliment({ id: ID_AUTRE_ALIMENT, name: "Amande, grillée" });

function rendre({ isOpen = true }: { isOpen?: boolean } = {}) {
  localStorage.setItem(CLE_JETON, "jeton-test");
  const onClose = vi.fn();
  const onChoisi = vi.fn();
  const onCreer = vi.fn();
  const fenetre = (ouverte: boolean) => (
    <AuthProvider>
      <ChoisirAlimentModal isOpen={ouverte} onClose={onClose} onChoisi={onChoisi} onCreer={onCreer} />
    </AuthProvider>
  );
  const rendu = render(fenetre(isOpen));
  return { onClose, onChoisi, onCreer, ouvrir: (ouverte: boolean) => rendu.rerender(fenetre(ouverte)) };
}

function taper(texte: string) {
  fireEvent.change(screen.getByLabelText("Rechercher un aliment"), { target: { value: texte } });
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  chercher.mockReset();
  chercher.mockResolvedValue(unePageDAliments([ABRICOT, AMANDE]));
});

describe("ouverture", () => {
  it("ne montre rien et ne demande rien tant qu'elle est fermée", () => {
    rendre({ isOpen: false });

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(chercher).not.toHaveBeenCalled();
  });

  it("invite à taper un nom, sans rien demander avant la première recherche", async () => {
    rendre();

    const fenetre = await screen.findByRole("dialog", { name: "Ajouter un ingrédient" });
    expect(within(fenetre).getByLabelText("Rechercher un aliment")).toHaveValue("");
    expect(
      within(fenetre).getByText("Tape le nom d'un aliment, même sans ses accents.")
    ).toBeInTheDocument();
    expect(chercher).not.toHaveBeenCalled();
  });

  it("repart d'une recherche vide à chaque ouverture", async () => {
    const { ouvrir } = rendre();
    await screen.findByRole("dialog");
    taper("abricot");
    expect(await screen.findByRole("button", { name: "Abricot, cru" })).toBeInTheDocument();

    ouvrir(false);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    ouvrir(true);

    await screen.findByRole("dialog");
    expect(screen.getByLabelText("Rechercher un aliment")).toHaveValue("");
    expect(screen.getByText("Tape le nom d'un aliment, même sans ses accents.")).toBeInTheDocument();
  });
});

describe("recherche", () => {
  it("attend la fin de la frappe, puis demande les vingt premiers aliments au serveur", async () => {
    rendre();
    await screen.findByRole("dialog");

    const debut = Date.now();
    taper("ab");
    taper("abri");
    expect(chercher).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(chercher).toHaveBeenCalledTimes(1);
    });
    expect(chercher).toHaveBeenCalledWith("jeton-test", { search: "abri", limit: 20 });
    // Pas avant le délai laissé à la frappe.
    expect(Date.now() - debut).toBeGreaterThanOrEqual(290);

    const liste = await screen.findByRole("list", { name: "Aliments trouvés" });
    expect(within(liste).getAllByRole("button").map((bouton) => bouton.textContent)).toEqual([
      "Abricot, cru",
      "Amande, grillée",
    ]);
  });

  // Rien n'est annoncé avant la réponse : ni la liste, ni « aucun aliment ».
  it("montre le chargement tant que le serveur n'a pas répondu", async () => {
    const reponse = reponseRetenue<PageFoods>();
    chercher.mockReturnValue(reponse.promesse);
    rendre();
    await screen.findByRole("dialog");

    taper("abricot");

    expect(await screen.findByRole("img", { name: "Chargement" })).toBeInTheDocument();
    expect(screen.queryByText(/Aucun aliment/)).toBeNull();

    reponse.livrer(unePageDAliments([ABRICOT]));
    expect(await screen.findByRole("button", { name: "Abricot, cru" })).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "Chargement" })).toBeNull();
  });

  it("propose de créer l'aliment quand aucun ne correspond", async () => {
    chercher.mockResolvedValue(unePageDAliments([]));
    rendre();
    await screen.findByRole("dialog");

    taper("introuvable");

    expect(
      await screen.findByText("Aucun aliment ne correspond. Crée-le s'il manque.")
    ).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Aliments trouvés" })).toBeNull();
  });

  // Une panne n'est pas une liste vide : la fenêtre ne dit pas « aucun aliment » quand rien n'a été lu.
  it("dit la panne du chargement, distincte d'une recherche sans résultat", async () => {
    chercher.mockRejectedValue(new HttpError(500, "Erreur serveur"));
    rendre();
    await screen.findByRole("dialog");

    taper("abricot");

    expect(await screen.findByText("Les aliments n'ont pas pu être chargés.")).toBeInTheDocument();
    expect(screen.queryByText(/Aucun aliment ne correspond/)).toBeNull();
  });
});

describe("gestes", () => {
  it("rend l'aliment choisi, puis se ferme", async () => {
    const { onChoisi, onClose } = rendre();
    await screen.findByRole("dialog");
    taper("am");

    await userEvent.click(await screen.findByRole("button", { name: "Amande, grillée" }));

    expect(onChoisi).toHaveBeenCalledWith(AMANDE);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("passe la main à la création d'un aliment", async () => {
    const { onCreer, onClose } = rendre();
    const fenetre = await screen.findByRole("dialog");

    await userEvent.click(within(fenetre).getByRole("button", { name: "Créer un aliment" }));

    expect(onCreer).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("se referme par « Annuler » sans rien choisir", async () => {
    const { onChoisi, onClose } = rendre();
    const fenetre = await screen.findByRole("dialog");

    await userEvent.click(within(fenetre).getByRole("button", { name: "Annuler" }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onChoisi).not.toHaveBeenCalled();
  });
});
