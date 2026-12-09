import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect } from "vitest";
import {
  itIntegration,
  JETON_DE_TEST,
  lienDeLaBarre,
  monterApplication,
  reinitialiserNavigateur,
} from "./banc";
import { creerServeur, type ServeurFactice } from "./serveurFactice";
import {
  ID_AUTRE_RECETTE,
  ID_RECETTE,
  reponseRetenue,
  tiretsCadratinsDePonctuation,
  uneFicheDeRecette,
  uneRecette,
  unePageDeRecettes,
} from "./gabarits";
import type { PageRecipes } from "../../src/types/RecipeType";

/* Tests d'INTÉGRATION de la liste des recettes (src/views/Recettes.tsx). C'est le test DÉTAILLÉ
 * du patron des listes, que la liste des aliments suit aussi :
 *   • le chargement avant tout « aucune », une panne distincte d'une liste vide, la session
 *     expirée ;
 *   • la recherche, partie une fois la frappe finie, qui ne ramène en page 1 que si elle change ;
 *   • les puces des familles de plats et des filtres, et la page, tout dans l'adresse ;
 *   • la pagination, une page au-delà de la dernière, deux réponses arrivées dans le désordre ;
 *   • le compte en tête, et la carte qui ouvre la fiche.
 */

const URL_LISTE = "/recettes";
const LISTE = /\/api\/recipes(\?|$)/;
const TITRE = "Dahl de lentilles corail, au lait de coco";

const TARTE = uneRecette({
  id: ID_AUTRE_RECETTE,
  title: "Tarte fine aux pommes",
  dish_type: "dessert",
  prep_minutes: 20,
  cook_minutes: 35,
  freezable: false,
  freezer_days: null,
  tags: [],
});

let serveur: ServeurFactice;

function appelsDeListe() {
  return serveur.appels.filter((appel) => appel.methode === "GET" && LISTE.test(appel.url));
}

function parametres(url: string): URLSearchParams {
  return new URLSearchParams(url.split("?")[1] ?? "");
}

// Les paramètres du dernier chargement, en objet : un paramètre répété n'y garde que sa dernière valeur.
function dernierChargement(): Record<string, string> {
  const appels = appelsDeListe();
  return Object.fromEntries(parametres(appels[appels.length - 1].url));
}

function puce(nom: string): HTMLElement {
  return screen.getByRole("button", { name: nom });
}

function champDeRecherche(): HTMLElement {
  return screen.getByLabelText("Rechercher une recette ou un ingrédient");
}

// Une pause réelle, pour constater que RIEN ne part : un délai de frappe qui ne se déclenche pas.
function patienter(ms: number): Promise<void> {
  return new Promise((resoudre) => {
    setTimeout(resoudre, ms);
  });
}

// Un serveur de cent recettes, trois pages : chaque page rend une recette qui porte son numéro.
function installerTroisPages() {
  serveur.quand("GET", LISTE, (appel) => {
    const page = Number(parametres(appel.url).get("page"));
    return {
      statut: 200,
      corps: unePageDeRecettes([uneRecette({ title: `Recette de la page ${page}` })], {
        total: 100,
        page,
      }),
    };
  });
}

beforeEach(() => {
  serveur = creerServeur();
});

afterEach(() => {
  reinitialiserNavigateur();
});

describe("liste des recettes : chargement et cartes", () => {
  itIntegration("se rejoint par son onglet, qui s'y marque actif", async () => {
    serveur.get(LISTE, unePageDeRecettes());
    monterApplication({ url: "/" });
    await screen.findByRole("heading", { name: "Aujourd'hui", level: 1 });

    await userEvent.click(lienDeLaBarre("Recettes"));

    expect(await screen.findByRole("heading", { name: "Mes recettes", level: 1 })).toBeInTheDocument();
    expect(window.location.pathname).toBe(URL_LISTE);
    expect(lienDeLaBarre("Recettes")).toHaveClass("active");
  });

  // Le chargement AVANT « aucune recette » : une liste vide annoncée trop tôt se lirait comme une base vide.
  itIntegration("affiche le chargement avant d'annoncer qu'il n'y a aucune recette", async () => {
    const reponse = reponseRetenue<PageRecipes>();
    serveur.quand("GET", LISTE, async () => ({ statut: 200, corps: await reponse.promesse }));
    monterApplication({ url: URL_LISTE });

    expect(await screen.findByRole("img", { name: "Chargement" })).toBeInTheDocument();
    expect(screen.queryByText(/^Aucune recette/)).toBeNull();
    // Le compte au-dessus du titre attend la réponse : aucun « 0 recette » en vol.
    expect(screen.queryByText(/^0 recette/)).toBeNull();

    reponse.livrer(unePageDeRecettes([]));
    expect(
      await screen.findByText("Aucune recette. Ajoute la première avec « + Recette ».")
    ).toBeInTheDocument();
    expect(screen.getByText("0 recette")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "Chargement" })).toBeNull();
  });

  itIntegration("demande la première page, quarante-huit par quarante-huit, avec le jeton", async () => {
    serveur.get(LISTE, unePageDeRecettes());
    monterApplication({ url: URL_LISTE });

    await screen.findByText(TITRE);
    expect(appelsDeListe()).toHaveLength(1);
    expect(dernierChargement()).toEqual({ page: "1", limit: "48" });
    expect(appelsDeListe()[0].entetes.authorization).toBe(`Bearer ${JETON_DE_TEST}`);
    expect(screen.getByText("1 recette")).toBeInTheDocument();
    // Une seule page : aucune pagination.
    expect(screen.queryByRole("navigation", { name: "Pages des recettes" })).toBeNull();
  });

  /* Chaque carte : son titre en lien vers la fiche, l'énergie d'une portion (un minimum quand un
     ingrédient n'est pas compté), le temps, la conservation et les étiquettes. */
  itIntegration("montre chaque recette en carte, avec son énergie, son temps et ses étiquettes", async () => {
    serveur.get(
      LISTE,
      unePageDeRecettes([uneRecette(), { ...TARTE, kcal_per_serving: 312.4, kcal_complete: false }])
    );
    monterApplication({ url: URL_LISTE });

    const [dahl, tarte] = await screen.findAllByRole("article");
    expect(within(dahl).getByRole("link", { name: TITRE })).toHaveAttribute(
      "href",
      `/recettes/${ID_RECETTE}`
    );
    expect(dahl).toHaveTextContent("540 kcal · 40 min · congelable");
    expect(within(within(dahl).getByRole("list", { name: "Étiquettes" })).getByText("hiver")).toBeInTheDocument();
    expect(within(tarte).getByRole("link", { name: "Tarte fine aux pommes" })).toHaveAttribute(
      "href",
      `/recettes/${ID_AUTRE_RECETTE}`
    );
    expect(tarte).toHaveTextContent("≥ 312 kcal · 55 min");
    expect(within(tarte).queryByRole("list", { name: "Étiquettes" })).toBeNull();
    expect(screen.getByText("2 recettes")).toBeInTheDocument();
    expect(tiretsCadratinsDePonctuation(document.body)).toEqual([]);
  });

  itIntegration("une liste qui n'a pas pu être chargée le dit, sans se faire passer pour vide", async () => {
    serveur.echoue("GET", LISTE, 500, "Erreur interne du serveur.");
    monterApplication({ url: URL_LISTE });

    expect(await screen.findByText("Les recettes n'ont pas pu être chargées.")).toBeInTheDocument();
    expect(screen.getByText("Erreur lors du chargement des recettes.")).toBeInTheDocument();
    expect(screen.queryByText(/^Aucune recette/)).toBeNull();
    expect(screen.queryByText(/^\d+ recette/)).toBeNull();
  });

  itIntegration("une session expirée (401) ramène à la connexion, sans message d'échec", async () => {
    serveur.echoue("GET", LISTE, 401, "Jeton invalide ou expiré.");
    monterApplication({ url: URL_LISTE });

    expect(await screen.findByText("Ta session a expiré, reconnecte-toi.")).toBeInTheDocument();
    expect(screen.queryByText("Erreur lors du chargement des recettes.")).toBeNull();
  });

  itIntegration("un clic sur le titre d'une carte ouvre la fiche de la recette", async () => {
    serveur.get(LISTE, unePageDeRecettes());
    serveur.get(`/api/recipes/${ID_RECETTE}`, uneFicheDeRecette());
    monterApplication({ url: URL_LISTE });

    await userEvent.click(await screen.findByRole("link", { name: TITRE }));

    expect(await screen.findByRole("heading", { name: TITRE, level: 1 })).toBeInTheDocument();
    expect(window.location.pathname).toBe(`/recettes/${ID_RECETTE}`);
  });

  /* Une recherche tapée vite, ou deux puces choisies coup sur coup, lancent deux demandes dont les
     réponses n'arrivent pas forcément dans l'ordre : seule la DERNIÈRE demande s'affiche. */
  itIntegration("une réponse arrivée après la suivante est ignorée", async () => {
    const premiere = reponseRetenue<PageRecipes>();
    serveur.quand("GET", LISTE, async (appel) => {
      if (parametres(appel.url).getAll("dish_type").length === 0) {
        return { statut: 200, corps: await premiere.promesse };
      }
      return { statut: 200, corps: unePageDeRecettes([TARTE]) };
    });
    monterApplication({ url: URL_LISTE });
    await screen.findByRole("img", { name: "Chargement" });

    await userEvent.click(puce("Desserts"));
    expect(await screen.findByText("Tarte fine aux pommes")).toBeInTheDocument();

    premiere.livrer(unePageDeRecettes([uneRecette()], { total: 1 }));
    await patienter(50);

    expect(screen.queryByText(TITRE)).toBeNull();
    expect(screen.getByText("Tarte fine aux pommes")).toBeInTheDocument();
    expect(screen.getByText("1 recette trouvée")).toBeInTheDocument();
  });
});

describe("liste des recettes : recherche", () => {
  /* La recherche part une fois la frappe finie : une demande par touche serait inutile. Elle porte
     sur le titre ET sur les ingrédients, côté serveur. */
  itIntegration("attend la fin de la frappe, envoie le terme et l'inscrit dans l'adresse", async () => {
    serveur.get(LISTE, unePageDeRecettes());
    monterApplication({ url: URL_LISTE });
    await screen.findByText(TITRE);

    fireEvent.change(champDeRecherche(), { target: { value: "len" } });
    fireEvent.change(champDeRecherche(), { target: { value: "lentilles" } });
    expect(appelsDeListe()).toHaveLength(1);

    await waitFor(() => {
      expect(appelsDeListe()).toHaveLength(2);
    });
    expect(dernierChargement()).toEqual({ page: "1", limit: "48", search: "lentilles" });
    await waitFor(() => {
      expect(window.location.search).toBe("?search=lentilles");
    });
    expect(await screen.findByText("1 recette trouvée")).toBeInTheDocument();
  });

  itIntegration("une recherche sans résultat le dit, sans laisser croire à une base vide", async () => {
    serveur.get(LISTE, unePageDeRecettes([]));
    monterApplication({ url: "/recettes?search=introuvable" });

    expect(await screen.findByText("Aucune recette ne correspond à la recherche.")).toBeInTheDocument();
    expect(screen.getByText("0 recette trouvée")).toBeInTheDocument();
    expect(dernierChargement().search).toBe("introuvable");
    expect(champDeRecherche()).toHaveValue("introuvable");
  });

  /* Revenir à une liste en page 2 avec sa recherche ne doit pas la ramener en page 1 : seule une
     recherche MODIFIÉE le fait. Une saisie revenue à son terme d'avant n'en est pas une. */
  itIntegration("ne ramène en page 1 que si la recherche change", async () => {
    installerTroisPages();
    monterApplication({ url: "/recettes?page=2&search=dahl" });

    expect(await screen.findByText("Page 2 sur 3")).toBeInTheDocument();
    expect(dernierChargement()).toEqual({ page: "2", limit: "48", search: "dahl" });

    fireEvent.change(champDeRecherche(), { target: { value: "dahlx" } });
    fireEvent.change(champDeRecherche(), { target: { value: "dahl" } });
    await patienter(400);
    expect(appelsDeListe()).toHaveLength(1);
    expect(window.location.search).toBe("?page=2&search=dahl");

    fireEvent.change(champDeRecherche(), { target: { value: "dal" } });
    await waitFor(() => {
      expect(appelsDeListe()).toHaveLength(2);
    });
    expect(dernierChargement()).toEqual({ page: "1", limit: "48", search: "dal" });
    await waitFor(() => {
      expect(window.location.search).toBe("?search=dal");
    });
  });
});

describe("liste des recettes : familles et filtres", () => {
  // « Entrées & salades » réunit deux types : les deux partent, le serveur rend l'un OU l'autre.
  itIntegration("une famille envoie chacun de ses types, et « Tout » les retire", async () => {
    serveur.get(LISTE, unePageDeRecettes());
    monterApplication({ url: URL_LISTE });
    await screen.findByText(TITRE);
    expect(puce("Tout")).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(puce("Entrées & salades"));
    await waitFor(() => {
      expect(appelsDeListe()).toHaveLength(2);
    });
    const entrees = parametres(appelsDeListe()[1].url);
    expect(entrees.getAll("dish_type")).toEqual(["starter", "salad"]);
    expect(entrees.get("page")).toBe("1");
    expect(puce("Entrées & salades")).toHaveAttribute("aria-pressed", "true");
    expect(puce("Tout")).toHaveAttribute("aria-pressed", "false");
    await waitFor(() => {
      expect(window.location.search).toBe("?famille=entrees");
    });
    expect(await screen.findByText("1 recette trouvée")).toBeInTheDocument();

    await userEvent.click(puce("Desserts"));
    await waitFor(() => {
      expect(appelsDeListe()).toHaveLength(3);
    });
    expect(parametres(appelsDeListe()[2].url).getAll("dish_type")).toEqual(["dessert"]);
    expect(puce("Entrées & salades")).toHaveAttribute("aria-pressed", "false");

    await userEvent.click(puce("Tout"));
    await waitFor(() => {
      expect(appelsDeListe()).toHaveLength(4);
    });
    expect(dernierChargement()).toEqual({ page: "1", limit: "48" });
    expect(puce("Tout")).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => {
      expect(window.location.search).toBe("");
    });
  });

  // Les deux filtres s'ajoutent à la famille et à la recherche, et se retirent d'un second clic.
  itIntegration("« ≤ 30 min » et « Congelable » s'ajoutent et se retirent, dans l'adresse aussi", async () => {
    serveur.get(LISTE, unePageDeRecettes());
    monterApplication({ url: URL_LISTE });
    await screen.findByText(TITRE);

    await userEvent.click(puce("≤ 30 min"));
    await waitFor(() => {
      expect(dernierChargement()).toEqual({ page: "1", limit: "48", max_minutes: "30" });
    });
    await userEvent.click(puce("Congelable"));
    await waitFor(() => {
      expect(dernierChargement()).toEqual({
        page: "1",
        limit: "48",
        max_minutes: "30",
        freezable: "true",
      });
    });
    expect(puce("≤ 30 min")).toHaveAttribute("aria-pressed", "true");
    expect(puce("Congelable")).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => {
      expect(window.location.search).toBe("?rapide=1&congelable=1");
    });

    await userEvent.click(puce("≤ 30 min"));
    await waitFor(() => {
      expect(dernierChargement()).toEqual({ page: "1", limit: "48", freezable: "true" });
    });
    expect(puce("≤ 30 min")).toHaveAttribute("aria-pressed", "false");
    await waitFor(() => {
      expect(window.location.search).toBe("?congelable=1");
    });
  });

  // Un filtre changé ramène en page 1 : la page d'avant ne veut plus rien dire.
  itIntegration("un filtre changé ramène en page 1", async () => {
    installerTroisPages();
    monterApplication({ url: "/recettes?page=2" });
    expect(await screen.findByText("Page 2 sur 3")).toBeInTheDocument();

    await userEvent.click(puce("Congelable"));

    await waitFor(() => {
      expect(dernierChargement()).toEqual({ page: "1", limit: "48", freezable: "true" });
    });
    await waitFor(() => {
      expect(window.location.search).toBe("?congelable=1");
    });
  });

  // L'adresse porte tout : une liste rouverte, ou retrouvée par le retour, est celle qu'on a laissée.
  itIntegration("l'adresse rend la recherche, la famille, les filtres et la page", async () => {
    serveur.quand("GET", LISTE, (appel) => ({
      statut: 200,
      corps: unePageDeRecettes([TARTE], { total: 60, page: Number(parametres(appel.url).get("page")) }),
    }));
    monterApplication({ url: "/recettes?page=2&search=tarte&famille=desserts&rapide=1&congelable=1" });

    expect(await screen.findByText("Page 2 sur 2")).toBeInTheDocument();
    expect(dernierChargement()).toEqual({
      page: "2",
      limit: "48",
      search: "tarte",
      dish_type: "dessert",
      max_minutes: "30",
      freezable: "true",
    });
    expect(champDeRecherche()).toHaveValue("tarte");
    expect(puce("Desserts")).toHaveAttribute("aria-pressed", "true");
    expect(puce("≤ 30 min")).toHaveAttribute("aria-pressed", "true");
    expect(puce("Congelable")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("60 recettes trouvées")).toBeInTheDocument();
    expect(window.location.search).toBe("?page=2&search=tarte&famille=desserts&rapide=1&congelable=1");
  });

  // Une adresse recopiée de travers ne filtre sur rien d'inventé : la famille inconnue s'efface.
  itIntegration("une famille inconnue dans l'adresse est ignorée", async () => {
    serveur.get(LISTE, unePageDeRecettes());
    monterApplication({ url: "/recettes?famille=inconnue" });

    await screen.findByText(TITRE);
    expect(dernierChargement()).toEqual({ page: "1", limit: "48" });
    expect(puce("Tout")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("1 recette")).toBeInTheDocument();
    await waitFor(() => {
      expect(window.location.search).toBe("");
    });
  });
});

describe("liste des recettes : pagination", () => {
  itIntegration("passe à la page suivante et à la précédente, chacune dans l'adresse", async () => {
    installerTroisPages();
    monterApplication({ url: URL_LISTE });

    expect(await screen.findByText("Page 1 sur 3")).toBeInTheDocument();
    expect(screen.getByText("100 recettes")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Page précédente" })).toBeDisabled();

    await userEvent.click(screen.getByRole("button", { name: "Page suivante" }));
    expect(await screen.findByText("Page 2 sur 3")).toBeInTheDocument();
    expect(screen.getByText("Recette de la page 2")).toBeInTheDocument();
    expect(dernierChargement()).toEqual({ page: "2", limit: "48" });
    expect(window.location.search).toBe("?page=2");

    await userEvent.click(screen.getByRole("button", { name: "Page suivante" }));
    expect(await screen.findByText("Page 3 sur 3")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Page suivante" })).toBeDisabled();

    await userEvent.click(screen.getByRole("button", { name: "Page précédente" }));
    expect(await screen.findByText("Page 2 sur 3")).toBeInTheDocument();
    expect(dernierChargement()).toEqual({ page: "2", limit: "48" });
  });

  itIntegration("une page au-delà de la dernière ramène à la dernière page", async () => {
    serveur.quand("GET", LISTE, (appel) => {
      const page = Number(parametres(appel.url).get("page"));
      const recettes = page === 3 ? [uneRecette({ title: "Velouté de potimarron" })] : [];
      return { statut: 200, corps: unePageDeRecettes(recettes, { total: 100, page }) };
    });
    monterApplication({ url: "/recettes?page=9" });

    expect(await screen.findByText("Velouté de potimarron")).toBeInTheDocument();
    expect(screen.getByText("Page 3 sur 3")).toBeInTheDocument();
    await waitFor(() => {
      expect(window.location.search).toBe("?page=3");
    });
  });
});
