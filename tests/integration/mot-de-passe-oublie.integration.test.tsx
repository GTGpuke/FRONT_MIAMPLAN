import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect } from "vitest";
import { itIntegration, monterApplication, reinitialiserNavigateur } from "./banc";
import { creerServeur, type ServeurFactice } from "./serveurFactice";
import { tiretsCadratinsDePonctuation } from "./gabarits";

/* Tests d'INTÉGRATION de l'écran « Mot de passe oublié » (src/views/login/ForgotPassword.tsx).
   MiamPlan n'envoie aucun email : l'écran dit comment obtenir un lien « choisir mon mot de passe »,
   créé sur le serveur, et n'appelle jamais l'API. Le choix du mot de passe par ce lien est éprouvé
   par choisir-mot-de-passe.integration.

   Cette route vit HORS de UserProvider (cf. App.tsx) : aucune session n'est requise, et aucun
   appel de profil n'est attendu. */

const URL_OUBLI = "/forgot-password";

let serveur: ServeurFactice;

beforeEach(() => {
  serveur = creerServeur();
});

afterEach(() => {
  reinitialiserNavigateur();
});

itIntegration("s'ouvre sans session, dit comment obtenir un lien, et n'appelle pas le serveur", async () => {
  monterApplication({ url: URL_OUBLI, session: "aucune" });

  expect(await screen.findByRole("heading", { name: "Mot de passe oublié" })).toBeInTheDocument();
  expect(
    screen.getByText(
      "MiamPlan n'envoie aucun email. Pour choisir un nouveau mot de passe, demande un lien à qui gère le serveur de MiamPlan : il le crée par la commande « lien-mot-de-passe »."
    )
  ).toBeInTheDocument();
  expect(screen.getByText("Ce lien est valable 72 heures et ne sert qu'une fois.")).toBeInTheDocument();
  // Plus aucun formulaire : ni adresse à saisir, ni code à demander.
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(serveur.appels).toHaveLength(0);
});

itIntegration("se rejoint depuis l'écran de connexion par « Mot de passe oublié ? »", async () => {
  monterApplication({ url: "/", session: "aucune" });

  await userEvent.click(await screen.findByRole("link", { name: "Mot de passe oublié ?" }));

  expect(await screen.findByRole("heading", { name: "Mot de passe oublié" })).toBeInTheDocument();
});

itIntegration("« Retour à la connexion » ramène à l'écran de connexion", async () => {
  monterApplication({ url: URL_OUBLI, session: "aucune" });

  await userEvent.click(await screen.findByRole("link", { name: /Retour à la connexion/ }));

  expect(await screen.findByRole("heading", { name: "Connexion" })).toBeInTheDocument();
});

itIntegration("n'écrit aucun tiret cadratin de ponctuation dans ses textes", async () => {
  const { container } = monterApplication({ url: URL_OUBLI, session: "aucune" });

  await screen.findByRole("heading", { name: "Mot de passe oublié" });
  expect(tiretsCadratinsDePonctuation(container)).toEqual([]);
});
