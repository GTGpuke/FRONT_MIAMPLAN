import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect } from "vitest";
import { CLE_JETON } from "../../src/lib/identite";
import {
  avatarDuCompte,
  fenetreIntitulee,
  itIntegration,
  monterApplication,
  reinitialiserNavigateur,
} from "./banc";
import { creerServeur, PROFIL_ADMIN, type ServeurFactice } from "./serveurFactice";
import { reponseRetenue, tiretsCadratinsDePonctuation } from "./gabarits";
import type { Admin } from "../../src/types/AdminType";

/* Tests d'INTÉGRATION du profil administrateur (src/views/profile/Profile.tsx) : édition de
   l'identité, changement de mot de passe replié, confirmation avant écriture, chaque erreur sous
   son champ, préférence de thème.

   Branche laissée NON couverte, avec sa démonstration : la garde « if (!token || saving) return »
   de l'enregistrement. Sans jeton, UserProvider rend l'écran de connexion à la place de TOUTE
   l'application ; et pendant un enregistrement le bouton « Confirmer » de la fenêtre est
   désactivé (le test « reste ouverte tant que l'enregistrement est en cours » le constate) :
   aucun second envoi ne peut partir. */

const URL_PROFIL = "/profile";
const MDP_SOLIDE = "MotDePasse1!";

let serveur: ServeurFactice;

// Passe en mode édition et déplie les champs de mot de passe.
async function ouvrirLeMotDePasse() {
  await userEvent.click(screen.getByRole("button", { name: "Modifier mon profil" }));
  await userEvent.click(screen.getByRole("button", { name: "Changer mon mot de passe" }));
}

const TITRE_CONFIRMATION = "Confirmer les modifications ?";

// « Confirmer » sous le formulaire, puis « Confirmer » dans la fenêtre qui s'interpose.
async function confirmerLesModifications() {
  await userEvent.click(screen.getByRole("button", { name: "Confirmer" }));
  await screen.findByRole("heading", { name: TITRE_CONFIRMATION });
  await userEvent.click(
    within(fenetreIntitulee(TITRE_CONFIRMATION)).getByRole("button", { name: "Confirmer" })
  );
}

beforeEach(() => {
  serveur = creerServeur();
});

afterEach(() => {
  reinitialiserNavigateur();
});

describe("profil : lecture", () => {
  itIntegration("affiche l'identité du compte connecté en lecture seule", async () => {
    monterApplication({ url: URL_PROFIL });

    expect(
      await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 })
    ).toBeInTheDocument();
    expect(screen.getAllByText("camille.rousseau@exemple.invalid").length).toBeGreaterThan(0);
    expect(screen.getByRole("heading", { name: "Identité", level: 2 })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Sécurité", level: 2 })).toBeInTheDocument();

    // Aucun champ de saisie hors mode édition, et le mot de passe reste masqué.
    expect(screen.queryByLabelText("Nom")).toBeNull();
    expect(screen.getByText("••••••••")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Modifier mon profil" })).toBeInTheDocument();
    // Aucune écriture au chargement.
    expect(serveur.appels.every((a) => a.methode === "GET")).toBe(true);
  });

  itIntegration("l'entrée en édition remplace les champs par des saisies pré-remplies", async () => {
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    await userEvent.click(screen.getByRole("button", { name: "Modifier mon profil" }));

    expect(screen.getByLabelText("Nom")).toHaveValue("Camille Rousseau");
    expect(screen.getByLabelText("Email")).toHaveValue("camille.rousseau@exemple.invalid");
    expect(screen.getByText("Adresse utilisée pour te connecter.")).toBeInTheDocument();
    // Les champs de mot de passe restent repliés tant qu'on ne les demande pas.
    expect(screen.queryByLabelText("Mot de passe actuel")).toBeNull();
    expect(screen.getByRole("button", { name: "Changer mon mot de passe" })).toBeInTheDocument();
  });

  // Le poste : affiché en lecture comme en édition, jamais modifiable depuis le profil.
  itIntegration("affiche le poste sans jamais le rendre modifiable", async () => {
    serveur.get("/api/auth/me", { ...PROFIL_ADMIN, job_title: "Comptabilité" });
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    expect(screen.getByText("Comptabilité")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Modifier mon profil" }));
    expect(screen.getByText("Comptabilité")).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Poste" })).toBeNull();
  });

  itIntegration("dit « Non renseigné » quand le compte n'a pas de poste", async () => {
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    expect(screen.getByText("Non renseigné")).toBeInTheDocument();
  });

  itIntegration("n'écrit aucun tiret cadratin de ponctuation dans ses textes", async () => {
    const { container } = monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    expect(tiretsCadratinsDePonctuation(container)).toEqual([]);
  });
});

describe("profil : édition de l'identité", () => {
  itIntegration("confirme avant d'écrire, puis n'annonce le succès qu'après la réponse serveur", async () => {
    const { promesse, livrer } = reponseRetenue<Admin>();
    serveur.quand("PATCH", "/api/auth/me", async () => ({
      statut: 200,
      corps: await promesse,
    }));
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    await userEvent.click(screen.getByRole("button", { name: "Modifier mon profil" }));
    const champNom = screen.getByLabelText("Nom");
    await userEvent.clear(champNom);
    await userEvent.type(champNom, "Camille Rousseau-Martin");
    await userEvent.click(screen.getByRole("button", { name: "Confirmer" }));

    // Une confirmation s'interpose : rien n'est encore parti au serveur.
    await screen.findByRole("heading", { name: TITRE_CONFIRMATION });
    const modale = fenetreIntitulee(TITRE_CONFIRMATION);
    expect(serveur.appels.filter((a) => a.methode === "PATCH")).toHaveLength(0);

    await userEvent.click(within(modale).getByRole("button", { name: "Confirmer" }));
    await waitFor(() => {
      expect(serveur.appels.filter((a) => a.methode === "PATCH").length).toBe(1);
    });
    expect(screen.queryByText("Profil mis à jour.")).toBeNull();

    livrer({ ...PROFIL_ADMIN, name: "Camille Rousseau-Martin" });
    expect(await screen.findByText("Profil mis à jour.")).toBeInTheDocument();
    expect(serveur.appels.filter((a) => a.methode === "PATCH")[0].corps).toEqual({
      name: "Camille Rousseau-Martin",
      email: "camille.rousseau@exemple.invalid",
    });
    // L'identité affichée suit la réponse du serveur.
    expect(
      await screen.findByRole("heading", { name: "Camille Rousseau-Martin", level: 1 })
    ).toBeInTheDocument();
  });

  itIntegration("« Confirmer » sans aucune modification quitte l'édition sans rien envoyer", async () => {
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    await userEvent.click(screen.getByRole("button", { name: "Modifier mon profil" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirmer" }));

    expect(screen.queryByRole("heading", { name: TITRE_CONFIRMATION })).toBeNull();
    expect(screen.getByRole("button", { name: "Modifier mon profil" })).toBeInTheDocument();
    expect(serveur.appels.filter((a) => a.methode === "PATCH")).toHaveLength(0);
  });

  itIntegration("un nom vide ou un e-mail invalide est refusé avant tout appel", async () => {
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    await userEvent.click(screen.getByRole("button", { name: "Modifier mon profil" }));

    // Chaque erreur sous SON champ, les deux à la fois.
    await userEvent.clear(screen.getByLabelText("Nom"));
    await userEvent.clear(screen.getByLabelText("Email"));
    await userEvent.type(screen.getByLabelText("Email"), "pas-un-email");
    await userEvent.click(screen.getByRole("button", { name: "Confirmer" }));
    expect(screen.getByLabelText("Nom")).toHaveAccessibleDescription("Indique ton nom.");
    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription(
      "Saisis une adresse email valide."
    );
    expect(screen.queryByRole("dialog")).toBeNull();

    // Reprendre un champ efface son erreur, et seulement la sienne.
    await userEvent.type(screen.getByLabelText("Nom"), "Camille Rousseau-Martin");
    expect(screen.getByLabelText("Nom")).not.toBeInvalid();
    expect(screen.getByLabelText("Email")).toBeInvalid();

    expect(serveur.appels.filter((a) => a.methode === "PATCH")).toHaveLength(0);
  });

  itIntegration("« Annuler » restaure les valeurs du serveur", async () => {
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    await userEvent.click(screen.getByRole("button", { name: "Modifier mon profil" }));
    await userEvent.clear(screen.getByLabelText("Nom"));
    await userEvent.type(screen.getByLabelText("Nom"), "Brouillon abandonné");
    await userEvent.click(screen.getByRole("button", { name: "Annuler" }));

    expect(screen.getByRole("heading", { name: "Camille Rousseau", level: 1 })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Modifier mon profil" }));
    expect(screen.getByLabelText("Nom")).toHaveValue("Camille Rousseau");
  });

  itIntegration("une erreur serveur est signalée et le profil affiché reste inchangé", async () => {
    serveur.echoue("PATCH", "/api/auth/me", 500, "Écriture refusée.");
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    await userEvent.click(screen.getByRole("button", { name: "Modifier mon profil" }));
    const champNom = screen.getByLabelText("Nom");
    await userEvent.clear(champNom);
    await userEvent.type(champNom, "Camille Rousseau-Martin");
    await confirmerLesModifications();

    expect(
      await screen.findByText("Impossible de mettre à jour ton profil.")
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Camille Rousseau", level: 1 })).toBeInTheDocument();
  });
});

/* ⚠ UNE ADRESSE DÉJÀ PRISE : le serveur la refuse sans tenir compte des
   majuscules, et l'écran le dit sous le champ, la fiche restant en édition pour la corriger. */
describe("profil : changement d'adresse de connexion", () => {
  itIntegration("l'adresse d'un autre administrateur est dite sous le champ Email", async () => {
    serveur.echoue("PATCH", "/api/auth/me", 409, "Un administrateur avec cet email existe déjà.");
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    await userEvent.click(screen.getByRole("button", { name: "Modifier mon profil" }));
    await userEvent.clear(screen.getByLabelText("Email"));
    await userEvent.type(screen.getByLabelText("Email"), "Collegue@Exemple.invalid");
    // Une nouvelle adresse de connexion exige le mot de passe actuel.
    await userEvent.type(screen.getByLabelText("Mot de passe actuel"), "MotDePasse1!");
    await confirmerLesModifications();

    await waitFor(() => {
      expect(screen.getByLabelText("Email")).toHaveAccessibleDescription(
        "Un autre administrateur utilise déjà cette adresse."
      );
    });
    expect(screen.getByLabelText("Email")).toHaveValue("Collegue@Exemple.invalid");
    expect(screen.queryByText("Impossible de mettre à jour ton profil.")).toBeNull();
  });

  /* Changer d'adresse de connexion exige le mot de passe actuel : une session laissée
     ouverte ne suffit plus pour s'approprier le compte. Le serveur prévient l'ancienne adresse. */
  itIntegration("une nouvelle adresse demande le mot de passe actuel, et l'envoie", async () => {
    serveur.patch("/api/auth/me", { ...PROFIL_ADMIN, email: "nouvelle@exemple.invalid" });
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    await userEvent.click(screen.getByRole("button", { name: "Modifier mon profil" }));
    // Une simple majuscule n'est pas une nouvelle adresse : rien n'est demandé.
    const adresse = screen.getByLabelText("Email") as HTMLInputElement;
    const actuelle = adresse.value;
    await userEvent.clear(adresse);
    await userEvent.type(adresse, actuelle.toUpperCase());
    expect(screen.queryByLabelText("Mot de passe actuel")).toBeNull();

    await userEvent.clear(adresse);
    await userEvent.type(adresse, "nouvelle@exemple.invalid");
    await userEvent.click(screen.getByRole("button", { name: "Confirmer" }));
    expect(screen.getByLabelText("Mot de passe actuel")).toHaveAccessibleDescription(
      "Saisis ton mot de passe actuel pour changer d'adresse."
    );
    expect(serveur.appels.some((a) => a.methode === "PATCH")).toBe(false);

    await userEvent.type(screen.getByLabelText("Mot de passe actuel"), "MotDePasse1!");
    await confirmerLesModifications();

    expect(await screen.findByText("Profil mis à jour.")).toBeInTheDocument();
    expect(serveur.appelsVers("/api/auth/me").find((a) => a.methode === "PATCH")?.corps).toMatchObject({
      email: "nouvelle@exemple.invalid",
      current_password: "MotDePasse1!",
    });
  });

  itIntegration("un mot de passe actuel refusé est dit sous son champ", async () => {
    serveur.echoue(
      "PATCH",
      "/api/auth/me",
      400,
      "Le mot de passe actuel est incorrect."
    );
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    await userEvent.click(screen.getByRole("button", { name: "Modifier mon profil" }));
    await userEvent.clear(screen.getByLabelText("Email"));
    await userEvent.type(screen.getByLabelText("Email"), "nouvelle@exemple.invalid");
    await userEvent.type(screen.getByLabelText("Mot de passe actuel"), "Mauvais1!");
    await confirmerLesModifications();

    await waitFor(() => {
      expect(screen.getByLabelText("Mot de passe actuel")).toHaveAccessibleDescription(
        "Le mot de passe actuel est incorrect."
      );
    });
  });

  /* Au-delà de 5 essais faux en 15 minutes, le serveur refuse (429) : le champ le dit, et le lien
     « Mot de passe oublié ? », toujours visible sous lui, mène à l'écran qui dit comment obtenir un
     lien « choisir mon mot de passe ». */
  itIntegration("trop d'essais du mot de passe actuel : dit sous le champ, avec l'issue « Mot de passe oublié ? »", async () => {
    serveur.echoue("PATCH", "/api/auth/me", 429, "Trop de tentatives sur le mot de passe actuel. Réessaie dans quelques minutes, ou utilise « Mot de passe oublié ».");
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    await userEvent.click(screen.getByRole("button", { name: "Modifier mon profil" }));
    await userEvent.clear(screen.getByLabelText("Email"));
    await userEvent.type(screen.getByLabelText("Email"), "nouvelle@exemple.invalid");
    await userEvent.type(screen.getByLabelText("Mot de passe actuel"), "Mauvais1!");
    await confirmerLesModifications();

    await waitFor(() => {
      expect(screen.getByLabelText("Mot de passe actuel")).toHaveAccessibleDescription("Trop de tentatives sur le mot de passe actuel. Réessaie dans quelques minutes, ou utilise « Mot de passe oublié ».");
    });
    // Le lien reste là sous le champ en erreur, et mène à l'écran « Mot de passe oublié ».
    await userEvent.click(screen.getByRole("link", { name: "Mot de passe oublié ?" }));
    expect(await screen.findByRole("heading", { name: "Mot de passe oublié" })).toBeInTheDocument();
  });

  /* Un seul champ « Mot de passe actuel » à la fois : section Sécurité ouverte, le sien sert aussi
     au changement d'adresse (deux champs de même libellé se confondaient). */
  itIntegration("section Sécurité ouverte : son mot de passe actuel sert aussi à l'adresse", async () => {
    serveur.patch("/api/auth/me", { ...PROFIL_ADMIN, email: "nouvelle@exemple.invalid" });
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    await userEvent.click(screen.getByRole("button", { name: "Modifier mon profil" }));
    await userEvent.clear(screen.getByLabelText("Email"));
    await userEvent.type(screen.getByLabelText("Email"), "nouvelle@exemple.invalid");
    await userEvent.type(screen.getByLabelText("Mot de passe actuel"), "MotDePasse1!");
    await userEvent.click(screen.getByRole("button", { name: "Changer mon mot de passe" }));

    // Un seul champ, repris de la saisie, avec la phrase qui dit qu'il sert aux deux.
    expect(screen.getAllByLabelText("Mot de passe actuel")).toHaveLength(1);
    expect(screen.getByLabelText("Mot de passe actuel")).toHaveValue("MotDePasse1!");
    expect(screen.getByLabelText("Mot de passe actuel")).toHaveAccessibleDescription(
      "Exigé aussi pour changer d'adresse."
    );

    await confirmerLesModifications();
    expect(await screen.findByText("Profil mis à jour.")).toBeInTheDocument();
    expect(serveur.appelsVers("/api/auth/me").find((a) => a.methode === "PATCH")?.corps).toMatchObject({
      current_password: "MotDePasse1!",
    });
  });

  // Seul « mot de passe incorrect » vise le mot de passe : un autre refus garde le message général.
  itIntegration("un autre refus du serveur n'accuse pas le mot de passe", async () => {
    serveur.echoue(
      "PATCH",
      "/api/auth/me",
      400,
      'body/email must match format "email"'
    );
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    await userEvent.click(screen.getByRole("button", { name: "Modifier mon profil" }));
    await userEvent.clear(screen.getByLabelText("Email"));
    await userEvent.type(screen.getByLabelText("Email"), "camille..rousseau@exemple.invalid");
    await userEvent.type(screen.getByLabelText("Mot de passe actuel"), "MotDePasse1!");
    await confirmerLesModifications();

    expect(await screen.findByText("Impossible de mettre à jour ton profil.")).toBeInTheDocument();
    expect(screen.queryByText("Le mot de passe actuel est incorrect.")).toBeNull();
  });

  itIntegration("la phrase d'aide de l'adresse se lit en lecture comme en édition", async () => {
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    expect(screen.getByText("Adresse utilisée pour te connecter.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Modifier mon profil" }));
    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription(
      "Adresse utilisée pour te connecter."
    );
  });
});

describe("profil : changement de mot de passe", () => {
  itIntegration("les critères de robustesse sont affichés et bloquent un mot de passe faible", async () => {
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    await ouvrirLeMotDePasse();

    await userEvent.type(screen.getByLabelText("Mot de passe actuel"), "AncienMdp1!");
    await userEvent.type(screen.getByLabelText("Nouveau mot de passe"), "faible");

    expect(screen.getByText("Niveau de sécurité")).toBeInTheDocument();
    expect(screen.getByText("1 majuscule")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Confirmer" }));

    expect(
      await screen.findByText("Le mot de passe ne respecte pas tous les critères de sécurité.")
    ).toBeInTheDocument();
    expect(serveur.appels.filter((a) => a.methode === "PATCH")).toHaveLength(0);
  });

  /* Au-delà de 128 caractères, le serveur refuse l'envoi (400) : l'écran le prendrait pour un
     mot de passe actuel faux. La borne se dit sous le champ, avant l'envoi. */
  itIntegration("refuse un nouveau mot de passe de plus de 128 caractères, sans appel serveur", async () => {
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    await ouvrirLeMotDePasse();

    await userEvent.type(screen.getByLabelText("Mot de passe actuel"), "AncienMdp1!");
    await userEvent.click(screen.getByLabelText("Nouveau mot de passe"));
    await userEvent.paste(`Aa1!${"x".repeat(125)}`);
    await userEvent.click(screen.getByRole("button", { name: "Confirmer" }));

    expect(
      await screen.findByText("Le mot de passe ne doit pas dépasser 128 caractères.")
    ).toBeInTheDocument();
    expect(serveur.appels.filter((a) => a.methode === "PATCH")).toHaveLength(0);
  });

  itIntegration("un nouveau mot de passe sans le mot de passe actuel est refusé", async () => {
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    await ouvrirLeMotDePasse();
    await userEvent.type(screen.getByLabelText("Nouveau mot de passe"), MDP_SOLIDE);
    await userEvent.click(screen.getByRole("button", { name: "Confirmer" }));

    expect(
      await screen.findByText("Saisis ton mot de passe actuel.")
    ).toBeInTheDocument();
    expect(serveur.appels.filter((a) => a.methode === "PATCH")).toHaveLength(0);
  });

  itIntegration("le changement part sur sa propre route, avec les noms de champs du serveur", async () => {
    serveur.patch("/api/auth/me/password", null, 204);
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    await ouvrirLeMotDePasse();
    await userEvent.type(screen.getByLabelText("Mot de passe actuel"), "AncienMdp1!");
    await userEvent.type(screen.getByLabelText("Nouveau mot de passe"), MDP_SOLIDE);
    await confirmerLesModifications();

    expect(await screen.findByText("Profil mis à jour.")).toBeInTheDocument();
    expect(serveur.appelsVers("/api/auth/me/password")).toHaveLength(1);
    expect(serveur.appelsVers("/api/auth/me/password")[0].corps).toEqual({
      old_password: "AncienMdp1!",
      new_password: MDP_SOLIDE,
    });
    // L'identité n'a pas changé : aucun PATCH du profil.
    expect(
      serveur.appels.filter((a) => a.methode === "PATCH" && !a.url.includes("password"))
    ).toHaveLength(0);
    // Les champs sont refermés après l'enregistrement.
    expect(screen.queryByLabelText("Mot de passe actuel")).toBeNull();
  });

  itIntegration("un mot de passe actuel incorrect (400) porte son message dédié", async () => {
    serveur.echoue("PATCH", "/api/auth/me/password", 400, "Ancien mot de passe invalide.");
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    await ouvrirLeMotDePasse();
    await userEvent.type(screen.getByLabelText("Mot de passe actuel"), "MauvaisMdp1!");
    await userEvent.type(screen.getByLabelText("Nouveau mot de passe"), MDP_SOLIDE);
    await confirmerLesModifications();

    expect(
      await screen.findByText("Le mot de passe actuel est incorrect.")
    ).toBeInTheDocument();
  });

  itIntegration("trop d'essais au changement de mot de passe (429) : dit sous le mot de passe actuel", async () => {
    serveur.echoue("PATCH", "/api/auth/me/password", 429, "Trop de tentatives sur le mot de passe actuel. Réessaie dans quelques minutes, ou utilise « Mot de passe oublié ».");
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    await ouvrirLeMotDePasse();
    await userEvent.type(screen.getByLabelText("Mot de passe actuel"), "MauvaisMdp1!");
    await userEvent.type(screen.getByLabelText("Nouveau mot de passe"), MDP_SOLIDE);
    await confirmerLesModifications();

    await waitFor(() => {
      expect(screen.getByLabelText("Mot de passe actuel")).toHaveAccessibleDescription("Trop de tentatives sur le mot de passe actuel. Réessaie dans quelques minutes, ou utilise « Mot de passe oublié ».");
    });
    expect(screen.getByRole("link", { name: "Mot de passe oublié ?" })).toBeInTheDocument();
  });

  itIntegration("« Ne pas changer le mot de passe » vide les saisies et replie la section", async () => {
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    await ouvrirLeMotDePasse();
    await userEvent.type(screen.getByLabelText("Nouveau mot de passe"), MDP_SOLIDE);
    await userEvent.click(
      screen.getByRole("button", { name: "Ne pas changer le mot de passe" })
    );

    expect(screen.queryByLabelText("Nouveau mot de passe")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Changer mon mot de passe" }));
    expect(screen.getByLabelText("Nouveau mot de passe")).toHaveValue("");
  });

  /* Le profil part d'abord, le mot de passe ensuite : un mot de passe refusé laisse le profil
     enregistré, et l'écran le dit au lieu d'annoncer un échec complet. */
  itIntegration("un mot de passe refusé laisse le profil enregistré, et le dit", async () => {
    serveur.patch("/api/auth/me", { ...PROFIL_ADMIN, name: "Camille Rousseau-Martin" });
    serveur.echoue("PATCH", "/api/auth/me/password", 400, "Ancien mot de passe invalide.");
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    await ouvrirLeMotDePasse();
    await userEvent.clear(screen.getByLabelText("Nom"));
    await userEvent.type(screen.getByLabelText("Nom"), "Camille Rousseau-Martin");
    await userEvent.type(screen.getByLabelText("Mot de passe actuel"), "MauvaisMdp1!");
    await userEvent.type(screen.getByLabelText("Nouveau mot de passe"), MDP_SOLIDE);
    await confirmerLesModifications();

    expect(
      await screen.findByText("Ton profil est enregistré : seul le mot de passe n'a pas été changé.")
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Mot de passe actuel")).toHaveAccessibleDescription(
      "Le mot de passe actuel est incorrect."
    );
    expect(screen.queryByText("Profil mis à jour.")).toBeNull();
  });

  // Une panne au changement du mot de passe n'est pas un mot de passe incorrect : elle le dit.
  itIntegration("une panne au changement du mot de passe porte son propre message", async () => {
    serveur.echoue("PATCH", "/api/auth/me/password", 500, "Panne.");
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    await ouvrirLeMotDePasse();
    await userEvent.type(screen.getByLabelText("Mot de passe actuel"), "AncienMdp1!");
    await userEvent.type(screen.getByLabelText("Nouveau mot de passe"), MDP_SOLIDE);
    await confirmerLesModifications();

    expect(await screen.findByText("Impossible de changer ton mot de passe.")).toBeInTheDocument();
    expect(screen.getByLabelText("Mot de passe actuel")).not.toBeInvalid();
  });

  itIntegration("« Annuler » dans la confirmation n'envoie rien et garde la saisie", async () => {
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    await userEvent.click(screen.getByRole("button", { name: "Modifier mon profil" }));
    await userEvent.clear(screen.getByLabelText("Nom"));
    await userEvent.type(screen.getByLabelText("Nom"), "Camille Rousseau-Martin");
    await userEvent.click(screen.getByRole("button", { name: "Confirmer" }));
    await screen.findByRole("heading", { name: TITRE_CONFIRMATION });
    await userEvent.click(
      within(fenetreIntitulee(TITRE_CONFIRMATION)).getByRole("button", { name: "Annuler" })
    );

    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: TITRE_CONFIRMATION })).toBeNull();
    });
    expect(screen.getByLabelText("Nom")).toHaveValue("Camille Rousseau-Martin");
    expect(serveur.appels.filter((a) => a.methode === "PATCH")).toHaveLength(0);
  });

  itIntegration("l'identité et le mot de passe peuvent partir dans le même enregistrement", async () => {
    serveur.patch("/api/auth/me", { ...PROFIL_ADMIN, name: "Camille Rousseau-Martin" });
    serveur.patch("/api/auth/me/password", null, 204);
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    await ouvrirLeMotDePasse();
    const champNom = screen.getByLabelText("Nom");
    await userEvent.clear(champNom);
    await userEvent.type(champNom, "Camille Rousseau-Martin");
    await userEvent.type(screen.getByLabelText("Mot de passe actuel"), "AncienMdp1!");
    await userEvent.type(screen.getByLabelText("Nouveau mot de passe"), MDP_SOLIDE);
    await confirmerLesModifications();

    expect(await screen.findByText("Profil mis à jour.")).toBeInTheDocument();
    expect(
      serveur.appels.filter((a) => a.methode === "PATCH" && !a.url.includes("password"))
    ).toHaveLength(1);
    expect(serveur.appelsVers("/api/auth/me/password")).toHaveLength(1);
  });
});

describe("profil : fenêtre de confirmation", () => {
  async function ouvrirLaConfirmation() {
    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    await userEvent.click(screen.getByRole("button", { name: "Modifier mon profil" }));
    await userEvent.clear(screen.getByLabelText("Nom"));
    await userEvent.type(screen.getByLabelText("Nom"), "Camille Rousseau-Martin");
    await userEvent.click(screen.getByRole("button", { name: "Confirmer" }));
    await screen.findByRole("heading", { name: TITRE_CONFIRMATION });
    return fenetreIntitulee(TITRE_CONFIRMATION);
  }

  itIntegration("se referme à la touche Échap, sans rien envoyer", async () => {
    monterApplication({ url: URL_PROFIL });
    await ouvrirLaConfirmation();

    await userEvent.keyboard("{Escape}");

    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: TITRE_CONFIRMATION })).toBeNull();
    });
    expect(screen.getByLabelText("Nom")).toHaveValue("Camille Rousseau-Martin");
    expect(serveur.appels.filter((a) => a.methode === "PATCH")).toHaveLength(0);
  });

  /* Pendant l'enregistrement, la fenêtre ne se referme pas : la refermer laisserait croire que
     rien n'est parti, alors que la réponse du serveur est attendue. */
  itIntegration("reste ouverte tant que l'enregistrement est en cours", async () => {
    const { promesse, livrer } = reponseRetenue<Admin>();
    serveur.quand("PATCH", "/api/auth/me", async () => ({ statut: 200, corps: await promesse }));
    monterApplication({ url: URL_PROFIL });
    const modale = await ouvrirLaConfirmation();

    await userEvent.click(within(modale).getByRole("button", { name: "Confirmer" }));
    await waitFor(() => {
      expect(serveur.appels.filter((a) => a.methode === "PATCH")).toHaveLength(1);
    });
    // Ni Échap ni « Annuler » ne la referment, et un second envoi est impossible.
    await userEvent.keyboard("{Escape}");
    expect(screen.getByRole("heading", { name: TITRE_CONFIRMATION })).toBeInTheDocument();
    expect(within(modale).getByRole("button", { name: "Annuler" })).toBeDisabled();
    expect(within(modale).getByRole("button", { name: "Confirmer" })).toBeDisabled();
    expect(serveur.appels.filter((a) => a.methode === "PATCH")).toHaveLength(1);

    livrer({ ...PROFIL_ADMIN, name: "Camille Rousseau-Martin" });
    expect(await screen.findByText("Profil mis à jour.")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: TITRE_CONFIRMATION })).toBeNull();
    });
    // L'édition est quittée : la fiche est revenue en lecture.
    expect(screen.getByRole("button", { name: "Modifier mon profil" })).toBeInTheDocument();
  });
});

describe("profil : session expirée pendant l'enregistrement", () => {
  itIntegration("un 401 sur le profil ramène à la connexion, sans message d'échec par-dessus", async () => {
    serveur.echoue("PATCH", "/api/auth/me", 401, "Jeton invalide ou expiré.");
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    await userEvent.click(screen.getByRole("button", { name: "Modifier mon profil" }));
    await userEvent.clear(screen.getByLabelText("Nom"));
    await userEvent.type(screen.getByLabelText("Nom"), "Camille Rousseau-Martin");
    await confirmerLesModifications();

    expect(await screen.findByRole("heading", { name: "Connexion" })).toBeInTheDocument();
    expect(localStorage.getItem(CLE_JETON)).toBeNull();
    expect(screen.queryByText("Impossible de mettre à jour ton profil.")).toBeNull();
  });

  itIntegration("un 401 sur le mot de passe ramène à la connexion, sans message d'échec par-dessus", async () => {
    serveur.echoue("PATCH", "/api/auth/me/password", 401, "Jeton invalide ou expiré.");
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    await ouvrirLeMotDePasse();
    await userEvent.type(screen.getByLabelText("Mot de passe actuel"), "AncienMdp1!");
    await userEvent.type(screen.getByLabelText("Nouveau mot de passe"), MDP_SOLIDE);
    await confirmerLesModifications();

    expect(await screen.findByRole("heading", { name: "Connexion" })).toBeInTheDocument();
    expect(screen.queryByText("Impossible de changer ton mot de passe.")).toBeNull();
    expect(screen.queryByText("Le mot de passe actuel est incorrect.")).toBeNull();
  });
});

describe("profil : bandeau d'identité", () => {
  // Les initiales du bandeau suivent la règle partagée avec l'avatar de la barre de navigation.
  itIntegration("porte les initiales du compte, les mêmes que l'avatar de la barre", async () => {
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    expect(document.querySelector(".profile__avatar")).toHaveTextContent("CR");
    expect(avatarDuCompte()).toHaveTextContent("CR");
  });

  itIntegration("« Annuler » referme aussi les champs de mot de passe et efface les erreurs", async () => {
    monterApplication({ url: URL_PROFIL });

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    await ouvrirLeMotDePasse();
    await userEvent.type(screen.getByLabelText("Nouveau mot de passe"), "faible");
    await userEvent.click(screen.getByRole("button", { name: "Confirmer" }));
    await screen.findByText("Saisis ton mot de passe actuel.");

    await userEvent.click(screen.getByRole("button", { name: "Annuler" }));

    expect(screen.getByRole("button", { name: "Modifier mon profil" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Modifier mon profil" }));
    // Rouverte, l'édition repart de zéro : champs de mot de passe repliés, plus aucune erreur.
    expect(screen.queryByLabelText("Nouveau mot de passe")).toBeNull();
    expect(screen.queryByText("Saisis ton mot de passe actuel.")).toBeNull();
  });
});
