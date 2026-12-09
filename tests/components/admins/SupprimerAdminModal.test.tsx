import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminsAPI } from "../../../src/api/admins";
import { SupprimerAdminModal } from "../../../src/components/admins/SupprimerAdminModal";
import { AuthProvider } from "../../../src/contexts/AuthContext";
import { HttpError } from "../../../src/lib/http";
import { CLE_JETON } from "../../../src/lib/identite";
import type { Admin } from "../../../src/types/AdminType";

/* Fenêtre de suppression d'un administrateur (src/components/admins/SupprimerAdminModal.tsx).
 * Son contrat avec la vue : rien ne part sans le mot de passe de gestion, `onDeleted` seulement
 * après la réponse du serveur, et la fenêtre reste ouverte sur un refus. Les messages et le
 * rechargement de la liste sont éprouvés par l'intégration (gestion-admin.integration).
 */

vi.mock("../../../src/api/admins", () => ({ AdminsAPI: { remove: vi.fn() } }));

const supprimer = vi.mocked(AdminsAPI.remove);

const CAMILLE: Admin = { id: "a-1", name: "Camille Rousseau", email: "camille@test.fr", job_title: null };

async function rendre({ avecJeton = true }: { avecJeton?: boolean } = {}) {
  if (avecJeton) localStorage.setItem(CLE_JETON, "jeton-test");
  const onClose = vi.fn();
  const onDeleted = vi.fn();
  const fenetre = (cible: Admin | null) => (
    <AuthProvider>
      <SupprimerAdminModal admin={cible} onClose={onClose} onDeleted={onDeleted} />
    </AuthProvider>
  );
  const rendu = render(fenetre(null));
  rendu.rerender(fenetre(CAMILLE));
  // La fenêtre s'ouvre un instant après le rendu : on l'attend avant d'y agir.
  await screen.findByRole("dialog");
  return { onClose, onDeleted, viser: (cible: Admin | null) => rendu.rerender(fenetre(cible)) };
}

function saisirMotDePasse(valeur: string) {
  fireEvent.change(screen.getByLabelText("Mot de passe de gestion"), { target: { value: valeur } });
}

const boutonSupprimer = () => screen.getByRole("button", { name: "Supprimer définitivement" });

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  supprimer.mockReset();
});

describe("SupprimerAdminModal", () => {
  it("nomme le compte visé, et dit sous son champ le mot de passe de gestion manquant, sans rien envoyer", async () => {
    const { onClose, onDeleted } = await rendre();

    const fenetre = await screen.findByRole("dialog");
    expect(fenetre).toHaveTextContent("Camille Rousseau");
    expect(fenetre).toHaveTextContent("camille@test.fr");

    await userEvent.click(boutonSupprimer());

    expect(screen.getByLabelText("Mot de passe de gestion")).toHaveAccessibleDescription(
      "Saisis le mot de passe de gestion."
    );
    expect(supprimer).not.toHaveBeenCalled();
    expect(onDeleted).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("supprime, puis se ferme et prévient la vue", async () => {
    supprimer.mockResolvedValue(null);
    const { onClose, onDeleted } = await rendre();

    saisirMotDePasse("secret-de-gestion");
    await userEvent.click(boutonSupprimer());

    await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
    expect(supprimer).toHaveBeenCalledWith("jeton-test", "a-1", "secret-de-gestion");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  /* Pendant l'envoi, la fenêtre ne se ferme par AUCUN chemin : fermée en plein envoi, elle
     laisserait croire que rien ne s'est passé. */
  it("ne se ferme ni par Annuler, ni par la croix, ni par Échap pendant la suppression", async () => {
    supprimer.mockReturnValue(new Promise(() => {}));
    const { onClose } = await rendre();

    saisirMotDePasse("secret-de-gestion");
    await userEvent.click(boutonSupprimer());
    expect(screen.getByRole("button", { name: "Annuler" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Fermer la fenêtre" }));
    await userEvent.keyboard("{Escape}");

    expect(onClose).not.toHaveBeenCalled();
  });

  // Pendant que la fenêtre s'efface, elle nomme encore le compte visé, et non « Le compte  () ».
  it("garde le nom du compte visé pendant que la fenêtre s'efface", async () => {
    const { viser } = await rendre();

    viser(null);

    expect(screen.getByText(CAMILLE.name)).toBeInTheDocument();
  });

  it("reste ouverte sur un refus, sans prévenir la vue", async () => {
    supprimer.mockRejectedValue(new HttpError(403, "403"));
    const { onClose, onDeleted } = await rendre();

    saisirMotDePasse("mauvais");
    await userEvent.click(boutonSupprimer());

    await waitFor(() => expect(boutonSupprimer()).toBeEnabled());
    expect(onDeleted).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("n'envoie rien sans session", async () => {
    await rendre({ avecJeton: false });

    saisirMotDePasse("secret-de-gestion");
    await userEvent.click(boutonSupprimer());

    expect(supprimer).not.toHaveBeenCalled();
  });

  it("fait ressaisir le mot de passe de gestion à chaque ouverture", async () => {
    const { viser } = await rendre();

    saisirMotDePasse("secret-de-gestion");
    viser(null);
    viser(CAMILLE);

    expect(await screen.findByLabelText("Mot de passe de gestion")).toHaveValue("");
  });
});
