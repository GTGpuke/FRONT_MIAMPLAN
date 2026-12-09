import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect } from "vitest";
import { itIntegration, monterApplication, reinitialiserNavigateur } from "./banc";
import { creerServeur, type ServeurFactice } from "./serveurFactice";
import { reponseRetenue } from "./gabarits";

/* Tests d'INTÉGRATION des pages ouvertes par un lien « choisir mon mot de passe », que crée la
   commande du serveur (src/views/login/ChoisirMotDePasse.tsx) : « Bienvenue » pour le premier
   mot de passe d'un compte (/welcome), « Nouveau mot de passe » pour un mot de passe oublié
   (/reset-password). Routes PUBLIQUES, hors UserProvider : aucun appel de profil. */

const VERIFICATION_LIEN = /\/api\/auth\/forgot-password\/check$/;
const REINITIALISATION = /\/api\/auth\/forgot-password\/reset$/;
const ADRESSE = "camille.rousseau@exemple.invalid";
const MOT_DE_PASSE_SOLIDE = "NouveauMdp1!";

let serveur: ServeurFactice;

beforeEach(() => {
  serveur = creerServeur();
});

afterEach(() => {
  reinitialiserNavigateur();
});

function lienValable() {
  serveur.post(VERIFICATION_LIEN, { valid: true, email: ADRESSE });
  serveur.post(REINITIALISATION, { message: "Mot de passe réinitialisé." });
}

async function choisir(libelle: string, bouton: string, motDePasse = MOT_DE_PASSE_SOLIDE) {
  await userEvent.type(await screen.findByLabelText(libelle), motDePasse);
  await userEvent.type(screen.getByLabelText("Confirme le mot de passe"), motDePasse);
  await userEvent.click(screen.getByRole("button", { name: bouton }));
}

describe("« Bienvenue » : le lien de création d'un compte", () => {
  itIntegration("accueille le nouveau compte, puis le mène à la connexion, adresse saisie", async () => {
    lienValable();
    monterApplication({ url: "/welcome?token=jeton-du-lien", session: "aucune" });

    expect(await screen.findByText(ADRESSE)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Bienvenue" })).toBeInTheDocument();

    await choisir("Mot de passe", "Créer mon mot de passe");

    expect(
      await screen.findByText(
        "Ton mot de passe est enregistré : ton compte est prêt. Tu peux maintenant te connecter."
      )
    ).toBeInTheDocument();
    expect(serveur.appels.find((a) => REINITIALISATION.test(a.url))?.corps).toEqual({
      reset_token: "jeton-du-lien",
      new_password: MOT_DE_PASSE_SOLIDE,
    });

    await userEvent.click(screen.getByRole("button", { name: "Se connecter" }));
    expect(await screen.findByRole("heading", { name: "Connexion" })).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveValue(ADRESSE);
    // L'adresse est déjà saisie : le curseur attend le mot de passe, seul champ qui reste à taper.
    expect(screen.getByLabelText("Mot de passe")).toHaveFocus();
  });

  /* Au-delà de 128 caractères, le serveur refuse l'envoi (400) : la page le dit sous le champ
     avant d'envoyer, au lieu d'annoncer un lien mort. */
  itIntegration("refuse un mot de passe de plus de 128 caractères, sans appel au serveur", async () => {
    const MOT_DE_PASSE_TROP_LONG = `Aa1!${"x".repeat(125)}`;
    lienValable();
    monterApplication({ url: "/welcome?token=jeton-du-lien", session: "aucune" });

    await userEvent.click(await screen.findByLabelText("Mot de passe"));
    await userEvent.paste(MOT_DE_PASSE_TROP_LONG);
    await userEvent.click(screen.getByLabelText("Confirme le mot de passe"));
    await userEvent.paste(MOT_DE_PASSE_TROP_LONG);
    await userEvent.click(screen.getByRole("button", { name: "Créer mon mot de passe" }));

    expect(
      await screen.findByText("Le mot de passe ne doit pas dépasser 128 caractères.")
    ).toBeInTheDocument();
    expect(screen.queryByText("Ce lien n'est plus valable : il a expiré ou a déjà servi.")).toBeNull();
    expect(serveur.appels.filter((a) => REINITIALISATION.test(a.url))).toHaveLength(0);
  });
});

describe("« Nouveau mot de passe » : le lien envoyé depuis Gestion Admin", () => {
  itIntegration("vérifie le lien, montre l'attente, puis enregistre le mot de passe", async () => {
    const { promesse, livrer } = reponseRetenue<{ statut: number; corps: unknown }>();
    serveur.quand("POST", VERIFICATION_LIEN, () => promesse);
    serveur.post(REINITIALISATION, { message: "ok" });
    monterApplication({ url: "/reset-password?token=jeton-du-lien", session: "aucune" });

    // Tant que le serveur n'a pas répondu, aucun formulaire : la vérification s'affiche.
    expect(await screen.findByText("Vérification du lien…")).toBeInTheDocument();
    expect(screen.queryByLabelText("Nouveau mot de passe")).toBeNull();
    livrer({ statut: 200, corps: { valid: true, email: ADRESSE } });

    expect(await screen.findByText(ADRESSE)).toBeInTheDocument();
    await choisir("Nouveau mot de passe", "Enregistrer le mot de passe");

    expect(
      await screen.findByText(
        "Ton mot de passe a été modifié. Tu peux maintenant te connecter."
      )
    ).toBeInTheDocument();
    expect(serveur.appels.find((a) => VERIFICATION_LIEN.test(a.url))?.corps).toEqual({
      reset_token: "jeton-du-lien",
    });
  });

  itIntegration("refuse un mot de passe faible, sans appel au serveur", async () => {
    lienValable();
    monterApplication({ url: "/reset-password?token=jeton-du-lien", session: "aucune" });

    await choisir("Nouveau mot de passe", "Enregistrer le mot de passe", "faible");

    expect(
      await screen.findByText("Le mot de passe ne respecte pas tous les critères de sécurité.")
    ).toBeInTheDocument();
    expect(serveur.appels.some((a) => REINITIALISATION.test(a.url))).toBe(false);
  });
});

describe("un lien qui ne vaut plus", () => {
  itIntegration("dit d'emblée qu'un lien expiré ou déjà servi ne vaut plus, et à qui en demander un autre", async () => {
    serveur.echoue("POST", VERIFICATION_LIEN, 400, "Lien invalide.");
    monterApplication({ url: "/welcome?token=jeton-perime", session: "aucune" });

    expect(
      await screen.findByText("Ce lien n'est plus valable : il a expiré ou a déjà servi.")
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Mot de passe")).toBeNull();
    expect(
      screen.getByText("Demande un nouveau lien à qui gère le serveur de MiamPlan.")
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole("link", { name: /Retour à la connexion/ }));
    expect(await screen.findByRole("heading", { name: "Connexion" })).toBeInTheDocument();
  });

  itIntegration("dit un lien incomplet, sans rien demander au serveur", async () => {
    monterApplication({ url: "/reset-password", session: "aucune" });

    expect(
      await screen.findByText("Ce lien est incomplet : recopie-le en entier, tel qu'il t'a été transmis.")
    ).toBeInTheDocument();
    expect(serveur.appels.some((a) => VERIFICATION_LIEN.test(a.url))).toBe(false);
  });

  // Le lien a servi dans un autre onglet, ou a expiré pendant la saisie.
  itIntegration("dit le lien mort quand il ne vaut plus au moment d'enregistrer", async () => {
    serveur.post(VERIFICATION_LIEN, { valid: true, email: ADRESSE });
    serveur.echoue("POST", REINITIALISATION, 400, "Lien invalide.");
    monterApplication({ url: "/reset-password?token=jeton-du-lien", session: "aucune" });

    await choisir("Nouveau mot de passe", "Enregistrer le mot de passe");

    expect(
      await screen.findByText("Ce lien n'est plus valable : il a expiré ou a déjà servi.")
    ).toBeInTheDocument();
  });

  itIntegration("garde la saisie et le dit quand l'enregistrement tombe en panne", async () => {
    serveur.post(VERIFICATION_LIEN, { valid: true, email: ADRESSE });
    serveur.echoue("POST", REINITIALISATION, 500, "Panne.");
    monterApplication({ url: "/reset-password?token=jeton-du-lien", session: "aucune" });

    await choisir("Nouveau mot de passe", "Enregistrer le mot de passe");

    expect(
      await screen.findByText("L'enregistrement n'a pas abouti. Réessaie.")
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Nouveau mot de passe")).toHaveValue(MOT_DE_PASSE_SOLIDE);
  });
});

// Une panne n'est pas un lien mort : la page le dit, et la vérification se relance.
describe("une panne pendant la vérification", () => {
  itIntegration("ne déclare pas le lien mort, et le revérifie sur demande", async () => {
    serveur.echoue("POST", VERIFICATION_LIEN, 500, "Panne.");
    monterApplication({ url: "/welcome?token=jeton-du-lien", session: "aucune" });

    expect(
      await screen.findByText("Le lien n'a pas pu être vérifié pour le moment.")
    ).toBeInTheDocument();

    serveur.post(VERIFICATION_LIEN, { valid: true, email: ADRESSE });
    await userEvent.click(screen.getByRole("button", { name: "Réessayer" }));

    expect(await screen.findByLabelText("Mot de passe")).toBeInTheDocument();
    expect(serveur.appels.filter((a) => VERIFICATION_LIEN.test(a.url))).toHaveLength(2);
  });
});

describe("la saisie du mot de passe", () => {
  itIntegration("refuse deux saisies différentes, sous le champ de confirmation", async () => {
    lienValable();
    monterApplication({ url: "/reset-password?token=jeton-du-lien", session: "aucune" });

    await userEvent.type(await screen.findByLabelText("Nouveau mot de passe"), MOT_DE_PASSE_SOLIDE);
    await userEvent.type(screen.getByLabelText("Confirme le mot de passe"), "AutreMdp1!");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer le mot de passe" }));

    expect(
      await screen.findByText("Les deux mots de passe ne correspondent pas.")
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Confirme le mot de passe")).toHaveAttribute(
      "aria-invalid",
      "true"
    );
    expect(serveur.appels.some((a) => REINITIALISATION.test(a.url))).toBe(false);

    // Reprendre la confirmation efface son erreur.
    await userEvent.type(screen.getByLabelText("Confirme le mot de passe"), "x");
    expect(screen.queryByText("Les deux mots de passe ne correspondent pas.")).toBeNull();
  });

  itIntegration("la jauge de robustesse n'apparaît qu'à la première frappe", async () => {
    lienValable();
    monterApplication({ url: "/welcome?token=jeton-du-lien", session: "aucune" });

    const champ = await screen.findByLabelText("Mot de passe");
    expect(screen.queryByText("Niveau de sécurité")).toBeNull();

    await userEvent.type(champ, "a");
    expect(await screen.findByText("Niveau de sécurité")).toBeInTheDocument();
  });

  itIntegration("rien n'est annoncé avant la réponse du serveur", async () => {
    const { promesse, livrer } = reponseRetenue<{ message: string }>();
    serveur.post(VERIFICATION_LIEN, { valid: true, email: ADRESSE });
    serveur.quand("POST", REINITIALISATION, async () => ({ statut: 200, corps: await promesse }));
    monterApplication({ url: "/welcome?token=jeton-du-lien", session: "aucune" });

    await choisir("Mot de passe", "Créer mon mot de passe");

    await waitFor(() => {
      expect(serveur.appels.filter((a) => REINITIALISATION.test(a.url))).toHaveLength(1);
    });
    expect(screen.queryByText(/ton compte est prêt/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Se connecter" })).toBeNull();

    livrer({ message: "ok" });
    expect(await screen.findByRole("button", { name: "Se connecter" })).toBeInTheDocument();
  });

  itIntegration("« Retour à la connexion » quitte la page sans rien enregistrer", async () => {
    lienValable();
    monterApplication({ url: "/welcome?token=jeton-du-lien", session: "aucune" });

    await screen.findByLabelText("Mot de passe");
    await userEvent.click(screen.getByRole("link", { name: /Retour à la connexion/ }));

    expect(await screen.findByRole("heading", { name: "Connexion" })).toBeInTheDocument();
    // Arrivé par le lien de retour, aucune adresse n'est saisie d'avance : le curseur l'attend.
    expect(screen.getByLabelText("Email")).toHaveValue("");
    expect(screen.getByLabelText("Email")).toHaveFocus();
    expect(serveur.appels.some((a) => REINITIALISATION.test(a.url))).toBe(false);
  });
});

/* Une page quittée pendant la vérification du lien (onglet fermé, retour du navigateur) ne doit
   plus rien écrire quand la réponse arrive enfin : ni formulaire, ni erreur. La garde qui
   l'empêche ne s'observe pas d'ici : la page démontée n'affiche plus rien, et React ne prévient
   plus d'une écriture dans un composant démonté. Ces tests vérifient seulement que la réponse
   tardive ne fait rien réapparaître ni tomber. */
describe("une page quittée pendant la vérification", () => {
  itIntegration("ignore une réponse favorable arrivée après coup", async () => {
    const { promesse, livrer } = reponseRetenue<{ statut: number; corps: unknown }>();
    serveur.quand("POST", VERIFICATION_LIEN, () => promesse);
    const { unmount } = monterApplication({ url: "/welcome?token=jeton-du-lien", session: "aucune" });
    await screen.findByText("Vérification du lien…");

    unmount();
    livrer({ statut: 200, corps: { valid: true, email: ADRESSE } });
    await promesse;
    await new Promise((r) => setTimeout(r, 0));

    expect(screen.queryByLabelText("Mot de passe")).toBeNull();
  });

  itIntegration("ignore un refus arrivé après coup", async () => {
    const { promesse, livrer } = reponseRetenue<{ statut: number; corps: unknown; texte: string }>();
    serveur.quand("POST", VERIFICATION_LIEN, () => promesse);
    const { unmount } = monterApplication({ url: "/welcome?token=jeton-du-lien", session: "aucune" });
    await screen.findByText("Vérification du lien…");

    unmount();
    livrer({ statut: 400, corps: null, texte: JSON.stringify({ error: "Lien invalide." }) });
    await promesse;
    await new Promise((r) => setTimeout(r, 0));

    expect(screen.queryByText(/Ce lien n'est plus valable/)).toBeNull();
  });
});
