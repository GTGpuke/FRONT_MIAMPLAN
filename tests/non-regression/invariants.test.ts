import fs from "node:fs";
import path from "node:path";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ts from "typescript";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parentsLogiques, titreParDefaut } from "../../src/lib/filAriane";
import { ALLERGENES, MARQUEURS_REGIME, NUTRIMENTS, TAILLES, UNITES } from "../../src/lib/food";
import { libelleAction, libelleAuteur, libelleChamp, tonAction } from "../../src/lib/historique";
import { CLE_JETON } from "../../src/lib/identite";
import * as recette from "../../src/lib/recipe";

// Une donnée du navigateur qui n'appartient pas à la session : un 401 ne doit pas l'effacer.
const CLE_VOISINE = "miamplan_test_voisine";
import type {
  ActionHistorique,
  AuteurHistorique,
  EntiteSuivie,
} from "../../src/types/HistoriqueType";
import {
  choisirDansLeCompte,
  DELAI_INTEGRATION,
  itIntegration,
  JETON_DE_TEST,
  monterApplication,
  reinitialiserNavigateur,
} from "../integration/banc";
import {
  ID_RECETTE,
  reponseRetenue,
  uneFicheDeRecette,
  unePageDeRecettes,
  unePageDHistorique,
  uneRecette,
} from "../integration/gabarits";
import { creerServeur, type ServeurFactice } from "../integration/serveurFactice";

/* NON-RÉGRESSION : les décisions du projet, figées.
 *
 * Chacune de ces règles a été prise une fois, pour une raison, et sa perte serait SILENCIEUSE :
 * rien ne casse à l'écran quand un refus de connexion devient bavard, quand un succès s'annonce
 * une demi-seconde trop tôt ou quand une route perd son titre.
 *
 * Règle de lecture : si l'un de ces tests casse, ce n'est PAS le test qu'il faut adapter. C'est
 * soit un changement volontaire à acter, soit une régression.
 *
 * Recouvrement ASSUMÉ avec les tests d'intégration : là-bas c'est le parcours d'un écran, ici
 * c'est la règle, dite une fois et pour toute l'application. Le motif de l'échec n'est pas le même
 * selon le fichier qui casse.
 */

const RACINE = path.resolve(__dirname, "../..");
const SRC = path.join(RACINE, "src");

function lire(relatif: string): string {
  return fs.readFileSync(path.join(SRC, relatif), "utf8");
}

// Tous les fichiers de code de src, chemins relatifs à src, barres obliques normalisées.
function fichiersDeCode(dossier = SRC): string[] {
  return fs.readdirSync(dossier, { withFileTypes: true }).flatMap((entree) => {
    const complet = path.join(dossier, entree.name);
    if (entree.isDirectory()) return fichiersDeCode(complet);
    if (!/\.tsx?$/.test(entree.name) || entree.name.endsWith(".d.ts")) return [];
    return [path.relative(SRC, complet).split(path.sep).join("/")];
  });
}

// L'arbre syntaxique d'un fichier : ce que le compilateur lit, commentaires exclus.
function arbreDe(relatif: string): ts.SourceFile {
  return ts.createSourceFile(
    relatif,
    lire(relatif),
    ts.ScriptTarget.Latest,
    true,
    relatif.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  );
}

function parcourir(noeud: ts.Node, visite: (noeud: ts.Node) => void): void {
  visite(noeud);
  ts.forEachChild(noeud, (enfant) => parcourir(enfant, visite));
}

function ligneDe(noeud: ts.Node): number {
  const source = noeud.getSourceFile();
  return source.getLineAndCharacterOfPosition(noeud.getStart(source)).line + 1;
}

/* Les TEXTES d'un fichier, avec leur ligne : chaînes, gabarits et texte JSX. Les commentaires
   n'en font pas partie, y compris ceux du JSX : ce qui est examiné ici est ce qui peut finir à
   l'écran, pas ce qui explique le code. */
function textesDe(relatif: string): Array<{ texte: string; ligne: number }> {
  const textes: Array<{ texte: string; ligne: number }> = [];
  parcourir(arbreDe(relatif), (noeud) => {
    if (
      ts.isStringLiteral(noeud) ||
      ts.isNoSubstitutionTemplateLiteral(noeud) ||
      ts.isTemplateHead(noeud) ||
      ts.isTemplateMiddle(noeud) ||
      ts.isTemplateTail(noeud) ||
      ts.isJsxText(noeud)
    ) {
      textes.push({ texte: noeud.text, ligne: ligneDe(noeud) });
    }
  });
  return textes;
}

let serveur: ServeurFactice;

beforeEach(() => {
  serveur = creerServeur();
});

afterEach(() => {
  reinitialiserNavigateur();
  vi.unstubAllEnvs();
});

async function seConnecter(email: string, motDePasse: string) {
  await screen.findByRole("heading", { name: "Connexion" });
  await userEvent.type(screen.getByLabelText("Email"), email);
  await userEvent.type(screen.getByLabelText("Mot de passe"), motDePasse);
  await userEvent.click(screen.getByRole("button", { name: "Connexion" }));
}

describe("connexion : un refus reste vague", () => {
  const REFUS_VAGUE = "Email ou mot de passe incorrect.";

  /* ⚠ ANTI-ÉNUMÉRATION. Que l'adresse soit inconnue ou le mot de passe faux, l'écran dit la même
     phrase, et ne recopie JAMAIS le motif du serveur : même si le serveur devenait plus précis un
     jour, l'écran ne laisserait pas deviner quelles adresses ont un compte. */
  it.each([
    [401, "Identifiants invalides."],
    [401, "Aucun compte ne correspond à cette adresse."],
    [401, "Le mot de passe est incorrect."],
    [400, "body/email must match format \"email\""],
  ])(
    "un refus %i « %s » s'affiche sous la même phrase vague",
    async (statut, motif) => {
      serveur.echoue("POST", "/api/auth/login", statut, motif);
      monterApplication({ url: "/", session: "aucune" });

      await seConnecter("camille.rousseau@exemple.invalid", "mauvais");

      expect(await screen.findByText(REFUS_VAGUE)).toBeInTheDocument();
      expect(screen.queryByText(motif)).toBeNull();
      expect(document.body.textContent).not.toContain("compte");
    },
    DELAI_INTEGRATION
  );

  itIntegration("une adresse inconnue et un mot de passe faux donnent exactement le même écran", async () => {
    serveur.echoue("POST", "/api/auth/login", 401, "Identifiants invalides.");

    const inconnue = monterApplication({ url: "/", session: "aucune" });
    await seConnecter("inconnue@exemple.invalid", "Admin1234!");
    await screen.findByText(REFUS_VAGUE);
    const alerteAdresseInconnue = screen.getByRole("alert").textContent;
    inconnue.unmount();

    monterApplication({ url: "/", session: "aucune" });
    await seConnecter("camille.rousseau@exemple.invalid", "mauvais");
    await screen.findByText(REFUS_VAGUE);

    expect(screen.getByRole("alert").textContent).toBe(alerteAdresseInconnue);
  });

  // Les autres refus sont dits pour ce qu'ils sont : une panne n'est pas un mot de passe faux.
  itIntegration("seuls les refus d'identifiants sont vagues : un blocage et une panne se disent", async () => {
    serveur.echoue("POST", "/api/auth/login", 429, "Trop de tentatives.");
    const bloquee = monterApplication({ url: "/", session: "aucune" });
    await seConnecter("camille.rousseau@exemple.invalid", "mauvais");
    expect(
      await screen.findByText("Trop de tentatives de connexion. Réessaie dans quelques minutes.")
    ).toBeInTheDocument();
    bloquee.unmount();

    serveur.echoue("POST", "/api/auth/login", 503, "Indisponible.");
    monterApplication({ url: "/", session: "aucune" });
    await seConnecter("camille.rousseau@exemple.invalid", "Admin1234!");
    expect(
      await screen.findByText(
        "Connexion impossible pour le moment. Réessaie dans quelques instants."
      )
    ).toBeInTheDocument();
    expect(screen.queryByText(REFUS_VAGUE)).toBeNull();
  });
});

describe("connexion : ce qui part au serveur", () => {
  /* L'adresse part SANS ses espaces de bord (un clavier mobile ou un copier-coller en ajoute une
     sans qu'elle se voie, et le serveur refuserait la requête). Le mot de passe n'est JAMAIS
     touché : une espace peut en faire partie. */
  itIntegration("l'adresse part sans espaces de bord, le mot de passe intact", async () => {
    serveur.post("/api/auth/login", { token: "jeton" });
    monterApplication({ url: "/", session: "aucune" });

    await seConnecter("  camille.rousseau@exemple.invalid  ", "  Mot de passe 1!  ");

    await waitFor(() => {
      expect(serveur.appelsVers("/api/auth/login")).toHaveLength(1);
    });
    expect(serveur.appelsVers("/api/auth/login")[0].corps).toEqual({
      email: "camille.rousseau@exemple.invalid",
      password: "  Mot de passe 1!  ",
      remember: false,
    });
  });
});

describe("session : le 401", () => {
  itIntegration("un 401 EN SESSION ferme la session, où que le jeton ait été gardé", async () => {
    serveur.echoue("GET", "/api/recipes", 401, "Jeton invalide ou expiré.");
    monterApplication({ url: "/recettes", session: "locale" });
    sessionStorage.setItem(CLE_JETON, JETON_DE_TEST);

    expect(
      await screen.findByText("Ta session a expiré, reconnecte-toi.")
    ).toBeInTheDocument();
    expect(localStorage.getItem(CLE_JETON)).toBeNull();
    expect(sessionStorage.getItem(CLE_JETON)).toBeNull();
  });

  /* Un 401 À LA CONNEXION n'est pas une session expirée : il n'y a pas de session. Il ne purge
     rien, n'annonce aucune expiration, et laisse l'écran de connexion prêt pour un nouvel essai. */
  itIntegration("un 401 À LA CONNEXION ne ferme rien et n'annonce aucune expiration", async () => {
    serveur.echoue("POST", "/api/auth/login", 401, "Identifiants invalides.");
    monterApplication({ url: "/", session: "aucune" });
    localStorage.setItem(CLE_VOISINE, "gardée");

    await seConnecter("camille.rousseau@exemple.invalid", "mauvais");
    await screen.findByText("Email ou mot de passe incorrect.");

    expect(screen.queryByText(/Ta session a expiré/)).toBeNull();
    expect(screen.getByRole("heading", { name: "Connexion" })).toBeInTheDocument();
    // Rien d'autre n'est effacé du stockage.
    expect(localStorage.getItem(CLE_VOISINE)).toBe("gardée");

    // Et l'essai suivant ouvre bien la session.
    serveur.post("/api/auth/login", { token: "jeton-tout-neuf" });
    await userEvent.click(screen.getByRole("button", { name: "Connexion" }));
    expect(await screen.findByRole("heading", { name: "Aujourd'hui", level: 1 })).toBeInTheDocument();
    expect(sessionStorage.getItem(CLE_JETON)).toBe("jeton-tout-neuf");
  });
});

describe("aucun succès annoncé avant la réponse du serveur", () => {
  itIntegration("une création ne dit « enregistrée » qu'une fois la réponse reçue", async () => {
    const reponse = reponseRetenue<ReturnType<typeof uneFicheDeRecette>>();
    serveur.quand("POST", /\/api\/recipes$/, async () => ({
      statut: 201,
      corps: await reponse.promesse,
    }));
    serveur.get(`/api/recipes/${ID_RECETTE}`, uneFicheDeRecette());
    monterApplication({ url: "/recettes/nouvelle" });

    await userEvent.type(await screen.findByLabelText("Titre"), "Dahl de lentilles");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer la recette" }));

    await waitFor(() => {
      expect(serveur.appelsVers("/api/recipes", "POST")).toHaveLength(1);
    });
    expect(screen.queryByText("Recette enregistrée.")).toBeNull();
    // Le formulaire reste affiché tant que rien n'est confirmé.
    expect(
      screen.getByRole("heading", { name: "Ajouter une recette", level: 1 })
    ).toBeInTheDocument();

    reponse.livrer(uneFicheDeRecette());
    expect(await screen.findByText("Recette enregistrée.")).toBeInTheDocument();
  });

  /* La même règle, lue dans le code de TOUS les écrans : un toast de succès n'est poussé qu'après
     un appel attendu (await) de la même fonction. Un succès poussé avant l'appel, ou sans
     l'attendre, passerait tous les tests d'écran dont le serveur factice répond dans l'instant. */
  it("chaque toast de succès du code suit un appel au serveur attendu", () => {
    const estToastDeSucces = (noeud: ts.Node): noeud is ts.CallExpression => {
      if (!ts.isCallExpression(noeud) || !ts.isIdentifier(noeud.expression)) return false;
      if (noeud.expression.text !== "push") return false;
      const options = noeud.arguments[0];
      if (!options || !ts.isObjectLiteralExpression(options)) return false;
      return options.properties.some(
        (propriete) =>
          ts.isPropertyAssignment(propriete) &&
          ts.isIdentifier(propriete.name) &&
          propriete.name.text === "variant" &&
          ts.isStringLiteral(propriete.initializer) &&
          propriete.initializer.text === "success"
      );
    };
    const fonctionEnglobante = (noeud: ts.Node): ts.Node | undefined => {
      for (let parent = noeud.parent; parent; parent = parent.parent) {
        if (ts.isFunctionLike(parent)) return parent;
      }
      return undefined;
    };

    const fautifs: string[] = [];
    let succes = 0;
    for (const fichier of fichiersDeCode()) {
      parcourir(arbreDe(fichier), (noeud) => {
        if (!estToastDeSucces(noeud)) return;
        succes += 1;
        const fonction = fonctionEnglobante(noeud);
        let attenduAvant = false;
        if (fonction) {
          parcourir(fonction, (interne) => {
            if (ts.isAwaitExpression(interne) && interne.end <= noeud.pos) attenduAvant = true;
          });
        }
        if (!attenduAvant) fautifs.push(`${fichier}:${ligneDe(noeud)}`);
      });
    }

    expect(fautifs).toEqual([]);
    /* Le balayage a bien trouvé les succès des écrans : sinon il ne prouverait rien. Il y en a
       onze : recettes (enregistrée), aliments (créé, enregistré, régime confirmé, conversion
       enregistrée, conversion supprimée), administrateurs (créé, mis à jour, supprimé) et
       profil. */
    expect(succes).toBeGreaterThanOrEqual(10);
  });
});

describe("clé applicative", () => {
  /* La clé applicative part dans X-App-Key sur CHAQUE appel, avec ou sans session : sans elle,
     le serveur répond 401 avant même l'authentification. */
  itIntegration("part sur chaque appel d'un parcours complet, lecture comme écriture", async () => {
    const recette = uneFicheDeRecette();
    serveur.post("/api/auth/login", { token: "jeton" });
    serveur.get(/\/api\/recipes(\?|$)/, unePageDeRecettes([uneRecette()]));
    serveur.get(`/api/recipes/${ID_RECETTE}`, recette);
    serveur.get(`/api/history/recipe/${ID_RECETTE}`, unePageDHistorique());
    serveur.patch(`/api/recipes/${ID_RECETTE}`, recette);
    serveur.get(/\/api\/admins$/, { data: [], total: 0 });
    monterApplication({ url: "/recettes", session: "aucune" });

    await seConnecter("camille.rousseau@exemple.invalid", "Admin1234!");
    await userEvent.click(await screen.findByText(recette.title));
    await screen.findByRole("heading", { name: recette.title, level: 1 });
    await userEvent.click(screen.getByRole("button", { name: "Historique des actions" }));
    await screen.findByText("Modification");
    await userEvent.click(screen.getByRole("button", { name: "Fermer la fenêtre" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    await userEvent.click(screen.getByRole("button", { name: "Modifier" }));
    await userEvent.click(await screen.findByRole("button", { name: "Enregistrer la recette" }));
    await screen.findByText("Recette enregistrée.");
    await screen.findByRole("heading", { name: recette.title, level: 1 });
    await choisirDansLeCompte("Gestion Admin");
    await screen.findByText("Aucun administrateur.");

    const methodes = new Set(serveur.appels.map((appel) => appel.methode));
    expect([...methodes].sort()).toEqual(["GET", "PATCH", "POST"]);
    expect(serveur.appels.length).toBeGreaterThanOrEqual(8);
    for (const appel of serveur.appels) {
      expect("x-app-key" in appel.entetes, `${appel.methode} ${appel.url}`).toBe(true);
    }
  }, 60000);

  itIntegration("part aussi sur les pages publiques, sans session ni jeton", async () => {
    serveur.post(/\/api\/auth\/forgot-password\/check$/, {
      valid: true,
      email: "camille.rousseau@exemple.invalid",
    });
    monterApplication({ url: "/welcome?token=jeton-du-lien", session: "aucune" });

    await screen.findByLabelText("Mot de passe");

    expect(serveur.appels).toHaveLength(1);
    expect("x-app-key" in serveur.appels[0].entetes).toBe(true);
    expect("authorization" in serveur.appels[0].entetes).toBe(false);
  });

  it("porte la valeur de VITE_APP_KEY, lue à la construction", async () => {
    vi.stubEnv("VITE_APP_KEY", "cle-applicative-de-test");
    vi.resetModules();
    const { http } = await import("../../src/lib/http");
    const fetchFactice = vi.fn(async () => ({
      ok: true,
      status: 200,
      statusText: "OK",
      json: async () => ({}),
      text: async () => "{}",
    }));
    vi.stubGlobal("fetch", fetchFactice);

    await http("/api/recipes");

    const [, init] = fetchFactice.mock.calls[0] as unknown as [string, { headers: Record<string, string> }];
    expect(init.headers["X-App-Key"]).toBe("cle-applicative-de-test");
  });

  /* Tout appel au serveur passe par lib/http.ts : c'est ce qui garantit la clé applicative, le
     401 qui ferme la session et le motif d'erreur lu au même endroit. Un appel réseau écrit
     ailleurs y échapperait sans que rien ne le signale.
     Les hooks de liste exposent une fonction NOMMÉE « fetch » (useAdmins, useRecipes) : un
     fichier qui déclare ce nom n'appelle pas le réseau en l'appelant, et n'est donc pas compté. */
  it("aucun fichier n'appelle le réseau hors de lib/http.ts", () => {
    const AUTRES_ACCES = ["XMLHttpRequest", "WebSocket", "EventSource", "sendBeacon", "axios"];
    const appelants = fichiersDeCode().filter((fichier) => {
      let declareFetch = false;
      let appelleFetch = false;
      let autreAcces = false;
      parcourir(arbreDe(fichier), (noeud) => {
        if (
          (ts.isVariableDeclaration(noeud) || ts.isBindingElement(noeud) || ts.isParameter(noeud)) &&
          ts.isIdentifier(noeud.name) &&
          noeud.name.text === "fetch"
        ) {
          declareFetch = true;
        }
        if (ts.isCallExpression(noeud)) {
          const appele = noeud.expression;
          if (ts.isIdentifier(appele) && appele.text === "fetch") appelleFetch = true;
          if (
            ts.isPropertyAccessExpression(appele) &&
            appele.name.text === "fetch" &&
            ts.isIdentifier(appele.expression) &&
            ["window", "globalThis", "self"].includes(appele.expression.text)
          ) {
            autreAcces = true;
          }
        }
        if (ts.isIdentifier(noeud) && AUTRES_ACCES.includes(noeud.text)) autreAcces = true;
      });
      return autreAcces || (appelleFetch && !declareFetch);
    });

    expect(appelants).toEqual(["lib/http.ts"]);
  });
});

// Les valeurs d'un type union, lues dans le code : un type n'existe plus à l'exécution.
function valeursDuType(code: string, nom: string): string[] {
  const declaration = new RegExp(`export type ${nom}\\s*=([^;]+);`).exec(code);
  expect(declaration, `type ${nom} introuvable`).not.toBeNull();
  return [...(declaration?.[1] ?? "").matchAll(/['"]([^'"]+)['"]/g)].map((m) => m[1]);
}

describe("historique : types alignés sur le serveur", () => {
  const typesDuFront = lire("types/HistoriqueType.ts");
  const ENTITES: EntiteSuivie[] = ["recipe"];
  const ACTIONS: ActionHistorique[] = ["created", "updated", "deleted"];
  const AUTEURS: AuteurHistorique[] = ["admin", "systeme"];

  /* Le contrat, écrit ici en clair : ce sont les valeurs que le serveur range en base
     (models/EntityHistory.ts du back). En ajouter une se fait des DEUX côtés, et ici. */
  it("les types du front portent les valeurs du contrat", () => {
    expect(valeursDuType(typesDuFront, "EntiteSuivie")).toEqual(ENTITES);
    expect(valeursDuType(typesDuFront, "ActionHistorique")).toEqual(ACTIONS);
    expect(valeursDuType(typesDuFront, "AuteurHistorique")).toEqual(AUTEURS);
  });

  /* Le modèle du serveur, quand il est rangé à côté du front (poste de développement : dossiers
     « back » et « front » côte à côte). Dans un dépôt du front seul, il n'est pas là : le contrat
     écrit ci-dessus reste alors la seule référence. */
  const modeleDuBack = path.resolve(RACINE, "../back/src/models/EntityHistory.ts");
  it.runIf(fs.existsSync(modeleDuBack))(
    "les types du front sont ceux du modèle du serveur",
    () => {
      const typesDuBack = fs.readFileSync(modeleDuBack, "utf8");
      for (const nom of ["EntiteSuivie", "ActionHistorique", "AuteurHistorique"]) {
        expect(valeursDuType(typesDuFront, nom), nom).toEqual(valeursDuType(typesDuBack, nom));
      }
    }
  );

  // Chaque valeur que le serveur peut envoyer a son libellé : aucune ne s'afficherait « undefined ».
  it("chaque action et chaque auteur a son libellé en français", () => {
    for (const action of ACTIONS) {
      expect(libelleAction(action), action).toMatch(/^[A-ZÉ]/);
      expect(["default", "success", "danger"]).toContain(tonAction(action));
    }
    for (const auteur of AUTEURS) {
      expect(libelleAuteur({ author_type: auteur, author_label: null }), auteur).toMatch(/^[A-Z]/);
    }
  });

  // Les filtres de la fenêtre d'historique n'offrent que des valeurs que le serveur connaît.
  it("les filtres de la fenêtre n'envoient que des valeurs du contrat", () => {
    const fenetre = lire("components/historique/HistoriqueModal.tsx");
    const valeursDe = (nom: string): string[] => {
      const liste = new RegExp(`const ${nom} = \\[([^\\]]+)\\];`).exec(fenetre);
      expect(liste, `liste ${nom} introuvable`).not.toBeNull();
      return [...(liste?.[1] ?? "").matchAll(/value: "([^"]+)"/g)].map((m) => m[1]);
    };

    expect(valeursDe("ACTIONS").sort()).toEqual([...ACTIONS].sort());
    expect(valeursDe("AUTEURS").sort()).toEqual([...AUTEURS].sort());
    expect(valeursDe("ORDRES")).toEqual(["recent", "ancien"]);
  });

  /* Chaque colonne suivie d'une recette a son nom français, ses deux listes comprises : sinon
     elle s'affiche sous son nom de base. Les dates en sont exclues : le serveur les tait
     (CHAMPS_MUETS de historique.service). Les valeurs calculées de la fiche ne sont pas suivies. */
  it("chaque champ d'une recette a son libellé dans l'historique", () => {
    const horsTrace = ["id", "created_at", "updated_at", "nutrition", "allergens", "diet", "allergens_to_check"];
    const champs = Object.keys(uneFicheDeRecette()).filter((cle) => !horsTrace.includes(cle));
    expect(champs).toContain("ingredients");
    for (const champ of champs) {
      expect(libelleChamp("recipe", champ), champ).not.toBe(champ);
    }
  });
});

describe("aliments : listes alignées sur le serveur", () => {
  /* Le contrat, écrit ici en clair : les valeurs que le serveur accepte et range en base, dans son
     ordre de référence (services/aliments/listes-aliment.service.ts du back). Une valeur ajoutée
     l'est des DEUX côtés, et ici : sinon le serveur refuse ce que l'écran propose (400), ou l'écran
     reçoit une valeur qu'il ne sait pas nommer. */
  const LISTES = [
    {
      type: "Allergene",
      tableau: "ALLERGENES",
      proposees: ALLERGENES,
      contrat: [
        "gluten",
        "crustaceans",
        "eggs",
        "fish",
        "peanuts",
        "soy",
        "milk",
        "nuts",
        "celery",
        "mustard",
        "sesame",
        "sulphites",
        "lupin",
        "molluscs",
      ],
    },
    {
      type: "MarqueurRegime",
      tableau: "MARQUEURS_REGIME",
      proposees: MARQUEURS_REGIME,
      contrat: ["meat", "pork", "fish", "animal_product"],
    },
    {
      type: "Unite",
      tableau: "UNITES",
      proposees: UNITES,
      contrat: [
        "ml",
        "tsp",
        "tbsp",
        "piece",
        "slice",
        "bunch",
        "can",
        "packet",
        "sachet",
        "pinch",
        "drizzle",
        "handful",
      ],
    },
    {
      type: "Taille",
      tableau: "TAILLES",
      proposees: TAILLES,
      contrat: ["small", "medium", "large"],
    },
    { type: "SourceAliment", tableau: "SOURCES", proposees: null, contrat: ["ciqual", "personal"] },
  ];
  const COLONNES = [
    "kcal_100g",
    "protein_100g",
    "carbs_100g",
    "sugars_100g",
    "fat_100g",
    "saturated_fat_100g",
    "fiber_100g",
    "salt_100g",
  ];

  const typesDuFront = lire("types/FoodType.ts");

  it("les types du front portent les valeurs du contrat", () => {
    for (const liste of LISTES) {
      expect(valeursDuType(typesDuFront, liste.type), liste.type).toEqual(liste.contrat);
    }
  });

  /* Les cases et les choix de l'écran viennent des libellés (lib/food.ts) : la liste proposée suit
     le contrat, dans son ordre, celui du règlement pour les allergènes. */
  it("l'écran propose chaque valeur du contrat, dans son ordre, et les huit valeurs pour 100 g", () => {
    for (const liste of LISTES.filter((l) => l.proposees !== null)) {
      expect(liste.proposees, liste.type).toEqual(liste.contrat);
    }
    expect(NUTRIMENTS.map((nutriment) => nutriment.colonne)).toEqual(COLONNES);
  });

  /* Les listes du serveur, quand il est rangé à côté du front (poste de développement). Dans un
     dépôt du front seul, le contrat écrit ci-dessus reste la seule référence. */
  const listesDuBack = path.resolve(RACINE, "../back/src/services/aliments/listes-aliment.service.ts");
  it.runIf(fs.existsSync(listesDuBack))("les listes du front sont celles du serveur", () => {
    const code = fs.readFileSync(listesDuBack, "utf8");
    const valeursDuTableau = (nom: string): string[] => {
      const declaration = new RegExp(`const ${nom} = \\[([^\\]]+)\\] as const;`).exec(code);
      expect(declaration, `liste ${nom} introuvable`).not.toBeNull();
      return [...(declaration?.[1] ?? "").matchAll(/'([^']+)'/g)].map((m) => m[1]);
    };

    for (const liste of LISTES) {
      expect(valeursDuType(typesDuFront, liste.type), liste.type).toEqual(
        valeursDuTableau(liste.tableau)
      );
    }
    expect(COLONNES).toEqual(valeursDuTableau("COLONNES_NUTRITION"));
  });
});

describe("recettes : listes et bornes alignées sur le serveur", () => {
  /* Le contrat, écrit ici en clair : les valeurs que le serveur accepte et range en base, dans son
     ordre de référence (services/recettes/listes-recette.service.ts du back). Une valeur ajoutée
     l'est des DEUX côtés, et ici : sinon le serveur refuse ce que l'écran propose (400). */
  const TYPES = ["starter", "salad", "main", "side", "dessert", "breakfast", "snack", "base"];
  // Les masses et les volumes, puis les unités propres à un aliment (UNITES, déjà alignées).
  const MASSES_ET_VOLUMES = ["g", "kg", "cl", "l"];
  /* Les bornes de la saisie : celles des colonnes et des schémas du serveur. Une borne plus large
     à l'écran laisserait saisir ce que le serveur refuse. */
  const BORNES = [
    "TITRE_MAX",
    "DESCRIPTION_MAX",
    "NOTE_MAX",
    "ETAPE_MAX",
    "ETIQUETTE_MAX",
    "ETIQUETTES_MAX",
    "INGREDIENTS_MAX",
    "ETAPES_MAX",
    "PORTIONS_MAX",
    "MINUTES_MAX",
    "JOURS_FRIGO_MAX",
    "JOURS_CONGELATEUR_MAX",
    "QUANTITE_MAX",
  ] as const;

  it("le type et les choix de l'écran portent les valeurs du contrat, dans son ordre", () => {
    expect(valeursDuType(lire("types/RecipeType.ts"), "TypeDePlat")).toEqual(TYPES);
    expect(recette.TYPES_DE_PLAT).toEqual(TYPES);
    expect(recette.UNITES_RECETTE).toEqual([...MASSES_ET_VOLUMES, ...UNITES]);
  });

  /* Les listes du serveur, quand il est rangé à côté du front (poste de développement). Dans un
     dépôt du front seul, le contrat écrit ci-dessus reste la seule référence. */
  const listesDuBack = path.resolve(RACINE, "../back/src/services/recettes/listes-recette.service.ts");
  it.runIf(fs.existsSync(listesDuBack))("les listes et les bornes du front sont celles du serveur", () => {
    const code = fs.readFileSync(listesDuBack, "utf8");
    const types = /const TYPES_DE_PLAT = \[([^\]]+)\] as const;/.exec(code);
    expect([...(types?.[1] ?? "").matchAll(/'([^']+)'/g)].map((m) => m[1])).toEqual(TYPES);
    const unites = /const UNITES_RECETTE = \[([^\]]+)\] as const;/.exec(code);
    expect(unites?.[1]).toBe("'g', 'kg', 'cl', 'l', ...UNITES");
    for (const nom of BORNES) {
      const borne = new RegExp(`export const ${nom} = (\\d+);`).exec(code);
      expect(Number(borne?.[1]), nom).toBe(recette[nom]);
    }
  });
});

describe("routes de l'application", () => {
  const app = lire("App.tsx");
  // Les routes de la coquille : celles que la frise des pages précédentes suit.
  const coquille = app.slice(app.indexOf("<FilArianeProvider"), app.indexOf("</FilArianeProvider>"));
  const routes = [...coquille.matchAll(/<Route path="([^"]+)"/g)].map((m) => m[1]);
  const exemple = (route: string) => route.replace(/:[A-Za-z]+/g, "exemple-1");

  it("la coquille déclare les routes attendues, la page introuvable en dernier", () => {
    expect(routes).toEqual([
      "/",
      "/recettes",
      "/recettes/nouvelle",
      "/recettes/:id",
      "/recettes/:id/modifier",
      "/aliments",
      "/aliments/:id",
      "/gestion-admin",
      "/profile",
      "*",
    ]);
  });

  /* ⚠ Toute route ajoutée à App.tsx reçoit son titre dans lib/filAriane.ts : sans lui, la frise
     des pages précédentes l'appelle « Page ». */
  it("chaque route a son titre dans la frise", () => {
    const sansTitre = routes
      .filter((route) => route !== "*")
      .filter((route) => titreParDefaut(exemple(route)) === "Page");
    expect(sansTitre).toEqual([]);
  });

  /* Une fiche ouverte directement (lien collé, nouvel onglet) n'a rien derrière elle dans
     l'historique : son parent logique lui tient lieu de chemin, et ce parent est lui-même un écran. */
  it("chaque fiche a pour parent logique un écran de l'application", () => {
    const fiches = routes.filter((route) => route.includes(":"));
    expect(fiches.length).toBeGreaterThan(0);
    for (const fiche of fiches) {
      const parents = parentsLogiques(exemple(fiche));
      expect(parents.length, `parents de ${fiche}`).toBeGreaterThan(0);
      // Le parent d'une page de modification est sa fiche : il se compare aux routes, exemple compris.
      for (const parent of parents) {
        expect(routes.map(exemple), `parent ${parent} de ${fiche}`).toContain(parent);
      }
    }
  });

  /* Les destinations de la coquille : les onglets de la barre de navigation, puis les entrées du
     menu du compte. Une destination sans route mènerait à la page introuvable. */
  it("chaque onglet et chaque entrée du menu du compte mènent à une route de l'application", () => {
    const onglets = [
      ...lire("components/navigation/BarreDeNavigation.tsx").matchAll(/\bto: "([^"]+)"/g),
    ].map((m) => m[1]);
    const compte = [
      ...lire("components/navigation/MenuDuCompte.tsx").matchAll(/\bnavigate\("([^"]+)"/g),
    ].map((m) => m[1]);
    expect(onglets).toEqual(["/", "/recettes", "/aliments"]);
    expect(compte).toEqual(["/profile", "/gestion-admin"]);
    for (const lien of [...onglets, ...compte]) {
      expect(routes).toContain(lien);
    }
  });

  /* Les pages ouvertes par un lien « choisir mon mot de passe » se servent SANS session : hors de
     la coquille protégée. */
  it("les pages publiques restent hors de la session", () => {
    const publiques = [...app.matchAll(/<Route path="([^"]+)"/g)]
      .map((m) => m[1])
      .filter((route) => !routes.includes(route));
    expect(publiques).toEqual(["/forgot-password", "/welcome", "/reset-password"]);
    for (const route of publiques) {
      expect(app.indexOf(`path="${route}"`)).toBeGreaterThan(app.indexOf("</FilArianeProvider>"));
    }
  });
});

describe("règles éditoriales des textes du code", () => {
  /* Aucun tiret cadratin ni demi-cadratin dans un texte que le code peut afficher : chaînes,
     gabarits et texte JSX de tous les fichiers de src. Deux tolérances seulement : les
     commentaires, qui ne s'affichent pas, et le tiret isolé « — », qui tient lieu d'une valeur
     absente (« — » seul dans sa chaîne ou dans sa balise). */
  it("aucun tiret cadratin ni demi-cadratin dans les textes affichés", () => {
    const fautifs: string[] = [];
    let valeursAbsentes = 0;
    for (const fichier of fichiersDeCode()) {
      for (const { texte, ligne } of textesDe(fichier)) {
        if (texte.trim() === "—") {
          valeursAbsentes += 1;
          continue;
        }
        if (/[—–]/.test(texte)) fautifs.push(`${fichier}:${ligne} : ${texte.trim().slice(0, 90)}`);
      }
    }

    expect(fautifs).toEqual([]);
    // La tolérance sert bien à quelque chose : l'application écrit « — » pour une valeur absente.
    expect(valeursAbsentes).toBeGreaterThan(0);
  });

  it("aucun texte ne laisse traîner un marqueur de rédaction", () => {
    const marqueurs = /(TODO|FIXME|À COMPLÉTER|A COMPLETER|lorem ipsum|XXX)/i;
    const fautifs: string[] = [];
    for (const fichier of fichiersDeCode()) {
      for (const { texte, ligne } of textesDe(fichier)) {
        if (marqueurs.test(texte)) fautifs.push(`${fichier}:${ligne} : ${texte.trim().slice(0, 90)}`);
      }
    }
    expect(fautifs).toEqual([]);
  });
});
