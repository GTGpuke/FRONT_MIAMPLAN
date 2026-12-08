import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminsAPI } from "../../../src/api/admins";
import { CreerAdminModal } from "../../../src/components/admins/CreerAdminModal";
import { AuthProvider } from "../../../src/contexts/AuthContext";
import { HttpError } from "../../../src/lib/http";
import { CLE_JETON } from "../../../src/lib/identite";

/* Fenêtre de création d'un administrateur (src/components/admins/CreerAdminModal.tsx). Son
 * contrat avec la vue : rien ne part d'une saisie incomplète, chaque erreur se dit sous son champ,
 * un refus qui vise un champ ramène au formulaire sans perdre la saisie, et chaque ouverture
 * repart de zéro.
 *
 * La création réussie, avec ses étapes confirmées une à une et sa fermeture différée, est éprouvée
 * de bout en bout par l'intégration (gestion-admin.integration).
 */

vi.mock("../../../src/api/admins", () => ({ AdminsAPI: { create: vi.fn() } }));

const creer = vi.mocked(AdminsAPI.create);

function rendre({ avecJeton = true }: { avecJeton?: boolean } = {}) {
  if (avecJeton) localStorage.setItem(CLE_JETON, "jeton-test");
  const onClose = vi.fn();
  const onCreated = vi.fn();
  const fenetre = (ouverte: boolean) => (
    <AuthProvider>
      <CreerAdminModal isOpen={ouverte} onClose={onClose} onCreated={onCreated} />
    </AuthProvider>
  );
  const rendu = render(fenetre(true));
  return { onClose, onCreated, ouvrir: () => rendu.rerender(fenetre(true)), fermer: () => rendu.rerender(fenetre(false)) };
}

function saisir(champ: string, valeur: string) {
  fireEvent.change(screen.getByLabelText(champ), { target: { value: valeur } });
}

function remplir() {
  saisir("Nom", "Camille Rousseau");
  saisir("Email", "camille@test.fr");
  saisir("Mot de passe de gestion", "secret-de-gestion");
}

const boutonCreer = () => screen.getByRole("button", { name: "Créer" });

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  creer.mockReset();
});

describe("CreerAdminModal", () => {
  it("dit sous son champ le nom, l'adresse ou le mot de passe de gestion qui manque, et n'envoie rien", async () => {
    creer.mockReturnValue(new Promise(() => {}));
    rendre();

    await userEvent.click(boutonCreer());
    expect(screen.getByLabelText("Nom")).toHaveAccessibleDescription("Saisis le nom de l'administrateur.");
    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription("Saisis une adresse email valide.");
    expect(screen.getByLabelText("Mot de passe de gestion")).toHaveAccessibleDescription(
      "Saisis le mot de passe de gestion."
    );

    // Seul le champ encore en défaut porte une erreur au clic suivant.
    saisir("Nom", "Camille Rousseau");
    saisir("Email", "camille@test.fr");
    await userEvent.click(boutonCreer());
    expect(screen.getByLabelText("Nom")).not.toHaveAccessibleDescription();
    expect(screen.getByLabelText("Email")).not.toHaveAccessibleDescription();
    expect(screen.getByLabelText("Mot de passe de gestion")).toHaveAccessibleDescription(
      "Saisis le mot de passe de gestion."
    );

    saisir("Mot de passe de gestion", "secret-de-gestion");
    saisir("Email", "camille");
    await userEvent.click(boutonCreer());
    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription("Saisis une adresse email valide.");
    expect(creer).not.toHaveBeenCalled();

    // La saisie complète, elle, part : la validation est le seul verrou.
    saisir("Email", "camille@test.fr");
    await userEvent.click(boutonCreer());
    expect(creer).toHaveBeenCalledTimes(1);
  });

  it("efface l'erreur du champ repris, et seulement la sienne", async () => {
    rendre();

    await userEvent.click(boutonCreer());
    saisir("Nom", "Camille Rousseau");

    expect(screen.getByLabelText("Nom")).not.toHaveAccessibleDescription();
    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription("Saisis une adresse email valide.");
    expect(screen.getByLabelText("Mot de passe de gestion")).toHaveAccessibleDescription(
      "Saisis le mot de passe de gestion."
    );
  });

  it("envoie le compte sans espaces de bord, le poste vide comme absent", async () => {
    creer.mockRejectedValue(new HttpError(403, "403"));
    rendre();

    saisir("Nom", "  Camille Rousseau ");
    saisir("Email", " camille@test.fr ");
    saisir("Mot de passe de gestion", "secret-de-gestion");
    await userEvent.click(boutonCreer());

    expect(creer).toHaveBeenCalledWith(
      "jeton-test",
      { name: "Camille Rousseau", email: "camille@test.fr", job_title: null },
      "secret-de-gestion"
    );
  });

  /* Pendant l'envoi, la fenêtre ne se ferme par AUCUN chemin : fermée en plein envoi, elle
     laisserait croire que rien ne s'est passé. */
  it("ne se ferme ni par la croix, ni par Échap pendant la création", async () => {
    creer.mockReturnValue(new Promise(() => {}));
    const { onClose } = rendre();

    remplir();
    await userEvent.click(boutonCreer());
    await userEvent.click(screen.getByRole("button", { name: "Fermer la fenêtre" }));
    await userEvent.keyboard("{Escape}");

    expect(onClose).not.toHaveBeenCalled();
  });

  it("ramène au formulaire sur un refus du mot de passe de gestion, le refus sous son champ et la saisie gardée", async () => {
    creer.mockRejectedValue(new HttpError(403, "403"));
    const { onCreated } = rendre();

    remplir();
    await userEvent.click(boutonCreer());

    await waitFor(() =>
      expect(screen.getByLabelText("Mot de passe de gestion")).toHaveAccessibleDescription(
        "Mot de passe de gestion invalide."
      )
    );
    expect(onCreated).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Nom")).toHaveValue("Camille Rousseau");
    expect(screen.getByLabelText("Email")).toHaveValue("camille@test.fr");
    expect(screen.getByLabelText("Mot de passe de gestion")).toHaveValue("secret-de-gestion");
    // Le formulaire est revenu de lui-même : ni étapes, ni « Retour » à passer.
    expect(screen.queryByText("Création du compte")).toBeNull();
    expect(screen.queryByRole("button", { name: "Retour" })).toBeNull();
    expect(boutonCreer()).toBeEnabled();
  });

  it("dit une adresse déjà prise sous son champ, de retour au formulaire", async () => {
    creer.mockRejectedValue(new HttpError(409, "409"));
    rendre();

    remplir();
    await userEvent.click(boutonCreer());

    await waitFor(() =>
      expect(screen.getByLabelText("Email")).toHaveAccessibleDescription(
        "Un administrateur avec cet email existe déjà."
      )
    );
    expect(screen.getByLabelText("Mot de passe de gestion")).not.toHaveAccessibleDescription();
  });

  it("n'envoie rien sans session", async () => {
    rendre({ avecJeton: false });

    remplir();
    await userEvent.click(boutonCreer());

    expect(creer).not.toHaveBeenCalled();
  });

  it("repart d'une saisie vide à chaque ouverture", async () => {
    const { fermer, ouvrir } = rendre();

    remplir();
    fermer();
    ouvrir();

    expect(await screen.findByLabelText("Nom")).toHaveValue("");
    expect(screen.getByLabelText("Email")).toHaveValue("");
    expect(screen.getByLabelText("Mot de passe de gestion")).toHaveValue("");
  });
});
