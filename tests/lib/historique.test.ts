import { describe, expect, it, vi } from "vitest";
import {
  champsUtiles,
  estMontant,
  estSecret,
  formaterValeur,
  heureLisible,
  jourLisible,
  libelleAction,
  libelleAuteur,
  libelleChamp,
  regrouper,
  resumeChamps,
  RIEN,
  tonAction,
  tronquer,
} from "../../src/lib/historique";
import type { EntiteSuivie, EntreeHistorique } from "../../src/types/HistoriqueType";

/* Mise en français de l'historique (src/lib/historique.ts).
 *
 * Ce module est la seule chose qui sépare un écran lisible d'une liste de noms de colonnes. Deux
 * exigences s'y jouent : ne JAMAIS escamoter un champ qu'on ne sait pas nommer, et distinguer un
 * secret modifié d'un champ vide, qui se ressemblent à l'écran et ne veulent pas dire la même
 * chose.
 *
 * NON COUVERT, volontairement : la traduction d'une valeur technique (`if (VALEURS[valeur])` dans
 * formaterValeur). La table VALEURS est VIDE pour l'instant : aucune valeur ne peut y être
 * trouvée, la branche n'a pas de chemin tant qu'un projet n'y a pas rangé ses premiers statuts.
 */

function entree(surcharges: Partial<EntreeHistorique> = {}): EntreeHistorique {
  return {
    id: 1,
    action: "updated",
    changes: null,
    author_type: "admin",
    author_label: "Camille Rousseau",
    operation_id: null,
    occurred_at: "2026-09-28T08:00:00.000Z",
    ...surcharges,
  };
}

describe("libelleChamp", () => {
  it("traduit les colonnes connues d'un article", () => {
    expect(libelleChamp("article", "reference")).toBe("Référence");
    expect(libelleChamp("article", "name")).toBe("Nom");
    expect(libelleChamp("article", "price")).toBe("Prix");
    expect(libelleChamp("article", "comment")).toBe("Commentaire");
    expect(libelleChamp("article", "is_active")).toBe("Actif");
  });

  /* TOLÉRANCE VOULUE : une colonne ajoutée demain s'affiche telle quelle. Un champ affiché
     bizarrement se remarque et se corrige ; un champ escamoté, jamais. */
  it("rend la clé brute quand elle n'est pas dans la table", () => {
    expect(libelleChamp("article", "colonne_ajoutee_demain")).toBe("colonne_ajoutee_demain");
  });

  // Le serveur peut suivre une entité avant que l'écran ne la connaisse : rien ne doit casser.
  it("rend la clé brute pour une entité que l'écran ne connaît pas encore", () => {
    expect(libelleChamp("entite_de_demain" as EntiteSuivie, "name")).toBe("name");
  });
});

describe("formaterValeur", () => {
  it("rend une cellule VIDE pour l'absence, jamais le mot « null »", () => {
    expect(formaterValeur(null)).toBe("");
    expect(formaterValeur(undefined)).toBe("");
  });

  it("met les booléens et les nombres en français courant", () => {
    expect(formaterValeur(true)).toBe("Oui");
    expect(formaterValeur(false)).toBe("Non");
    expect(formaterValeur(12.4)).toBe("12.4");
    expect(formaterValeur(0)).toBe("0");
  });

  /* Les instants sont pris à MIDI en temps universel : la même date sous tous les fuseaux
     courants, et le test ne dépend pas de celui du poste. */
  it("met les dates au format français, et laisse le reste intact", () => {
    expect(formaterValeur("2026-09-28T12:00:00.000Z")).toMatch(/28\/09\/2026/);
    expect(formaterValeur("2026-09-28 08:00")).toMatch(/28\/09\/2026/);
    expect(formaterValeur("Stylo bille bleu")).toBe("Stylo bille bleu");
  });

  /* Une date SANS heure : lue comme un instant, elle tomberait à minuit en temps universel et
     s'afficherait avec une heure inventée. Un instant, lui, garde son heure. */
  it("écrit une date sans heure telle quelle, sans heure inventée", () => {
    expect(formaterValeur("2026-11-12")).toBe("12/11/2026");
    expect(formaterValeur("2026-08-19")).toBe("19/08/2026");
    expect(formaterValeur("2026-11-13T12:12:00.000Z")).toMatch(/13\/11\/2026 \d{2}:\d{2}/);
  });

  // Une date impossible ne doit pas rendre « Invalid Date » à l'écran.
  it("laisse une fausse date telle quelle", () => {
    expect(formaterValeur("2026-99-99")).toBe("2026-99-99");
    // Le 29 février d'une année non bissextile : le mois existe, pas le jour.
    expect(formaterValeur("2026-02-29")).toBe("2026-02-29");
    // La forme d'un instant, mais des chiffres qui n'en font pas un.
    expect(formaterValeur("2026-13-45T99:99")).toBe("2026-13-45T99:99");
  });

  // Un objet volumineux n'est pas déplié : on dit qu'il y a quelque chose, ce qui suffit.
  it("résume un objet sans le déplier", () => {
    expect(formaterValeur([1, 2, 3])).toBe("3 élément(s)");
    expect(formaterValeur({ a: 1 })).toBe("…");
  });
});

describe("formaterValeur d'un montant", () => {
  // Comme la liste et la fiche (formatPrice) : deux décimales, virgule française.
  it("écrit un montant au centime, y compris zéro", () => {
    expect(formaterValeur(3, true)).toBe("3,00 €");
    expect(formaterValeur(0, true)).toBe("0,00 €");
  });

  // Sequelize rend les DECIMAL en chaîne : « 12.40 » est un montant, pas un libellé.
  it("écrit de même un montant rendu en chaîne", () => {
    expect(formaterValeur("12.40", true)).toBe("12,40 €");
    expect(formaterValeur("-3", true)).toBe("-3,00 €");
  });

  /* Sans unité demandée, une chaîne numérique reste ce qu'elle est : une référence ne doit pas
     devenir un montant. */
  it("ne transforme pas une chaîne numérique en montant sans qu'on le demande", () => {
    expect(formaterValeur("3760293914657")).toBe("3760293914657");
  });

  it("n'unit jamais ce qui n'est pas un nombre", () => {
    expect(formaterValeur(true, true)).toBe("Oui");
    expect(formaterValeur("Stylo", true)).toBe("Stylo");
    expect(formaterValeur(null, true)).toBe("");
  });
});

describe("libelleAction", () => {
  it("nomme les trois actions", () => {
    expect(libelleAction("created")).toBe("Création");
    expect(libelleAction("updated")).toBe("Modification");
    expect(libelleAction("deleted")).toBe("Suppression");
  });
});

describe("libelleAuteur", () => {
  it("nomme la personne et son rôle", () => {
    expect(libelleAuteur(entree())).toBe("Camille Rousseau (administrateur)");
  });

  /* Sans libellé enregistré, on nomme au moins le RÔLE : « Administrateur » vaut mieux qu'un
     blanc quand le compte auteur a été supprimé depuis. */
  it("se rabat sur le rôle quand le nom manque", () => {
    expect(libelleAuteur(entree({ author_label: null }))).toBe("Administrateur");
  });

  // « Automatique » et non « Système » : personne n'a cliqué, et c'est ce qu'il faut comprendre.
  it("dit « Automatique » pour ce que personne n'a demandé, même si un nom traîne", () => {
    expect(libelleAuteur(entree({ author_type: "systeme", author_label: null }))).toBe(
      "Automatique"
    );
    expect(libelleAuteur(entree({ author_type: "systeme", author_label: "Import" }))).toBe(
      "Automatique"
    );
  });
});

describe("estSecret", () => {
  /* Deux valeurs nulles signifient « ce champ a changé, son contenu est retenu ». Sans cette
     distinction, l'écran afficherait deux cases vides, qui se lisent « rien n'a changé ». */
  it("reconnaît un champ dont le contenu est volontairement retenu", () => {
    expect(estSecret({ avant: null, apres: null })).toBe(true);
  });

  it("ne confond pas avec un champ vidé ou rempli", () => {
    expect(estSecret({ avant: "x", apres: null })).toBe(false);
    expect(estSecret({ avant: null, apres: "x" })).toBe(false);
  });
});

describe("jourLisible", () => {
  /* « Aujourd'hui » et « Hier » plutôt qu'une date : c'est ainsi qu'on parle des événements
     récents, et ce sont précisément ceux qu'on relit le plus. */
  // La date du jour est fixée : calculée à part, elle pourrait changer à minuit entre deux lignes.
  it("nomme les deux jours qu'on relit le plus", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-06-15T12:00:00.000Z"));

      expect(jourLisible("2026-06-15T12:00:00.000Z")).toBe("Aujourd'hui");
      expect(jourLisible("2026-06-14T12:00:00.000Z")).toBe("Hier");
    } finally {
      vi.useRealTimers();
    }
  });

  it("écrit la date en toutes lettres au-delà, sans l'heure", () => {
    expect(jourLisible("2026-03-12T12:00:00.000Z")).toBe("12 mars 2026");
  });

  // Une date impossible ne doit pas rendre « Invalid Date » en travers de la frise.
  it("laisse une fausse date telle quelle", () => {
    expect(jourLisible("pas une date")).toBe("pas une date");
  });
});

describe("heureLisible", () => {
  it("rend l'heure seule, la date étant portée par le séparateur de jour", () => {
    expect(heureLisible("2026-03-12T08:05:00.000Z")).toMatch(/^\d{2}:\d{2}$/);
  });

  it("rend une chaîne vide sur une fausse date, plutôt qu'un mot technique", () => {
    expect(heureLisible("pas une date")).toBe("");
  });
});

describe("tonAction", () => {
  /* Création et suppression se repèrent d'un coup d'oeil parce qu'elles sont rares et lourdes ;
     la modification, qui fait le gros du volume, reste neutre pour ne pas colorer tout l'écran. */
  it("réserve la couleur à ce qui est rare", () => {
    expect(tonAction("created")).toBe("success");
    expect(tonAction("deleted")).toBe("danger");
    expect(tonAction("updated")).toBe("default");
  });
});

describe("champsUtiles", () => {
  /* Une liste réécrite avec le même nombre d'éléments donnerait « 2 élément(s) → 2 élément(s) »,
     une ligne pour rien. */
  it("écarte un champ dont l'avant et l'après s'affichent pareil", () => {
    const champs = champsUtiles({
      etiquettes: { avant: [1, 2], apres: [3, 4] },
      comment: { avant: "a", apres: "b" },
    });

    expect(champs.map(([nom]) => nom)).toEqual(["comment"]);
  });

  // Un secret a ses deux valeurs nulles : il s'affiche identique, et doit pourtant rester.
  it("garde un secret, dont les deux valeurs sont nulles par construction", () => {
    expect(champsUtiles({ mot_de_passe: { avant: null, apres: null } })).toHaveLength(1);
  });

  it("garde le sens d'un champ vidé ou rempli", () => {
    const champs = champsUtiles({
      comment: { avant: "à revoir", apres: null },
      price: { avant: null, apres: 0 },
    });
    expect(champs.map(([nom]) => nom)).toEqual(["comment", "price"]);
  });
});

describe("resumeChamps", () => {
  it("ne nomme que les champs qui seront affichés", () => {
    const resume = resumeChamps("article", {
      etiquettes: { avant: [1], apres: [2] },
      comment: { avant: "a", apres: "b" },
    });

    expect(resume.noms).toEqual(["Commentaire"]);
    expect(resume.reste).toBe(0);
  });

  // Trois noms suffisent : au-delà, la ligne déborde, et le reste est compté.
  it("nomme les trois premiers champs et compte le reste", () => {
    const resume = resumeChamps("article", {
      reference: { avant: "A", apres: "B" },
      name: { avant: "A", apres: "B" },
      price: { avant: 1, apres: 2 },
      comment: { avant: "A", apres: "B" },
      is_active: { avant: true, apres: false },
    });

    expect(resume.noms).toEqual(["Référence", "Nom", "Prix"]);
    expect(resume.reste).toBe(2);
  });

  it("ne compte aucun reste quand rien n'a changé de visible", () => {
    expect(resumeChamps("article", {})).toEqual({ noms: [], reste: 0 });
  });
});

describe("tronquer", () => {
  // Rien ne garantit qu'un champ ne sera pas long : la frise doit tenir.
  it("coupe une valeur démesurée et signale la coupe", () => {
    const coupe = tronquer("a".repeat(500));

    expect(coupe).toHaveLength(141);
    expect(coupe.endsWith("…")).toBe(true);
  });

  it("laisse intacte une valeur de longueur normale, jusqu'à la limite comprise", () => {
    expect(tronquer("Stylo bille bleu")).toBe("Stylo bille bleu");
    expect(tronquer("a".repeat(140))).toBe("a".repeat(140));
  });
});

describe("estMontant", () => {
  // « 3 » à côté d'une quantité de 3 ne veut pas dire la même chose : le prix porte son unité.
  it("reconnaît le prix d'un article, et lui seul", () => {
    expect(estMontant("article", "price")).toBe(true);
    expect(estMontant("article", "reference")).toBe(false);
    expect(estMontant("article", "name")).toBe(false);
  });

  it("ne voit aucun montant sur une entité que l'écran ne connaît pas encore", () => {
    expect(estMontant("entite_de_demain" as EntiteSuivie, "price")).toBe(false);
  });
});

describe("RIEN", () => {
  // Ce qui s'affiche quand il n'y avait rien, par opposition à un zéro, qui est une valeur.
  it("se dit « (vide) »", () => {
    expect(RIEN).toBe("(vide)");
  });
});

describe("regrouper", () => {
  it("laisse seules les entrées sans opération, chacune sous sa clé", () => {
    const evenements = regrouper([
      entree({ id: 2, changes: { name: { avant: "A", apres: "B" } } }),
      entree({ id: 1, action: "created", changes: { name: { avant: null, apres: "A" } } }),
    ]);

    expect(evenements.map((e) => [e.cle, e.action, e.reunies])).toEqual([
      ["id:2", "updated", 1],
      ["id:1", "created", 1],
    ]);
  });

  /* UN GESTE, UNE LIGNE : deux écritures marquées de la même opération se lisent comme un seul
     événement, leurs champs réunis, daté de la première écriture reçue. */
  it("réunit les écritures d'une même opération en un seul événement", () => {
    const evenements = regrouper([
      entree({
        id: 3,
        operation_id: "op-1",
        occurred_at: "2026-09-28T08:00:02.000Z",
        changes: { price: { avant: 1, apres: 2 } },
      }),
      entree({
        id: 2,
        operation_id: "op-1",
        occurred_at: "2026-09-28T08:00:01.000Z",
        changes: { name: { avant: "A", apres: "B" } },
      }),
      // Une écriture du geste qui n'a touché aucun champ suivi : elle compte, sans rien ajouter.
      entree({ id: 1, operation_id: "op-1", changes: null }),
    ]);

    expect(evenements).toHaveLength(1);
    expect(evenements[0]).toMatchObject({
      cle: "op:op-1",
      action: "updated",
      reunies: 3,
      occurred_at: "2026-09-28T08:00:02.000Z",
      author_label: "Camille Rousseau",
    });
    expect(Object.keys(evenements[0].changes)).toEqual(["price", "name"]);
  });

  /* Lu du plus récent au plus ancien, un geste qui crée prendrait l'action de sa dernière
     écriture et s'afficherait en « Modification ». */
  it("lit comme une création un geste dont une écriture crée la fiche", () => {
    const evenements = regrouper([
      entree({ id: 3, operation_id: "op-2", action: "updated", changes: null }),
      entree({
        id: 2,
        operation_id: "op-2",
        action: "created",
        changes: { name: { avant: null, apres: "A" } },
      }),
    ]);

    expect(evenements).toHaveLength(1);
    expect(evenements[0].action).toBe("created");
    expect(evenements[0].reunies).toBe(2);
    expect(evenements[0].changes).toEqual({ name: { avant: null, apres: "A" } });
  });

  // Seules des écritures CONSÉCUTIVES se réunissent : une autre action entre deux les sépare.
  it("ne réunit pas deux opérations différentes, ni une entrée isolée entre elles", () => {
    const evenements = regrouper([
      entree({ id: 4, operation_id: "op-a" }),
      entree({ id: 3, operation_id: "op-b" }),
      entree({ id: 2, operation_id: null }),
      entree({ id: 1, operation_id: "op-b" }),
    ]);

    expect(evenements.map((e) => e.cle)).toEqual(["op:op-a", "op:op-b", "id:2", "op:op-b"]);
    expect(evenements.every((e) => e.reunies === 1)).toBe(true);
  });

  it("ne touche pas aux entrées reçues : les changements sont recopiés", () => {
    const premiere = entree({
      id: 2,
      operation_id: "op-3",
      changes: { name: { avant: "A", apres: "B" } },
    });
    const seconde = entree({
      id: 1,
      operation_id: "op-3",
      changes: { price: { avant: 1, apres: 2 } },
    });
    regrouper([premiere, seconde]);

    expect(Object.keys(premiere.changes ?? {})).toEqual(["name"]);
  });

  it("rend une liste vide pour une fiche sans histoire", () => {
    expect(regrouper([])).toEqual([]);
  });
});
