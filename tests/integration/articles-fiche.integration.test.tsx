import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect } from "vitest";
import { CLE_FRISE, CLE_JETON } from "../../src/lib/identite";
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
  ID_ARTICLE,
  ID_AUTRE_ARTICLE,
  reponseRetenue,
  tiretsCadratinsDePonctuation,
  unArticle,
  uneEntreeDHistorique,
  unePageDArticles,
  unePageDHistorique,
} from "./gabarits";
import type { Article } from "../../src/types/ArticleType";

/* Tests d'INTÉGRATION de la fiche d'un article (src/views/articles/ArticleDetail.tsx), le patron
 * d'une fiche :
 *   • le chargement s'affiche AVANT de pouvoir dire « introuvable » ;
 *   • la lecture et la modification ont la même géométrie ;
 *   • après un enregistrement, la fiche en mémoire est remplacée par la RÉPONSE du serveur ;
 *   • une suppression se confirme, et rien n'est annoncé avant la réponse du serveur ;
 *   • l'historique s'ouvre à la demande : son contenu n'est chargé qu'à l'ouverture.
 *
 * Ce que ces tests ne peuvent pas montrer : la fiche « sans jeton » de la garde
 * « if (!article || !token) ». UserProvider rend l'écran de connexion à la place de TOUTE
 * l'application dès que le jeton manque : la fiche n'est jamais montée sans jeton.
 */

const URL_FICHE = `/articles/${ID_ARTICLE}`;
const FICHE = `/api/articles/${ID_ARTICLE}`;
const HISTORIQUE = `/api/history/article/${ID_ARTICLE}`;

let serveur: ServeurFactice;

async function ouvrirLaFiche(article: Article = unArticle()) {
  serveur.get(FICHE, article);
  const rendu = monterApplication({ url: URL_FICHE });
  await screen.findByRole("heading", { name: article.name, level: 1 });
  return rendu;
}

async function passerEnModification() {
  await userEvent.click(screen.getByRole("button", { name: "Modifier" }));
  return screen.getByLabelText("Nom");
}

function fenetreDeSuppression(): HTMLElement {
  return fenetreIntitulee("Supprimer l'article");
}

async function demanderLaSuppression(): Promise<HTMLElement> {
  await userEvent.click(screen.getByRole("button", { name: "Supprimer" }));
  await screen.findByRole("heading", { name: "Supprimer l'article" });
  return fenetreDeSuppression();
}

// La valeur d'un champ en lecture seule, retrouvée par son libellé.
function valeurLue(libelle: string): string {
  const champs = Array.from(document.querySelectorAll(".ad-lecture .field--readonly"));
  const champ = champs.find((c) => c.querySelector(".field__label")?.textContent === libelle);
  return (champ?.querySelector(".field__input")?.textContent ?? "").replace(/\s/g, " ");
}

beforeEach(() => {
  serveur = creerServeur();
});

afterEach(() => {
  reinitialiserNavigateur();
});

describe("fiche d'un article : chargement", () => {
  /* Le chargement s'affiche AVANT de pouvoir dire « introuvable » : une fiche annoncée
     introuvable le temps de la réponse ferait croire à un lien mort. */
  itIntegration("affiche le chargement avant de pouvoir dire « introuvable »", async () => {
    const reponse = reponseRetenue<Article>();
    serveur.quand("GET", FICHE, async () => ({ statut: 200, corps: await reponse.promesse }));
    monterApplication({ url: URL_FICHE });

    expect(await screen.findByText("Chargement")).toBeInTheDocument();
    expect(document.querySelector(".loading-inline")).not.toBeNull();
    expect(screen.queryByText("Article introuvable.")).toBeNull();
    // La barre de navigation reste visible pendant le chargement de la page.
    expect(screen.getByRole("navigation", { name: "Navigation principale" })).toBeInTheDocument();

    reponse.livrer(unArticle());
    expect(
      await screen.findByRole("heading", { name: "Stylo bille bleu", level: 1 })
    ).toBeInTheDocument();
    expect(screen.queryByText("Chargement")).toBeNull();
    expect(screen.queryByText("Article introuvable.")).toBeNull();
  });

  itIntegration("demande la fiche de l'adresse, avec le jeton", async () => {
    await ouvrirLaFiche();

    const appels = serveur.appelsVers(FICHE, "GET");
    expect(appels).toHaveLength(1);
    expect(appels[0].entetes.authorization).toBe(`Bearer ${JETON_DE_TEST}`);
    // Ni l'historique ni la liste ne sont demandés tant que personne ne les ouvre.
    expect(serveur.appelsVers("/api/history")).toHaveLength(0);
    expect(serveur.appels).toHaveLength(2);
  });

  itIntegration("montre l'article en lecture : nom, référence, prix, commentaire et statut", async () => {
    await ouvrirLaFiche(unArticle({ comment: "Par boîte de dix", price: 1234.5 }));

    expect(screen.getByText("Référence : REF-001")).toBeInTheDocument();
    expect(screen.getByText("Actif").closest(".badge")).toHaveClass("badge--success");
    expect(screen.getByRole("heading", { name: "Informations", level: 2 })).toBeInTheDocument();
    expect(valeurLue("Référence")).toBe("REF-001");
    expect(valeurLue("Prix (€)")).toBe("1 234,50 €");
    expect(valeurLue("Nom")).toBe("Stylo bille bleu");
    expect(valeurLue("Commentaire")).toBe("Par boîte de dix");
    // En lecture, aucun champ de saisie.
    expect(screen.queryByLabelText("Nom")).toBeNull();
    expect(screen.queryByRole("button", { name: "Enregistrer" })).toBeNull();
  });

  itIntegration("écrit « — » pour un prix ou un commentaire absents, et dit un article inactif", async () => {
    await ouvrirLaFiche(unArticle({ price: null, comment: null, is_active: false }));

    expect(valeurLue("Prix (€)")).toBe("—");
    expect(valeurLue("Commentaire")).toBe("—");
    expect(screen.getByText("Inactif").closest(".badge")).toHaveClass("badge--default");
  });

  itIntegration("n'écrit aucun tiret cadratin de ponctuation dans ses textes", async () => {
    const { container } = await ouvrirLaFiche(unArticle({ comment: "Par boîte de dix" }));

    expect(tiretsCadratinsDePonctuation(container)).toEqual([]);
    const fenetre = await demanderLaSuppression();
    expect(tiretsCadratinsDePonctuation(fenetre)).toEqual([]);
  });
});

describe("fiche d'un article : introuvable", () => {
  /* Un article absent (404), ou une adresse dont l'identifiant est mal formé (400, refusé par le
     schéma du serveur : une adresse recopiée de travers), donnent « Article introuvable. » SANS
     toast d'erreur : c'est la fiche qui le dit, et ce n'est pas une panne. */
  itIntegration("un article absent (404) est dit introuvable, sans message d'erreur", async () => {
    serveur.echoue("GET", FICHE, 404, "Article non trouvé.");
    monterApplication({ url: URL_FICHE });

    expect(await screen.findByText("Article introuvable.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByText("Erreur lors du chargement de l'article.")).toBeNull();
    // Aucune action sur une fiche qui n'existe pas.
    expect(screen.queryByRole("button", { name: "Modifier" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Supprimer" })).toBeNull();
    // La session tient : introuvable n'est pas expiré.
    expect(localStorage.getItem(CLE_JETON)).toBe(JETON_DE_TEST);
  });

  itIntegration("un identifiant mal formé (400) est dit introuvable, sans message d'erreur", async () => {
    serveur.echoue("GET", "/api/articles/abc", 400, "params/id must match format \"uuid\"");
    monterApplication({ url: "/articles/abc" });

    expect(await screen.findByText("Article introuvable.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByText(/must match format/)).toBeNull();
    expect(serveur.appelsVers("/api/articles/abc")).toHaveLength(1);
  });

  /* Une panne n'est pas une fiche absente : elle se signale par un toast, et la fiche le dit
     elle-même, sans prétendre que l'article n'existe pas. */
  itIntegration("une panne du serveur (500) est dite comme telle, et non comme introuvable", async () => {
    serveur.echoue("GET", FICHE, 500, "Erreur interne du serveur.");
    monterApplication({ url: URL_FICHE });

    const messages = await screen.findAllByText("Erreur lors du chargement de l'article.");
    expect(messages.some((message) => message.closest(".toast.alert--error"))).toBe(true);
    expect(document.querySelector(".ad-vide")).toHaveTextContent(
      "Erreur lors du chargement de l'article."
    );
    expect(screen.queryByText("Article introuvable.")).toBeNull();
    expect(screen.queryByText("Erreur interne du serveur.")).toBeNull();
  });

  itIntegration("une panne réseau est signalée de la même façon", async () => {
    serveur.quand("GET", FICHE, () => {
      throw new TypeError("Failed to fetch");
    });
    monterApplication({ url: URL_FICHE });

    expect(
      (await screen.findAllByText("Erreur lors du chargement de l'article.")).length
    ).toBeGreaterThan(0);
    expect(screen.queryByText("Article introuvable.")).toBeNull();
  });

  itIntegration("une session expirée (401) ramène à la connexion, sans message d'erreur", async () => {
    serveur.echoue("GET", FICHE, 401, "Jeton invalide ou expiré.");
    monterApplication({ url: URL_FICHE });

    expect(
      await screen.findByText("Ta session a expiré, reconnecte-toi.")
    ).toBeInTheDocument();
    expect(screen.queryByText("Erreur lors du chargement de l'article.")).toBeNull();
  });

  // Ouverte directement, même introuvable, la fiche garde le chemin vers sa liste.
  itIntegration("une fiche introuvable propose de revenir à la liste", async () => {
    serveur.echoue("GET", FICHE, 404, "Article non trouvé.");
    serveur.get(/\/api\/articles(\?|$)/, unePageDArticles());
    monterApplication({ url: URL_FICHE });

    await screen.findByText("Article introuvable.");
    expect((await frise()).textContent).toBe("Articles");
    await userEvent.click(screen.getByRole("button", { name: "Retour" }));

    expect(await screen.findByRole("heading", { name: "Articles", level: 1 })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/articles");
  });
});

describe("fiche d'un article : modification", () => {
  /* Le routeur garde l'écran d'un article à l'autre : un retour du navigateur en pleine
     modification ne doit pas emporter la saisie sur l'article suivant. */
  itIntegration("repart de la lecture quand on passe à un autre article en pleine modification", async () => {
    await ouvrirLaFiche();
    serveur.get(
      `/api/articles/${ID_AUTRE_ARTICLE}`,
      unArticle({ id: ID_AUTRE_ARTICLE, reference: "REF-002", name: "Gomme blanche" })
    );
    await passerEnModification();

    act(() => {
      window.history.pushState({}, "", `/articles/${ID_AUTRE_ARTICLE}`);
      window.dispatchEvent(new PopStateEvent("popstate"));
    });

    await screen.findByRole("heading", { name: "Gomme blanche", level: 1 });
    expect(screen.queryByRole("button", { name: "Enregistrer" })).toBeNull();
    expect(screen.getByRole("button", { name: "Modifier" })).toBeInTheDocument();
  });

  itIntegration("passe en modification sur des champs préremplis, puis s'annule sans rien envoyer", async () => {
    await ouvrirLaFiche(unArticle({ comment: "Par boîte de dix" }));

    await passerEnModification();

    expect(screen.getByLabelText("Référence")).toHaveValue("REF-001");
    expect(screen.getByLabelText("Prix (€)")).toHaveValue(1.5);
    expect(screen.getByLabelText("Nom")).toHaveValue("Stylo bille bleu");
    expect(screen.getByLabelText("Commentaire")).toHaveValue("Par boîte de dix");
    expect(screen.getByRole("checkbox", { name: "Article actif" })).toBeChecked();
    // Sur la fiche, aucun champ ne prend le curseur d'office.
    expect(screen.getByLabelText("Référence")).not.toHaveFocus();
    expect(screen.queryByRole("button", { name: "Modifier" })).toBeNull();

    await userEvent.clear(screen.getByLabelText("Nom"));
    await userEvent.type(screen.getByLabelText("Nom"), "Brouillon abandonné");
    await userEvent.click(screen.getByRole("button", { name: "Annuler" }));

    expect(valeurLue("Nom")).toBe("Stylo bille bleu");
    expect(serveur.appels.filter((a) => a.methode === "PATCH")).toHaveLength(0);
    // Rouverte, la modification repart de la fiche, pas du brouillon abandonné.
    await passerEnModification();
    expect(screen.getByLabelText("Nom")).toHaveValue("Stylo bille bleu");
  });

  itIntegration("ouvre sur des champs vides pour un prix et un commentaire absents", async () => {
    await ouvrirLaFiche(unArticle({ price: null, comment: null, is_active: false }));

    await passerEnModification();

    expect(screen.getByLabelText("Prix (€)")).toHaveValue(null);
    expect(screen.getByLabelText("Commentaire")).toHaveValue("");
    expect(screen.getByRole("checkbox", { name: "Article actif" })).not.toBeChecked();
  });

  /* ⚠ APRÈS UN ENREGISTREMENT, LA FICHE EST CELLE QUE LE SERVEUR A RENDUE, pas celle qui a été
     tapée : c'est le serveur qui tranche (référence normalisée, valeur arrondie, champ nettoyé). */
  itIntegration("envoie la saisie, puis remplace la fiche par la réponse du serveur", async () => {
    const reponse = reponseRetenue<Article>();
    await ouvrirLaFiche();
    serveur.quand("PATCH", FICHE, async () => ({ statut: 200, corps: await reponse.promesse }));
    await passerEnModification();

    await userEvent.clear(screen.getByLabelText("Référence"));
    await userEvent.type(screen.getByLabelText("Référence"), "  ref-001b ");
    await userEvent.clear(screen.getByLabelText("Nom"));
    await userEvent.type(screen.getByLabelText("Nom"), "Stylo bille noir");
    await userEvent.clear(screen.getByLabelText("Prix (€)"));
    await userEvent.type(screen.getByLabelText("Prix (€)"), "2.257");
    await userEvent.type(screen.getByLabelText("Commentaire"), " À l'unité ");
    await userEvent.click(screen.getByRole("checkbox", { name: "Article actif" }));
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => {
      expect(serveur.appels.filter((a) => a.methode === "PATCH")).toHaveLength(1);
    });
    const appel = serveur.appels.filter((a) => a.methode === "PATCH")[0];
    expect(appel.url).toContain(FICHE);
    expect(appel.entetes.authorization).toBe(`Bearer ${JETON_DE_TEST}`);
    expect(appel.corps).toEqual({
      reference: "ref-001b",
      name: "Stylo bille noir",
      price: 2.26,
      comment: "À l'unité",
      is_active: false,
    });
    // En vol : aucun succès, la fiche reste en modification, champs verrouillés.
    expect(screen.queryByText("Article enregistré.")).toBeNull();
    expect(screen.getByLabelText("Nom")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Annuler" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Enregistrer" })).toBeDisabled();

    // Le serveur rend une référence en capitales et un prix qu'il a lui-même arrondi.
    reponse.livrer(
      unArticle({
        reference: "REF-001B",
        name: "Stylo bille noir",
        price: 2.3,
        comment: "À l'unité",
        is_active: false,
      })
    );

    expect(await screen.findByText("Article enregistré.")).toBeInTheDocument();
    // La fiche repasse en lecture, et montre la RÉPONSE : ni « ref-001b », ni « 2,26 ».
    expect(screen.getByRole("heading", { name: "Stylo bille noir", level: 1 })).toBeInTheDocument();
    expect(screen.getByText("Référence : REF-001B")).toBeInTheDocument();
    expect(valeurLue("Référence")).toBe("REF-001B");
    expect(valeurLue("Prix (€)")).toBe("2,30 €");
    expect(valeurLue("Commentaire")).toBe("À l'unité");
    expect(screen.getByText("Inactif")).toBeInTheDocument();
    expect(screen.queryByText("ref-001b")).toBeNull();
    // La fiche n'est pas redemandée : la réponse de l'enregistrement suffit.
    expect(serveur.appelsVers(FICHE, "GET")).toHaveLength(1);

    // Rouverte, la modification part de ce que le serveur a rendu.
    await passerEnModification();
    expect(screen.getByLabelText("Référence")).toHaveValue("REF-001B");
    expect(screen.getByLabelText("Prix (€)")).toHaveValue(2.3);
  });

  itIntegration("dit chaque champ fautif sous lui, sans appel au serveur", async () => {
    await ouvrirLaFiche();
    await passerEnModification();

    await userEvent.clear(screen.getByLabelText("Référence"));
    await userEvent.clear(screen.getByLabelText("Nom"));
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    expect(screen.getByLabelText("Référence")).toHaveAccessibleDescription(
      "Saisis une référence."
    );
    expect(screen.getByLabelText("Nom")).toHaveAccessibleDescription("Saisis un nom.");
    expect(serveur.appels.filter((a) => a.methode === "PATCH")).toHaveLength(0);
    expect(screen.queryByText("Article enregistré.")).toBeNull();

    // Reprendre la saisie efface les erreurs.
    await userEvent.type(screen.getByLabelText("Nom"), "S");
    expect(screen.getByLabelText("Référence")).not.toBeInvalid();
    expect(screen.getByLabelText("Nom")).not.toBeInvalid();
  });

  itIntegration("une référence déjà prise (409) se dit sous la référence, avec le motif du serveur", async () => {
    await ouvrirLaFiche();
    serveur.echoue("PATCH", FICHE, 409, "Un article porte déjà cette référence.");
    await passerEnModification();

    await userEvent.type(screen.getByLabelText("Référence"), "-BIS");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => {
      expect(screen.getByLabelText("Référence")).toHaveAccessibleDescription(
        "Un article porte déjà cette référence."
      );
    });
    expect(screen.queryByRole("alert")).toBeNull();
    // La fiche reste en modification, saisie gardée, prête pour un nouvel essai.
    expect(screen.getByLabelText("Référence")).toHaveValue("REF-001-BIS");
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Enregistrer" })).toBeEnabled();
    });
    // La fiche affichée en tête n'a pas bougé : rien n'a été enregistré.
    expect(screen.getByText("Référence : REF-001")).toBeInTheDocument();
  });

  itIntegration("un 409 sans motif lisible garde un message sous la référence", async () => {
    await ouvrirLaFiche();
    serveur.quand("PATCH", FICHE, { statut: 409, corps: null, texte: "Conflict" });
    await passerEnModification();

    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => {
      expect(screen.getByLabelText("Référence")).toHaveAccessibleDescription(
        "Cette référence est déjà utilisée."
      );
    });
  });

  itIntegration("un refus du serveur (400) reprend son motif, une panne porte le message de repli", async () => {
    await ouvrirLaFiche();
    serveur.echoue("PATCH", FICHE, 400, "Le nom est obligatoire.");
    await passerEnModification();

    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByText("Le nom est obligatoire.")).toBeInTheDocument();
    expect(screen.getByLabelText("Nom")).not.toBeInvalid();

    serveur.echoue("PATCH", FICHE, 500, "Erreur interne du serveur.");
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Enregistrer" })).toBeEnabled();
    });
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(
      await screen.findByText("Erreur lors de l'enregistrement de l'article.")
    ).toBeInTheDocument();
    expect(screen.queryByText("Erreur interne du serveur.")).toBeNull();
    expect(screen.queryByText("Article enregistré.")).toBeNull();
    // Toujours en modification : rien n'est perdu.
    expect(screen.getByLabelText("Nom")).toHaveValue("Stylo bille bleu");
  });

  itIntegration("un 400 sans motif lisible et une panne réseau portent le message de repli", async () => {
    await ouvrirLaFiche();
    serveur.quand("PATCH", FICHE, { statut: 400, corps: null, texte: "Bad Request" });
    await passerEnModification();

    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(
      await screen.findByText("Erreur lors de l'enregistrement de l'article.")
    ).toBeInTheDocument();

    serveur.quand("PATCH", FICHE, () => {
      throw new TypeError("Failed to fetch");
    });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Enregistrer" })).toBeEnabled();
    });
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => {
      expect(serveur.appels.filter((a) => a.methode === "PATCH")).toHaveLength(2);
    });
    expect(screen.queryByText("Article enregistré.")).toBeNull();
  });

  itIntegration("une session expirée (401) ramène à la connexion, sans message d'échec", async () => {
    await ouvrirLaFiche();
    serveur.echoue("PATCH", FICHE, 401, "Jeton invalide ou expiré.");
    await passerEnModification();

    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    expect(
      await screen.findByText("Ta session a expiré, reconnecte-toi.")
    ).toBeInTheDocument();
    expect(screen.queryByText("Erreur lors de l'enregistrement de l'article.")).toBeNull();
  });
});

describe("fiche d'un article : suppression", () => {
  /* Une suppression se CONFIRME, et rien n'est annoncé avant la réponse du serveur. La fiche
     supprimée ne reste pas dans l'historique du navigateur : la liste prend sa place. */
  itIntegration("se confirme, puis annonce et revient à la liste après la réponse seulement", async () => {
    const reponse = reponseRetenue<{ statut: number; corps: unknown }>();
    await ouvrirLaFiche();
    serveur.quand("DELETE", FICHE, () => reponse.promesse);
    serveur.get(/\/api\/articles(\?|$)/, unePageDArticles([]));

    const fenetre = await demanderLaSuppression();
    // La confirmation nomme l'article, et rien n'est encore parti.
    expect(fenetre).toHaveTextContent(
      "L'article Stylo bille bleu sera définitivement supprimé de la liste. Cette action est irréversible."
    );
    expect(within(fenetre).getByText("Stylo bille bleu").tagName).toBe("STRONG");
    expect(within(fenetre).getByRole("button", { name: "Supprimer" })).toHaveClass("btn--danger");
    expect(serveur.appels.filter((a) => a.methode === "DELETE")).toHaveLength(0);

    await userEvent.click(within(fenetre).getByRole("button", { name: "Supprimer" }));

    await waitFor(() => {
      expect(serveur.appels.filter((a) => a.methode === "DELETE")).toHaveLength(1);
    });
    const appel = serveur.appels.filter((a) => a.methode === "DELETE")[0];
    expect(appel.url).toContain(FICHE);
    expect(appel.entetes.authorization).toBe(`Bearer ${JETON_DE_TEST}`);
    // En vol : ni succès ni départ de la fiche, et pas de second envoi possible.
    expect(screen.queryByText("Article supprimé.")).toBeNull();
    expect(window.location.pathname).toBe(URL_FICHE);
    expect(within(fenetre).getByRole("button", { name: "Supprimer" })).toBeDisabled();

    reponse.livrer({ statut: 204, corps: null });

    expect(await screen.findByText("Article supprimé.")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Articles", level: 1 })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/articles");
    expect(await screen.findByText("Aucun article.")).toBeInTheDocument();
    // La liste est en tête de chemin : plus rien derrière elle, la fiche supprimée a disparu du fil.
    expect(screen.queryByRole("navigation", { name: "Pages précédentes" })).toBeNull();
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Supprimer l'article" })).toBeNull();
    });
  });

  itIntegration("s'abandonne par « Annuler », sans rien envoyer", async () => {
    await ouvrirLaFiche();

    const fenetre = await demanderLaSuppression();
    await userEvent.click(within(fenetre).getByRole("button", { name: "Annuler" }));

    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Supprimer l'article" })).toBeNull();
    });
    expect(serveur.appels.filter((a) => a.methode === "DELETE")).toHaveLength(0);
    expect(screen.getByRole("heading", { name: "Stylo bille bleu", level: 1 })).toBeInTheDocument();
  });

  // Une suppression en échec se dit, referme la confirmation et laisse la fiche en place.
  itIntegration("un échec est signalé, et la fiche reste affichée", async () => {
    await ouvrirLaFiche();
    serveur.echoue("DELETE", FICHE, 500, "Erreur interne du serveur.");

    const fenetre = await demanderLaSuppression();
    await userEvent.click(within(fenetre).getByRole("button", { name: "Supprimer" }));

    expect(
      await screen.findByText("Erreur lors de la suppression de l'article.")
    ).toBeInTheDocument();
    expect(screen.queryByText("Article supprimé.")).toBeNull();
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Supprimer l'article" })).toBeNull();
    });
    expect(window.location.pathname).toBe(URL_FICHE);
    expect(screen.getByRole("heading", { name: "Stylo bille bleu", level: 1 })).toBeInTheDocument();

    // La suppression peut être retentée : le bouton n'est pas resté en chargement.
    serveur.supprime(FICHE);
    serveur.get(/\/api\/articles(\?|$)/, unePageDArticles([]));
    const seconde = await demanderLaSuppression();
    expect(within(seconde).getByRole("button", { name: "Supprimer" })).toBeEnabled();
    await userEvent.click(within(seconde).getByRole("button", { name: "Supprimer" }));
    expect(await screen.findByRole("heading", { name: "Articles", level: 1 })).toBeInTheDocument();
  });

  itIntegration("une session expirée (401) ramène à la connexion, sans message d'échec", async () => {
    await ouvrirLaFiche();
    serveur.echoue("DELETE", FICHE, 401, "Jeton invalide ou expiré.");

    const fenetre = await demanderLaSuppression();
    await userEvent.click(within(fenetre).getByRole("button", { name: "Supprimer" }));

    expect(
      await screen.findByText("Ta session a expiré, reconnecte-toi.")
    ).toBeInTheDocument();
    expect(screen.queryByText("Erreur lors de la suppression de l'article.")).toBeNull();
  });

  // Venue de la liste, la fiche supprimée rend la liste : la frise ramène à la page d'avant.
  itIntegration("venue de la liste, la fiche supprimée laisse la place à la liste", async () => {
    serveur.get(/\/api\/articles(\?|$)/, unePageDArticles());
    serveur.get(FICHE, unArticle());
    serveur.supprime(FICHE);
    monterApplication({ url: "/articles?search=stylo" });
    await userEvent.click(await screen.findByText("Stylo bille bleu"));
    await screen.findByRole("heading", { name: "Stylo bille bleu", level: 1 });
    expect((await frise()).textContent).toBe("Articles");

    const fenetre = await demanderLaSuppression();
    await userEvent.click(within(fenetre).getByRole("button", { name: "Supprimer" }));

    expect(await screen.findByText("Article supprimé.")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Articles", level: 1 })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/articles");
    expect(screen.queryByRole("navigation", { name: "Pages précédentes" })).toBeNull();
  });
});

describe("fiche d'un article : historique", () => {
  /* L'historique s'ouvre À LA DEMANDE : une fiche s'affiche des dizaines de fois pour un
     historique consulté une, et rien n'est demandé tant que personne n'a cliqué. */
  itIntegration("ne demande l'historique qu'à l'ouverture de sa fenêtre", async () => {
    await ouvrirLaFiche();
    serveur.get(
      HISTORIQUE,
      unePageDHistorique([
        uneEntreeDHistorique({ id: 2 }),
        uneEntreeDHistorique({
          id: 1,
          action: "created",
          changes: { reference: { avant: null, apres: "REF-001" } },
          author_type: "systeme",
          author_label: null,
          occurred_at: "2026-03-10T08:05:00.000Z",
        }),
      ])
    );
    expect(serveur.appelsVers("/api/history")).toHaveLength(0);

    await userEvent.click(screen.getByRole("button", { name: "Historique des actions" }));

    const titre = await screen.findByRole("heading", { name: "Historique : Stylo bille bleu" });
    const fenetre = titre.closest(".modal-container") as HTMLElement;
    expect(await within(fenetre).findByText("Modification")).toBeInTheDocument();
    expect(within(fenetre).getByText("Camille Rousseau (administrateur)")).toBeInTheDocument();
    expect(within(fenetre).getByText("Création")).toBeInTheDocument();
    expect(within(fenetre).getByText("2 événements")).toBeInTheDocument();
    // Le nom français du champ, et ses deux valeurs.
    expect(within(fenetre).getByText("Nom")).toBeInTheDocument();
    expect(within(fenetre).getByText("Stylo bille")).toHaveClass("hist__avant");

    const appels = serveur.appelsVers("/api/history");
    expect(appels).toHaveLength(1);
    expect(appels[0].url).toContain(`${HISTORIQUE}?limit=25`);
    expect(appels[0].entetes.authorization).toBe(`Bearer ${JETON_DE_TEST}`);
    expect(appels[0].methode).toBe("GET");
  });

  itIntegration("se referme, et relit l'historique à la réouverture", async () => {
    await ouvrirLaFiche();
    serveur.get(HISTORIQUE, unePageDHistorique());

    await userEvent.click(screen.getByRole("button", { name: "Historique des actions" }));
    const titre = await screen.findByRole("heading", { name: "Historique : Stylo bille bleu" });
    await within(titre.closest(".modal-container") as HTMLElement).findByText("Modification");
    await userEvent.click(screen.getByRole("button", { name: "Fermer la fenêtre" }));
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Historique : Stylo bille bleu" })).toBeNull();
    });
    expect(screen.getByRole("heading", { name: "Stylo bille bleu", level: 1 })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Historique des actions" }));
    await screen.findByText("Modification");
    expect(serveur.appelsVers("/api/history")).toHaveLength(2);
  });

  itIntegration("dit une fiche sans histoire, et une panne de l'historique sans casser la fiche", async () => {
    await ouvrirLaFiche();
    serveur.get(HISTORIQUE, unePageDHistorique([]));

    await userEvent.click(screen.getByRole("button", { name: "Historique des actions" }));
    expect(await screen.findByText(/Aucune action enregistrée pour cette fiche/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Fermer la fenêtre" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    serveur.echoue("GET", HISTORIQUE, 500, "Erreur interne du serveur.");
    await userEvent.click(screen.getByRole("button", { name: "Historique des actions" }));
    expect(await screen.findByText("L'historique n'a pas pu être chargé.")).toBeInTheDocument();
    expect(screen.queryByText(/Aucune action enregistrée/)).toBeNull();
    // La fiche derrière la fenêtre est intacte.
    expect(screen.getByText("Référence : REF-001")).toBeInTheDocument();
  });

  // L'historique porte le nom de la fiche telle que le serveur vient de la rendre.
  itIntegration("nomme la fenêtre d'après la fiche enregistrée", async () => {
    await ouvrirLaFiche();
    serveur.patch(FICHE, unArticle({ name: "Stylo bille noir" }));
    serveur.get(HISTORIQUE, unePageDHistorique());
    await passerEnModification();
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await screen.findByText("Article enregistré.");

    await userEvent.click(screen.getByRole("button", { name: "Historique des actions" }));

    expect(
      await screen.findByRole("heading", { name: "Historique : Stylo bille noir" })
    ).toBeInTheDocument();
  });
});

describe("fiche d'un article : frise des pages précédentes", () => {

  // La frise nomme la fiche par le nom de l'article, dès qu'il est connu.
  itIntegration("donne à la fiche le nom de l'article dans le chemin parcouru", async () => {
    await ouvrirLaFiche();

    await waitFor(() => {
      const chemin = JSON.parse(sessionStorage.getItem(CLE_FRISE) ?? "[]") as Array<{
        url: string;
        titre: string | null;
      }>;
      expect(chemin.map((etape) => [etape.url, etape.titre])).toEqual([
        ["/articles", null],
        [URL_FICHE, "Stylo bille bleu"],
      ]);
    });
    // La page affichée ne figure pas dans le fil : seule sa liste s'y lit.
    expect((await frise()).textContent).toBe("Articles");
  });

  itIntegration("suit le nouveau nom après un enregistrement", async () => {
    await ouvrirLaFiche();
    serveur.patch(FICHE, unArticle({ name: "Stylo bille noir" }));
    await passerEnModification();
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await screen.findByText("Article enregistré.");

    await waitFor(() => {
      expect(sessionStorage.getItem(CLE_FRISE)).toContain("Stylo bille noir");
    });
    expect(sessionStorage.getItem(CLE_FRISE)).not.toContain("Stylo bille bleu");
  });
});

describe("fiche d'un article : retour après une suppression", () => {
  /* La frise ramène à la page d'avant telle qu'on l'a laissée : supprimer un article trouvé par
     une recherche rend la liste avec cette recherche, pas la liste entière en première page. */
  itIntegration("rend la liste telle qu'on l'a laissée, recherche comprise", async () => {
    serveur.get(/\/api\/articles(\?|$)/, unePageDArticles());
    serveur.get(FICHE, unArticle());
    serveur.supprime(FICHE);
    monterApplication({ url: "/articles?search=stylo" });
    await userEvent.click(await screen.findByText("Stylo bille bleu"));
    await screen.findByRole("heading", { name: "Stylo bille bleu", level: 1 });

    const fenetre = await demanderLaSuppression();
    await userEvent.click(within(fenetre).getByRole("button", { name: "Supprimer" }));

    expect(await screen.findByRole("heading", { name: "Articles", level: 1 })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/articles");
    expect(window.location.search).toBe("?search=stylo");
    expect(screen.getByLabelText("Rechercher un article (nom, référence)")).toHaveValue("stylo");
  });
});
