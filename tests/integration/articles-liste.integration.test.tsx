import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, vi } from "vitest";
import {
  fenetreIntitulee,
  itIntegration,
  JETON_DE_TEST,
  monterApplication,
  reinitialiserNavigateur,
} from "./banc";
import { creerServeur, type ServeurFactice } from "./serveurFactice";
import {
  ID_ARTICLE,
  ID_AUTRE_ARTICLE,
  reponseRetenue,
  tiretsCadratinsDePonctuation,
  unArticle,
  unePageDArticles,
} from "./gabarits";
import type { Article, PageArticles } from "../../src/types/ArticleType";

/* Tests d'INTÉGRATION de la liste des articles (src/views/Articles.tsx), le patron d'une page de
 * liste :
 *   • la recherche et la page vivent dans l'ADRESSE ;
 *   • la recherche attend la fin de la frappe avant d'interroger le serveur ;
 *   • le tableau affiche son chargement, jamais « aucun article » avant la première réponse ;
 *   • la création passe par une fenêtre, chaque erreur sous son champ, et rien n'est annoncé
 *     avant la réponse du serveur.
 *
 * Branches laissées NON couvertes, avec leur démonstration : la garde « if (!token) return » de
 * handleCreate. UserProvider rend l'écran de connexion à la place de TOUTE l'application dès que
 * le jeton manque : la vue n'est jamais montée sans jeton, et le bouton « Créer » avec elle.
 */

const URL_LISTE = "/articles";
// La liste seule (avec ou sans paramètres), jamais la fiche d'un article.
const LISTE = /\/api\/articles(\?|$)/;
const CREATION = /\/api\/articles$/;

let serveur: ServeurFactice;

function installerListe(articles: Article[] = [unArticle()], total?: number) {
  serveur.get(LISTE, unePageDArticles(articles, total === undefined ? {} : { total }));
}

function appelsDeListe() {
  return serveur.appels.filter((appel) => appel.methode === "GET" && LISTE.test(appel.url));
}

function parametres(url: string): Record<string, string> {
  return Object.fromEntries(new URLSearchParams(url.split("?")[1] ?? ""));
}

function corpsDuTableau(): HTMLElement {
  return document.querySelector("tbody") as HTMLElement;
}

function fenetreDeCreation(): HTMLElement {
  return fenetreIntitulee("Ajouter un article");
}

async function ouvrirLaCreation(): Promise<HTMLElement> {
  await userEvent.click(await screen.findByRole("button", { name: "Ajouter un article" }));
  await screen.findByRole("heading", { name: "Ajouter un article" });
  return fenetreDeCreation();
}

// Remplit la fenêtre de création ; le prix se tape avec un point, comme dans un champ numérique.
async function remplir(
  fenetre: HTMLElement,
  saisie: { reference?: string; nom?: string; prix?: string; commentaire?: string }
) {
  if (saisie.reference) await userEvent.type(within(fenetre).getByLabelText("Référence"), saisie.reference);
  if (saisie.prix) await userEvent.type(within(fenetre).getByLabelText("Prix (€)"), saisie.prix);
  if (saisie.nom) await userEvent.type(within(fenetre).getByLabelText("Nom"), saisie.nom);
  if (saisie.commentaire) {
    await userEvent.type(within(fenetre).getByLabelText("Commentaire"), saisie.commentaire);
  }
}

beforeEach(() => {
  serveur = creerServeur();
});

afterEach(() => {
  reinitialiserNavigateur();
});

describe("liste des articles : chargement", () => {
  /* Le tableau affiche son chargement AVANT de pouvoir dire « aucun article » : une liste vide
     annoncée le temps de la première réponse se lirait comme une base vide. */
  itIntegration("affiche le chargement avant d'annoncer « aucun article »", async () => {
    const reponse = reponseRetenue<PageArticles>();
    serveur.quand("GET", LISTE, async () => ({ statut: 200, corps: await reponse.promesse }));
    monterApplication({ url: URL_LISTE });

    expect(await screen.findByRole("heading", { name: "Articles", level: 1 })).toBeInTheDocument();
    expect(await screen.findByText("Chargement…")).toBeInTheDocument();
    expect(screen.queryByText("Aucun article.")).toBeNull();
    expect(document.querySelector(".data-table")).toHaveClass("data-table--loading");

    reponse.livrer(unePageDArticles([]));
    expect(await screen.findByText("Aucun article.")).toBeInTheDocument();
    expect(screen.queryByText("Chargement…")).toBeNull();
    expect(document.querySelector(".data-table")).not.toHaveClass("data-table--loading");
  });

  itIntegration("demande la première page, dix par dix, avec le jeton et sans recherche", async () => {
    installerListe();
    monterApplication({ url: URL_LISTE });

    await screen.findByText("Stylo bille bleu");
    expect(appelsDeListe()).toHaveLength(1);
    const appel = appelsDeListe()[0];
    expect(parametres(appel.url)).toEqual({ page: "1", limit: "10" });
    expect(appel.entetes.authorization).toBe(`Bearer ${JETON_DE_TEST}`);
    // L'adresse reste nue : ni page 1 ni recherche vide n'y sont écrites.
    expect(window.location.pathname + window.location.search).toBe(URL_LISTE);
  });

  itIntegration("montre chaque article : référence, nom et prix au centime", async () => {
    installerListe([
      unArticle(),
      unArticle({
        id: ID_AUTRE_ARTICLE,
        reference: "REF-002",
        name: "Cahier ligné",
        price: null,
        is_active: false,
      }),
      unArticle({ id: "0f0e0d0c-0b0a-4908-8706-050403020100", reference: "REF-003", name: "Gomme", price: 0 }),
    ]);
    monterApplication({ url: URL_LISTE });

    const stylo = (await screen.findByText("Stylo bille bleu")).closest("tr") as HTMLElement;
    expect(within(stylo).getByText("REF-001")).toHaveClass("ar-ref");
    expect(stylo.textContent?.replace(/\s/g, " ")).toContain("1,50 €");

    // Un prix absent se lit « — ».
    const cahier = screen.getByText("Cahier ligné").closest("tr") as HTMLElement;
    expect(within(cahier).getByText("—")).toBeInTheDocument();
    // Zéro est un prix, pas une absence.
    const gomme = screen.getByText("Gomme").closest("tr") as HTMLElement;
    expect(gomme.textContent?.replace(/\s/g, " ")).toContain("0,00 €");

    expect(
      Array.from(document.querySelectorAll("thead th")).map((th) => th.textContent)
    ).toEqual(["Référence", "Nom", "Prix", "Statut"]);
    // Tout tient en une page : aucune pagination.
    expect(screen.queryByLabelText("Page actuelle")).toBeNull();
  });

  /* Dans un tableau, un statut est une PASTILLE, jamais un texte : la couleur se lit d'un coup
     d'œil sur toute la colonne, et le libellé reste à portée, en infobulle. */
  itIntegration("montre le statut en pastille de couleur, son libellé en infobulle", async () => {
    installerListe([
      unArticle(),
      unArticle({ id: ID_AUTRE_ARTICLE, reference: "REF-002", name: "Cahier ligné", is_active: false }),
    ]);
    monterApplication({ url: URL_LISTE });

    const stylo = (await screen.findByText("Stylo bille bleu")).closest("tr") as HTMLElement;
    const cahier = screen.getByText("Cahier ligné").closest("tr") as HTMLElement;
    const pastilleActive = stylo.querySelector(".ar-cellule-statut .badge") as HTMLElement;
    const pastilleInactive = cahier.querySelector(".ar-cellule-statut .badge") as HTMLElement;
    expect(pastilleActive).toHaveClass("badge--success");
    expect(pastilleInactive).toHaveClass("badge--default");
    // Aucun texte dans la colonne : ni dans la pastille, ni à côté.
    expect(pastilleActive.querySelector(".badge__label")).toBeNull();
    expect(within(corpsDuTableau()).queryByText("Actif")).toBeNull();
    expect(within(corpsDuTableau()).queryByText("Inactif")).toBeNull();

    await userEvent.hover(pastilleActive);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Actif");
    await userEvent.unhover(pastilleActive);
    await waitFor(() => {
      expect(screen.queryByRole("tooltip")).toBeNull();
    });

    await userEvent.hover(pastilleInactive);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Inactif");
  });

  itIntegration("une panne du serveur est signalée", async () => {
    serveur.echoue("GET", LISTE, 500, "Erreur interne du serveur.");
    monterApplication({ url: URL_LISTE });

    expect(await screen.findByText("Erreur lors du chargement des articles.")).toBeInTheDocument();
    expect(screen.queryByText("Erreur interne du serveur.")).toBeNull();
    expect(screen.queryByText("Chargement…")).toBeNull();
  });

  itIntegration("n'écrit aucun tiret cadratin de ponctuation dans ses textes", async () => {
    installerListe();
    const { container } = monterApplication({ url: URL_LISTE });

    await screen.findByText("Stylo bille bleu");
    await ouvrirLaCreation();
    expect(tiretsCadratinsDePonctuation(container)).toEqual([]);
    expect(tiretsCadratinsDePonctuation(fenetreDeCreation())).toEqual([]);
  });
});

describe("liste des articles : recherche", () => {
  /* La recherche attend la fin de la frappe : une requête par touche serait inutile, et la liste
     clignoterait à chaque lettre. */
  itIntegration("attend la fin de la frappe avant d'interroger le serveur", async () => {
    installerListe();
    monterApplication({ url: URL_LISTE });
    await screen.findByText("Stylo bille bleu");
    const champ = screen.getByLabelText("Rechercher un article (nom, référence)");

    // Deux frappes coup sur coup : la première n'a pas le temps de partir.
    const debut = Date.now();
    fireEvent.change(champ, { target: { value: "sty" } });
    fireEvent.change(champ, { target: { value: "stylo" } });
    expect(appelsDeListe()).toHaveLength(1);
    expect(window.location.search).toBe("");

    await waitFor(() => {
      expect(appelsDeListe()).toHaveLength(2);
    });
    // Pas avant le délai laissé à la frappe, et une seule requête pour toute la saisie.
    expect(Date.now() - debut).toBeGreaterThanOrEqual(290);
    expect(parametres(appelsDeListe()[1].url)).toEqual({ page: "1", limit: "10", search: "stylo" });
    expect(appelsDeListe().some((appel) => parametres(appel.url).search === "sty")).toBe(false);
    // La recherche s'inscrit dans l'adresse : un lien copié ouvre la même vue.
    await waitFor(() => {
      expect(window.location.search).toBe("?search=stylo");
    });
  });

  itIntegration("une recherche tapée au clavier ne part qu'une fois, complète", async () => {
    installerListe();
    monterApplication({ url: URL_LISTE });
    await screen.findByText("Stylo bille bleu");

    await userEvent.type(screen.getByLabelText("Rechercher un article (nom, référence)"), "cahier");

    await waitFor(() => {
      expect(parametres(appelsDeListe().at(-1)?.url ?? "").search).toBe("cahier");
    });
    expect(window.location.search).toBe("?search=cahier");
  });

  itIntegration("une recherche sans résultat le dit, sans laisser croire à une base vide", async () => {
    installerListe();
    monterApplication({ url: URL_LISTE });
    await screen.findByText("Stylo bille bleu");

    serveur.get(LISTE, unePageDArticles([]));
    fireEvent.change(screen.getByLabelText("Rechercher un article (nom, référence)"), {
      target: { value: "introuvable" },
    });

    expect(
      await screen.findByText("Aucun article ne correspond à la recherche.")
    ).toBeInTheDocument();
    expect(screen.queryByText("Aucun article.")).toBeNull();
  });

  itIntegration("effacer la recherche rend la liste entière et nettoie l'adresse", async () => {
    installerListe();
    monterApplication({ url: `${URL_LISTE}?search=stylo` });
    await screen.findByText("Stylo bille bleu");
    expect(screen.getByLabelText("Rechercher un article (nom, référence)")).toHaveValue("stylo");

    fireEvent.change(screen.getByLabelText("Rechercher un article (nom, référence)"), {
      target: { value: "" },
    });

    await waitFor(() => {
      expect(appelsDeListe()).toHaveLength(2);
    });
    expect(parametres(appelsDeListe()[1].url)).toEqual({ page: "1", limit: "10" });
    await waitFor(() => {
      expect(window.location.search).toBe("");
    });
  });

  /* Seule une recherche MODIFIÉE ramène en page 1 : en tapant une recherche depuis la page 2, on
     repart de la tête des résultats, et la page quitte l'adresse. */
  itIntegration("une recherche modifiée ramène à la première page", async () => {
    installerListe([unArticle()], 25);
    monterApplication({ url: `${URL_LISTE}?page=2` });
    await screen.findByText("Stylo bille bleu");
    expect(parametres(appelsDeListe()[0].url).page).toBe("2");

    fireEvent.change(screen.getByLabelText("Rechercher un article (nom, référence)"), {
      target: { value: "stylo" },
    });

    await waitFor(() => {
      expect(appelsDeListe()).toHaveLength(2);
    });
    expect(parametres(appelsDeListe()[1].url)).toEqual({ page: "1", limit: "10", search: "stylo" });
    await waitFor(() => {
      expect(window.location.search).toBe("?search=stylo");
    });
    expect(screen.getByLabelText("Page actuelle")).toHaveValue("1");
  });
});

describe("liste des articles : état porté par l'adresse", () => {
  /* Au montage, la recherche et la page lues dans l'adresse sont DÉJÀ appliquées : remettre la
     page à 1 renverrait toujours en tête de liste au retour d'une fiche, et chargerait la liste
     deux fois. */
  /* Horloge simulée dès le montage : un minuteur de frappe posé à tort serait avancé à coup sûr,
     là où une attente réelle pouvait passer à côté sur un poste lent. Elle avance aussi avec le
     temps réel, pour les attentes de la bibliothèque de test. */
  itIntegration("relit la recherche et la page dans l'adresse, et ne charge qu'une fois", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      installerListe([unArticle({ name: "Cahier ligné" })], 37);
      monterApplication({ url: `${URL_LISTE}?page=3&search=cahier` });

      await screen.findByText("Cahier ligné");
      expect(screen.getByLabelText("Rechercher un article (nom, référence)")).toHaveValue("cahier");
      expect(screen.getByLabelText("Page actuelle")).toHaveValue("3");
      // Au-delà du délai de la frappe, qui ne doit rien relancer ni ramener en page 1.
      act(() => {
        vi.advanceTimersByTime(400);
      });
      expect(appelsDeListe()).toHaveLength(1);
      expect(parametres(appelsDeListe()[0].url)).toEqual({ page: "3", limit: "10", search: "cahier" });
      expect(window.location.search).toBe("?page=3&search=cahier");
    } finally {
      vi.useRealTimers();
    }
  });

  // Une page illisible dans l'adresse viderait le tableau en silence : elle est ramenée à 1.
  itIntegration("ramène à la première page une page illisible dans l'adresse", async () => {
    installerListe();
    monterApplication({ url: `${URL_LISTE}?page=abc` });

    await screen.findByText("Stylo bille bleu");
    expect(parametres(appelsDeListe()[0].url).page).toBe("1");
    await waitFor(() => {
      expect(window.location.search).toBe("");
    });
  });

  itIntegration("la pagination feuillette la liste et s'inscrit dans l'adresse", async () => {
    installerListe([unArticle()], 25);
    monterApplication({ url: URL_LISTE });
    await screen.findByText("Stylo bille bleu");
    expect(screen.getByText("/ 3")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Page précédente" })).toBeDisabled();

    await userEvent.click(screen.getByRole("button", { name: "Page suivante" }));

    await waitFor(() => {
      expect(appelsDeListe()).toHaveLength(2);
    });
    expect(parametres(appelsDeListe()[1].url)).toEqual({ page: "2", limit: "10" });
    await waitFor(() => {
      expect(window.location.search).toBe("?page=2");
    });

    await userEvent.click(screen.getByRole("button", { name: "Dernière page" }));
    await waitFor(() => {
      expect(window.location.search).toBe("?page=3");
    });
    expect(parametres(appelsDeListe().at(-1)?.url ?? "").page).toBe("3");
    expect(screen.getByRole("button", { name: "Page suivante" })).toBeDisabled();

    // Revenue en première page, l'adresse redevient nue.
    await userEvent.click(screen.getByRole("button", { name: "Première page" }));
    await waitFor(() => {
      expect(window.location.search).toBe("");
    });
  });

  itIntegration("garde la recherche en changeant de page", async () => {
    installerListe([unArticle()], 25);
    monterApplication({ url: `${URL_LISTE}?search=stylo` });
    await screen.findByText("Stylo bille bleu");

    await userEvent.click(screen.getByRole("button", { name: "Page suivante" }));

    await waitFor(() => {
      expect(window.location.search).toBe("?page=2&search=stylo");
    });
    expect(parametres(appelsDeListe().at(-1)?.url ?? "")).toEqual({
      page: "2",
      limit: "10",
      search: "stylo",
    });
  });

  itIntegration("garde la page affichée pendant le chargement de la suivante", async () => {
    const suite = reponseRetenue<PageArticles>();
    let appels = 0;
    serveur.quand("GET", LISTE, async () => {
      appels += 1;
      if (appels === 1) return { statut: 200, corps: unePageDArticles([unArticle()], { total: 25 }) };
      return { statut: 200, corps: await suite.promesse };
    });
    monterApplication({ url: URL_LISTE });
    await screen.findByText("Stylo bille bleu");

    await userEvent.click(screen.getByRole("button", { name: "Page suivante" }));

    // Pendant l'appel : la page précédente reste lisible, sans « aucun article » ni tableau vide.
    await waitFor(() => {
      expect(document.querySelector(".data-table")).toHaveClass("data-table--loading");
    });
    expect(screen.getByText("Stylo bille bleu")).toBeInTheDocument();
    expect(screen.queryByText("Aucun article.")).toBeNull();

    suite.livrer(
      unePageDArticles([unArticle({ id: ID_AUTRE_ARTICLE, name: "Cahier ligné" })], {
        total: 25,
        page: 2,
      })
    );
    expect(await screen.findByText("Cahier ligné")).toBeInTheDocument();
    expect(screen.queryByText("Stylo bille bleu")).toBeNull();
  });
});

describe("liste des articles : ouverture d'une fiche", () => {
  itIntegration("un clic sur une ligne ouvre la fiche de l'article", async () => {
    installerListe();
    serveur.get(`/api/articles/${ID_ARTICLE}`, unArticle());
    monterApplication({ url: URL_LISTE });

    await userEvent.click(await screen.findByText("Stylo bille bleu"));

    expect(
      await screen.findByRole("heading", { name: "Stylo bille bleu", level: 1 })
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe(`/articles/${ID_ARTICLE}`);
  });

  itIntegration("une ligne s'ouvre aussi au clavier", async () => {
    installerListe();
    serveur.get(`/api/articles/${ID_ARTICLE}`, unArticle());
    monterApplication({ url: URL_LISTE });

    const ligne = (await screen.findByText("Stylo bille bleu")).closest("tr") as HTMLElement;
    expect(ligne).toHaveAttribute("tabindex", "0");
    ligne.focus();
    await userEvent.keyboard("{Enter}");

    expect(
      await screen.findByRole("heading", { name: "Stylo bille bleu", level: 1 })
    ).toBeInTheDocument();
  });
});

describe("création d'un article : le formulaire", () => {
  itIntegration("s'ouvre sur un formulaire vide, actif par défaut, le curseur dans la référence", async () => {
    installerListe();
    monterApplication({ url: URL_LISTE });

    const fenetre = await ouvrirLaCreation();

    expect(within(fenetre).getByLabelText("Référence")).toHaveValue("");
    expect(within(fenetre).getByLabelText("Référence")).toHaveFocus();
    expect(within(fenetre).getByLabelText("Prix (€)")).toHaveValue(null);
    expect(within(fenetre).getByLabelText("Nom")).toHaveValue("");
    expect(within(fenetre).getByLabelText("Commentaire")).toHaveValue("");
    expect(within(fenetre).getByRole("checkbox", { name: "Article actif" })).toBeChecked();
    expect(serveur.appels.filter((a) => a.methode === "POST")).toHaveLength(0);
  });

  /* Chaque erreur s'affiche SOUS SON CHAMP, toutes à la fois, et rien ne part tant qu'il en
     reste une. */
  itIntegration("dit chaque champ manquant sous lui, sans appel au serveur", async () => {
    installerListe();
    monterApplication({ url: URL_LISTE });
    const fenetre = await ouvrirLaCreation();

    await userEvent.click(within(fenetre).getByRole("button", { name: "Créer" }));

    expect(within(fenetre).getByLabelText("Référence")).toHaveAccessibleDescription(
      "Saisis une référence."
    );
    expect(within(fenetre).getByLabelText("Nom")).toHaveAccessibleDescription("Saisis un nom.");
    expect(within(fenetre).getByLabelText("Référence")).toBeInvalid();
    expect(serveur.appels.filter((a) => a.methode === "POST")).toHaveLength(0);
    // La fenêtre reste ouverte, et aucun succès n'est annoncé.
    expect(screen.getByRole("heading", { name: "Ajouter un article" })).toBeInTheDocument();
    expect(screen.queryByText("Article créé.")).toBeNull();

    // Reprendre la saisie efface les erreurs ; elles reviendront au prochain envoi s'il en reste.
    await userEvent.type(within(fenetre).getByLabelText("Référence"), "R");
    expect(within(fenetre).getByLabelText("Référence")).not.toBeInvalid();
    expect(within(fenetre).queryByText("Saisis un nom.")).toBeNull();

    await userEvent.click(within(fenetre).getByRole("button", { name: "Créer" }));
    expect(within(fenetre).getByLabelText("Nom")).toHaveAccessibleDescription("Saisis un nom.");
    expect(within(fenetre).getByLabelText("Référence")).not.toBeInvalid();
    expect(serveur.appels.filter((a) => a.methode === "POST")).toHaveLength(0);
  });

  itIntegration("refuse une référence ou un nom faits d'espaces, ou trop longs", async () => {
    installerListe();
    monterApplication({ url: URL_LISTE });
    const fenetre = await ouvrirLaCreation();

    await userEvent.type(within(fenetre).getByLabelText("Référence"), "   ");
    await userEvent.click(within(fenetre).getByLabelText("Nom"));
    await userEvent.paste("N".repeat(256));
    await userEvent.click(within(fenetre).getByRole("button", { name: "Créer" }));

    expect(within(fenetre).getByLabelText("Référence")).toHaveAccessibleDescription(
      "Saisis une référence."
    );
    expect(within(fenetre).getByLabelText("Nom")).toHaveAccessibleDescription(
      "255 caractères au plus."
    );

    await userEvent.clear(within(fenetre).getByLabelText("Référence"));
    await userEvent.paste("R".repeat(65));
    await userEvent.click(within(fenetre).getByRole("button", { name: "Créer" }));
    expect(within(fenetre).getByLabelText("Référence")).toHaveAccessibleDescription(
      "64 caractères au plus."
    );
    expect(serveur.appels.filter((a) => a.methode === "POST")).toHaveLength(0);
  });

  itIntegration("« Annuler » referme la fenêtre, et la rouvrir repart d'un formulaire vide", async () => {
    installerListe();
    monterApplication({ url: URL_LISTE });
    let fenetre = await ouvrirLaCreation();
    await remplir(fenetre, { reference: "REF-009", nom: "Brouillon" });
    await userEvent.click(within(fenetre).getByRole("checkbox", { name: "Article actif" }));
    await userEvent.click(within(fenetre).getByRole("button", { name: "Créer" }));

    await userEvent.click(within(fenetre).getByRole("button", { name: "Annuler" }));
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Ajouter un article" })).toBeNull();
    });

    fenetre = await ouvrirLaCreation();
    expect(within(fenetre).getByLabelText("Référence")).toHaveValue("");
    expect(within(fenetre).getByLabelText("Nom")).toHaveValue("");
    expect(within(fenetre).getByRole("checkbox", { name: "Article actif" })).toBeChecked();
    expect(within(fenetre).queryByText(/Saisis /)).toBeNull();
  });

  itIntegration("se referme par sa croix et par la touche Échap, sans rien envoyer", async () => {
    installerListe();
    monterApplication({ url: URL_LISTE });

    const fenetre = await ouvrirLaCreation();
    await userEvent.click(within(fenetre).getByRole("button", { name: "Fermer la fenêtre" }));
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Ajouter un article" })).toBeNull();
    });

    await ouvrirLaCreation();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Ajouter un article" })).toBeNull();
    });
    expect(serveur.appels.filter((a) => a.methode === "POST")).toHaveLength(0);
  });
});

describe("création d'un article : l'envoi", () => {
  /* ⚠ RIEN N'EST ANNONCÉ AVANT LA RÉPONSE DU SERVEUR : ni succès, ni fermeture, ni relecture. */
  itIntegration("envoie la saisie nettoyée, puis annonce, referme et relit après la réponse", async () => {
    const reponse = reponseRetenue<Article>();
    installerListe();
    serveur.quand("POST", CREATION, async () => ({ statut: 201, corps: await reponse.promesse }));
    monterApplication({ url: URL_LISTE });
    const fenetre = await ouvrirLaCreation();
    await remplir(fenetre, {
      reference: "  REF-002 ",
      prix: "4.5",
      nom: " Cahier ligné  ",
      commentaire: "  96 pages ",
    });

    await userEvent.click(within(fenetre).getByRole("button", { name: "Créer" }));

    await waitFor(() => {
      expect(serveur.appels.filter((a) => a.methode === "POST")).toHaveLength(1);
    });
    const appel = serveur.appels.filter((a) => a.methode === "POST")[0];
    expect(appel.url).toMatch(CREATION);
    expect(appel.entetes.authorization).toBe(`Bearer ${JETON_DE_TEST}`);
    // Textes sans espaces de bord, prix en nombre.
    expect(appel.corps).toEqual({
      reference: "REF-002",
      name: "Cahier ligné",
      price: 4.5,
      comment: "96 pages",
      is_active: true,
    });
    // En vol : aucun succès, la fenêtre attend, ses champs sont verrouillés, la liste n'est pas relue.
    expect(screen.queryByText("Article créé.")).toBeNull();
    expect(screen.getByRole("heading", { name: "Ajouter un article" })).toBeInTheDocument();
    expect(within(fenetre).getByLabelText("Référence")).toBeDisabled();
    expect(within(fenetre).getByRole("button", { name: "Annuler" })).toBeDisabled();
    expect(within(fenetre).getByRole("button", { name: "Créer" })).toBeDisabled();
    expect(appelsDeListe()).toHaveLength(1);

    serveur.get(
      LISTE,
      unePageDArticles([
        unArticle(),
        unArticle({ id: ID_AUTRE_ARTICLE, reference: "REF-002", name: "Cahier ligné", price: 4.5 }),
      ])
    );
    reponse.livrer(
      unArticle({ id: ID_AUTRE_ARTICLE, reference: "REF-002", name: "Cahier ligné", price: 4.5 })
    );

    expect(await screen.findByText("Article créé.")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Ajouter un article" })).toBeNull();
    });
    // La liste est relue, et le nouvel article y figure.
    expect(await within(corpsDuTableau()).findByText("Cahier ligné")).toBeInTheDocument();
    expect(appelsDeListe()).toHaveLength(2);
  });

  itIntegration("envoie null pour un prix et un commentaire laissés vides, et l'état choisi", async () => {
    installerListe();
    serveur.post(CREATION, unArticle({ id: ID_AUTRE_ARTICLE }), 201);
    monterApplication({ url: URL_LISTE });
    const fenetre = await ouvrirLaCreation();
    await remplir(fenetre, { reference: "REF-003", nom: "Gomme" });
    await userEvent.click(within(fenetre).getByRole("checkbox", { name: "Article actif" }));

    await userEvent.click(within(fenetre).getByRole("button", { name: "Créer" }));

    await screen.findByText("Article créé.");
    expect(serveur.appels.filter((a) => a.methode === "POST")[0].corps).toEqual({
      reference: "REF-003",
      name: "Gomme",
      price: null,
      comment: null,
      is_active: false,
    });
  });

  itIntegration("relit la liste là où elle en était, recherche et page comprises", async () => {
    installerListe([unArticle()], 25);
    serveur.post(CREATION, unArticle({ id: ID_AUTRE_ARTICLE }), 201);
    monterApplication({ url: `${URL_LISTE}?page=2&search=stylo` });
    await screen.findByText("Stylo bille bleu");
    const fenetre = await ouvrirLaCreation();
    await remplir(fenetre, { reference: "REF-004", nom: "Stylo plume" });

    await userEvent.click(within(fenetre).getByRole("button", { name: "Créer" }));

    await screen.findByText("Article créé.");
    await waitFor(() => {
      expect(appelsDeListe()).toHaveLength(2);
    });
    expect(parametres(appelsDeListe()[1].url)).toEqual({ page: "2", limit: "10", search: "stylo" });
    expect(window.location.search).toBe("?page=2&search=stylo");
  });
});

describe("création d'un article : refus et pannes", () => {
  async function tenterLaCreation(): Promise<HTMLElement> {
    monterApplication({ url: URL_LISTE });
    const fenetre = await ouvrirLaCreation();
    await remplir(fenetre, { reference: "REF-001", nom: "Stylo bille bleu" });
    await userEvent.click(within(fenetre).getByRole("button", { name: "Créer" }));
    return fenetre;
  }

  /* Une référence déjà prise (409) se dit SOUS LE CHAMP de la référence, avec le motif du
     serveur : c'est ce champ qu'il faut corriger, et la fenêtre reste ouverte pour le faire. */
  itIntegration("une référence déjà prise (409) se dit sous la référence, avec le motif du serveur", async () => {
    installerListe();
    serveur.echoue("POST", CREATION, 409, "Un article porte déjà cette référence.");

    const fenetre = await tenterLaCreation();

    await waitFor(() => {
      expect(within(fenetre).getByLabelText("Référence")).toHaveAccessibleDescription(
        "Un article porte déjà cette référence."
      );
    });
    expect(within(fenetre).getByLabelText("Référence")).toBeInvalid();
    expect(within(fenetre).getByLabelText("Nom")).not.toBeInvalid();
    // Ni toast d'erreur ni succès : l'erreur est à sa place, sous le champ.
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("heading", { name: "Ajouter un article" })).toBeInTheDocument();
    // La saisie est gardée, et le bouton sort de son chargement pour un nouvel essai.
    expect(within(fenetre).getByLabelText("Nom")).toHaveValue("Stylo bille bleu");
    expect(within(fenetre).getByRole("button", { name: "Créer" })).toBeEnabled();
    expect(appelsDeListe()).toHaveLength(1);

    // Corriger la référence efface l'erreur, et le nouvel envoi passe.
    serveur.post(CREATION, unArticle({ id: ID_AUTRE_ARTICLE, reference: "REF-001B" }), 201);
    await userEvent.type(within(fenetre).getByLabelText("Référence"), "B");
    expect(within(fenetre).getByLabelText("Référence")).not.toBeInvalid();
    await userEvent.click(within(fenetre).getByRole("button", { name: "Créer" }));
    expect(await screen.findByText("Article créé.")).toBeInTheDocument();
  });

  itIntegration("un 409 sans motif lisible garde un message sous la référence", async () => {
    installerListe();
    serveur.quand("POST", CREATION, { statut: 409, corps: null, texte: "Conflict" });

    const fenetre = await tenterLaCreation();

    await waitFor(() => {
      expect(within(fenetre).getByLabelText("Référence")).toHaveAccessibleDescription(
        "Cette référence est déjà utilisée."
      );
    });
  });

  itIntegration("un refus du serveur (400) reprend son motif dans un message d'erreur", async () => {
    installerListe();
    serveur.echoue("POST", CREATION, 400, "La référence est obligatoire.");

    const fenetre = await tenterLaCreation();

    expect(await screen.findByText("La référence est obligatoire.")).toBeInTheDocument();
    expect(screen.getByText("La référence est obligatoire.").closest(".toast")).toHaveClass(
      "alert--error"
    );
    expect(within(fenetre).getByLabelText("Référence")).not.toBeInvalid();
    expect(screen.getByRole("heading", { name: "Ajouter un article" })).toBeInTheDocument();
  });

  itIntegration("un 400 sans motif lisible porte le message de repli", async () => {
    installerListe();
    serveur.quand("POST", CREATION, { statut: 400, corps: null, texte: "Bad Request" });

    await tenterLaCreation();

    expect(await screen.findByText("Erreur lors de la création de l'article.")).toBeInTheDocument();
  });

  // Le motif d'une panne (500) n'est pas recopié à l'écran : il ne s'adresse pas à la personne.
  itIntegration("une panne du serveur (500) porte le message de repli, pas le motif technique", async () => {
    installerListe();
    serveur.echoue("POST", CREATION, 500, "Erreur interne du serveur.");

    const fenetre = await tenterLaCreation();

    expect(await screen.findByText("Erreur lors de la création de l'article.")).toBeInTheDocument();
    expect(screen.queryByText("Erreur interne du serveur.")).toBeNull();
    expect(screen.queryByText("Article créé.")).toBeNull();
    await waitFor(() => {
      expect(within(fenetre).getByRole("button", { name: "Créer" })).toBeEnabled();
    });
  });

  itIntegration("une panne réseau porte le même message de repli", async () => {
    installerListe();
    serveur.quand("POST", CREATION, () => {
      throw new TypeError("Failed to fetch");
    });

    await tenterLaCreation();

    expect(await screen.findByText("Erreur lors de la création de l'article.")).toBeInTheDocument();
  });

  // La fin de session est déjà annoncée par l'écran de connexion : pas de message par-dessus.
  itIntegration("une session expirée (401) ramène à la connexion, sans message d'échec", async () => {
    installerListe();
    serveur.echoue("POST", CREATION, 401, "Jeton invalide ou expiré.");

    await tenterLaCreation();

    expect(
      await screen.findByText("Ta session a expiré, reconnecte-toi.")
    ).toBeInTheDocument();
    expect(screen.queryByText("Erreur lors de la création de l'article.")).toBeNull();
  });
});

describe("liste des articles : réponses dans le désordre, pages hors limite, pannes", () => {
  /* Une recherche tapée vite lance deux demandes dont les réponses n'arrivent pas forcément dans
     l'ordre : le tableau montre celle de la recherche que le champ porte, jamais l'autre. */
  itIntegration("une réponse arrivée en retard n'écrase pas celle de la recherche en cours", async () => {
    const lente = reponseRetenue<PageArticles>();
    serveur.quand("GET", LISTE, async (appel) => {
      const recherche = parametres(appel.url).search;
      if (recherche === "sty") return { statut: 200, corps: await lente.promesse };
      if (recherche === "stylo") {
        return { statut: 200, corps: unePageDArticles([unArticle({ name: "Stylo plume" })]) };
      }
      return { statut: 200, corps: unePageDArticles() };
    });
    monterApplication({ url: URL_LISTE });
    await screen.findByText("Stylo bille bleu");
    const champ = screen.getByLabelText("Rechercher un article (nom, référence)");

    fireEvent.change(champ, { target: { value: "sty" } });
    await waitFor(() => {
      expect(appelsDeListe().some((appel) => parametres(appel.url).search === "sty")).toBe(true);
    });
    fireEvent.change(champ, { target: { value: "stylo" } });
    expect(await screen.findByText("Stylo plume")).toBeInTheDocument();

    // La première réponse arrive enfin : elle ne s'affiche pas.
    lente.livrer(
      unePageDArticles([unArticle({ id: ID_AUTRE_ARTICLE, name: "Styrène en plaque" })])
    );
    await new Promise((resoudre) => setTimeout(resoudre, 50));
    expect(screen.queryByText("Styrène en plaque")).toBeNull();
    expect(screen.getByText("Stylo plume")).toBeInTheDocument();
    expect(window.location.search).toBe("?search=stylo");
  });

  /* Une page au-delà de la dernière (adresse recopiée, dernier article d'une page supprimé) :
     le tableau dirait « aucun article » sur une liste qui en a. La liste revient à sa dernière
     page. */
  itIntegration("une page au-delà de la dernière ramène à la dernière page", async () => {
    serveur.quand("GET", LISTE, (appel) => {
      const page = Number(parametres(appel.url).page);
      const lignes =
        page === 2 ? [unArticle({ id: ID_AUTRE_ARTICLE, name: "Cahier ligné" })] : [];
      return { statut: 200, corps: unePageDArticles(lignes, { total: 12, page }) };
    });
    monterApplication({ url: "/articles?page=5" });

    expect(await screen.findByText("Cahier ligné")).toBeInTheDocument();
    expect(screen.queryByText("Aucun article.")).toBeNull();
    await waitFor(() => {
      expect(window.location.search).toBe("?page=2");
    });
    expect(appelsDeListe().map((appel) => parametres(appel.url).page)).toEqual(["5", "2"]);
  });

  itIntegration("une liste vide demandée à une page lointaine revient à la première", async () => {
    installerListe([]);
    monterApplication({ url: "/articles?page=3" });

    expect(await screen.findByText("Aucun article.")).toBeInTheDocument();
    await waitFor(() => {
      expect(window.location.search).toBe("");
    });
    expect(appelsDeListe().map((appel) => parametres(appel.url).page)).toEqual(["3", "1"]);
  });

  /* Une panne n'est pas une liste vide : « Aucun article. » après un échec ferait croire que la
     base est vide. Et une panne ne dit rien du nombre de pages : la page demandée reste. */
  itIntegration("une liste qui n'a pas pu être chargée le dit, sans se faire passer pour une liste vide", async () => {
    serveur.echoue("GET", LISTE, 500, "Erreur interne du serveur.");
    monterApplication({ url: "/articles?page=3" });

    expect(await screen.findByText("Les articles n'ont pas pu être chargés.")).toBeInTheDocument();
    expect(screen.queryByText("Aucun article.")).toBeNull();
    expect(window.location.search).toBe("?page=3");
    expect(appelsDeListe()).toHaveLength(1);
  });

  /* Pendant l'envoi, la fenêtre de création ne se ferme par AUCUN chemin : la refermer laisserait
     croire à un abandon, alors que la création part quand même. */
  itIntegration("pendant l'envoi, la fenêtre ne se ferme ni par sa croix, ni par Échap, ni par le fond", async () => {
    const reponse = reponseRetenue<Article>();
    installerListe();
    serveur.quand("POST", CREATION, async () => ({ statut: 201, corps: await reponse.promesse }));
    monterApplication({ url: URL_LISTE });
    const fenetre = await ouvrirLaCreation();
    await remplir(fenetre, { reference: "REF-002", nom: "Cahier ligné" });
    await userEvent.click(within(fenetre).getByRole("button", { name: "Créer" }));
    await waitFor(() => {
      expect(serveur.appels.filter((a) => a.methode === "POST")).toHaveLength(1);
    });

    await userEvent.keyboard("{Escape}");
    await userEvent.click(document.querySelector(".modal-backdrop") as HTMLElement);
    await userEvent.click(within(fenetre).getByRole("button", { name: "Fermer la fenêtre" }));
    expect(screen.getByRole("heading", { name: "Ajouter un article" })).toBeInTheDocument();

    reponse.livrer(unArticle({ id: ID_AUTRE_ARTICLE, reference: "REF-002", name: "Cahier ligné" }));
    expect(await screen.findByText("Article créé.")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Ajouter un article" })).toBeNull();
    });
  });
});
