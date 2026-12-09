import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect } from "vitest";
import {
  fenetreIntitulee,
  itIntegration,
  JETON_DE_TEST,
  lienDeLaBarre,
  monterApplication,
  reinitialiserNavigateur,
} from "./banc";
import { creerServeur, type ServeurFactice } from "./serveurFactice";
import {
  ID_ALIMENT,
  ID_AUTRE_ALIMENT,
  reponseRetenue,
  tiretsCadratinsDePonctuation,
  unAliment,
  uneFicheDAliment,
  unePageDAliments,
} from "./gabarits";
import type { FoodDetail, PageFoods } from "../../src/types/FoodType";

/* Tests d'INTÉGRATION de la liste des aliments (src/views/Aliments.tsx). Elle suit le patron des
 * listes, éprouvé en détail par recettes-liste : ces cas vérifient ce qui lui est propre (ses
 * colonnes, la recherche sans accents côté serveur, la création d'un aliment qui ouvre sa fiche) et
 * les règles d'une liste qu'un écran neuf peut oublier.
 *
 * Branche laissée NON couverte : la garde « if (!token) return » de la création. UserProvider rend
 * l'écran de connexion à la place de TOUTE l'application dès que le jeton manque.
 */

const URL_LISTE = "/aliments";
const LISTE = /\/api\/foods(\?|$)/;
const CREATION = /\/api\/foods$/;
const NOUVEAU = `/api/foods/${ID_AUTRE_ALIMENT}`;

let serveur: ServeurFactice;

function appelsDeListe() {
  return serveur.appels.filter((appel) => appel.methode === "GET" && LISTE.test(appel.url));
}

function parametres(url: string): Record<string, string> {
  return Object.fromEntries(new URLSearchParams(url.split("?")[1] ?? ""));
}

function corpsDuTableau(): HTMLElement {
  return document.querySelector("tbody") as HTMLElement;
}

async function ouvrirLaCreation(): Promise<HTMLElement> {
  await userEvent.click(await screen.findByRole("button", { name: "Ajouter un aliment" }));
  await screen.findByRole("heading", { name: "Ajouter un aliment" });
  return fenetreIntitulee("Ajouter un aliment");
}

function appelsDeCreation() {
  return serveur.appels.filter((appel) => appel.methode === "POST");
}

beforeEach(() => {
  serveur = creerServeur();
});

afterEach(() => {
  reinitialiserNavigateur();
});

describe("liste des aliments : chargement et colonnes", () => {
  itIntegration("se rejoint par son onglet, qui s'y marque actif", async () => {
    serveur.get(LISTE, unePageDAliments());
    monterApplication({ url: "/" });
    await screen.findByRole("heading", { name: "Aujourd'hui", level: 1 });

    await userEvent.click(lienDeLaBarre("Aliments"));

    expect(await screen.findByRole("heading", { name: "Mes aliments", level: 1 })).toBeInTheDocument();
    expect(window.location.pathname).toBe(URL_LISTE);
    expect(lienDeLaBarre("Aliments")).toHaveClass("active");
  });

  // Le chargement AVANT « aucun aliment » : une liste vide annoncée trop tôt se lirait comme une base vide.
  itIntegration("affiche le chargement avant d'annoncer qu'il n'y a aucun aliment", async () => {
    const reponse = reponseRetenue<PageFoods>();
    serveur.quand("GET", LISTE, async () => ({ statut: 200, corps: await reponse.promesse }));
    monterApplication({ url: URL_LISTE });

    expect(await screen.findByText("Chargement…")).toBeInTheDocument();
    expect(screen.queryByText(/^Aucun aliment/)).toBeNull();
    // Le compte au-dessus du titre attend la réponse : aucun « 0 aliment » en vol.
    expect(screen.queryByText(/^0 aliment/)).toBeNull();

    reponse.livrer(unePageDAliments([]));
    expect(
      await screen.findByText("Aucun aliment. Importe la table Ciqual ou ajoute un aliment.")
    ).toBeInTheDocument();
    expect(screen.getByText("0 aliment")).toBeInTheDocument();
  });

  itIntegration("demande la première page, vingt-cinq par vingt-cinq, avec le jeton", async () => {
    serveur.get(LISTE, unePageDAliments());
    monterApplication({ url: URL_LISTE });

    await screen.findByText("Abricot, cru");
    expect(appelsDeListe()).toHaveLength(1);
    expect(parametres(appelsDeListe()[0].url)).toEqual({ page: "1", limit: "25" });
    expect(appelsDeListe()[0].entetes.authorization).toBe(`Bearer ${JETON_DE_TEST}`);
  });

  /* L'état des allergènes est un STATUT : une pastille, son libellé en infobulle et pour le
     lecteur d'écran. L'énergie s'écrit à la française, « — » quand elle est inconnue. */
  itIntegration("montre le nom, l'énergie, la source et l'état des allergènes de chaque aliment", async () => {
    serveur.get(
      LISTE,
      unePageDAliments([
        unAliment(),
        unAliment({
          id: ID_AUTRE_ALIMENT,
          name: "Pâte à tartiner maison",
          source: "personal",
          source_code: null,
          source_version: null,
          kcal_100g: null,
          allergens_checked_at: "2026-12-08T10:00:00.000Z",
        }),
      ])
    );
    monterApplication({ url: URL_LISTE });

    const tableau = await screen.findByRole("table");
    const [abricot, pate] = within(tableau).getAllByRole("row").slice(1);
    expect(within(abricot).getByRole("link", { name: "Abricot, cru" })).toHaveAttribute(
      "href",
      `/aliments/${ID_ALIMENT}`
    );
    expect(abricot).toHaveTextContent("42,2 kcal");
    expect(abricot).toHaveTextContent("Ciqual");
    expect(within(abricot).getByLabelText("À vérifier")).toBeInTheDocument();
    expect(pate).toHaveTextContent("—");
    expect(pate).toHaveTextContent("Personnel");
    expect(within(pate).getByLabelText("Vérifiés")).toBeInTheDocument();
    expect(tiretsCadratinsDePonctuation(document.body)).toEqual([]);
  });

  itIntegration("une liste qui n'a pas pu être chargée le dit, sans se faire passer pour vide", async () => {
    serveur.echoue("GET", LISTE, 500, "Erreur interne du serveur.");
    monterApplication({ url: URL_LISTE });

    expect(await screen.findByText("Les aliments n'ont pas pu être chargés.")).toBeInTheDocument();
    expect(screen.queryByText(/^Aucun aliment/)).toBeNull();
    expect(screen.queryByText(/^0 aliment/)).toBeNull();
  });

  itIntegration("une page au-delà de la dernière ramène à la dernière page", async () => {
    serveur.quand("GET", LISTE, (appel) => {
      const page = Number(parametres(appel.url).page);
      const lignes = page === 2 ? [unAliment({ name: "Amande, grillée" })] : [];
      return { statut: 200, corps: unePageDAliments(lignes, { total: 30, page }) };
    });
    monterApplication({ url: "/aliments?page=9" });

    expect(await screen.findByText("Amande, grillée")).toBeInTheDocument();
    await waitFor(() => {
      expect(window.location.search).toBe("?page=2");
    });
  });

  itIntegration("un clic sur une ligne ouvre la fiche de l'aliment", async () => {
    serveur.get(LISTE, unePageDAliments());
    serveur.get(`/api/foods/${ID_ALIMENT}`, uneFicheDAliment());
    monterApplication({ url: URL_LISTE });

    await userEvent.click(await within(await screen.findByRole("table")).findByText("42,2 kcal"));

    expect(await screen.findByRole("heading", { name: "Abricot, cru", level: 1 })).toBeInTheDocument();
    expect(window.location.pathname).toBe(`/aliments/${ID_ALIMENT}`);
  });

  // Un vrai lien : il s'ouvre aussi dans un nouvel onglet, et se suit au clavier.
  itIntegration("le nom est un lien vers la fiche de l'aliment", async () => {
    serveur.get(LISTE, unePageDAliments());
    serveur.get(`/api/foods/${ID_ALIMENT}`, uneFicheDAliment());
    monterApplication({ url: URL_LISTE });

    const lien = await screen.findByRole("link", { name: "Abricot, cru" });
    expect(lien).toHaveAttribute("href", `/aliments/${ID_ALIMENT}`);
    await userEvent.click(lien);

    expect(await screen.findByRole("heading", { name: "Abricot, cru", level: 1 })).toBeInTheDocument();
    expect(window.location.pathname).toBe(`/aliments/${ID_ALIMENT}`);
  });
});

describe("liste des aliments : recherche", () => {
  /* La recherche part une fois la frappe finie, telle quelle : c'est le serveur qui ignore la casse
     et les accents (« creme » trouve « Crème »). */
  itIntegration("attend la fin de la frappe, envoie le terme tel quel et l'inscrit dans l'adresse", async () => {
    serveur.get(LISTE, unePageDAliments());
    monterApplication({ url: URL_LISTE });
    await screen.findByText("Abricot, cru");
    const champ = screen.getByLabelText("Rechercher un aliment");

    fireEvent.change(champ, { target: { value: "cre" } });
    fireEvent.change(champ, { target: { value: "creme" } });
    expect(appelsDeListe()).toHaveLength(1);

    await waitFor(() => {
      expect(appelsDeListe()).toHaveLength(2);
    });
    expect(parametres(appelsDeListe()[1].url)).toEqual({ page: "1", limit: "25", search: "creme" });
    await waitFor(() => {
      expect(window.location.search).toBe("?search=creme");
    });
  });

  itIntegration("une recherche sans résultat le dit, sans laisser croire à une base vide", async () => {
    serveur.get(LISTE, unePageDAliments([]));
    monterApplication({ url: "/aliments?search=introuvable" });

    expect(await screen.findByText("Aucun aliment ne correspond à la recherche.")).toBeInTheDocument();
    expect(screen.getByText("0 aliment trouvé")).toBeInTheDocument();
    expect(parametres(appelsDeListe()[0].url).search).toBe("introuvable");
  });
});

describe("création d'un aliment", () => {
  itIntegration("dit sous son champ un nom manquant ou une valeur impossible, sans appel au serveur", async () => {
    serveur.get(LISTE, unePageDAliments());
    monterApplication({ url: URL_LISTE });
    const fenetre = await ouvrirLaCreation();
    expect(within(fenetre).getByLabelText("Nom")).toHaveFocus();

    await userEvent.type(within(fenetre).getByLabelText("Nom"), "   ");
    await userEvent.type(within(fenetre).getByLabelText("Protéines (g)"), "-");
    await userEvent.click(within(fenetre).getByRole("button", { name: "Créer" }));

    expect(within(fenetre).getByText("Saisis un nom.")).toBeInTheDocument();
    expect(within(fenetre).getByLabelText("Nom")).toHaveAttribute("aria-invalid", "true");
    expect(appelsDeCreation()).toHaveLength(0);

    // L'erreur disparaît dès que le champ est modifié.
    await userEvent.type(within(fenetre).getByLabelText("Nom"), "Pâte");
    expect(within(fenetre).queryByText("Saisis un nom.")).toBeNull();
  });

  /* ⚠ RIEN N'EST ANNONCÉ AVANT LA RÉPONSE DU SERVEUR. L'aliment créé ouvre ensuite sa fiche, où
     s'ajoutent ses conversions. */
  itIntegration("envoie la saisie, puis annonce, referme et ouvre la fiche après la réponse", async () => {
    const reponse = reponseRetenue<FoodDetail>();
    serveur.get(LISTE, unePageDAliments());
    serveur.quand("POST", CREATION, async () => ({ statut: 201, corps: await reponse.promesse }));
    const cree = uneFicheDAliment({
      id: ID_AUTRE_ALIMENT,
      name: "Pâte à tartiner maison",
      source: "personal",
      source_code: null,
      source_version: null,
      kcal_100g: 540,
      allergens: ["milk", "nuts"],
      allergens_checked_at: "2026-12-08T10:00:00.000Z",
    });
    serveur.get(NOUVEAU, cree);
    monterApplication({ url: URL_LISTE });
    const fenetre = await ouvrirLaCreation();

    await userEvent.type(within(fenetre).getByLabelText("Nom"), "  Pâte à tartiner maison ");
    await userEvent.type(within(fenetre).getByLabelText("Énergie (kcal)"), "540");
    await userEvent.click(within(fenetre).getByRole("checkbox", { name: "Fruits à coque" }));
    await userEvent.click(within(fenetre).getByRole("checkbox", { name: "Lait" }));
    await userEvent.click(within(fenetre).getByRole("button", { name: "Créer" }));

    await waitFor(() => {
      expect(appelsDeCreation()).toHaveLength(1);
    });
    // Le nom sans espaces de bord, les valeurs vides en null, les allergènes dans l'ordre du règlement.
    expect(appelsDeCreation()[0].corps).toEqual({
      name: "Pâte à tartiner maison",
      kcal_100g: 540,
      protein_100g: null,
      carbs_100g: null,
      sugars_100g: null,
      fat_100g: null,
      saturated_fat_100g: null,
      fiber_100g: null,
      salt_100g: null,
      allergens: ["milk", "nuts"],
      diet_markers: [],
    });
    expect(screen.queryByText("Aliment créé.")).toBeNull();
    expect(within(fenetre).getByLabelText("Nom")).toBeDisabled();
    expect(within(fenetre).getByRole("checkbox", { name: "Lait" })).toBeDisabled();

    // Pendant l'envoi, la fenêtre ne se ferme par aucun chemin.
    await userEvent.keyboard("{Escape}");
    await userEvent.click(within(fenetre).getByRole("button", { name: "Fermer la fenêtre" }));
    expect(screen.getByRole("heading", { name: "Ajouter un aliment" })).toBeInTheDocument();

    reponse.livrer(cree);

    expect(await screen.findByText("Aliment créé.")).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Pâte à tartiner maison", level: 1 })
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe(NOUVEAU.replace("/api/foods", "/aliments"));
  });

  itIntegration("un refus du serveur (400) reprend son motif ; une panne, le message de repli", async () => {
    serveur.get(LISTE, unePageDAliments());
    serveur.echoue("POST", CREATION, 400, "Le nom de l'aliment est obligatoire.");
    monterApplication({ url: URL_LISTE });
    const fenetre = await ouvrirLaCreation();
    await userEvent.type(within(fenetre).getByLabelText("Nom"), "Pâte");

    await userEvent.click(within(fenetre).getByRole("button", { name: "Créer" }));
    expect(await screen.findByText("Le nom de l'aliment est obligatoire.")).toBeInTheDocument();
    // Un refus garde la fenêtre ouverte, et la saisie avec elle.
    expect(within(fenetre).getByLabelText("Nom")).toHaveValue("Pâte");

    serveur.echoue("POST", CREATION, 500, "Erreur interne du serveur.");
    await userEvent.click(within(fenetre).getByRole("button", { name: "Créer" }));
    expect(await screen.findByText("Erreur lors de la création de l'aliment.")).toBeInTheDocument();
    expect(screen.queryByText("Erreur interne du serveur.")).toBeNull();
  });

  itIntegration("une session expirée (401) ramène à la connexion, sans message d'échec", async () => {
    serveur.get(LISTE, unePageDAliments());
    serveur.echoue("POST", CREATION, 401, "Jeton invalide ou expiré.");
    monterApplication({ url: URL_LISTE });
    const fenetre = await ouvrirLaCreation();
    await userEvent.type(within(fenetre).getByLabelText("Nom"), "Pâte");

    await userEvent.click(within(fenetre).getByRole("button", { name: "Créer" }));

    expect(await screen.findByText("Ta session a expiré, reconnecte-toi.")).toBeInTheDocument();
    expect(screen.queryByText("Erreur lors de la création de l'aliment.")).toBeNull();
  });

  itIntegration("« Annuler » referme la fenêtre, et la rouvrir repart d'une saisie vide", async () => {
    serveur.get(LISTE, unePageDAliments());
    monterApplication({ url: URL_LISTE });
    let fenetre = await ouvrirLaCreation();
    await userEvent.type(within(fenetre).getByLabelText("Nom"), "Pâte");
    await userEvent.click(within(fenetre).getByRole("checkbox", { name: "Gluten" }));

    await userEvent.click(within(fenetre).getByRole("button", { name: "Annuler" }));
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Ajouter un aliment" })).toBeNull();
    });
    fenetre = await ouvrirLaCreation();

    expect(within(fenetre).getByLabelText("Nom")).toHaveValue("");
    expect(within(fenetre).getByRole("checkbox", { name: "Gluten" })).not.toBeChecked();
    expect(appelsDeCreation()).toHaveLength(0);
    expect(within(corpsDuTableau()).getByText("Abricot, cru")).toBeInTheDocument();
  });
});
