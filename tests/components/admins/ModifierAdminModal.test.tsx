import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminsAPI } from "../../../src/api/admins";
import { ModifierAdminModal } from "../../../src/components/admins/ModifierAdminModal";
import { AuthProvider } from "../../../src/contexts/AuthContext";
import { HttpError } from "../../../src/lib/http";
import { CLE_JETON } from "../../../src/lib/identite";
import type { Admin } from "../../../src/types/AdminType";

/* Fenêtre de modification d'un administrateur (src/components/admins/ModifierAdminModal.tsx).
 * Son contrat avec la vue : elle s'ouvre sur la fiche qu'on lui donne, rend à la vue la fiche
 * RENDUE PAR LE SERVEUR, et ne se ferme pas sur un refus. Les messages et le rechargement de la
 * liste sont éprouvés par l'intégration (gestion-admin.integration).
 */

vi.mock("../../../src/api/admins", () => ({ AdminsAPI: { update: vi.fn() } }));

const modifier = vi.mocked(AdminsAPI.update);

const CAMILLE: Admin = { id: "a-1", name: "Camille Rousseau", email: "camille@test.fr", job_title: "Direction" };
const DOMINIQUE: Admin = { id: "a-2", name: "Dominique Martin", email: "dominique@test.fr", job_title: null };

async function rendre({ admin = CAMILLE, avecJeton = true }: { admin?: Admin | null; avecJeton?: boolean } = {}) {
  if (avecJeton) localStorage.setItem(CLE_JETON, "jeton-test");
  const onClose = vi.fn();
  const onUpdated = vi.fn();
  const fenetre = (cible: Admin | null) => (
    <AuthProvider>
      <ModifierAdminModal admin={cible} onClose={onClose} onUpdated={onUpdated} />
    </AuthProvider>
  );
  // Fermée d'abord, comme dans la vue : c'est l'ouverture qui charge la fiche dans les champs.
  const rendu = render(fenetre(null));
  rendu.rerender(fenetre(admin));
  // La fenêtre s'ouvre un instant après le rendu : on l'attend avant d'y agir.
  if (admin) await screen.findByRole("dialog");
  return { onClose, onUpdated, viser: (cible: Admin | null) => rendu.rerender(fenetre(cible)) };
}

function saisir(champ: string, valeur: string) {
  fireEvent.change(screen.getByLabelText(champ), { target: { value: valeur } });
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  modifier.mockReset();
});

describe("ModifierAdminModal", () => {
  it("n'affiche rien sans administrateur visé", async () => {
    await rendre({ admin: null });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("s'ouvre sur la fiche visée, et dit sous son champ le mot de passe de gestion à ressaisir", async () => {
    await rendre();

    expect(await screen.findByLabelText("Nom")).toHaveValue("Camille Rousseau");
    expect(screen.getByLabelText("Poste")).toHaveValue("Direction");
    expect(screen.getByLabelText("Email")).toHaveValue("camille@test.fr");
    expect(screen.getByLabelText("Mot de passe de gestion")).toHaveValue("");

    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    // La fiche reprise est valable : seul le mot de passe de gestion manque.
    expect(screen.getByLabelText("Mot de passe de gestion")).toHaveAccessibleDescription(
      "Saisis le mot de passe de gestion."
    );
    expect(screen.getByLabelText("Nom")).not.toHaveAccessibleDescription();
    expect(screen.getByLabelText("Email")).not.toHaveAccessibleDescription();
    expect(modifier).not.toHaveBeenCalled();
  });

  it("enregistre, puis rend à la vue la fiche du serveur et se ferme", async () => {
    const duServeur: Admin = { ...CAMILLE, name: "Camille R.", job_title: null };
    modifier.mockResolvedValue(duServeur);
    const { onClose, onUpdated } = await rendre();

    saisir("Nom", " Camille R. ");
    saisir("Poste", "  ");
    saisir("Mot de passe de gestion", "secret-de-gestion");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => expect(onUpdated).toHaveBeenCalledWith(duServeur));
    expect(modifier).toHaveBeenCalledWith(
      "jeton-test",
      "a-1",
      { name: "Camille R.", email: "camille@test.fr", job_title: null },
      "secret-de-gestion"
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  /* Pendant l'envoi, la fenêtre ne se ferme par AUCUN chemin : fermée en plein envoi, elle
     laisserait croire que rien ne s'est passé. */
  it("ne se ferme ni par Annuler, ni par la croix, ni par Échap pendant l'enregistrement", async () => {
    modifier.mockReturnValue(new Promise(() => {}));
    const { onClose } = await rendre();

    saisir("Mot de passe de gestion", "secret-de-gestion");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(screen.getByRole("button", { name: "Annuler" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Fermer la fenêtre" }));
    await userEvent.keyboard("{Escape}");

    expect(onClose).not.toHaveBeenCalled();
  });

  // Comme toute fenêtre qui écrit : rien ne se saisit pendant que l'envoi part.
  it("désactive ses champs pendant l'enregistrement", async () => {
    modifier.mockReturnValue(new Promise(() => {}));
    await rendre();

    saisir("Mot de passe de gestion", "secret-de-gestion");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    for (const champ of ["Nom", "Poste", "Email", "Mot de passe de gestion"]) {
      expect(screen.getByLabelText(champ)).toBeDisabled();
    }
  });

  it("reste ouverte sur un refus, l'adresse prise dite sous son champ, sans rien rendre à la vue", async () => {
    modifier.mockRejectedValue(new HttpError(409, "409"));
    const { onClose, onUpdated } = await rendre();

    saisir("Mot de passe de gestion", "secret-de-gestion");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Enregistrer" })).toBeEnabled());
    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription(
      "Un administrateur avec cet email existe déjà."
    );
    expect(onUpdated).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("efface l'erreur du champ repris, et seulement la sienne", async () => {
    await rendre();

    saisir("Nom", " ");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    saisir("Mot de passe de gestion", "secret-de-gestion");

    expect(screen.getByLabelText("Mot de passe de gestion")).not.toHaveAccessibleDescription();
    expect(screen.getByLabelText("Nom")).toHaveAccessibleDescription("Saisis le nom de l'administrateur.");
  });

  /* Le mot de passe d'un administrateur ne se choisit pas pour lui, et MiamPlan n'envoie aucun
     email : la fenêtre dit seulement comment il en change. */
  it("montre le mot de passe masqué et dit qu'il se change par un lien créé sur le serveur", async () => {
    await rendre();

    expect(screen.getByText("••••••••")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Il en choisit un nouveau par un lien que crée sur le serveur la commande « lien-mot-de-passe »."
      )
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Envoyer un lien" })).not.toBeInTheDocument();
  });

  it("n'envoie rien sans session", async () => {
    await rendre({ avecJeton: false });

    saisir("Mot de passe de gestion", "secret-de-gestion");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    expect(modifier).not.toHaveBeenCalled();
  });

  it("reprend la nouvelle fiche quand on en ouvre une autre", async () => {
    const { viser } = await rendre();

    saisir("Mot de passe de gestion", "secret-de-gestion");
    viser(null);
    viser(DOMINIQUE);

    expect(await screen.findByLabelText("Nom")).toHaveValue("Dominique Martin");
    expect(screen.getByLabelText("Poste")).toHaveValue("");
    expect(screen.getByLabelText("Mot de passe de gestion")).toHaveValue("");
  });
});
