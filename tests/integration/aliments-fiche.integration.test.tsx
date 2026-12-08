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
  ID_ALIMENT,
  ID_AUTRE_CONVERSION,
  ID_CONVERSION,
  reponseRetenue,
  tiretsCadratinsDePonctuation,
  uneConversion,
  uneFicheDAliment,
  unePageDAliments,
} from "./gabarits";
import type { FoodConversion, FoodDetail } from "../../src/types/FoodType";

/* Tests d'INTÉGRATION de la fiche d'un aliment (src/views/aliments/AlimentDetail.tsx) et de ses
 * trois cartes (components/foods) :
 *   • le chargement avant « introuvable », une panne distincte d'un aliment absent ;
 *   • la provenance de l'aliment (cahier des charges, §17.4) ;
 *   • les valeurs d'un aliment Ciqual en lecture seule, celles d'un aliment personnel modifiables ;
 *   • les allergènes proposés « à vérifier », confirmés en les enregistrant ;
 *   • les conversions, ajoutées, modifiées et supprimées par leurs fenêtres ;
 *   • après chaque enregistrement, la fiche remplacée par la RÉPONSE du serveur.
 *
 * Ce que ces tests ne peuvent pas montrer : la fiche « sans jeton » de la garde
 * « if (!aliment || !token) ». UserProvider rend l'écran de connexion à la place de TOUTE
 * l'application dès que le jeton manque. Ni le message de repli d'un 409 sans motif
 * (ConversionModal) : le serveur en donne toujours un (food-conversion.controller du back).
 */

const URL_FICHE = `/aliments/${ID_ALIMENT}`;
const FICHE = `/api/foods/${ID_ALIMENT}`;
const CONVERSIONS = `${FICHE}/conversions`;
const CONVERSION = `${CONVERSIONS}/${ID_CONVERSION}`;

const PERSONNEL: Partial<FoodDetail> = {
  name: "Pâte à tartiner maison",
  source: "personal",
  source_code: null,
  source_version: null,
  kcal_100g: 540,
  protein_100g: null,
  carbs_100g: null,
  sugars_100g: null,
  fat_100g: null,
  saturated_fat_100g: null,
  fiber_100g: null,
  salt_100g: null,
  allergens: ["milk", "nuts"],
  allergens_checked_at: "2026-12-01T10:00:00.000Z",
};

let serveur: ServeurFactice;

async function ouvrirLaFiche(aliment: FoodDetail = uneFicheDAliment()) {
  serveur.get(FICHE, aliment);
  monterApplication({ url: URL_FICHE });
  await screen.findByRole("heading", { name: aliment.name, level: 1 });
}

function carte(titre: string): HTMLElement {
  return screen.getByRole("heading", { name: titre, level: 2 }).closest("section") as HTMLElement;
}

function appels(methode: string) {
  return serveur.appels.filter((appel) => appel.methode === methode);
}

async function choisirOption(champ: string, option: string) {
  await userEvent.click(screen.getByRole("combobox", { name: champ }));
  await userEvent.click(await screen.findByRole("option", { name: option }));
}

beforeEach(() => {
  serveur = creerServeur();
});

afterEach(() => {
  reinitialiserNavigateur();
});

describe("fiche d'un aliment : lecture", () => {
  itIntegration("affiche le chargement, puis l'aliment, sa provenance et ses valeurs", async () => {
    const reponse = reponseRetenue<FoodDetail>();
    serveur.quand("GET", FICHE, async () => ({ statut: 200, corps: await reponse.promesse }));
    monterApplication({ url: URL_FICHE });

    expect(await screen.findByText("Chargement")).toBeInTheDocument();
    expect(screen.queryByText("Aliment introuvable.")).toBeNull();
    reponse.livrer(uneFicheDAliment());

    expect(await screen.findByRole("heading", { name: "Abricot, cru", level: 1 })).toBeInTheDocument();
    expect(
      screen.getByText("Table Ciqual de l'ANSES, version du 3 novembre 2025, code 13000")
    ).toBeInTheDocument();
    const valeurs = carte("Valeurs nutritionnelles");
    expect(within(valeurs).getByText("42,2 kcal")).toBeInTheDocument();
    expect(within(valeurs).getByText("0,006 g")).toBeInTheDocument();
    // Une valeur inconnue (les fibres) se marque « — », distincte de zéro (le sel).
    expect(within(valeurs).getByText("—")).toBeInTheDocument();
    expect(within(valeurs).getByText("0 g")).toBeInTheDocument();
    expect(serveur.appelsVers(FICHE)[0].entetes.authorization).toBe(`Bearer ${JETON_DE_TEST}`);
    expect(tiretsCadratinsDePonctuation(document.body)).toEqual([]);
  });

  // Ouverte directement, la fiche a pour seule page précédente la liste, son parent logique.
  itIntegration("se rattache dans la frise à la liste des aliments, où mène « Retour »", async () => {
    serveur.get(/\/api\/foods(\?|$)/, unePageDAliments());
    await ouvrirLaFiche();

    expect((await frise()).textContent).toBe("Aliments");
    await userEvent.click(screen.getByRole("button", { name: "Retour" }));

    expect(await screen.findByRole("heading", { name: "Mes aliments", level: 1 })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/aliments");
  });

  // Les valeurs d'un aliment Ciqual viennent de la table : aucun bouton ne propose de les modifier.
  itIntegration("ne propose pas de modifier les valeurs d'un aliment Ciqual", async () => {
    await ouvrirLaFiche();

    const valeurs = carte("Valeurs nutritionnelles");
    expect(within(valeurs).queryByRole("button")).toBeNull();
    expect(within(valeurs).getByText(/ces valeurs ne se modifient pas/)).toBeInTheDocument();
  });

  itIntegration("dit qu'un aliment absent est introuvable, et qu'une panne n'est pas une absence", async () => {
    serveur.echoue("GET", FICHE, 404, "Aliment non trouvé.");
    monterApplication({ url: URL_FICHE });
    expect(await screen.findByText("Aliment introuvable.")).toBeInTheDocument();

    reinitialiserNavigateur();
    serveur.echoue("GET", FICHE, 500, "Erreur interne du serveur.");
    monterApplication({ url: URL_FICHE });
    expect(
      await screen.findAllByText("Erreur lors du chargement de l'aliment.")
    ).not.toHaveLength(0);
  });
});

describe("fiche d'un aliment : allergènes et régime", () => {
  itIntegration("marque des allergènes proposés « à vérifier », et les confirme en les enregistrant", async () => {
    const reponse = reponseRetenue<FoodDetail>();
    serveur.quand("PATCH", FICHE, async () => ({ statut: 200, corps: await reponse.promesse }));
    await ouvrirLaFiche(uneFicheDAliment({ allergens: ["milk"], diet_markers: ["animal_product"] }));
    const regime = carte("Allergènes et régime");
    expect(within(regime).getByText("À vérifier")).toBeInTheDocument();
    expect(within(regime).getByText("Lait")).toBeInTheDocument();
    expect(within(regime).getByText("D'origine animale")).toBeInTheDocument();

    await userEvent.click(within(regime).getByRole("button", { name: "Vérifier" }));
    expect(within(regime).getByRole("checkbox", { name: "Lait" })).toBeChecked();
    await userEvent.click(within(regime).getByRole("checkbox", { name: "Gluten" }));
    await userEvent.click(within(regime).getByRole("checkbox", { name: "D'origine animale" }));
    await userEvent.click(within(regime).getByRole("button", { name: "Confirmer" }));

    await waitFor(() => {
      expect(appels("PATCH")).toHaveLength(1);
    });
    // Les allergènes partent dans l'ordre du règlement, pas dans celui des clics.
    expect(appels("PATCH")[0].corps).toEqual({ allergens: ["gluten", "milk"], diet_markers: [] });
    // En vol, rien n'est annoncé.
    expect(screen.queryByText("Allergènes et régime confirmés.")).toBeNull();

    reponse.livrer(
      uneFicheDAliment({
        allergens: ["gluten", "milk"],
        diet_markers: [],
        allergens_checked_at: "2026-12-08T10:00:00.000Z",
      })
    );

    expect(await screen.findByText("Allergènes et régime confirmés.")).toBeInTheDocument();
    expect(within(regime).getByText("Vérifiés")).toBeInTheDocument();
    expect(within(regime).getByText("Confirmés le 8 décembre 2026.")).toBeInTheDocument();
    expect(within(regime).getByText("Gluten")).toBeInTheDocument();
    expect(within(regime).getByText("Lait")).toBeInTheDocument();
    expect(within(regime).getByText("Aucun")).toBeInTheDocument();
    expect(within(regime).getByRole("button", { name: "Modifier" })).toBeInTheDocument();
  });

  itIntegration("« Annuler » ne garde rien, et un échec se dit sans quitter la modification", async () => {
    await ouvrirLaFiche(uneFicheDAliment(PERSONNEL));
    const regime = carte("Allergènes et régime");
    expect(within(regime).getByText("Lait")).toBeInTheDocument();
    expect(within(regime).getByText("Fruits à coque")).toBeInTheDocument();
    expect(within(regime).getByText("Aucun")).toBeInTheDocument();

    await userEvent.click(within(regime).getByRole("button", { name: "Modifier" }));
    await userEvent.click(within(regime).getByRole("checkbox", { name: "Lait" }));
    await userEvent.click(within(regime).getByRole("button", { name: "Annuler" }));
    expect(within(regime).queryByRole("checkbox")).toBeNull();
    expect(within(regime).getByText("Lait")).toBeInTheDocument();
    expect(within(regime).getByText("Fruits à coque")).toBeInTheDocument();
    expect(appels("PATCH")).toHaveLength(0);

    serveur.echoue("PATCH", FICHE, 400, "Corps de requête invalide.");
    await userEvent.click(within(regime).getByRole("button", { name: "Modifier" }));
    await userEvent.click(within(regime).getByRole("button", { name: "Confirmer" }));
    expect(await screen.findByText("Corps de requête invalide.")).toBeInTheDocument();

    serveur.echoue("PATCH", FICHE, 500, "Erreur interne du serveur.");
    await userEvent.click(within(regime).getByRole("button", { name: "Confirmer" }));
    expect(
      await screen.findByText("Erreur lors de l'enregistrement des allergènes.")
    ).toBeInTheDocument();
    expect(within(regime).getByRole("button", { name: "Confirmer" })).toBeInTheDocument();
  });

  itIntegration("une session expirée (401) ramène à la connexion, sans message d'échec", async () => {
    await ouvrirLaFiche();
    const regime = carte("Allergènes et régime");
    await userEvent.click(within(regime).getByRole("button", { name: "Vérifier" }));
    serveur.echoue("PATCH", FICHE, 401, "Jeton invalide ou expiré.");

    await userEvent.click(within(regime).getByRole("button", { name: "Confirmer" }));

    expect(await screen.findByText("Ta session a expiré, reconnecte-toi.")).toBeInTheDocument();
    expect(screen.queryByText("Erreur lors de l'enregistrement des allergènes.")).toBeNull();
  });
});

describe("fiche d'un aliment personnel : nom et valeurs", () => {
  itIntegration("dit sa saisie personnelle, et enregistre son nom et ses valeurs", async () => {
    await ouvrirLaFiche(
      uneFicheDAliment({ ...PERSONNEL, updated_at: "2026-12-08T10:00:00.000Z" })
    );
    expect(
      screen.getByText("Aliment personnel, créé le 1 décembre 2026, modifié le 8 décembre 2026")
    ).toBeInTheDocument();
    const valeurs = carte("Valeurs nutritionnelles");

    await userEvent.click(within(valeurs).getByRole("button", { name: "Modifier" }));
    const nom = within(valeurs).getByLabelText("Nom");
    expect(nom).toHaveValue("Pâte à tartiner maison");
    expect(within(valeurs).getByLabelText("Énergie (kcal)")).toHaveValue(540);

    // Un nom vide se dit sous son champ, sans appel au serveur.
    await userEvent.clear(nom);
    await userEvent.click(within(valeurs).getByRole("button", { name: "Enregistrer" }));
    expect(within(valeurs).getByText("Saisis un nom.")).toBeInTheDocument();
    expect(appels("PATCH")).toHaveLength(0);

    serveur.patch(FICHE, uneFicheDAliment({ ...PERSONNEL, name: "Pâte maison", sugars_100g: 55 }));
    await userEvent.type(nom, " Pâte maison ");
    await userEvent.type(within(valeurs).getByLabelText("Dont sucres (g)"), "55");
    await userEvent.click(within(valeurs).getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByText("Aliment enregistré.")).toBeInTheDocument();
    expect(appels("PATCH")[0].corps).toEqual({
      name: "Pâte maison",
      kcal_100g: 540,
      protein_100g: null,
      carbs_100g: null,
      sugars_100g: 55,
      fat_100g: null,
      saturated_fat_100g: null,
      fiber_100g: null,
      salt_100g: null,
    });
    // La fiche est celle que le serveur a rendue.
    expect(await screen.findByRole("heading", { name: "Pâte maison", level: 1 })).toBeInTheDocument();
    expect(within(valeurs).getByText("55 g")).toBeInTheDocument();
  });

  itIntegration("un refus reprend le motif du serveur, une panne le message de repli", async () => {
    await ouvrirLaFiche(uneFicheDAliment(PERSONNEL));
    const valeurs = carte("Valeurs nutritionnelles");
    await userEvent.click(within(valeurs).getByRole("button", { name: "Modifier" }));

    serveur.echoue("PATCH", FICHE, 400, "Le nom de l'aliment est obligatoire.");
    await userEvent.click(within(valeurs).getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByText("Le nom de l'aliment est obligatoire.")).toBeInTheDocument();

    serveur.echoue("PATCH", FICHE, 500, "Erreur interne du serveur.");
    await userEvent.click(within(valeurs).getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByText("Erreur lors de l'enregistrement de l'aliment.")).toBeInTheDocument();

    await userEvent.click(within(valeurs).getByRole("button", { name: "Annuler" }));
    expect(within(valeurs).getByRole("button", { name: "Modifier" })).toBeInTheDocument();
  });

  itIntegration("une session expirée (401) ramène à la connexion, sans message d'échec", async () => {
    await ouvrirLaFiche(uneFicheDAliment(PERSONNEL));
    const valeurs = carte("Valeurs nutritionnelles");
    await userEvent.click(within(valeurs).getByRole("button", { name: "Modifier" }));
    serveur.echoue("PATCH", FICHE, 401, "Jeton invalide ou expiré.");

    await userEvent.click(within(valeurs).getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByText("Ta session a expiré, reconnecte-toi.")).toBeInTheDocument();
    expect(screen.queryByText("Erreur lors de l'enregistrement de l'aliment.")).toBeNull();
  });
});

describe("fiche d'un aliment : conversions", () => {
  itIntegration("ajoute le poids d'une pièce, avec sa taille, après la réponse du serveur", async () => {
    const reponse = reponseRetenue<FoodConversion>();
    serveur.quand("POST", CONVERSIONS, async () => ({ statut: 201, corps: await reponse.promesse }));
    await ouvrirLaFiche();
    const conversions = carte("Conversions");
    expect(within(conversions).getByText(/^Aucune conversion\./)).toBeInTheDocument();

    await userEvent.click(within(conversions).getByRole("button", { name: "Ajouter une conversion" }));
    const fenetre = fenetreIntitulee("Ajouter une conversion");
    // Rien ne part sans unité ni poids : chaque manque se dit sous son champ.
    await userEvent.click(within(fenetre).getByRole("button", { name: "Enregistrer" }));
    expect(within(fenetre).getByText("Choisis une unité.")).toBeInTheDocument();
    expect(within(fenetre).getByText("Saisis un poids.")).toBeInTheDocument();
    // La taille ne se propose que pour une pièce.
    expect(within(fenetre).queryByRole("combobox", { name: "Taille" })).toBeNull();

    await choisirOption("Unité", "Pièce");
    await choisirOption("Taille", "Moyenne");
    await userEvent.type(within(fenetre).getByLabelText("Poids (g)"), "120");
    await userEvent.click(within(fenetre).getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => {
      expect(appels("POST")).toHaveLength(1);
    });
    expect(appels("POST")[0].url).toContain(CONVERSIONS);
    expect(appels("POST")[0].corps).toEqual({ unit: "piece", size: "medium", grams: 120 });
    expect(screen.queryByText("Conversion enregistrée.")).toBeNull();
    // En vol, la fenêtre ne se ferme par aucun chemin.
    expect(within(fenetre).getByRole("button", { name: "Annuler" })).toBeDisabled();
    await userEvent.keyboard("{Escape}");
    expect(screen.getByRole("heading", { name: "Ajouter une conversion" })).toBeInTheDocument();

    reponse.livrer(
      uneConversion({ unit: "piece", size: "medium", grams: 120, updated_at: "2026-12-08T10:00:00.000Z" })
    );

    expect(await screen.findByText("Conversion enregistrée.")).toBeInTheDocument();
    expect(within(conversions).getByRole("listitem")).toHaveTextContent("120 g pour 1 pièce moyenne");
    expect(within(conversions).getByText("Valeur confirmée le 8 décembre 2026")).toBeInTheDocument();
  });

  // Une unité qui a déjà sa conversion : le motif du serveur sous le choix de l'unité.
  itIntegration("dit sous l'unité qu'elle a déjà sa conversion (409), et un autre refus en message", async () => {
    await ouvrirLaFiche(uneFicheDAliment({ conversions: [uneConversion()] }));
    await userEvent.click(screen.getByRole("button", { name: "Ajouter une conversion" }));
    const fenetre = fenetreIntitulee("Ajouter une conversion");
    await choisirOption("Unité", "Cuillère à soupe");
    await userEvent.type(within(fenetre).getByLabelText("Poids (g)"), "14");

    serveur.echoue(
      "POST",
      CONVERSIONS,
      409,
      "Cet aliment a déjà une conversion pour cette unité : modifie-la plutôt."
    );
    await userEvent.click(within(fenetre).getByRole("button", { name: "Enregistrer" }));
    expect(
      await within(fenetre).findByText(
        "Cet aliment a déjà une conversion pour cette unité : modifie-la plutôt."
      )
    ).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Unité" })).toHaveAttribute("aria-invalid", "true");

    serveur.echoue("POST", CONVERSIONS, 400, "Seule une pièce a une taille.");
    await userEvent.click(within(fenetre).getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByText("Seule une pièce a une taille.")).toBeInTheDocument();

    serveur.echoue("POST", CONVERSIONS, 500, "Erreur interne du serveur.");
    await userEvent.click(within(fenetre).getByRole("button", { name: "Enregistrer" }));
    expect(
      await screen.findByText("Erreur lors de l'enregistrement de la conversion.")
    ).toBeInTheDocument();
  });

  itIntegration("« Annuler » referme la fenêtre sans rien envoyer, et la rouvrir repart d'une saisie vide", async () => {
    await ouvrirLaFiche();
    await userEvent.click(screen.getByRole("button", { name: "Ajouter une conversion" }));
    let fenetre = fenetreIntitulee("Ajouter une conversion");
    await choisirOption("Unité", "Cuillère à soupe");
    await userEvent.type(within(fenetre).getByLabelText("Poids (g)"), "14");

    await userEvent.click(within(fenetre).getByRole("button", { name: "Annuler" }));
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Ajouter une conversion" })).toBeNull();
    });
    expect(appels("POST")).toHaveLength(0);

    await userEvent.click(screen.getByRole("button", { name: "Ajouter une conversion" }));
    fenetre = fenetreIntitulee("Ajouter une conversion");
    expect(within(fenetre).getByRole("combobox", { name: "Unité" })).not.toHaveTextContent(
      "Cuillère à soupe"
    );
    expect(within(fenetre).getByLabelText("Poids (g)")).toHaveValue(null);
  });

  itIntegration("une session expirée (401) à l'ajout ramène à la connexion, sans message d'échec", async () => {
    await ouvrirLaFiche();
    await userEvent.click(screen.getByRole("button", { name: "Ajouter une conversion" }));
    const fenetre = fenetreIntitulee("Ajouter une conversion");
    await choisirOption("Unité", "Cuillère à soupe");
    await userEvent.type(within(fenetre).getByLabelText("Poids (g)"), "14");
    serveur.echoue("POST", CONVERSIONS, 401, "Jeton invalide ou expiré.");

    await userEvent.click(within(fenetre).getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByText("Ta session a expiré, reconnecte-toi.")).toBeInTheDocument();
    expect(screen.queryByText("Erreur lors de l'enregistrement de la conversion.")).toBeNull();
  });

  itIntegration("modifie le poids d'une conversion, qui garde sa place", async () => {
    serveur.patch(CONVERSION, uneConversion({ grams: 14, updated_at: "2026-12-08T10:00:00.000Z" }));
    await ouvrirLaFiche(
      uneFicheDAliment({
        conversions: [uneConversion(), uneConversion({ id: ID_AUTRE_CONVERSION, unit: "tsp", grams: 5 })],
      })
    );
    const conversions = carte("Conversions");
    expect(within(conversions).getAllByText("Valeur confirmée le 6 décembre 2026")).toHaveLength(2);

    await userEvent.click(
      within(conversions).getByRole("button", { name: "Actions de la conversion 1 c. à s." })
    );
    await userEvent.click(await screen.findByRole("menuitem", { name: "Modifier le poids" }));
    const fenetre = fenetreIntitulee("Modifier la conversion");
    // L'unité désigne la conversion : elle se lit, elle ne se change pas.
    expect(within(fenetre).queryByRole("combobox")).toBeNull();
    expect(within(fenetre).getByText("1 c. à s.")).toBeInTheDocument();
    const poids = within(fenetre).getByLabelText("Poids (g)");
    expect(poids).toHaveValue(13);
    await userEvent.clear(poids);
    await userEvent.type(poids, "14");
    await userEvent.click(within(fenetre).getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByText("Conversion enregistrée.")).toBeInTheDocument();
    expect(appels("PATCH")[0].url).toContain(CONVERSION);
    expect(appels("PATCH")[0].corps).toEqual({ grams: 14 });
    const lignes = within(conversions).getAllByRole("listitem");
    expect(lignes[0]).toHaveTextContent("14 g pour 1 c. à s.");
    expect(lignes[1]).toHaveTextContent("5 g pour 1 c. à c.");
  });

  itIntegration("supprime une conversion après confirmation, et dit un échec", async () => {
    await ouvrirLaFiche(uneFicheDAliment({ conversions: [uneConversion()] }));
    const conversions = carte("Conversions");
    const supprimer = async () => {
      await userEvent.click(
        within(conversions).getByRole("button", { name: "Actions de la conversion 1 c. à s." })
      );
      await userEvent.click(await screen.findByRole("menuitem", { name: "Supprimer" }));
      return fenetreIntitulee("Supprimer la conversion");
    };

    serveur.echoue("DELETE", CONVERSION, 500, "Erreur interne du serveur.");
    let fenetre = await supprimer();
    expect(fenetre).toHaveTextContent("La conversion 13 g pour 1 c. à s. sera supprimée de cet aliment.");
    await userEvent.click(within(fenetre).getByRole("button", { name: "Supprimer" }));
    expect(
      await screen.findByText("Erreur lors de la suppression de la conversion.")
    ).toBeInTheDocument();
    expect(within(conversions).getByRole("listitem")).toHaveTextContent("13 g pour 1 c. à s.");
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Supprimer la conversion" })).toBeNull();
    });

    serveur.supprime(CONVERSION);
    fenetre = await supprimer();
    await userEvent.click(within(fenetre).getByRole("button", { name: "Supprimer" }));

    expect(await screen.findByText("Conversion supprimée.")).toBeInTheDocument();
    expect(within(conversions).getByText(/^Aucune conversion\./)).toBeInTheDocument();
    expect(appels("DELETE")).toHaveLength(2);
  });

  itIntegration("une session expirée (401) à la suppression ramène à la connexion, sans message d'échec", async () => {
    await ouvrirLaFiche(uneFicheDAliment({ conversions: [uneConversion()] }));
    serveur.echoue("DELETE", CONVERSION, 401, "Jeton invalide ou expiré.");
    await userEvent.click(screen.getByRole("button", { name: "Actions de la conversion 1 c. à s." }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Supprimer" }));

    await userEvent.click(
      within(fenetreIntitulee("Supprimer la conversion")).getByRole("button", { name: "Supprimer" })
    );

    expect(await screen.findByText("Ta session a expiré, reconnecte-toi.")).toBeInTheDocument();
    expect(screen.queryByText("Erreur lors de la suppression de la conversion.")).toBeNull();
  });
});
