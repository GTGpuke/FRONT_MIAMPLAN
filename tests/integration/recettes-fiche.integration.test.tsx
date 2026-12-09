import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect } from "vitest";
import {
  fenetreIntitulee,
  frise,
  itIntegration,
  JETON_DE_TEST,
  monterApplication,
  reinitialiserNavigateur,
} from "./banc";
import { creerServeur, type ServeurFactice } from "./serveurFactice";
import {
  ID_AUTRE_ALIMENT,
  ID_RECETTE,
  reponseRetenue,
  tiretsCadratinsDePonctuation,
  uneConversion,
  uneEtape,
  uneFicheDeRecette,
  uneLigneSansPoids,
  unePageDHistorique,
  unIngredient,
} from "./gabarits";
import type { RecipeDetail } from "../../src/types/RecipeType";

/* Tests d'INTÉGRATION de la fiche d'une recette (src/views/recettes/RecetteDetail.tsx) et de ses
 * deux cartes (CarteIngredients, CartePreparation) :
 *   • le chargement avant « introuvable », une panne distincte d'une recette absente ;
 *   • l'en-tête : les pastilles, le titre en deux temps, les grands chiffres d'une portion, les
 *     macros et ce qui manque aux valeurs ;
 *   • les ingrédients, leurs quantités ajustées aux portions, la préparation ;
 *   • une ligne sans poids, dont la conversion s'ajoute depuis la fiche, rechargée ensuite ;
 *   • la modification sur sa propre page, l'historique des actions.
 *
 * Chemin que ces tests ne peuvent pas parcourir : la fiche « sans jeton » de la garde
 * « if (!recette || !token) ». UserProvider rend l'écran de connexion à la place de TOUTE
 * l'application dès que le jeton manque.
 */

const URL_FICHE = `/recettes/${ID_RECETTE}`;
const FICHE = `/api/recipes/${ID_RECETTE}`;
const CONVERSIONS = `/api/foods/${ID_AUTRE_ALIMENT}/conversions`;
const HISTORIQUE = /\/api\/history\/recipe\//;
const TITRE = "Dahl de lentilles corail, au lait de coco";

// Une recette dont un ingrédient n'a pas de poids : son énergie n'est qu'un minimum.
function uneFicheSansPoids(surcharge: Partial<RecipeDetail> = {}): RecipeDetail {
  const reference = uneFicheDeRecette();
  return uneFicheDeRecette({
    ingredients: [unIngredient(), uneLigneSansPoids()],
    nutrition: { ...reference.nutrition, missing_grams: 1 },
    ...surcharge,
  });
}

let serveur: ServeurFactice;

async function ouvrirLaFiche(recette: RecipeDetail = uneFicheDeRecette()) {
  serveur.get(FICHE, recette);
  monterApplication({ url: URL_FICHE });
  await screen.findByRole("heading", { name: recette.title, level: 1 });
}

function carte(titre: string): HTMLElement {
  return screen.getByRole("heading", { name: titre, level: 2 }).closest("section") as HTMLElement;
}

// Le chiffre d'un grand pavé de l'en-tête, lu sous son libellé.
function pave(libelle: string): string | null {
  return screen.getByText(libelle, { selector: "dt" }).nextElementSibling?.textContent ?? null;
}

function libellesDesPaves(): string[] {
  return Array.from(document.querySelectorAll(".rd-paves dt"), (terme) => terme.textContent ?? "");
}

function pastilles(): string[] {
  return within(screen.getByRole("list", { name: "Type de plat, régime et étiquettes" }))
    .getAllByRole("listitem")
    .map((pastille) => pastille.textContent ?? "");
}

function macros(): string[] {
  return within(screen.getByRole("list", { name: "Par portion" }))
    .getAllByRole("listitem")
    .map((macro) => macro.textContent ?? "");
}

// Le paragraphe des allergènes, tel qu'il se lit.
function allergenes(): string {
  return within(carte("Ingrédients")).getByText("Allergènes :").parentElement?.textContent ?? "";
}

beforeEach(() => {
  serveur = creerServeur();
});

afterEach(() => {
  reinitialiserNavigateur();
});

describe("fiche d'une recette : lecture", () => {
  itIntegration("affiche le chargement, puis la recette entière", async () => {
    const reponse = reponseRetenue<RecipeDetail>();
    serveur.quand("GET", FICHE, async () => ({ statut: 200, corps: await reponse.promesse }));
    monterApplication({ url: URL_FICHE });

    expect(await screen.findByText("Chargement")).toBeInTheDocument();
    expect(screen.queryByText("Recette introuvable.")).toBeNull();
    reponse.livrer(uneFicheDeRecette());

    const titre = await screen.findByRole("heading", { name: TITRE, level: 1 });
    // Ce qui suit la virgule passe en italique.
    expect(within(titre).getByText("au lait de coco").tagName).toBe("EM");
    expect(pastilles()).toEqual(["Plat", "Végane", "hiver"]);
    expect(libellesDesPaves()).toEqual([
      "kcal par portion",
      "préparation et cuisson",
      "au frigo",
      "au congélateur",
    ]);
    expect(pave("kcal par portion")).toBe("540");
    expect(pave("préparation et cuisson")).toBe("40 min");
    expect(pave("au frigo")).toBe("3 j");
    expect(pave("au congélateur")).toBe("3 mois");
    expect(macros()).toEqual(["27 g protéines", "68 g glucides", "14 g lipides", "11 g fibres"]);
    // Tout est compté : aucun avertissement.
    expect(screen.queryByText(/sans poids connu|Valeurs inconnues/)).toBeNull();

    const ingredients = carte("Ingrédients");
    expect(within(ingredients).getByText("4 portions")).toBeInTheDocument();
    expect(within(ingredients).getByText("Lentille corail, sèche")).toBeInTheDocument();
    expect(within(ingredients).getByText("200 g")).toBeInTheDocument();
    expect(allergenes()).toBe("Allergènes : aucun.");
    expect(within(carte("Préparation")).getByText("Rincer les lentilles.")).toBeInTheDocument();
    expect(serveur.appelsVers(FICHE)[0].entetes.authorization).toBe(`Bearer ${JETON_DE_TEST}`);
    expect(tiretsCadratinsDePonctuation(document.body)).toEqual([]);
  });

  /* Une recette dont un ingrédient n'a pas de poids, et dont un aliment ne connaît pas ses fibres :
     l'énergie est un minimum, et la fiche dit ce qui n'est pas compté. */
  itIntegration("dit ce qui manque aux valeurs, et marque l'énergie comme un minimum", async () => {
    const reference = uneFicheDeRecette();
    await ouvrirLaFiche(
      uneFicheSansPoids({
        title: "Houmous",
        description: "À servir frais, avec des crudités.",
        dish_type: "starter",
        prep_minutes: 15,
        cook_minutes: null,
        active_minutes: 10,
        rest_minutes: 120,
        fridge_days: null,
        freezer_days: null,
        tags: [],
        steps: [uneEtape({ timer_minutes: 10 })],
        nutrition: { ...reference.nutrition, missing_grams: 1, unknown: ["fiber_100g"] },
        allergens: [{ allergen: "sesame", via: ["Tahin"] }],
        diet: { vegetarian: true, vegan: false, pork_free: true },
        allergens_to_check: ["Tahin"],
      })
    );

    // Un titre sans virgule s'écrit d'un seul tenant.
    expect(screen.getByRole("heading", { name: "Houmous", level: 1 }).querySelector("em")).toBeNull();
    expect(screen.getByText("À servir frais, avec des crudités.")).toBeInTheDocument();
    // Le régime le plus strict seulement : végétarienne, sans répéter « sans porc ».
    expect(pastilles()).toEqual(["Entrée", "Végétarienne"]);
    expect(libellesDesPaves()).toEqual([
      "kcal par portion",
      "dont 10 min actives, plus 2 h de repos",
      "congelable",
    ]);
    expect(pave("kcal par portion")).toBe("≥ 540");
    expect(pave("dont 10 min actives, plus 2 h de repos")).toBe("15 min");
    // Congelable sans durée connue : un oui.
    expect(pave("congelable")).toBe("Oui");
    expect(
      screen.getByText(
        "1 ingrédient sans poids connu n'est pas compté. Valeurs inconnues d'un ingrédient au moins, comptées pour zéro : fibres."
      )
    ).toBeInTheDocument();

    const ingredients = carte("Ingrédients");
    expect(within(ingredients).getByText("2 pièces moyennes")).toBeInTheDocument();
    expect(within(ingredients).getByText("Poids inconnu : pas compté dans les calories.")).toBeInTheDocument();
    expect(
      within(ingredients).getByRole("button", { name: "Indiquer le poids de Oignon jaune, cru" })
    ).toBeInTheDocument();
    // La ligne pesée ne propose rien.
    expect(within(ingredients).getAllByRole("button", { name: /^Indiquer le poids/ })).toHaveLength(1);
    expect(allergenes()).toBe("Allergènes : Sésame (Tahin).");
    expect(
      within(ingredients).getByText("Encore à vérifier sur la fiche de l'aliment : Tahin.")
    ).toBeInTheDocument();
    // Le minuteur d'une étape, en pastille.
    expect(within(carte("Préparation")).getByText("10 min")).toBeInTheDocument();
    expect(tiretsCadratinsDePonctuation(document.body)).toEqual([]);
  });

  /* Une recette encore vide : pas d'énergie (aucun ingrédient pesé), ni macros, ni régime (une
     recette sans ingrédient les aurait tous), ni temps, ni conservation. */
  itIntegration("une recette sans ingrédient ni étape le dit, sans chiffres inventés", async () => {
    await ouvrirLaFiche(
      uneFicheDeRecette({
        ingredients: [],
        steps: [],
        prep_minutes: null,
        cook_minutes: null,
        fridge_days: null,
        freezable: false,
        freezer_days: null,
        tags: [],
      })
    );

    expect(libellesDesPaves()).toEqual(["kcal par portion"]);
    expect(pave("kcal par portion")).toBe("—");
    expect(screen.queryByRole("list", { name: "Par portion" })).toBeNull();
    expect(pastilles()).toEqual(["Plat"]);
    expect(
      within(carte("Ingrédients")).getByText(
        "Aucun ingrédient pour l'instant : ajoute-les en modifiant la recette."
      )
    ).toBeInTheDocument();
    expect(within(carte("Ingrédients")).queryByText("Allergènes :")).toBeNull();
    expect(
      within(carte("Préparation")).getByText(
        "Aucune étape pour l'instant : ajoute-les en modifiant la recette."
      )
    ).toBeInTheDocument();
  });

  itIntegration("dit qu'une recette absente est introuvable, sans message d'échec", async () => {
    serveur.echoue("GET", FICHE, 404, "Recette non trouvée.");
    monterApplication({ url: URL_FICHE });

    expect(await screen.findByText("Recette introuvable.")).toBeInTheDocument();
    expect(screen.queryByText("Erreur lors du chargement de la recette.")).toBeNull();
  });

  // Une panne n'est pas une absence : la fiche le dit, et le message l'annonce aussi.
  itIntegration("une panne se dit comme telle, et non comme une recette introuvable", async () => {
    serveur.echoue("GET", FICHE, 500, "Erreur interne du serveur.");
    monterApplication({ url: URL_FICHE });

    expect(await screen.findAllByText("Erreur lors du chargement de la recette.")).toHaveLength(2);
    expect(screen.queryByText("Recette introuvable.")).toBeNull();
  });
});

describe("fiche d'une recette : portions", () => {
  // Le nombre de portions ajuste les quantités affichées, sans rien enregistrer.
  itIntegration("ajuste les quantités au nombre de portions, sans rien envoyer", async () => {
    await ouvrirLaFiche();
    const ingredients = carte("Ingrédients");
    const moins = within(ingredients).getByRole("button", { name: "Une portion de moins" });
    const plus = within(ingredients).getByRole("button", { name: "Une portion de plus" });
    expect(within(ingredients).queryByText(/^Quantités ajustées/)).toBeNull();

    await userEvent.click(plus);
    expect(within(ingredients).getByText("5 portions")).toBeInTheDocument();
    expect(within(ingredients).getByText("250 g")).toBeInTheDocument();
    expect(
      within(ingredients).getByText("Quantités ajustées : la recette est écrite pour 4 portions.")
    ).toBeInTheDocument();

    for (let i = 0; i < 4; i += 1) await userEvent.click(moins);
    expect(within(ingredients).getByText("1 portion")).toBeInTheDocument();
    expect(within(ingredients).getByText("50 g")).toBeInTheDocument();
    expect(moins).toBeDisabled();

    await userEvent.click(plus);
    await userEvent.click(plus);
    await userEvent.click(plus);
    expect(within(ingredients).getByText("200 g")).toBeInTheDocument();
    expect(within(ingredients).queryByText(/^Quantités ajustées/)).toBeNull();
    expect(serveur.appels.filter((appel) => appel.methode !== "GET")).toHaveLength(0);
  });
});

describe("fiche d'une recette : poids d'un ingrédient", () => {
  /* « Indiquer le poids » ouvre l'ajout d'une conversion à l'aliment, l'unité de la ligne déjà
     choisie ; la fiche se recharge ensuite, ses calories recalculées par le serveur. */
  itIntegration("ajoute la conversion qui manque, puis recharge la recette", async () => {
    const reponse = reponseRetenue<ReturnType<typeof uneConversion>>();
    serveur.quand("POST", CONVERSIONS, async () => ({ statut: 201, corps: await reponse.promesse }));
    await ouvrirLaFiche(uneFicheSansPoids());

    await userEvent.click(screen.getByRole("button", { name: "Indiquer le poids de Oignon jaune, cru" }));
    const fenetre = fenetreIntitulee("Ajouter une conversion");
    expect(within(fenetre).getByRole("combobox", { name: "Unité" })).toHaveTextContent("Pièce");
    expect(within(fenetre).getByRole("combobox", { name: "Taille" })).toHaveTextContent("Moyenne");
    expect(within(fenetre).getByLabelText("Poids (g)")).toHaveValue(null);

    serveur.get(FICHE, uneFicheDeRecette({ ingredients: [unIngredient(), uneLigneSansPoids({ grams: 220 })] }));
    await userEvent.type(within(fenetre).getByLabelText("Poids (g)"), "110");
    await userEvent.click(within(fenetre).getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => {
      expect(serveur.appelsVers(CONVERSIONS, "POST")).toHaveLength(1);
    });
    expect(serveur.appelsVers(CONVERSIONS, "POST")[0].corps).toEqual({
      unit: "piece",
      size: "medium",
      grams: 110,
    });
    expect(screen.queryByText("Conversion enregistrée.")).toBeNull();
    expect(serveur.appelsVers(FICHE, "GET")).toHaveLength(1);

    reponse.livrer(uneConversion({ unit: "piece", size: "medium", grams: 110 }));

    expect(await screen.findByText("Conversion enregistrée.")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText("Poids inconnu : pas compté dans les calories.")).toBeNull();
    });
    expect(serveur.appelsVers(FICHE, "GET")).toHaveLength(2);
    expect(pave("kcal par portion")).toBe("540");
    expect(screen.queryByText(/sans poids connu/)).toBeNull();
  });

  itIntegration("un rechargement raté après la conversion le dit, et la fiche reste affichée", async () => {
    serveur.post(CONVERSIONS, uneConversion({ unit: "piece", size: "medium", grams: 110 }), 201);
    await ouvrirLaFiche(uneFicheSansPoids());
    await userEvent.click(screen.getByRole("button", { name: "Indiquer le poids de Oignon jaune, cru" }));
    const fenetre = fenetreIntitulee("Ajouter une conversion");
    await userEvent.type(within(fenetre).getByLabelText("Poids (g)"), "110");

    serveur.echoue("GET", FICHE, 500, "Erreur interne du serveur.");
    await userEvent.click(within(fenetre).getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByText("Erreur lors du chargement de la recette.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: TITRE, level: 1 })).toBeInTheDocument();
    expect(screen.getByText("Poids inconnu : pas compté dans les calories.")).toBeInTheDocument();
  });
});

describe("fiche d'une recette : modification et historique", () => {
  // La modification a sa propre page ; la frise y nomme la fiche par son titre.
  itIntegration("« Modifier » ouvre la page de modification, où la frise nomme la fiche", async () => {
    await ouvrirLaFiche();

    await userEvent.click(screen.getByRole("button", { name: "Modifier" }));

    expect(await screen.findByRole("heading", { name: "Modifier la recette", level: 1 })).toBeInTheDocument();
    expect(window.location.pathname).toBe(`${URL_FICHE}/modifier`);
    expect((await frise()).textContent).toBe(`Recettes${TITRE}`);
  });

  itIntegration("« Historique des actions » ouvre l'historique de la recette, qui se referme", async () => {
    serveur.get(HISTORIQUE, unePageDHistorique());
    await ouvrirLaFiche();

    await userEvent.click(screen.getByRole("button", { name: "Historique des actions" }));

    const titreFenetre = `Historique : ${TITRE}`;
    await screen.findByRole("heading", { name: titreFenetre });
    const fenetre = fenetreIntitulee(titreFenetre);
    expect(await within(fenetre).findByText("1 événement")).toBeInTheDocument();
    const appel = serveur.appels.find((candidat) => HISTORIQUE.test(candidat.url));
    expect(appel?.url).toContain(`/api/history/recipe/${ID_RECETTE}`);
    expect(appel?.entetes.authorization).toBe(`Bearer ${JETON_DE_TEST}`);

    await userEvent.click(within(fenetre).getByRole("button", { name: "Fermer la fenêtre" }));
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: titreFenetre })).toBeNull();
    });
  });
});
