import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect } from "vitest";
import {
  fenetreIntitulee,
  frise,
  itIntegration,
  monterApplication,
  reinitialiserNavigateur,
  revenir,
} from "./banc";
import { creerServeur, type ServeurFactice } from "./serveurFactice";
import {
  ID_ALIMENT,
  ID_AUTRE_ALIMENT,
  ID_AUTRE_RECETTE,
  ID_RECETTE,
  reponseRetenue,
  tiretsCadratinsDePonctuation,
  unAliment,
  uneFicheDAliment,
  uneFicheDeRecette,
  unePageDAliments,
  unePageDeRecettes,
} from "./gabarits";
import type { RecipeDetail } from "../../src/types/RecipeType";

/* Tests d'INTÉGRATION de l'ajout et de la modification d'une recette (src/views/recettes/
 * NouvelleRecette.tsx, ModifierRecette.tsx) et de leur formulaire commun
 * (components/recipes/FormulaireRecette.tsx) :
 *   • l'ajout ouvert par le bouton de la barre, la recette entière envoyée telle qu'elle est
 *     saisie, un ingrédient choisi parmi les aliments, un autre créé sans quitter le formulaire ;
 *   • les erreurs dites sous leurs champs, sans appel au serveur ; un refus, une panne, la
 *     session expirée ;
 *   • rien d'annoncé avant la réponse ; la recette créée ouvre sa fiche À LA PLACE du formulaire ;
 *   • « Annuler » et l'enregistrement d'une modification reviennent d'un pas ;
 *   • la modification : le chargement, « introuvable », la recette entière renvoyée.
 *
 * Chemins que ces tests ne peuvent pas parcourir :
 *   • les gardes du jeton (« token && » de NouvelleRecette, « !token » de ModifierRecette).
 *     UserProvider rend l'écran de connexion à la place de TOUTE l'application dès que le jeton
 *     manque ;
 *   • « id ? … : undefined » de ModifierRecette : la route /recettes/:id/modifier a toujours un id.
 */

const URL_NOUVELLE = "/recettes/nouvelle";
const URL_FICHE = `/recettes/${ID_RECETTE}`;
const URL_MODIFIER = `${URL_FICHE}/modifier`;
const LISTE = /\/api\/recipes(\?|$)/;
const CREATION = /\/api\/recipes$/;
const FICHE = `/api/recipes/${ID_RECETTE}`;
const RECHERCHE_D_ALIMENTS = /\/api\/foods\?/;
const CREATION_D_ALIMENT = /\/api\/foods$/;
const TITRE = "Dahl de lentilles corail, au lait de coco";
const VELOUTE = "Velouté de potimarron, tartine chèvre-miel";
const NOUVEAU_TITRE = "Dahl de lentilles corail, au citron vert";

let serveur: ServeurFactice;

function appels(methode: string, chemin: string | RegExp) {
  return serveur.appels.filter(
    (appel) =>
      appel.methode === methode &&
      (typeof chemin === "string" ? appel.url.includes(chemin) : chemin.test(appel.url))
  );
}

function ecritures() {
  return serveur.appels.filter((appel) => appel.methode !== "GET");
}

function champ(libelle: string): HTMLElement {
  return screen.getByLabelText(libelle);
}

// Une ligne d'ingrédient ou une étape, nommée par son aliment ou par son rang.
function ligne(nom: string): HTMLElement {
  return screen.getByRole("group", { name: nom });
}

async function choisirOption(liste: HTMLElement, option: string) {
  await userEvent.click(liste);
  await userEvent.click(await screen.findByRole("option", { name: option }));
}

async function enregistrer() {
  await userEvent.click(screen.getByRole("button", { name: "Enregistrer la recette" }));
}

async function ouvrirLaFenetre(titre: string): Promise<HTMLElement> {
  await screen.findByRole("heading", { name: titre });
  return fenetreIntitulee(titre);
}

async function attendreLaFermeture(titre: string) {
  await waitFor(() => {
    expect(screen.queryByRole("heading", { name: titre })).toBeNull();
  });
}

// L'ajout, ouvert depuis la liste par le bouton de la barre de navigation.
async function ouvrirLAjoutParLaBarre() {
  serveur.get(LISTE, unePageDeRecettes());
  monterApplication({ url: "/recettes" });
  await screen.findByRole("heading", { name: "Mes recettes", level: 1 });
  await userEvent.click(screen.getByRole("button", { name: "Ajouter une recette" }));
  await screen.findByRole("heading", { name: "Ajouter une recette", level: 1 });
}

async function ouvrirLAjoutDirectement() {
  monterApplication({ url: URL_NOUVELLE });
  await screen.findByRole("heading", { name: "Ajouter une recette", level: 1 });
}

// La modification, ouverte depuis la fiche par son bouton « Modifier ».
async function ouvrirLaModificationDepuisLaFiche() {
  serveur.get(FICHE, uneFicheDeRecette());
  monterApplication({ url: URL_FICHE });
  await screen.findByRole("heading", { name: TITRE, level: 1 });
  await userEvent.click(screen.getByRole("button", { name: "Modifier" }));
  await screen.findByRole("heading", { name: "Modifier la recette", level: 1 });
}

beforeEach(() => {
  serveur = creerServeur();
});

afterEach(() => {
  reinitialiserNavigateur();
});

describe("ajout d'une recette", () => {
  itIntegration("le bouton « Ajouter une recette » de la barre ouvre un formulaire vide", async () => {
    await ouvrirLAjoutParLaBarre();

    expect(window.location.pathname).toBe(URL_NOUVELLE);
    expect(champ("Titre")).toHaveValue("");
    // Un plat pour quatre : le cas le plus courant.
    expect(screen.getByRole("combobox", { name: "Type de plat" })).toHaveTextContent("Plat");
    expect(champ("Portions")).toHaveValue(4);
    expect(screen.getByText("Aucun ingrédient pour l'instant.")).toBeInTheDocument();
    expect(screen.getByText("Aucune étape pour l'instant.")).toBeInTheDocument();
    // La barre fait repartir le chemin : derrière l'ajout, la liste, son parent logique.
    expect((await frise()).textContent).toBe("Recettes");

    // La durée au congélateur ne se propose qu'à une recette congelable.
    expect(screen.queryByLabelText("Au congélateur (jours)")).toBeNull();
    await userEvent.click(screen.getByRole("checkbox", { name: "Congelable" }));
    expect(champ("Au congélateur (jours)")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("checkbox", { name: "Congelable" }));
    expect(screen.queryByLabelText("Au congélateur (jours)")).toBeNull();
    expect(tiretsCadratinsDePonctuation(document.body)).toEqual([]);
  });

  /* ⚠ RIEN N'EST ANNONCÉ AVANT LA RÉPONSE DU SERVEUR. La recette créée ouvre ensuite sa fiche À LA
     PLACE du formulaire : « Retour » ramène alors à la liste, jamais à un formulaire vide. */
  itIntegration("envoie la recette entière, l'annonce après la réponse et ouvre sa fiche", async () => {
    const reponse = reponseRetenue<RecipeDetail>();
    serveur.quand("POST", CREATION, async () => ({ statut: 201, corps: await reponse.promesse }));
    serveur.get(RECHERCHE_D_ALIMENTS, unePageDAliments([unAliment({ name: "Potimarron, cru" })]));
    serveur.post(
      CREATION_D_ALIMENT,
      uneFicheDAliment({
        id: ID_AUTRE_ALIMENT,
        name: "Chèvre frais maison",
        source: "personal",
        source_code: null,
        source_version: null,
      }),
      201
    );
    const creee = uneFicheDeRecette({ id: ID_AUTRE_RECETTE, title: VELOUTE, dish_type: "starter" });
    serveur.get(`/api/recipes/${ID_AUTRE_RECETTE}`, creee);
    await ouvrirLAjoutParLaBarre();

    // La recette.
    await userEvent.type(champ("Titre"), `  ${VELOUTE} `);
    await userEvent.type(champ("Description (facultative)"), "Doux et réconfortant.");
    await choisirOption(screen.getByRole("combobox", { name: "Type de plat" }), "Entrée");
    await userEvent.clear(champ("Portions"));
    await userEvent.type(champ("Portions"), "6");

    // Un ingrédient choisi parmi les aliments, cherché sans ses accents.
    await userEvent.click(screen.getByRole("button", { name: "Ajouter un ingrédient" }));
    let fenetre = await ouvrirLaFenetre("Ajouter un ingrédient");
    expect(within(fenetre).getByText("Tape le nom d'un aliment, même sans ses accents.")).toBeInTheDocument();
    await userEvent.type(within(fenetre).getByLabelText("Rechercher un aliment"), "potimarron");
    await userEvent.click(await within(fenetre).findByRole("button", { name: "Potimarron, cru" }));
    await attendreLaFermeture("Ajouter un ingrédient");
    const recherches = appels("GET", RECHERCHE_D_ALIMENTS);
    expect(
      Object.fromEntries(new URLSearchParams(recherches[recherches.length - 1].url.split("?")[1]))
    ).toEqual({ search: "potimarron", limit: "20" });
    await userEvent.type(within(ligne("Potimarron, cru")).getByLabelText("Quantité"), "800");

    // Un aliment absent, créé sans quitter le formulaire : il devient aussitôt l'ingrédient.
    await userEvent.click(screen.getByRole("button", { name: "Ajouter un ingrédient" }));
    fenetre = await ouvrirLaFenetre("Ajouter un ingrédient");
    await userEvent.click(within(fenetre).getByRole("button", { name: "Créer un aliment" }));
    fenetre = await ouvrirLaFenetre("Ajouter un aliment");
    // La fenêtre du choix se referme d'abord : la frappe attend qu'elle ait rendu le focus.
    await attendreLaFermeture("Ajouter un ingrédient");
    await userEvent.type(within(fenetre).getByLabelText("Nom"), "Chèvre frais maison");
    await userEvent.click(within(fenetre).getByRole("button", { name: "Créer" }));
    expect(await screen.findByText("Aliment créé.")).toBeInTheDocument();
    await attendreLaFermeture("Ajouter un aliment");
    expect(appels("POST", CREATION_D_ALIMENT)[0].corps).toMatchObject({ name: "Chèvre frais maison" });
    const chevre = ligne("Chèvre frais maison");
    // Chaque ligne a ses propres champs : le libellé de la deuxième désigne bien le sien.
    await userEvent.click(within(chevre).getByText("Quantité"));
    expect(within(chevre).getByLabelText("Quantité")).toHaveFocus();
    await userEvent.type(within(chevre).getByLabelText("Quantité"), "120");
    await userEvent.type(within(chevre).getByLabelText("Précision (facultative)"), "émietté");

    // Une étape, avec son minuteur.
    await userEvent.click(screen.getByRole("button", { name: "Ajouter une étape" }));
    const etape = ligne("Étape 1");
    await userEvent.type(within(etape).getByLabelText("Ce qu'il faut faire"), "  Cuire le potimarron. ");
    await userEvent.type(within(etape).getByLabelText("Minuteur en minutes (facultatif)"), "25");

    // Les temps, la conservation et une étiquette.
    await userEvent.type(champ("Préparation (min)"), "20");
    await userEvent.type(champ("Cuisson (min)"), "30");
    await userEvent.type(champ("Dont temps actif (min)"), "25");
    await userEvent.type(champ("Au frigo (jours)"), "3");
    await userEvent.click(screen.getByRole("checkbox", { name: "Congelable" }));
    await userEvent.type(champ("Au congélateur (jours)"), "60");
    await userEvent.type(champ("Nouvelle étiquette"), "Batch");
    await userEvent.click(screen.getByRole("button", { name: "Ajouter l'étiquette" }));
    expect(
      within(screen.getByRole("list", { name: "Étiquettes de la recette" })).getByText("Batch")
    ).toBeInTheDocument();

    await enregistrer();

    await waitFor(() => {
      expect(appels("POST", CREATION)).toHaveLength(1);
    });
    // Le titre et l'étape sans espaces de bord, les champs vides en null, les listes dans l'ordre.
    expect(appels("POST", CREATION)[0].corps).toEqual({
      title: VELOUTE,
      description: "Doux et réconfortant.",
      dish_type: "starter",
      servings: 6,
      prep_minutes: 20,
      cook_minutes: 30,
      rest_minutes: null,
      active_minutes: 25,
      fridge_days: 3,
      freezable: true,
      freezer_days: 60,
      tags: ["Batch"],
      ingredients: [
        { id_food: ID_ALIMENT, quantity: 800, unit: "g", size: null, note: null },
        { id_food: ID_AUTRE_ALIMENT, quantity: 120, unit: "g", size: null, note: "émietté" },
      ],
      steps: [{ text: "Cuire le potimarron.", timer_minutes: 25 }],
    });
    expect(screen.queryByText("Recette enregistrée.")).toBeNull();
    expect(champ("Titre")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Annuler" })).toBeDisabled();

    reponse.livrer(creee);

    expect(await screen.findByText("Recette enregistrée.")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: VELOUTE, level: 1 })).toBeInTheDocument();
    expect(window.location.pathname).toBe(`/recettes/${ID_AUTRE_RECETTE}`);
    expect((await frise()).textContent).toBe("Recettes");
    await revenir();
    expect(await screen.findByRole("heading", { name: "Mes recettes", level: 1 })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/recettes");
  });

  itIntegration("dit chaque erreur sous son champ, sans appel au serveur", async () => {
    await ouvrirLAjoutDirectement();

    await enregistrer();
    expect(screen.getByText("Saisis un titre.")).toBeInTheDocument();
    expect(champ("Titre")).toHaveAttribute("aria-invalid", "true");
    // Le formulaire est long : le bouton rappelle qu'une erreur est plus haut.
    expect(screen.getByText("Des champs sont à corriger, plus haut.")).toHaveAttribute("role", "alert");

    fireEvent.change(champ("Titre"), { target: { value: "a".repeat(256) } });
    await userEvent.clear(champ("Portions"));
    await userEvent.type(champ("Préparation (min)"), "10");
    await userEvent.type(champ("Dont temps actif (min)"), "30");
    await userEvent.click(screen.getByRole("button", { name: "Ajouter une étape" }));
    await enregistrer();

    expect(screen.getByText("255 caractères au plus.")).toBeInTheDocument();
    expect(screen.getByText("Saisis un nombre de portions.")).toBeInTheDocument();
    expect(champ("Portions")).toHaveAttribute("aria-invalid", "true");
    expect(
      screen.getByText("Le temps actif ne peut pas dépasser la préparation et la cuisson réunies.")
    ).toBeInTheDocument();
    expect(champ("Dont temps actif (min)")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Décris l'étape.")).toBeInTheDocument();
    expect(ecritures()).toHaveLength(0);

    // Toute modification efface les erreurs ; elles se rediront au prochain envoi.
    await userEvent.type(champ("Description (facultative)"), "Pour l'hiver.");
    expect(screen.queryByText("Décris l'étape.")).toBeNull();
    expect(screen.queryByText("Des champs sont à corriger, plus haut.")).toBeNull();
    expect(ecritures()).toHaveLength(0);
  });

  itIntegration("un refus du serveur (400) reprend son motif ; une panne, le message de repli", async () => {
    await ouvrirLAjoutDirectement();
    await userEvent.type(champ("Titre"), "Houmous");

    serveur.echoue("POST", CREATION, 400, "Le titre de la recette est trop long.");
    await enregistrer();
    expect(await screen.findByText("Le titre de la recette est trop long.")).toBeInTheDocument();
    // Un refus garde le formulaire, et la saisie avec lui.
    expect(champ("Titre")).toHaveValue("Houmous");
    expect(champ("Titre")).toBeEnabled();
    expect(window.location.pathname).toBe(URL_NOUVELLE);

    serveur.echoue("POST", CREATION, 500, "Erreur interne du serveur.");
    await enregistrer();
    expect(await screen.findByText("Erreur lors de l'enregistrement de la recette.")).toBeInTheDocument();
    expect(screen.queryByText("Erreur interne du serveur.")).toBeNull();
    expect(screen.queryByText("Recette enregistrée.")).toBeNull();
  });

  itIntegration("une session expirée (401) ramène à la connexion, sans message d'échec", async () => {
    await ouvrirLAjoutDirectement();
    await userEvent.type(champ("Titre"), "Houmous");
    serveur.echoue("POST", CREATION, 401, "Jeton invalide ou expiré.");

    await enregistrer();

    expect(await screen.findByText("Ta session a expiré, reconnecte-toi.")).toBeInTheDocument();
    expect(screen.queryByText("Erreur lors de l'enregistrement de la recette.")).toBeNull();
  });

  itIntegration("« Annuler » revient d'un pas, à la page d'où l'on vient, sans rien envoyer", async () => {
    await ouvrirLAjoutParLaBarre();
    await userEvent.type(champ("Titre"), "Houmous");

    await userEvent.click(screen.getByRole("button", { name: "Annuler" }));

    expect(await screen.findByRole("heading", { name: "Mes recettes", level: 1 })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/recettes");
    expect(ecritures()).toHaveLength(0);
  });
});

describe("modification d'une recette", () => {
  // Ouverte directement, la page a pour parents la liste et la fiche, que la frise nomme par son titre.
  itIntegration("affiche le chargement, puis le formulaire rempli de la recette", async () => {
    const reponse = reponseRetenue<RecipeDetail>();
    serveur.quand("GET", FICHE, async () => ({ statut: 200, corps: await reponse.promesse }));
    monterApplication({ url: URL_MODIFIER });

    expect(await screen.findByText("Chargement")).toBeInTheDocument();
    expect(screen.queryByText("Recette introuvable.")).toBeNull();
    reponse.livrer(uneFicheDeRecette());

    expect(await screen.findByRole("heading", { name: "Modifier la recette", level: 1 })).toBeInTheDocument();
    const fil = await frise();
    expect(fil.textContent).toBe(`Recettes${TITRE}`);
    // Le titre de la recette en surtitre, hors de la frise.
    expect(screen.getAllByText(TITRE).filter((element) => !fil.contains(element))).toHaveLength(1);
    expect(champ("Titre")).toHaveValue(TITRE);
    expect(screen.getByRole("combobox", { name: "Type de plat" })).toHaveTextContent("Plat");
    expect(champ("Portions")).toHaveValue(4);
    const lentille = ligne("Lentille corail, sèche");
    expect(within(lentille).getByLabelText("Quantité")).toHaveValue(200);
    expect(within(lentille).getByRole("combobox", { name: "Unité" })).toHaveTextContent("Gramme");
    expect(within(ligne("Étape 1")).getByLabelText("Ce qu'il faut faire")).toHaveValue(
      "Rincer les lentilles."
    );
    expect(champ("Préparation (min)")).toHaveValue(15);
    expect(champ("Cuisson (min)")).toHaveValue(25);
    expect(champ("Au frigo (jours)")).toHaveValue(3);
    expect(screen.getByRole("checkbox", { name: "Congelable" })).toBeChecked();
    expect(champ("Au congélateur (jours)")).toHaveValue(90);
    expect(
      within(screen.getByRole("list", { name: "Étiquettes de la recette" })).getByText("hiver")
    ).toBeInTheDocument();
  });

  itIntegration("dit qu'une recette absente est introuvable, sans formulaire", async () => {
    serveur.echoue("GET", FICHE, 404, "Recette non trouvée.");
    monterApplication({ url: URL_MODIFIER });

    expect(await screen.findByText("Recette introuvable.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Enregistrer la recette" })).toBeNull();
    expect(screen.queryByText("Erreur lors du chargement de la recette.")).toBeNull();
  });

  itIntegration("une panne se dit comme telle, et non comme une recette introuvable", async () => {
    serveur.echoue("GET", FICHE, 500, "Erreur interne du serveur.");
    monterApplication({ url: URL_MODIFIER });
    expect(await screen.findAllByText("Erreur lors du chargement de la recette.")).toHaveLength(2);
    expect(screen.queryByText("Recette introuvable.")).toBeNull();
  });

  /* Le serveur remplace les listes reçues : la recette part ENTIÈRE, ses lignes comprises, même
     quand seul le titre change. La fiche, retrouvée d'un pas en arrière, se recharge. */
  itIntegration("enregistre la recette entière, puis revient à la fiche rechargée", async () => {
    const reponse = reponseRetenue<RecipeDetail>();
    serveur.quand("PATCH", FICHE, async () => ({ statut: 200, corps: await reponse.promesse }));
    await ouvrirLaModificationDepuisLaFiche();

    await userEvent.clear(champ("Titre"));
    await userEvent.type(champ("Titre"), NOUVEAU_TITRE);
    const modifiee = uneFicheDeRecette({ title: NOUVEAU_TITRE });
    serveur.get(FICHE, modifiee);
    await enregistrer();

    await waitFor(() => {
      expect(appels("PATCH", FICHE)).toHaveLength(1);
    });
    expect(appels("PATCH", FICHE)[0].corps).toEqual({
      title: NOUVEAU_TITRE,
      description: null,
      dish_type: "main",
      servings: 4,
      prep_minutes: 15,
      cook_minutes: 25,
      rest_minutes: null,
      active_minutes: null,
      fridge_days: 3,
      freezable: true,
      freezer_days: 90,
      tags: ["hiver"],
      ingredients: [{ id_food: ID_ALIMENT, quantity: 200, unit: "g", size: null, note: null }],
      steps: [{ text: "Rincer les lentilles.", timer_minutes: null }],
    });
    expect(screen.queryByText("Recette enregistrée.")).toBeNull();
    expect(appels("GET", FICHE)).toHaveLength(2);

    reponse.livrer(modifiee);

    expect(await screen.findByText("Recette enregistrée.")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: NOUVEAU_TITRE, level: 1 })).toBeInTheDocument();
    expect(window.location.pathname).toBe(URL_FICHE);
    expect(appels("GET", FICHE)).toHaveLength(3);
  });

  itIntegration("« Annuler » revient à la fiche, sans rien enregistrer", async () => {
    await ouvrirLaModificationDepuisLaFiche();
    await userEvent.clear(champ("Titre"));
    await userEvent.type(champ("Titre"), NOUVEAU_TITRE);

    await userEvent.click(screen.getByRole("button", { name: "Annuler" }));

    expect(await screen.findByRole("heading", { name: TITRE, level: 1 })).toBeInTheDocument();
    expect(window.location.pathname).toBe(URL_FICHE);
    expect(ecritures()).toHaveLength(0);
  });
});
