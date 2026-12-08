import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ArticlesAPI } from "../../../src/api/articles";
import { CreerArticleModal } from "../../../src/components/articles/CreerArticleModal";
import { AuthProvider } from "../../../src/contexts/AuthContext";
import { HttpError } from "../../../src/lib/http";
import { CLE_JETON } from "../../../src/lib/identite";

/* Fenêtre de création d'un article (src/components/articles/CreerArticleModal.tsx), le patron
 * d'une fenêtre qui écrit. Ce qui se joue ici est son CONTRAT avec la vue :
 *   • elle porte sa saisie et son envoi, et n'annonce le résultat qu'après la réponse du serveur ;
 *   • tant qu'une erreur reste, rien ne part et elle ne se ferme pas ;
 *   • pendant l'envoi, elle ne se ferme par aucun chemin ;
 *   • elle repart d'une saisie vide à chaque ouverture.
 * La création vue depuis la liste (toast, rechargement) est éprouvée par l'intégration
 * (articles-liste.integration).
 */

vi.mock("../../../src/api/articles", () => ({ ArticlesAPI: { create: vi.fn() } }));

const creer = vi.mocked(ArticlesAPI.create);

function rendre({ isOpen = true, avecJeton = true }: { isOpen?: boolean; avecJeton?: boolean } = {}) {
  if (avecJeton) localStorage.setItem(CLE_JETON, "jeton-test");
  const onClose = vi.fn();
  const onCreated = vi.fn();
  const fenetre = (ouverte: boolean) => (
    <AuthProvider>
      <CreerArticleModal isOpen={ouverte} onClose={onClose} onCreated={onCreated} />
    </AuthProvider>
  );
  const rendu = render(fenetre(isOpen));
  return { onClose, onCreated, ouvrir: () => rendu.rerender(fenetre(true)), fermer: () => rendu.rerender(fenetre(false)) };
}

async function saisir(reference: string, nom: string) {
  await userEvent.type(screen.getByLabelText("Référence"), reference);
  await userEvent.type(screen.getByLabelText("Nom"), nom);
}

const boutonCreer = () => screen.getByRole("button", { name: "Créer" });

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  creer.mockReset();
});

describe("CreerArticleModal", () => {
  it("n'affiche rien tant qu'elle est fermée", () => {
    rendre({ isOpen: false });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("envoie la saisie, puis se ferme et prévient la vue, dans cet ordre", async () => {
    creer.mockResolvedValue({} as never);
    const { onClose, onCreated } = rendre();

    await saisir("  REF-9 ", "Agrafeuse");
    await userEvent.click(boutonCreer());

    await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1));
    expect(creer).toHaveBeenCalledWith("jeton-test", {
      reference: "REF-9",
      name: "Agrafeuse",
      price: null,
      comment: null,
      is_active: true,
    });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onClose.mock.invocationCallOrder[0]).toBeLessThan(onCreated.mock.invocationCallOrder[0]);
  });

  it("dit chaque erreur sous son champ, sans rien envoyer ni se fermer", async () => {
    const { onClose, onCreated } = rendre();

    await userEvent.click(boutonCreer());

    expect(screen.getByText("Saisis une référence.")).toBeInTheDocument();
    expect(screen.getByText("Saisis un nom.")).toBeInTheDocument();
    expect(creer).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(onCreated).not.toHaveBeenCalled();
  });

  it("dit une référence déjà prise sous son champ, avec le motif du serveur, et reste ouverte", async () => {
    creer.mockRejectedValue(new HttpError(409, "409", "Cette référence existe déjà."));
    const { onClose, onCreated } = rendre();

    await saisir("REF-9", "Agrafeuse");
    await userEvent.click(boutonCreer());

    expect(await screen.findByText("Cette référence existe déjà.")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(onCreated).not.toHaveBeenCalled();
    // La fenêtre est de nouveau utilisable : la saisie se corrige et se renvoie.
    expect(boutonCreer()).toBeEnabled();
  });

  it("ne se ferme par aucun chemin pendant l'envoi", async () => {
    let repondre: () => void = () => {};
    creer.mockReturnValue(new Promise((resoudre) => { repondre = () => resoudre({} as never); }));
    const { onClose } = rendre();

    await saisir("REF-9", "Agrafeuse");
    await userEvent.click(boutonCreer());

    expect(screen.getByRole("button", { name: "Annuler" })).toBeDisabled();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: "Fermer la fenêtre" }));
    expect(onClose).not.toHaveBeenCalled();

    repondre();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it("n'envoie rien sans session", async () => {
    const { onCreated } = rendre({ avecJeton: false });

    await saisir("REF-9", "Agrafeuse");
    await userEvent.click(boutonCreer());

    expect(creer).not.toHaveBeenCalled();
    expect(onCreated).not.toHaveBeenCalled();
  });

  it("repart d'une saisie vide à chaque ouverture", async () => {
    const { fermer, ouvrir } = rendre();

    await saisir("REF-9", "Agrafeuse");
    fermer();
    ouvrir();

    expect(await screen.findByLabelText("Référence")).toHaveValue("");
    expect(screen.getByLabelText("Nom")).toHaveValue("");
  });
});
