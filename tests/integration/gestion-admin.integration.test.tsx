import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, vi } from "vitest";
import {
  avatarDuCompte,
  choisirDansLeCompte,
  fenetreIntitulee,
  itIntegration,
  monterApplication,
  reinitialiserNavigateur,
} from "./banc";
import { creerServeur, PROFIL_ADMIN, type ServeurFactice } from "./serveurFactice";
import { ID_ADMIN, reponseRetenue, tiretsCadratinsDePonctuation, unAdmin } from "./gabarits";
import type { Admin } from "../../src/types/AdminType";

/* Tests d'INTÉGRATION de la gestion des comptes administrateurs (src/views/GestionAdmin.tsx).
 *
 * Point central : chaque MUTATION est gardée par l'en-tête x-management-password, et le serveur
 * répond 503 quand le secret n'est pas configuré de son côté. Ces trois mutations donnent ou
 * retirent l'accès à l'administration : un échec doit se voir, ne pas se confondre avec un mot de
 * passe de gestion refusé, et ne pas empiler un message par-dessus une déconnexion déjà annoncée.
 *
 * Branches laissées NON couvertes, avec leur démonstration : les gardes « if (!token) return » de
 * handleCreate, handleEdit et handleDelete (et leurs variantes « !editTarget », « !deleteTarget »)
 * sont inatteignables. UserProvider rend l'écran de connexion à la place de TOUTE l'application
 * dès que le jeton manque : la vue n'est jamais montée sans jeton. editTarget et deleteTarget sont
 * ce qui ouvre la fenêtre qui porte le bouton.
 */

const URL_GESTION = "/gestion-admin";
const SECRET = "SecretDeGestion!";
const ID_NOUVEAU = "c5d6e7f8-9a0b-4c1d-8e2f-3a4b5c6d7e8f";

const MOI: Admin = { ...PROFIL_ADMIN };
const AUTRE: Admin = unAdmin();
const NOUVEAU = { email: "alex.durand@exemple.invalid", name: "Alex Durand" };

let serveur: ServeurFactice;

function installerAdmins(admins: Admin[] = [MOI, AUTRE]) {
  // Motif ancré : la liste seule, pas les routes d'une fiche.
  serveur.get(/\/api\/admins$/, { data: admins, total: admins.length });
  return admins;
}

async function ouvrirLaGestion() {
  monterApplication({ url: URL_GESTION });
  await screen.findByText(AUTRE.email);
}

// Renseigne le secret de gestion de la modale ouverte.
async function saisirSecret(modale: HTMLElement, secret = SECRET) {
  await userEvent.type(within(modale).getByLabelText("Mot de passe de gestion"), secret);
}

function corpsDuTableau(): HTMLElement {
  return document.querySelector("tbody") as HTMLElement;
}

/* Panne RÉSEAU : le navigateur ne reçoit aucune réponse et `fetch` rejette avec un TypeError,
   pas avec une erreur HTTP. C'est le seul chemin qui fait entrer le tri des erreurs de gestion
   avec autre chose qu'une erreur HTTP. */
function couperLeReseau(methode: string, chemin: string | RegExp) {
  serveur.quand(methode, chemin, () => {
    throw new TypeError("Failed to fetch");
  });
}

// Remplit le formulaire de création (le secret compris) et lance la création.
async function creer(saisie: { name?: string; email?: string; poste?: string } = {}) {
  await userEvent.click(screen.getByRole("button", { name: "Ajouter un administrateur" }));
  const modale = fenetreIntitulee("Ajouter un administrateur");
  await userEvent.type(within(modale).getByLabelText("Nom"), saisie.name ?? NOUVEAU.name);
  if (saisie.poste) await userEvent.type(within(modale).getByLabelText("Poste"), saisie.poste);
  await userEvent.type(within(modale).getByLabelText("Email"), saisie.email ?? NOUVEAU.email);
  await saisirSecret(modale);
  await userEvent.click(within(modale).getByRole("button", { name: "Créer" }));
  return modale;
}

function etape(libelle: string): HTMLElement {
  return screen.getByText(libelle).closest(".step-progress__item") as HTMLElement;
}

beforeEach(() => {
  serveur = creerServeur();
});

afterEach(() => {
  reinitialiserNavigateur();
});

describe("liste des administrateurs", () => {
  itIntegration("charge la liste et marque le compte connecté", async () => {
    installerAdmins();
    monterApplication({ url: URL_GESTION });

    expect(
      await screen.findByRole("heading", { name: "Gestion Admin", level: 1 })
    ).toBeInTheDocument();
    expect(await screen.findByText("Dominique Martin")).toBeInTheDocument();
    expect(screen.getByText("dominique.martin@exemple.invalid")).toBeInTheDocument();
    // Le profil est chargé par /api/auth/me : /api/admins ne sert qu'à la liste.
    expect(serveur.appelsVers("/api/admins")).toHaveLength(1);
    expect(serveur.appelsVers("/api/admins")[0].entetes.authorization).toContain("Bearer ");
    // Une simple lecture ne porte pas le mot de passe de gestion.
    expect("x-management-password" in serveur.appelsVers("/api/admins")[0].entetes).toBe(false);

    // Le compte connecté est signalé et ne peut pas se supprimer lui-même.
    const maLigne = within(corpsDuTableau())
      .getByText("Camille Rousseau")
      .closest(".data-table__row") as HTMLElement;
    expect(within(maLigne).getByText("Toi")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Tu ne peux pas supprimer ton propre compte" })
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Supprimer Dominique Martin" })).toBeEnabled();
    // Un seul « Toi » : le marqueur ne se pose pas sur les autres comptes.
    expect(screen.getAllByText("Toi")).toHaveLength(1);
  });

  /* Le bouton désactivé ne prend pas le focus : c'est l'infobulle qui l'enveloppe qui le prend,
     et le motif se lit au clavier, pas seulement au survol. */
  itIntegration("le motif du refus de supprimer son propre compte se lit au clavier", async () => {
    installerAdmins();
    await ouvrirLaGestion();

    const corbeille = screen.getByRole("button", {
      name: "Tu ne peux pas supprimer ton propre compte",
    });
    const enveloppe = corbeille.closest(".tooltip-trigger") as HTMLElement;
    expect(enveloppe).toHaveAttribute("tabindex", "0");
    enveloppe.focus();
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Tu ne peux pas supprimer ton propre compte"
    );
  });

  itIntegration("la recherche et le tri vivent dans l'adresse, et s'y relisent", async () => {
    installerAdmins();
    monterApplication({ url: `${URL_GESTION}?search=dominique&sort=name&direction=desc` });

    await waitFor(() =>
      expect(within(corpsDuTableau()).getByText("Dominique Martin")).toBeInTheDocument()
    );
    expect(screen.getByLabelText("Rechercher un administrateur")).toHaveValue("dominique");
    expect(within(corpsDuTableau()).queryByText("Camille Rousseau")).toBeNull();
    expect(screen.getByRole("button", { name: "Administrateur" }).closest("th")).toHaveAttribute(
      "aria-sort",
      "descending"
    );

    await userEvent.clear(screen.getByLabelText("Rechercher un administrateur"));
    await waitFor(() => expect(window.location.search).toBe("?sort=name&direction=desc"));
    await userEvent.click(screen.getByRole("button", { name: "Administrateur" }));
    await waitFor(() => expect(window.location.search).toBe("?sort=name&direction=asc"));
    await userEvent.type(screen.getByLabelText("Rechercher un administrateur"), "camille");
    await waitFor(() =>
      expect(window.location.search).toBe("?search=camille&sort=name&direction=asc")
    );
  });

  itIntegration("un tri inconnu dans l'adresse laisse l'ordre du serveur", async () => {
    installerAdmins();
    monterApplication({ url: `${URL_GESTION}?sort=email&direction=asc` });

    await screen.findByText(AUTRE.email);
    await waitFor(() => expect(window.location.search).toBe(""));
  });

  itIntegration("le tableau charge avant d'annoncer une liste vide", async () => {
    const { promesse, livrer } = reponseRetenue<{ data: Admin[]; total: number }>();
    serveur.quand("GET", /\/api\/admins$/, async () => ({ statut: 200, corps: await promesse }));
    monterApplication({ url: URL_GESTION });

    expect(await screen.findByText("Chargement des administrateurs…")).toBeInTheDocument();
    expect(screen.queryByText("Aucun administrateur.")).toBeNull();

    livrer({ data: [], total: 0 });
    expect(await screen.findByText("Aucun administrateur.")).toBeInTheDocument();
    expect(screen.queryByText("Chargement des administrateurs…")).toBeNull();
  });

  itIntegration("une panne serveur est signalée", async () => {
    serveur.echoue("GET", /\/api\/admins$/, 500, "Lecture impossible.");
    monterApplication({ url: URL_GESTION });

    expect(
      await screen.findByText("Erreur lors du chargement des administrateurs.")
    ).toBeInTheDocument();
    // Le motif brut du serveur n'est pas recopié à l'écran.
    expect(screen.queryByText("Lecture impossible.")).toBeNull();
  });

  itIntegration("la recherche filtre par nom, par email et par poste, côté client", async () => {
    installerAdmins([MOI, { ...AUTRE, job_title: "Comptabilité" }]);
    await ouvrirLaGestion();
    const recherche = screen.getByLabelText("Rechercher un administrateur");

    await userEvent.type(recherche, "DOMINIQUE.MARTIN@");
    // La recherche se lit dans le tableau, la seule liste des comptes de l'écran.
    expect(within(corpsDuTableau()).queryByText("Camille Rousseau")).toBeNull();
    expect(within(corpsDuTableau()).getByText("Dominique Martin")).toBeInTheDocument();
    // Aucun appel serveur : le filtrage est local.
    expect(serveur.appelsVers("/api/admins")).toHaveLength(1);

    await userEvent.clear(recherche);
    await userEvent.type(recherche, "  camille ");
    expect(within(corpsDuTableau()).getByText("Camille Rousseau")).toBeInTheDocument();
    expect(within(corpsDuTableau()).queryByText("Dominique Martin")).toBeNull();

    await userEvent.clear(recherche);
    await userEvent.type(recherche, "compta");
    expect(within(corpsDuTableau()).getByText("Dominique Martin")).toBeInTheDocument();
    expect(within(corpsDuTableau()).queryByText("Camille Rousseau")).toBeNull();

    await userEvent.clear(recherche);
    await userEvent.type(recherche, "introuvable");
    expect(await screen.findByText("Aucun administrateur.")).toBeInTheDocument();
  });

  itIntegration("le tri par nom s'applique côté client, puis s'inverse", async () => {
    installerAdmins([
      unAdmin({ id: "0a1b2c3d-0000-4000-8000-000000000009", email: "zoe@exemple.invalid", name: "Zoé" }),
      unAdmin({ id: "0a1b2c3d-0000-4000-8000-000000000008", email: "alex@exemple.invalid", name: "alex" }),
      unAdmin({ id: "0a1b2c3d-0000-4000-8000-000000000007", email: "emile@exemple.invalid", name: "Émile" }),
    ]);
    monterApplication({ url: URL_GESTION });

    await screen.findByText("Zoé");
    const noms = () =>
      Array.from(document.querySelectorAll(".data-table__row .ga-name")).map((n) => n.textContent);
    // Sans tri, l'ordre du serveur.
    expect(noms()).toEqual(["Zoé", "alex", "Émile"]);

    const entete = screen.getByRole("button", { name: "Administrateur" });
    await userEvent.click(entete);
    // Ordre alphabétique français : ni la casse ni l'accent ne déplacent un nom.
    await waitFor(() => {
      expect(noms()).toEqual(["alex", "Émile", "Zoé"]);
    });

    await userEvent.click(entete);
    await waitFor(() => {
      expect(noms()).toEqual(["Zoé", "Émile", "alex"]);
    });
    expect(serveur.appelsVers("/api/admins")).toHaveLength(1);
  });

  itIntegration("un compte sans nom ni poste affiche un tiret, et reste modifiable", async () => {
    // Un compte peut avoir été créé avec un nom vide : la ligne doit rester identifiable par son
    // e-mail et ses actions doivent continuer de fonctionner.
    installerAdmins([
      MOI,
      unAdmin({ email: "sans.nom@exemple.invalid", name: "", job_title: undefined }),
    ]);
    monterApplication({ url: URL_GESTION });

    const ligne = (await screen.findByText("sans.nom@exemple.invalid")).closest(
      ".data-table__row"
    ) as HTMLElement;
    // Le tiret du nom, dans sa cellule : le poste, absent lui aussi, porte le sien.
    expect(within(ligne.querySelector(".ga-name") as HTMLElement).getByText("—")).toBeInTheDocument();
    expect(within(ligne).getAllByText("—")).toHaveLength(2);
    expect(within(ligne).getByRole("button", { name: /^Supprimer/ })).toBeEnabled();

    // La fenêtre de modification s'ouvre sur des champs vides, sans « undefined » ni « null ».
    await userEvent.click(within(ligne).getByRole("button", { name: /^Modifier/ }));
    const modale = fenetreIntitulee("Modifier l'administrateur");
    expect(within(modale).getByLabelText("Nom")).toHaveValue("");
    expect(within(modale).getByLabelText("Poste")).toHaveValue("");
  });

  itIntegration("n'écrit aucun tiret cadratin de ponctuation dans ses textes", async () => {
    installerAdmins();
    const { container } = monterApplication({ url: URL_GESTION });

    await screen.findByText("Dominique Martin");
    expect(tiretsCadratinsDePonctuation(container)).toEqual([]);
  });
});

describe("création d'un administrateur : le formulaire", () => {
  /* Chaque erreur s'affiche SOUS SON CHAMP, toutes à la fois, et rien ne part tant qu'il en
     reste une. */
  itIntegration("dit sous son champ un nom manquant, un e-mail invalide ou le secret absent, sans aucun appel", async () => {
    installerAdmins();
    await ouvrirLaGestion();

    await userEvent.click(screen.getByRole("button", { name: "Ajouter un administrateur" }));
    const modale = fenetreIntitulee("Ajouter un administrateur");
    const bouton = within(modale).getByRole("button", { name: "Créer" });
    // Le premier champ prend le curseur à l'ouverture.
    expect(within(modale).getByLabelText("Nom")).toHaveFocus();

    await userEvent.click(bouton);
    expect(within(modale).getByLabelText("Nom")).toHaveAccessibleDescription(
      "Saisis le nom de l'administrateur."
    );
    expect(within(modale).getByLabelText("Email")).toHaveAccessibleDescription(
      "Saisis une adresse email valide."
    );
    expect(within(modale).getByLabelText("Mot de passe de gestion")).toHaveAccessibleDescription(
      "Saisis le mot de passe de gestion."
    );

    await userEvent.type(within(modale).getByLabelText("Nom"), NOUVEAU.name);
    await userEvent.type(within(modale).getByLabelText("Email"), "pas-un-email");
    await saisirSecret(modale);
    // Reprendre la saisie efface les erreurs ; le clic suivant ne garde que l'e-mail invalide.
    expect(within(modale).getByLabelText("Email")).not.toHaveAccessibleDescription();
    await userEvent.click(bouton);
    expect(within(modale).getByLabelText("Email")).toHaveAccessibleDescription(
      "Saisis une adresse email valide."
    );
    expect(within(modale).getByLabelText("Nom")).not.toHaveAccessibleDescription();
    expect(within(modale).getByLabelText("Mot de passe de gestion")).not.toHaveAccessibleDescription();

    // Un nom fait d'espaces n'est pas un nom.
    await userEvent.clear(within(modale).getByLabelText("Email"));
    await userEvent.type(within(modale).getByLabelText("Email"), NOUVEAU.email);
    await userEvent.clear(within(modale).getByLabelText("Nom"));
    await userEvent.type(within(modale).getByLabelText("Nom"), "   ");
    await userEvent.click(bouton);
    expect(within(modale).getByLabelText("Nom")).toHaveAccessibleDescription(
      "Saisis le nom de l'administrateur."
    );
    expect(within(modale).getByLabelText("Email")).not.toHaveAccessibleDescription();

    // Le formulaire reste en place : aucune étape n'a commencé, rien n'est parti.
    expect(document.querySelectorAll(".step-progress__item")).toHaveLength(0);
    expect(serveur.appels.filter((a) => a.methode === "POST")).toHaveLength(0);
  });

  itIntegration("sans secret de gestion, la création le dit sous son champ et n'appelle rien", async () => {
    installerAdmins();
    await ouvrirLaGestion();

    await userEvent.click(screen.getByRole("button", { name: "Ajouter un administrateur" }));
    const modale = fenetreIntitulee("Ajouter un administrateur");
    await userEvent.type(within(modale).getByLabelText("Nom"), NOUVEAU.name);
    await userEvent.type(within(modale).getByLabelText("Email"), NOUVEAU.email);
    expect(
      within(modale).getByText("Cette action requiert le mot de passe de gestion.")
    ).toBeInTheDocument();

    await userEvent.click(within(modale).getByRole("button", { name: "Créer" }));

    expect(within(modale).getByLabelText("Mot de passe de gestion")).toHaveAccessibleDescription(
      "Saisis le mot de passe de gestion."
    );
    expect(within(modale).getByLabelText("Mot de passe de gestion")).toBeInvalid();
    expect(within(modale).getByLabelText("Nom")).not.toHaveAccessibleDescription();
    expect(within(modale).getByLabelText("Email")).not.toHaveAccessibleDescription();
    expect(within(modale).getByLabelText("Nom")).toHaveValue(NOUVEAU.name);
    expect(serveur.appels.filter((a) => a.methode === "POST")).toHaveLength(0);
  });

  /* Le mot de passe du nouveau compte ne se choisit pas pour lui, et MiamPlan n'envoie aucun
     email : il le choisit par un lien que crée le serveur. */
  itIntegration("aucun mot de passe ne se choisit : la fenêtre dit comment le nouvel administrateur choisira le sien", async () => {
    installerAdmins();
    await ouvrirLaGestion();

    await userEvent.click(screen.getByRole("button", { name: "Ajouter un administrateur" }));
    const modale = fenetreIntitulee("Ajouter un administrateur");

    expect(within(modale).queryByLabelText(/^Mot de passe \(/)).toBeNull();
    expect(within(modale).queryByRole("button", { name: "Générer" })).toBeNull();
    expect(
      within(modale).getByText(
        "Il choisira son mot de passe par un lien « Bienvenue », valable 72 heures, que crée sur le serveur la commande « lien-mot-de-passe »."
      )
    ).toBeInTheDocument();
  });

  itIntegration("un poste de plus de 100 caractères est dit sous le champ et bloque la création", async () => {
    installerAdmins();
    // Réponse jamais livrée : seul compte ici ce qui part, pas la suite de la création.
    const reponse = reponseRetenue<Admin>();
    serveur.quand("POST", /\/api\/admins$/, async () => ({ statut: 200, corps: await reponse.promesse }));
    await ouvrirLaGestion();

    await userEvent.click(screen.getByRole("button", { name: "Ajouter un administrateur" }));
    const modale = fenetreIntitulee("Ajouter un administrateur");
    await userEvent.type(within(modale).getByLabelText("Nom"), NOUVEAU.name);
    await userEvent.type(within(modale).getByLabelText("Email"), NOUVEAU.email);
    await saisirSecret(modale);
    await userEvent.click(within(modale).getByLabelText("Poste"));
    await userEvent.paste("x".repeat(101));

    expect(within(modale).getByLabelText("Poste")).toHaveAccessibleDescription(
      "100 caractères au plus."
    );
    await userEvent.click(within(modale).getByRole("button", { name: "Créer" }));
    expect(within(modale).getByLabelText("Poste")).toHaveAccessibleDescription(
      "100 caractères au plus."
    );
    expect(serveur.appels.filter((a) => a.methode === "POST")).toHaveLength(0);

    // À cent caractères tout juste, le poste passe et la création part.
    await userEvent.clear(within(modale).getByLabelText("Poste"));
    await userEvent.paste("x".repeat(100));
    expect(within(modale).queryByText("100 caractères au plus.")).toBeNull();
    await userEvent.click(within(modale).getByRole("button", { name: "Créer" }));
    await waitFor(() => {
      expect(serveur.appels.filter((a) => a.methode === "POST")).toHaveLength(1);
    });
    expect(serveur.appels.filter((a) => a.methode === "POST")[0].corps).toMatchObject({
      job_title: "x".repeat(100),
    });
  });

  itIntegration("« Annuler » referme la fenêtre, et la rouvrir repart d'un formulaire vide", async () => {
    installerAdmins();
    await ouvrirLaGestion();

    await userEvent.click(screen.getByRole("button", { name: "Ajouter un administrateur" }));
    let modale = fenetreIntitulee("Ajouter un administrateur");
    await userEvent.type(within(modale).getByLabelText("Nom"), NOUVEAU.name);
    await userEvent.type(within(modale).getByLabelText("Poste"), "Comptabilité");
    await userEvent.type(within(modale).getByLabelText("Email"), NOUVEAU.email);
    await saisirSecret(modale);
    await userEvent.click(within(modale).getByRole("button", { name: "Annuler" }));
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Ajouter un administrateur" })).toBeNull();
    });

    await userEvent.click(screen.getByRole("button", { name: "Ajouter un administrateur" }));
    modale = fenetreIntitulee("Ajouter un administrateur");
    expect(within(modale).getByLabelText("Nom")).toHaveValue("");
    expect(within(modale).getByLabelText("Poste")).toHaveValue("");
    expect(within(modale).getByLabelText("Email")).toHaveValue("");
    // Le secret ne survit jamais à la fermeture.
    expect(within(modale).getByLabelText("Mot de passe de gestion")).toHaveValue("");
    expect(serveur.appels.filter((a) => a.methode === "POST")).toHaveLength(0);
  });
});

describe("création d'un administrateur : étapes confirmées par le serveur", () => {
  /* ⚠ AUCUNE ÉTAPE N'EST ANNONCÉE EN AVANCE. Tant que le serveur n'a pas répondu, la création du
     compte est « en cours », les suivantes « en attente », et aucun succès n'est dit. */
  itIntegration("rien n'avance et rien n'est annoncé avant la réponse du serveur", async () => {
    const reponse = reponseRetenue<Admin>();
    installerAdmins();
    serveur.quand("POST", /\/api\/admins$/, async () => ({ statut: 200, corps: await reponse.promesse }));
    await ouvrirLaGestion();

    const modale = await creer();

    await waitFor(() => {
      expect(serveur.appels.filter((a) => a.methode === "POST")).toHaveLength(1);
    });
    expect(etape("Création du compte")).toHaveClass("step-progress__item--active");
    expect(etape("Finalisation")).toHaveClass("step-progress__item--pending");
    expect(screen.queryByText("Administrateur créé.")).toBeNull();
    // Le formulaire a laissé la place aux étapes, et la fenêtre ne propose aucun bouton.
    expect(within(modale).queryByLabelText("Nom")).toBeNull();
    expect(within(modale).queryByRole("button", { name: "Créer" })).toBeNull();
    // Pendant le traitement, ni Échap ni un clic sur le fond ne referment la fenêtre.
    await userEvent.keyboard("{Escape}");
    await userEvent.click(document.querySelector(".modal-backdrop") as HTMLElement);
    expect(screen.getByRole("heading", { name: "Ajouter un administrateur" })).toBeInTheDocument();
    // La liste n'est pas relue en avance non plus.
    expect(serveur.appelsVers("/api/admins", "GET")).toHaveLength(1);

    reponse.livrer({ id: ID_NOUVEAU, ...NOUVEAU, job_title: null });

    expect(await screen.findByText("Administrateur créé.")).toBeInTheDocument();
    expect(etape("Création du compte")).toHaveClass("step-progress__item--done");
    expect(etape("Finalisation")).toHaveClass("step-progress__item--done");
    // La liste est relue après la création : lecture initiale, puis relecture.
    expect(serveur.appelsVers("/api/admins", "GET")).toHaveLength(2);
    // La fenêtre se referme d'elle-même une fois le succès lu.
    await waitFor(
      () => {
        expect(screen.queryByRole("heading", { name: "Ajouter un administrateur" })).toBeNull();
      },
      { timeout: 4000 }
    );
  });

  itIntegration("le POST porte le secret en en-tête, le poste sans espaces de bord, et aucun mot de passe", async () => {
    installerAdmins();
    serveur.post(/\/api\/admins$/, {
      id: ID_NOUVEAU,
      ...NOUVEAU,
      job_title: "Comptabilité",
    });
    await ouvrirLaGestion();

    await creer({ name: `  ${NOUVEAU.name} `, email: ` ${NOUVEAU.email}  `, poste: " Comptabilité " });

    await waitFor(() => {
      expect(serveur.appels.filter((a) => a.methode === "POST")).toHaveLength(1);
    });
    const appel = serveur.appels.filter((a) => a.methode === "POST")[0];
    expect(appel.url).toMatch(/\/api\/admins$/);
    expect(appel.entetes["x-management-password"]).toBe(SECRET);
    expect(appel.entetes.authorization).toContain("Bearer ");
    // Aucun mot de passe : le nouvel administrateur choisit le sien par le lien que crée le serveur.
    expect(appel.corps).toEqual({
      name: NOUVEAU.name,
      email: NOUVEAU.email,
      job_title: "Comptabilité",
    });

    expect(await screen.findByText("Administrateur créé.")).toBeInTheDocument();
    await waitFor(
      () => {
        expect(screen.queryByRole("heading", { name: "Ajouter un administrateur" })).toBeNull();
      },
      { timeout: 4000 }
    );
  });

  itIntegration("un poste laissé vide part comme absent", async () => {
    installerAdmins();
    serveur.post(/\/api\/admins$/, { id: ID_NOUVEAU, ...NOUVEAU, job_title: null });
    await ouvrirLaGestion();

    await creer();

    await screen.findByText("Administrateur créé.");
    expect(serveur.appels.filter((a) => a.methode === "POST")[0].corps).toEqual({
      name: NOUVEAU.name,
      email: NOUVEAU.email,
      job_title: null,
    });
    await waitFor(
      () => {
        expect(screen.queryByRole("heading", { name: "Ajouter un administrateur" })).toBeNull();
      },
      { timeout: 4000 }
    );
  });
});

describe("création d'un administrateur : refus et pannes", () => {
  /* Un refus qui vise un champ ramène au formulaire, l'erreur sous ce champ : le secret se
     corrige sur place, sans passer par un écran d'échec ni tout ressaisir. */
  itIntegration("un secret refusé (403) ramène au formulaire, le refus sous le champ et la saisie gardée", async () => {
    installerAdmins();
    serveur.echoue("POST", /\/api\/admins$/, 403, "Mot de passe de gestion invalide.");
    await ouvrirLaGestion();

    const modale = await creer();

    await waitFor(() => {
      expect(within(modale).getByLabelText("Mot de passe de gestion")).toHaveAccessibleDescription(
        "Mot de passe de gestion invalide."
      );
    });
    expect(serveur.appels.filter((a) => a.methode === "POST")).toHaveLength(1);
    expect(within(modale).getByLabelText("Nom")).toHaveValue(NOUVEAU.name);
    expect(within(modale).getByLabelText("Email")).toHaveValue(NOUVEAU.email);
    expect(within(modale).getByLabelText("Mot de passe de gestion")).toHaveValue(SECRET);
    // Ni étapes ni « Retour » : la fenêtre est revenue d'elle-même au formulaire.
    expect(document.querySelectorAll(".step-progress__item")).toHaveLength(0);
    expect(within(modale).queryByRole("button", { name: "Retour" })).toBeNull();
    expect(within(modale).getByRole("button", { name: "Créer" })).toBeEnabled();
    expect(screen.getByRole("heading", { name: "Ajouter un administrateur" })).toBeInTheDocument();
    // Un compte refusé ne fait pas relire la liste.
    expect(serveur.appelsVers("/api/admins", "GET")).toHaveLength(1);
  });

  itIntegration("trop d'essais du secret (429) le dit, sans le confondre avec un secret faux", async () => {
    installerAdmins();
    serveur.echoue("POST", /\/api\/admins$/, 429, "Trop de tentatives.");
    await ouvrirLaGestion();

    await creer();

    expect(
      await screen.findByText(
        "Trop de tentatives sur le mot de passe de gestion. Réessaie dans quelques minutes."
      )
    ).toBeInTheDocument();
    expect(screen.queryByText("Mot de passe de gestion invalide.")).toBeNull();
  });

  itIntegration("un secret NON CONFIGURÉ côté serveur (503) le dit explicitement", async () => {
    installerAdmins();
    serveur.echoue("POST", /\/api\/admins$/, 503, "Gestion non configurée.");
    await ouvrirLaGestion();

    await creer();

    expect(
      await screen.findByText("La gestion des administrateurs n'est pas configurée.")
    ).toBeInTheDocument();
  });

  itIntegration("un e-mail déjà utilisé (409) porte son propre message", async () => {
    installerAdmins();
    serveur.echoue("POST", /\/api\/admins$/, 409, "Doublon.");
    await ouvrirLaGestion();

    await creer({ email: AUTRE.email });

    expect(
      await screen.findByText("Un administrateur avec cet email existe déjà.")
    ).toBeInTheDocument();
  });

  itIntegration("une panne serveur le dit dans les étapes, et propose de revenir au formulaire", async () => {
    installerAdmins();
    serveur.echoue("POST", /\/api\/admins$/, 500, "Boom.");
    await ouvrirLaGestion();

    await creer();

    expect(
      await screen.findByText("Erreur lors de la création de l'administrateur.")
    ).toBeInTheDocument();
    // L'étape « compte » porte l'échec, et le retour au formulaire est proposé.
    expect(document.querySelectorAll(".step-progress__item--error")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Retour" })).toBeInTheDocument();
  });

  itIntegration("une panne réseau porte le message de repli, pas un refus de secret", async () => {
    installerAdmins();
    couperLeReseau("POST", /\/api\/admins$/);
    await ouvrirLaGestion();

    await creer();

    expect(
      await screen.findByText("Erreur lors de la création de l'administrateur.")
    ).toBeInTheDocument();
    expect(screen.queryByText("Mot de passe de gestion invalide.")).toBeNull();
  });

  itIntegration("« Retour » ramène au formulaire en conservant la saisie", async () => {
    // Sans cela, un échec de création obligerait à tout ressaisir : la première cause d'échec
    // étant un secret mal tapé, ce serait le moment le plus coûteux pour tout perdre.
    installerAdmins();
    serveur.echoue("POST", /\/api\/admins$/, 500, "Boom.");
    await ouvrirLaGestion();

    await creer({ poste: "Comptabilité" });
    await screen.findByText("Erreur lors de la création de l'administrateur.");

    await userEvent.click(screen.getByRole("button", { name: "Retour" }));

    const modale = fenetreIntitulee("Ajouter un administrateur");
    expect(within(modale).getByLabelText("Nom")).toHaveValue(NOUVEAU.name);
    expect(within(modale).getByLabelText("Poste")).toHaveValue("Comptabilité");
    expect(within(modale).getByLabelText("Email")).toHaveValue(NOUVEAU.email);
    expect(within(modale).getByLabelText("Mot de passe de gestion")).toHaveValue(SECRET);
    // Le message d'échec et les étapes ont disparu : le formulaire repart propre.
    expect(screen.queryByText("Erreur lors de la création de l'administrateur.")).toBeNull();
    expect(document.querySelectorAll(".step-progress__item")).toHaveLength(0);
    expect(within(modale).getByRole("button", { name: "Créer" })).toBeEnabled();
  });

  itIntegration("la croix referme la fenêtre après un échec, et la rouvrir repart du formulaire", async () => {
    installerAdmins();
    serveur.echoue("POST", /\/api\/admins$/, 500, "Boom.");
    await ouvrirLaGestion();

    const modale = await creer();
    await screen.findByText("Erreur lors de la création de l'administrateur.");
    await userEvent.click(within(modale).getByRole("button", { name: "Fermer la fenêtre" }));
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Ajouter un administrateur" })).toBeNull();
    });

    await userEvent.click(screen.getByRole("button", { name: "Ajouter un administrateur" }));
    const rouverte = fenetreIntitulee("Ajouter un administrateur");
    expect(within(rouverte).getByLabelText("Nom")).toHaveValue("");
    expect(within(rouverte).queryByText("Erreur lors de la création de l'administrateur.")).toBeNull();
  });
});

describe("modification d'un administrateur", () => {
  itIntegration("le PATCH porte le secret, sans jamais de mot de passe", async () => {
    installerAdmins();
    serveur.patch(`/api/admins/${ID_ADMIN}`, { ...AUTRE, name: "Dominique Martin-Petit" });
    await ouvrirLaGestion();

    await userEvent.click(screen.getByRole("button", { name: "Modifier Dominique Martin" }));
    const modale = fenetreIntitulee("Modifier l'administrateur");

    expect(within(modale).getByLabelText("Nom")).toHaveValue("Dominique Martin");
    expect(within(modale).getByLabelText("Email")).toHaveValue(AUTRE.email);
    // Sans secret, rien ne part : le manque se dit sous son champ.
    await userEvent.click(within(modale).getByRole("button", { name: "Enregistrer" }));
    expect(within(modale).getByLabelText("Mot de passe de gestion")).toHaveAccessibleDescription(
      "Saisis le mot de passe de gestion."
    );
    expect(serveur.appels.filter((a) => a.methode === "PATCH")).toHaveLength(0);

    const champNom = within(modale).getByLabelText("Nom");
    await userEvent.clear(champNom);
    await userEvent.type(champNom, "  Dominique Martin-Petit ");
    await saisirSecret(modale);
    await userEvent.click(within(modale).getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByText("Administrateur mis à jour.")).toBeInTheDocument();
    const appel = serveur.appels.filter((a) => a.methode === "PATCH")[0];
    expect(appel.url).toContain(`/api/admins/${ID_ADMIN}`);
    expect(appel.entetes["x-management-password"]).toBe(SECRET);
    // Aucun mot de passe transmis : il ne se choisit pas pour un autre administrateur.
    expect(appel.corps).toEqual({
      name: "Dominique Martin-Petit",
      email: AUTRE.email,
      job_title: null,
    });
    // La fenêtre se referme et la liste est relue.
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Modifier l'administrateur" })).toBeNull();
    });
    expect(serveur.appelsVers("/api/admins", "GET")).toHaveLength(2);
  });

  itIntegration("rien n'est annoncé avant la réponse du serveur, et la fenêtre attend", async () => {
    const reponse = reponseRetenue<Admin>();
    installerAdmins();
    serveur.quand("PATCH", `/api/admins/${ID_ADMIN}`, async () => ({
      statut: 200,
      corps: await reponse.promesse,
    }));
    await ouvrirLaGestion();

    await userEvent.click(screen.getByRole("button", { name: "Modifier Dominique Martin" }));
    const modale = fenetreIntitulee("Modifier l'administrateur");
    await saisirSecret(modale);
    await userEvent.click(within(modale).getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => {
      expect(serveur.appels.filter((a) => a.methode === "PATCH")).toHaveLength(1);
    });
    expect(screen.queryByText("Administrateur mis à jour.")).toBeNull();
    // Pendant l'envoi : ni abandon, ni fermeture par le fond ou par Échap.
    expect(within(modale).getByRole("button", { name: "Annuler" })).toBeDisabled();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(document.querySelector(".modal-backdrop") as HTMLElement);
    expect(screen.getByRole("heading", { name: "Modifier l'administrateur" })).toBeInTheDocument();

    reponse.livrer(AUTRE);
    expect(await screen.findByText("Administrateur mis à jour.")).toBeInTheDocument();
  });

  // Le poste : facultatif, prérempli, envoyé sans espaces de bord, et effacé quand le champ est vidé.
  itIntegration("le poste s'affiche dans la liste, se modifie et s'efface en vidant le champ", async () => {
    installerAdmins([MOI, { ...AUTRE, job_title: "Comptabilité" }]);
    serveur.patch(`/api/admins/${ID_ADMIN}`, { ...AUTRE, job_title: "Direction" });
    await ouvrirLaGestion();

    const ligne = screen.getByText("Dominique Martin").closest(".data-table__row") as HTMLElement;
    expect(ligne).toHaveTextContent("Comptabilité");
    await userEvent.click(screen.getByRole("button", { name: "Modifier Dominique Martin" }));
    let modale = fenetreIntitulee("Modifier l'administrateur");
    const champPoste = within(modale).getByLabelText("Poste");
    expect(champPoste).toHaveValue("Comptabilité");

    await userEvent.clear(champPoste);
    await userEvent.type(champPoste, "  Direction ");
    await saisirSecret(modale);
    await userEvent.click(within(modale).getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByText("Administrateur mis à jour.")).toBeInTheDocument();
    expect(serveur.appels.filter((a) => a.methode === "PATCH")[0].corps).toEqual({
      name: "Dominique Martin",
      email: AUTRE.email,
      job_title: "Direction",
    });
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Modifier l'administrateur" })).toBeNull();
    });

    // Vidé, le poste part comme absent.
    await userEvent.click(screen.getByRole("button", { name: "Modifier Dominique Martin" }));
    modale = fenetreIntitulee("Modifier l'administrateur");
    await userEvent.clear(within(modale).getByLabelText("Poste"));
    await saisirSecret(modale);
    await userEvent.click(within(modale).getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => {
      expect(serveur.appels.filter((a) => a.methode === "PATCH")).toHaveLength(2);
    });
    expect(serveur.appels.filter((a) => a.methode === "PATCH")[1].corps).toMatchObject({
      job_title: null,
    });
  });

  itIntegration("un poste de plus de 100 caractères est dit sous le champ et bloque l'envoi", async () => {
    installerAdmins();
    await ouvrirLaGestion();

    await userEvent.click(screen.getByRole("button", { name: "Modifier Dominique Martin" }));
    const modale = fenetreIntitulee("Modifier l'administrateur");
    await userEvent.click(within(modale).getByLabelText("Poste"));
    await userEvent.paste("x".repeat(101));
    await saisirSecret(modale);

    expect(within(modale).getByLabelText("Poste")).toHaveAccessibleDescription(
      "100 caractères au plus."
    );
    await userEvent.click(within(modale).getByRole("button", { name: "Enregistrer" }));
    expect(within(modale).getByLabelText("Poste")).toHaveAccessibleDescription(
      "100 caractères au plus."
    );
    expect(serveur.appels.filter((a) => a.methode === "PATCH")).toHaveLength(0);
    expect(screen.getByRole("heading", { name: "Modifier l'administrateur" })).toBeInTheDocument();
  });

  itIntegration("un nom vidé ou un e-mail invalide est dit sous son champ, sans aucun envoi", async () => {
    installerAdmins();
    await ouvrirLaGestion();

    await userEvent.click(screen.getByRole("button", { name: "Modifier Dominique Martin" }));
    const modale = fenetreIntitulee("Modifier l'administrateur");
    await saisirSecret(modale);
    const enregistrer = within(modale).getByRole("button", { name: "Enregistrer" });

    await userEvent.clear(within(modale).getByLabelText("Nom"));
    await userEvent.click(enregistrer);
    expect(within(modale).getByLabelText("Nom")).toHaveAccessibleDescription(
      "Saisis le nom de l'administrateur."
    );
    expect(within(modale).getByLabelText("Email")).not.toHaveAccessibleDescription();
    // Reprendre le nom efface son erreur.
    await userEvent.type(within(modale).getByLabelText("Nom"), "Dominique");
    expect(within(modale).getByLabelText("Nom")).not.toHaveAccessibleDescription();

    await userEvent.clear(within(modale).getByLabelText("Email"));
    await userEvent.type(within(modale).getByLabelText("Email"), "dominique@");
    await userEvent.click(enregistrer);
    expect(within(modale).getByLabelText("Email")).toHaveAccessibleDescription(
      "Saisis une adresse email valide."
    );
    expect(within(modale).getByLabelText("Nom")).not.toHaveAccessibleDescription();
    expect(serveur.appels.filter((a) => a.methode === "PATCH")).toHaveLength(0);
  });

  itIntegration("un secret refusé (403) est signalé et la fenêtre reste ouverte", async () => {
    installerAdmins();
    serveur.echoue("PATCH", `/api/admins/${ID_ADMIN}`, 403, "Refusé.");
    await ouvrirLaGestion();

    await userEvent.click(screen.getByRole("button", { name: "Modifier Dominique Martin" }));
    const modale = fenetreIntitulee("Modifier l'administrateur");
    await saisirSecret(modale, "mauvais");
    await userEvent.click(within(modale).getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByText("Mot de passe de gestion invalide.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Modifier l'administrateur" })).toBeInTheDocument();
    // Le bouton sort de son chargement : une nouvelle tentative est possible.
    expect(within(modale).getByRole("button", { name: "Enregistrer" })).toBeEnabled();
    expect(screen.queryByText("Administrateur mis à jour.")).toBeNull();
  });

  itIntegration("un 503 (secret non configuré) est signalé tel quel", async () => {
    installerAdmins();
    serveur.echoue("PATCH", `/api/admins/${ID_ADMIN}`, 503, "Non configuré.");
    await ouvrirLaGestion();

    await userEvent.click(screen.getByRole("button", { name: "Modifier Dominique Martin" }));
    const modale = fenetreIntitulee("Modifier l'administrateur");
    await saisirSecret(modale);
    await userEvent.click(within(modale).getByRole("button", { name: "Enregistrer" }));

    expect(
      await screen.findByText("La gestion des administrateurs n'est pas configurée.")
    ).toBeInTheDocument();
  });

  itIntegration("un e-mail déjà utilisé (409) porte son message", async () => {
    installerAdmins();
    serveur.echoue("PATCH", `/api/admins/${ID_ADMIN}`, 409, "Doublon.");
    await ouvrirLaGestion();

    await userEvent.click(screen.getByRole("button", { name: "Modifier Dominique Martin" }));
    const modale = fenetreIntitulee("Modifier l'administrateur");
    const champEmail = within(modale).getByLabelText("Email");
    await userEvent.clear(champEmail);
    await userEvent.type(champEmail, MOI.email);
    await saisirSecret(modale);
    await userEvent.click(within(modale).getByRole("button", { name: "Enregistrer" }));

    expect(
      await screen.findByText("Un administrateur avec cet email existe déjà.")
    ).toBeInTheDocument();
  });

  itIntegration("une panne réseau affiche son message de repli, pas un refus de secret", async () => {
    // Distinction qui compte : « Mot de passe de gestion invalide » enverrait l'administrateur
    // rechercher son secret alors que c'est la liaison qui est coupée.
    installerAdmins();
    couperLeReseau("PATCH", `/api/admins/${ID_ADMIN}`);
    await ouvrirLaGestion();

    await userEvent.click(screen.getByRole("button", { name: "Modifier Dominique Martin" }));
    const modale = fenetreIntitulee("Modifier l'administrateur");
    await saisirSecret(modale);
    await userEvent.click(within(modale).getByRole("button", { name: "Enregistrer" }));

    expect(
      await screen.findByText("Erreur lors de la mise à jour de l'administrateur.")
    ).toBeInTheDocument();
    expect(screen.queryByText("Mot de passe de gestion invalide.")).toBeNull();
    // La fenêtre reste ouverte : la saisie n'est pas perdue, l'action est à retenter.
    expect(screen.getByRole("heading", { name: "Modifier l'administrateur" })).toBeInTheDocument();
  });

  itIntegration("modifier SON propre compte rafraîchit le profil affiché", async () => {
    installerAdmins();
    serveur.patch(`/api/admins/${MOI.id}`, { ...MOI, name: "Camille Rousseau-Martin" });
    await ouvrirLaGestion();

    await userEvent.click(screen.getByRole("button", { name: "Modifier Camille Rousseau" }));
    const modale = fenetreIntitulee("Modifier l'administrateur");
    const champNom = within(modale).getByLabelText("Nom");
    await userEvent.clear(champNom);
    await userEvent.type(champNom, "Camille Rousseau-Martin");
    await saisirSecret(modale);
    await userEvent.click(within(modale).getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByText("Administrateur mis à jour.")).toBeInTheDocument();
    // Le nom du profil est repris par l'avatar de la barre, sans rechargement.
    await waitFor(() => {
      expect(avatarDuCompte()).toHaveAccessibleName("Compte de Camille Rousseau-Martin");
    });
  });

  // Modifier un AUTRE compte ne touche pas au profil du compte connecté.
  itIntegration("modifier un autre compte laisse le profil connecté tel quel", async () => {
    installerAdmins();
    serveur.patch(`/api/admins/${ID_ADMIN}`, { ...AUTRE, name: "Dominique Martin-Petit" });
    await ouvrirLaGestion();

    await userEvent.click(screen.getByRole("button", { name: "Modifier Dominique Martin" }));
    const modale = fenetreIntitulee("Modifier l'administrateur");
    await saisirSecret(modale);
    await userEvent.click(within(modale).getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByText("Administrateur mis à jour.")).toBeInTheDocument();
    expect(avatarDuCompte()).toHaveAccessibleName("Compte de Camille Rousseau");
  });

  // Le profil affiche le poste : le changer sur son propre compte l'y reprend aussitôt.
  itIntegration("changer SON propre poste le reprend dans son profil, sans rechargement", async () => {
    installerAdmins();
    serveur.patch(`/api/admins/${MOI.id}`, { ...MOI, job_title: "Comptabilité" });
    await ouvrirLaGestion();

    await userEvent.click(screen.getByRole("button", { name: "Modifier Camille Rousseau" }));
    const modale = fenetreIntitulee("Modifier l'administrateur");
    await userEvent.type(within(modale).getByLabelText("Poste"), "Comptabilité");
    await saisirSecret(modale);
    await userEvent.click(within(modale).getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByText("Administrateur mis à jour.")).toBeInTheDocument();

    await choisirDansLeCompte("Mon profil");
    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    expect(screen.getByText("Comptabilité")).toBeInTheDocument();
    expect(screen.queryByText("Non renseigné")).toBeNull();
    // Le profil n'a pas été relu au serveur pour autant.
    expect(serveur.appelsVers("/api/auth/me")).toHaveLength(1);
  });
});

describe("mot de passe d'un administrateur", () => {
  /* Personne ne choisit le mot de passe d'un autre, et MiamPlan n'envoie aucun email : la fenêtre
     dit qu'il se change par un lien créé sur le serveur, et n'offre aucun envoi. */
  itIntegration("la modification dit qu'il se change par un lien créé sur le serveur, sans rien envoyer", async () => {
    installerAdmins();
    await ouvrirLaGestion();

    await userEvent.click(screen.getByRole("button", { name: "Modifier Dominique Martin" }));
    const modale = fenetreIntitulee("Modifier l'administrateur");

    expect(
      within(modale).getByText(
        "Il en choisit un nouveau par un lien que crée sur le serveur la commande « lien-mot-de-passe »."
      )
    ).toBeInTheDocument();
    expect(within(modale).queryByRole("button", { name: "Envoyer un lien" })).toBeNull();
    expect(within(modale).queryByLabelText(/Nouveau mot de passe/)).toBeNull();
  });
});

describe("suppression d'un administrateur", () => {
  itIntegration("la confirmation nomme le compte et exige le secret avant le DELETE", async () => {
    installerAdmins();
    serveur.supprime(`/api/admins/${ID_ADMIN}`);
    await ouvrirLaGestion();

    await userEvent.click(screen.getByRole("button", { name: "Supprimer Dominique Martin" }));
    const modale = fenetreIntitulee("Supprimer l'administrateur");
    expect(modale).toHaveTextContent("Dominique Martin");
    expect(modale).toHaveTextContent(AUTRE.email);

    // Sans secret, rien ne part : le manque se dit sous son champ, la fenêtre reste ouverte.
    const supprimer = within(modale).getByRole("button", { name: "Supprimer définitivement" });
    await userEvent.click(supprimer);
    expect(within(modale).getByLabelText("Mot de passe de gestion")).toHaveAccessibleDescription(
      "Saisis le mot de passe de gestion."
    );
    expect(serveur.appels.filter((a) => a.methode === "DELETE")).toHaveLength(0);
    expect(screen.getByRole("heading", { name: "Supprimer l'administrateur" })).toBeInTheDocument();

    await saisirSecret(modale);
    await userEvent.click(supprimer);

    expect(await screen.findByText("Administrateur supprimé.")).toBeInTheDocument();
    const appel = serveur.appels.filter((a) => a.methode === "DELETE")[0];
    expect(appel.url).toContain(`/api/admins/${ID_ADMIN}`);
    expect(appel.entetes["x-management-password"]).toBe(SECRET);
    // La fenêtre se referme et la liste est relue.
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Supprimer l'administrateur" })).toBeNull();
    });
    expect(serveur.appelsVers("/api/admins", "GET")).toHaveLength(2);
  });

  itIntegration("rien n'est annoncé avant la réponse du serveur", async () => {
    const reponse = reponseRetenue<{ statut: number; corps: unknown }>();
    installerAdmins();
    serveur.quand("DELETE", `/api/admins/${ID_ADMIN}`, () => reponse.promesse);
    await ouvrirLaGestion();

    await userEvent.click(screen.getByRole("button", { name: "Supprimer Dominique Martin" }));
    const modale = fenetreIntitulee("Supprimer l'administrateur");
    await saisirSecret(modale);
    await userEvent.click(within(modale).getByRole("button", { name: "Supprimer définitivement" }));

    await waitFor(() => {
      expect(serveur.appels.filter((a) => a.methode === "DELETE")).toHaveLength(1);
    });
    expect(screen.queryByText("Administrateur supprimé.")).toBeNull();
    expect(within(modale).getByRole("button", { name: "Annuler" })).toBeDisabled();
    // Aucune suppression optimiste : la ligne est toujours là.
    expect(within(corpsDuTableau()).getByText("Dominique Martin")).toBeInTheDocument();

    reponse.livrer({ statut: 204, corps: null });
    expect(await screen.findByText("Administrateur supprimé.")).toBeInTheDocument();
  });

  itIntegration("un refus du serveur (409 sur son propre compte) porte son message", async () => {
    installerAdmins();
    serveur.echoue("DELETE", `/api/admins/${ID_ADMIN}`, 409, "Auto-suppression interdite.");
    await ouvrirLaGestion();

    await userEvent.click(screen.getByRole("button", { name: "Supprimer Dominique Martin" }));
    const modale = fenetreIntitulee("Supprimer l'administrateur");
    await saisirSecret(modale);
    await userEvent.click(within(modale).getByRole("button", { name: "Supprimer définitivement" }));

    expect(
      await screen.findByText("Impossible de supprimer ton propre compte.")
    ).toBeInTheDocument();
  });

  itIntegration("un secret refusé (403) ou non configuré (503) bloque aussi la suppression", async () => {
    installerAdmins();
    serveur.echoue("DELETE", `/api/admins/${ID_ADMIN}`, 403, "Refusé.");
    await ouvrirLaGestion();

    await userEvent.click(screen.getByRole("button", { name: "Supprimer Dominique Martin" }));
    const modale = fenetreIntitulee("Supprimer l'administrateur");
    await saisirSecret(modale);
    await userEvent.click(within(modale).getByRole("button", { name: "Supprimer définitivement" }));
    expect(await screen.findByText("Mot de passe de gestion invalide.")).toBeInTheDocument();

    serveur.echoue("DELETE", `/api/admins/${ID_ADMIN}`, 503, "Non configuré.");
    await waitFor(() => {
      expect(within(modale).getByRole("button", { name: "Supprimer définitivement" })).toBeEnabled();
    });
    await userEvent.click(within(modale).getByRole("button", { name: "Supprimer définitivement" }));
    expect(
      await screen.findByText("La gestion des administrateurs n'est pas configurée.")
    ).toBeInTheDocument();
    expect(within(corpsDuTableau()).getByText("Dominique Martin")).toBeInTheDocument();
  });

  itIntegration("une panne, serveur ou réseau, porte le message de repli et ne retire aucune ligne", async () => {
    installerAdmins();
    serveur.echoue("DELETE", `/api/admins/${ID_ADMIN}`, 500, "Boom.");
    await ouvrirLaGestion();

    await userEvent.click(screen.getByRole("button", { name: "Supprimer Dominique Martin" }));
    const modale = fenetreIntitulee("Supprimer l'administrateur");
    await saisirSecret(modale);
    await userEvent.click(within(modale).getByRole("button", { name: "Supprimer définitivement" }));
    expect(
      await screen.findByText("Erreur lors de la suppression de l'administrateur.")
    ).toBeInTheDocument();
    expect(within(corpsDuTableau()).getByText(AUTRE.email)).toBeInTheDocument();

    couperLeReseau("DELETE", `/api/admins/${ID_ADMIN}`);
    await waitFor(() => {
      expect(within(modale).getByRole("button", { name: "Supprimer définitivement" })).toBeEnabled();
    });
    await userEvent.click(within(modale).getByRole("button", { name: "Supprimer définitivement" }));
    await waitFor(() => {
      expect(serveur.appels.filter((a) => a.methode === "DELETE")).toHaveLength(2);
    });
    expect(screen.queryByText("Mot de passe de gestion invalide.")).toBeNull();
    expect(screen.queryByText("Administrateur supprimé.")).toBeNull();
  });

  itIntegration("le secret est oublié entre deux fenêtres (jamais réutilisé en silence)", async () => {
    installerAdmins();
    await ouvrirLaGestion();

    await userEvent.click(screen.getByRole("button", { name: "Supprimer Dominique Martin" }));
    const suppression = fenetreIntitulee("Supprimer l'administrateur");
    await saisirSecret(suppression);
    expect(within(suppression).getByLabelText("Mot de passe de gestion")).toHaveValue(SECRET);
    await userEvent.click(within(suppression).getByRole("button", { name: "Annuler" }));
    // La fenêtre fermée doit avoir quitté le DOM : les deux formulaires portent le MÊME
    // identifiant de champ, deux fenêtres superposées rendraient le libellé ambigu.
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Supprimer l'administrateur" })).toBeNull();
    });

    await userEvent.click(screen.getByRole("button", { name: "Modifier Dominique Martin" }));
    const modification = fenetreIntitulee("Modifier l'administrateur");
    expect(within(modification).getByLabelText("Mot de passe de gestion")).toHaveValue("");
    // Le champ vide n'en cache aucun autre : enregistrer réclame le secret au lieu de partir.
    await userEvent.click(within(modification).getByRole("button", { name: "Enregistrer" }));
    expect(
      within(modification).getByLabelText("Mot de passe de gestion")
    ).toHaveAccessibleDescription("Saisis le mot de passe de gestion.");

    // Même oubli dans l'autre sens, de la modification vers la suppression.
    await saisirSecret(modification);
    await userEvent.click(within(modification).getByRole("button", { name: "Annuler" }));
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Modifier l'administrateur" })).toBeNull();
    });
    await userEvent.click(screen.getByRole("button", { name: "Supprimer Dominique Martin" }));
    const rouverte = fenetreIntitulee("Supprimer l'administrateur");
    expect(within(rouverte).getByLabelText("Mot de passe de gestion")).toHaveValue("");
    await userEvent.click(within(rouverte).getByRole("button", { name: "Supprimer définitivement" }));
    expect(within(rouverte).getByLabelText("Mot de passe de gestion")).toHaveAccessibleDescription(
      "Saisis le mot de passe de gestion."
    );
    expect(serveur.appels.filter((a) => a.methode !== "GET")).toHaveLength(0);
  });
});

describe("session expirée pendant une mutation", () => {
  // La fin de session est déjà annoncée par l'écran de connexion : un second message d'erreur
  // en travers ferait croire à une panne de l'action.
  itIntegration("à la création : retour à la connexion, sans message d'échec par-dessus", async () => {
    installerAdmins();
    serveur.echoue("POST", /\/api\/admins$/, 401, "Jeton expiré.");
    await ouvrirLaGestion();

    await creer();

    expect(
      await screen.findByText("Ta session a expiré, reconnecte-toi.")
    ).toBeInTheDocument();
    expect(screen.queryByText("Erreur lors de la création de l'administrateur.")).toBeNull();
  });

  itIntegration("à la modification : retour à la connexion, sans message d'échec", async () => {
    installerAdmins();
    serveur.echoue("PATCH", `/api/admins/${ID_ADMIN}`, 401, "Jeton expiré.");
    await ouvrirLaGestion();

    await userEvent.click(screen.getByRole("button", { name: "Modifier Dominique Martin" }));
    const modale = fenetreIntitulee("Modifier l'administrateur");
    await saisirSecret(modale);
    await userEvent.click(within(modale).getByRole("button", { name: "Enregistrer" }));

    expect(
      await screen.findByText("Ta session a expiré, reconnecte-toi.")
    ).toBeInTheDocument();
    expect(screen.queryByText("Erreur lors de la mise à jour de l'administrateur.")).toBeNull();
  });

  itIntegration("à la suppression : retour à la connexion, sans message d'échec", async () => {
    installerAdmins();
    serveur.echoue("DELETE", `/api/admins/${ID_ADMIN}`, 401, "Jeton expiré.");
    await ouvrirLaGestion();

    await userEvent.click(screen.getByRole("button", { name: "Supprimer Dominique Martin" }));
    const modale = fenetreIntitulee("Supprimer l'administrateur");
    await saisirSecret(modale);
    await userEvent.click(within(modale).getByRole("button", { name: "Supprimer définitivement" }));

    expect(
      await screen.findByText("Ta session a expiré, reconnecte-toi.")
    ).toBeInTheDocument();
    expect(screen.queryByText("Erreur lors de la suppression de l'administrateur.")).toBeNull();
  });

  itIntegration("au chargement de la liste : retour à la connexion, sans message d'échec", async () => {
    serveur.echoue("GET", /\/api\/admins$/, 401, "Jeton expiré.");
    monterApplication({ url: URL_GESTION });

    expect(
      await screen.findByText("Ta session a expiré, reconnecte-toi.")
    ).toBeInTheDocument();
    expect(screen.queryByText("Erreur lors du chargement des administrateurs.")).toBeNull();
  });
});

describe("accès par le menu du compte", () => {
  itIntegration("l'entrée « Gestion Admin » ouvre l'écran, qui n'est pas un onglet", async () => {
    installerAdmins();
    monterApplication({ url: "/" });
    await screen.findByRole("heading", { name: "Aujourd'hui", level: 1 });

    await choisirDansLeCompte("Gestion Admin");

    expect(
      await screen.findByRole("heading", { name: "Gestion Admin", level: 1 })
    ).toBeInTheDocument();
    expect(document.querySelectorAll(".barre-nav__onglet.active")).toHaveLength(0);
    expect(window.location.pathname).toBe(URL_GESTION);
  });
});

describe("gestion des administrateurs : panne de la liste, fermeture différée", () => {
  /* Une panne n'est pas une liste vide : « Aucun administrateur. » après un échec ferait croire
     qu'il n'y a plus aucun compte. */
  itIntegration("une liste qui n'a pas pu être chargée ne se fait pas passer pour une liste vide", async () => {
    serveur.echoue("GET", /\/api\/admins$/, 500, "Lecture impossible.");
    monterApplication({ url: URL_GESTION });

    expect(
      await screen.findByText("Les administrateurs n'ont pas pu être chargés.")
    ).toBeInTheDocument();
    expect(screen.queryByText("Aucun administrateur.")).toBeNull();
  });

  /* Après un succès, la fenêtre de création se referme seule au bout d'une seconde. Fermée à la
     main avant, puis rouverte, elle ne doit pas être refermée par cette fermeture restée en
     attente. */
  /* Horloge simulée : la fermeture restée en attente, si elle n'était pas annulée, partirait à
     coup sûr à l'avance de l'horloge, sans faire attendre le test plus d'une seconde. */
  itIntegration("fermée à la main après un succès, la fenêtre rouverte ne se referme pas toute seule", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      installerAdmins();
      serveur.post(/\/api\/admins$/, { id: ID_NOUVEAU, ...NOUVEAU, job_title: null });
      await ouvrirLaGestion();

      const modale = await creer();
      expect(await screen.findByText("Administrateur créé.")).toBeInTheDocument();

      await userEvent.click(within(modale).getByRole("button", { name: "Fermer la fenêtre" }));
      await waitFor(() => {
        expect(screen.queryByRole("heading", { name: "Ajouter un administrateur" })).toBeNull();
      });
      await userEvent.click(screen.getByRole("button", { name: "Ajouter un administrateur" }));
      await screen.findByRole("heading", { name: "Ajouter un administrateur" });

      // Passé le délai de la fermeture automatique, la nouvelle fenêtre est toujours là.
      act(() => {
        vi.advanceTimersByTime(1300);
      });
      expect(screen.getByRole("heading", { name: "Ajouter un administrateur" })).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});
