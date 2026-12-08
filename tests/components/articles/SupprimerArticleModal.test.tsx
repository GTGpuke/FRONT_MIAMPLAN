import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ArticlesAPI } from "../../../src/api/articles";
import { SupprimerArticleModal } from "../../../src/components/articles/SupprimerArticleModal";
import type { Article } from "../../../src/types/ArticleType";

/* Confirmation de suppression d'un article (src/components/articles/SupprimerArticleModal.tsx).
 * Son contrat avec la fiche : `onDeleted` seulement après la réponse du serveur, et la fenêtre
 * refermée si la suppression échoue. Le retour à la page d'avant est éprouvé par l'intégration
 * (articles-fiche.integration).
 */

vi.mock("../../../src/api/articles", () => ({ ArticlesAPI: { remove: vi.fn() } }));

const supprimer = vi.mocked(ArticlesAPI.remove);

const ARTICLE: Article = {
  id: "3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b",
  reference: "REF-001",
  name: "Stylo bille bleu",
  price: 1.5,
  comment: null,
  is_active: true,
};

function rendre() {
  const onClose = vi.fn();
  const onDeleted = vi.fn();
  render(
    <SupprimerArticleModal isOpen onClose={onClose} token="jeton-test" article={ARTICLE} onDeleted={onDeleted} />
  );
  return { onClose, onDeleted };
}

beforeEach(() => {
  supprimer.mockReset();
});

describe("SupprimerArticleModal", () => {
  it("nomme l'article qui va être supprimé", () => {
    rendre();

    expect(screen.getByRole("dialog")).toHaveTextContent("Stylo bille bleu");
  });

  it("supprime, puis prévient la fiche", async () => {
    supprimer.mockResolvedValue(null);
    const { onClose, onDeleted } = rendre();

    await userEvent.click(screen.getByRole("button", { name: "Supprimer" }));

    await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
    expect(supprimer).toHaveBeenCalledWith("jeton-test", ARTICLE.id);
    // La fiche n'existe plus : c'est la vue qui quitte la page, la fenêtre ne se ferme pas d'elle-même.
    expect(onClose).not.toHaveBeenCalled();
  });

  it("se referme sans prévenir la fiche quand la suppression échoue", async () => {
    supprimer.mockRejectedValue(new Error("panne"));
    const { onClose, onDeleted } = rendre();

    await userEvent.click(screen.getByRole("button", { name: "Supprimer" }));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onDeleted).not.toHaveBeenCalled();
  });
});
