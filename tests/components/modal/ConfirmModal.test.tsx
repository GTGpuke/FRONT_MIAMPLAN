// Tests unitaires de la modale de confirmation générique (src/components/modal/ConfirmModal.tsx).
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ConfirmModal } from "../../../src/components/modal/ConfirmModal";

function rendre(surcharge: Partial<Parameters<typeof ConfirmModal>[0]> = {}) {
  const onClose = vi.fn();
  const onConfirm = vi.fn();
  const rendu = render(
    <ConfirmModal
      isOpen
      onClose={onClose}
      title="Supprimer la fiche"
      confirmLabel="Supprimer"
      onConfirm={onConfirm}
      {...surcharge}
    >
      Cette action est définitive.
    </ConfirmModal>,
  );
  return { ...rendu, onClose, onConfirm };
}

describe("ConfirmModal", () => {
  it("ne rend rien quand elle est fermée", () => {
    rendre({ isOpen: false });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("affiche le titre et le texte explicatif", () => {
    rendre();
    expect(screen.getByRole("heading", { name: "Supprimer la fiche" })).toBeInTheDocument();
    const texte = screen.getByText("Cette action est définitive.");
    expect(texte).toHaveClass("confirm-modal__text");
  });

  it("accepte un texte explicatif mis en forme", () => {
    render(
      <ConfirmModal isOpen onClose={vi.fn()} title="Titre" confirmLabel="Oui" onConfirm={vi.fn()}>
        Retirer <strong>Atelier du Centre</strong> de la liste ?
      </ConfirmModal>,
    );
    expect(screen.getByText("Atelier du Centre").tagName).toBe("STRONG");
  });

  it("propose l'abandon puis la confirmation, dans cet ordre", () => {
    rendre();
    const boutons = screen.getAllByRole("button");
    // Le premier bouton est la croix de fermeture de la modale hôte.
    expect(boutons.map((b) => b.textContent)).toEqual(["", "Annuler", "Supprimer"]);
  });

  it("intitule le bouton d'abandon « Annuler » par défaut", () => {
    rendre();
    expect(screen.getByRole("button", { name: "Annuler" })).toHaveClass("btn--secondary");
  });

  it("respecte le libellé d'abandon fourni", () => {
    rendre({ cancelLabel: "Retour" });
    expect(screen.getByRole("button", { name: "Retour" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Annuler" })).not.toBeInTheDocument();
  });

  it("colore le bouton de confirmation en primaire par défaut", () => {
    rendre();
    expect(screen.getByRole("button", { name: "Supprimer" })).toHaveClass("btn--primary", "btn--md");
  });

  it("colore le bouton de confirmation en danger sur demande", () => {
    rendre({ confirmVariant: "danger" });
    expect(screen.getByRole("button", { name: "Supprimer" })).toHaveClass("btn--danger");
  });

  it("abandonne au clic sur Annuler", async () => {
    const { onClose, onConfirm } = rendre();
    await userEvent.click(screen.getByRole("button", { name: "Annuler" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("confirme au clic sur le bouton de confirmation", async () => {
    const { onClose, onConfirm } = rendre();
    await userEvent.click(screen.getByRole("button", { name: "Supprimer" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("abandonne aussi par la croix de la fenêtre", async () => {
    const { onClose } = rendre();
    await userEvent.click(screen.getByRole("button", { name: "Fermer la fenêtre" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("bloque la confirmation pendant le traitement", () => {
    rendre({ isLoading: true });
    expect(screen.getByRole("button", { name: "Supprimer" })).toBeDisabled();
  });

  /* Pendant le traitement, la fenêtre ne se ferme par AUCUN chemin : fermée en plein envoi, elle
     laisserait croire que rien ne s'est passé. */
  it("ne se ferme ni par Annuler, ni par la croix, ni par Échap pendant le traitement", async () => {
    const { onClose } = rendre({ isLoading: true });

    expect(screen.getByRole("button", { name: "Annuler" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Fermer la fenêtre" }));
    await userEvent.keyboard("{Escape}");

    expect(onClose).not.toHaveBeenCalled();
  });

  it("se ferme par la croix une fois le traitement fini", async () => {
    const { onClose } = rendre();

    await userEvent.click(screen.getByRole("button", { name: "Fermer la fenêtre" }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("affiche le succès sur le bouton de confirmation", () => {
    rendre({ isSuccess: true });
    const confirmer = screen.getByRole("button", { name: "Supprimer" });
    expect(confirmer).toHaveClass("btn--success");
    expect(confirmer).toBeDisabled();
  });

  it("n'habille les actions d'aucun modificateur par défaut", () => {
    rendre();
    const actions = document.body.querySelector(".confirm-modal__actions");
    expect(actions?.className).toBe("confirm-modal__actions");
  });

  it("habille les actions en succès sur demande", () => {
    rendre({ actionsVariant: "success" });
    expect(document.body.querySelector(".confirm-modal__actions")).toHaveClass(
      "confirm-modal__actions--success",
    );
  });
});
