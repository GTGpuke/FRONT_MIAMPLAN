import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HistoriqueAPI } from "../../../src/api/historique";
import { HistoriqueModal } from "../../../src/components/historique/HistoriqueModal";
import { AuthProvider } from "../../../src/contexts/AuthContext";
import { CLE_JETON } from "../../../src/lib/identite";
import type { EntreeHistorique, PageHistorique } from "../../../src/types/HistoriqueType";
import { reponseRetenue } from "../../integration/gabarits";

/* Historique d'une fiche (src/components/historique/HistoriqueModal.tsx).
 *
 * Quatre choses se jouent ici, et aucune n'est cosmétique :
 *   • rien n'est demandé tant que la fenêtre est fermée (une fiche s'affiche cent fois pour un
 *     historique consulté une) ;
 *   • les filtres partent AU SERVEUR : filtrer la page déjà reçue afficherait « aucun résultat »
 *     alors que la réponse serait dans la suivante ;
 *   • un secret modifié se distingue d'un champ vide, qui se ressemblent à l'écran ;
 *   • « une fiche sans histoire » et « aucun résultat pour ces filtres » ne disent pas la même
 *     chose et ne s'écrivent donc pas pareil.
 *
 * L'ouverture à la demande depuis une fiche est éprouvée de bout en bout par l'intégration
 * (recettes-fiche.integration). Aucune colonne suivie n'est un montant aujourd'hui
 * (CHAMPS_MONETAIRES de lib/historique) : la mise en euros s'éprouve dans lib/historique.test.
 */

vi.mock("../../../src/api/historique", () => ({ HistoriqueAPI: { get: vi.fn() } }));

const ID_FICHE = "3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b";

const INGREDIENT = { food: "Lait", quantity: 20, unit: "cl", size: null, note: null };

function entree(surcharges: Partial<EntreeHistorique> = {}): EntreeHistorique {
  return {
    id: 9,
    action: "updated",
    changes: { description: { avant: "ancien", apres: "nouveau" } },
    author_type: "admin",
    author_label: "Camille Rousseau",
    operation_id: null,
    occurred_at: "2026-09-28T08:00:00.000Z",
    ...surcharges,
  };
}

function page(entrees: EntreeHistorique[], reste: Partial<PageHistorique> = {}): PageHistorique {
  return { entries: entrees, has_more: false, total: entrees.length, ...reste };
}

function Fenetre({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  return (
    <AuthProvider>
      <HistoriqueModal
        isOpen={isOpen}
        onClose={onClose}
        entite="recipe"
        id={ID_FICHE}
        sujet="Dahl de lentilles"
      />
    </AuthProvider>
  );
}

function rendre({ isOpen = true, avecJeton = true }: { isOpen?: boolean; avecJeton?: boolean } = {}) {
  if (avecJeton) localStorage.setItem(CLE_JETON, "jeton-test");
  const onClose = vi.fn();
  const rendu = render(<Fenetre isOpen={isOpen} onClose={onClose} />);
  return {
    onClose,
    fermer: () => rendu.rerender(<Fenetre isOpen={false} onClose={onClose} />),
  };
}

/* Le Select du design system n'est pas un `select` natif : c'est un bouton qui ouvre une liste
   téléportée. On l'atteint par le libellé de son champ. */
async function choisir(champ: string, option: string) {
  const declencheurs = Array.from(
    document.querySelectorAll<HTMLButtonElement>(".field__select-trigger")
  );
  const cible = declencheurs.find((d) => d.closest(".field")?.textContent?.includes(champ));
  if (!cible) throw new Error(`liste « ${champ} » introuvable`);
  await userEvent.click(cible);
  await userEvent.click(await screen.findByRole("option", { name: option }));
}

/* Les détails sont REPLIÉS par défaut : il faut ouvrir la ligne pour les lire. C'est tout
   l'intérêt de la forme, et chaque cas qui inspecte un champ doit donc le faire. */
function ligne(nom = "Modification"): HTMLButtonElement {
  return screen.getByText(nom).closest("button") as HTMLButtonElement;
}

function dernierAppel() {
  return vi.mocked(HistoriqueAPI.get).mock.calls.at(-1) as [
    string,
    string,
    string,
    Record<string, unknown>,
  ];
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.mocked(HistoriqueAPI.get).mockReset();
  vi.mocked(HistoriqueAPI.get).mockResolvedValue(page([entree()]));
});

describe("chargement", () => {
  /* LA raison d'avoir sorti le contenu dans un composant monté à l'ouverture : une fiche
     s'affiche des dizaines de fois pour un historique consulté une seule. */
  it("ne demande rien tant que la fenêtre est fermée", () => {
    rendre({ isOpen: false });

    expect(HistoriqueAPI.get).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("demande la première page à l'ouverture, et l'affiche sous le nom de la fiche", async () => {
    rendre();

    expect(await screen.findByText("Modification")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Historique : Dahl de lentilles" })).toBeInTheDocument();
    expect(screen.getByText("Camille Rousseau (administrateur)")).toBeInTheDocument();
    expect(HistoriqueAPI.get).toHaveBeenCalledTimes(1);
    expect(HistoriqueAPI.get).toHaveBeenCalledWith("jeton-test", "recipe", ID_FICHE, {
      limit: 25,
    });
  });

  // On monte EN CHARGEANT : la fenêtre ne dit jamais « aucune action » avant la première réponse.
  it("annonce le chargement avant la première réponse, jamais une fiche sans histoire", async () => {
    const reponse = reponseRetenue<PageHistorique>();
    vi.mocked(HistoriqueAPI.get).mockReturnValue(reponse.promesse);
    rendre();

    expect(await screen.findByText("Chargement…")).toBeInTheDocument();
    expect(document.querySelector(".ui-dots")).not.toBeNull();
    expect(screen.queryByText(/Aucune action enregistrée/)).toBeNull();
    expect(screen.queryByText(/événement$/)).toBeNull();

    reponse.livrer(page([]));
    expect(await screen.findByText(/Aucune action enregistrée/)).toBeInTheDocument();
    expect(screen.getByText("0 événement")).toBeInTheDocument();
    expect(screen.queryByText("Chargement…")).toBeNull();
  });

  it("annonce une fiche sans historique sans laisser croire à une panne", async () => {
    vi.mocked(HistoriqueAPI.get).mockResolvedValue(page([]));
    rendre();

    expect(await screen.findByText(/Aucune action enregistrée/)).toBeInTheDocument();
    expect(screen.queryByText("L'historique n'a pas pu être chargé.")).toBeNull();
    // Aucun filtre n'est posé : rien à effacer.
    expect(screen.queryByRole("button", { name: "Effacer les filtres" })).toBeNull();
  });

  it("dit que le chargement a échoué plutôt que de rester vide", async () => {
    vi.mocked(HistoriqueAPI.get).mockRejectedValue(new Error("réseau"));
    rendre();

    expect(await screen.findByText("L'historique n'a pas pu être chargé.")).toBeInTheDocument();
    // Et surtout PAS le message « aucune action », qui serait un mensonge.
    expect(screen.queryByText(/Aucune action enregistrée/)).toBeNull();
    // Ni « 0 événement » : on ne sait pas combien la fiche en compte.
    expect(document.querySelector(".hist__compte")).toBeEmptyDOMElement();
  });

  // Sans jeton, aucun appel : le composant ne doit pas partir en erreur réseau pour rien.
  it("ne demande rien quand aucun jeton n'est en mémoire", async () => {
    rendre({ avecJeton: false });

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(HistoriqueAPI.get).not.toHaveBeenCalled();
  });

  /* Une fenêtre refermée pendant l'appel ne doit plus rien écrire quand la réponse arrive : ni
     liste, ni erreur. La garde qui l'empêche ne s'observe pas d'ici : la fenêtre démontée
     n'affiche plus rien, et React ne prévient plus d'une écriture dans un composant démonté. Ces
     tests vérifient seulement que la réponse tardive ne fait rien réapparaître ni tomber. */
  it("ignore une réponse arrivée après la fermeture de la fenêtre", async () => {
    const reponse = reponseRetenue<PageHistorique>();
    vi.mocked(HistoriqueAPI.get).mockReturnValue(reponse.promesse);
    const { fermer } = rendre();
    await screen.findByText("Chargement…");

    fermer();
    reponse.livrer(page([entree()]));
    await reponse.promesse;
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    expect(screen.queryByText("Modification")).toBeNull();
  });

  it("ignore un échec arrivé après la fermeture de la fenêtre", async () => {
    const reponse = reponseRetenue<PageHistorique>();
    vi.mocked(HistoriqueAPI.get).mockReturnValue(reponse.promesse);
    const { fermer } = rendre();
    await screen.findByText("Chargement…");

    fermer();
    reponse.rejeter(new Error("réseau"));
    await reponse.promesse.catch(() => {});
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    expect(screen.queryByText("L'historique n'a pas pu être chargé.")).toBeNull();
  });

  // Rouverte, la fenêtre relit l'historique : ce qui s'est passé entre-temps y figure.
  it("relit l'historique à chaque réouverture", async () => {
    const onClose = vi.fn();
    localStorage.setItem(CLE_JETON, "jeton-test");
    const rendu = render(<Fenetre isOpen onClose={onClose} />);
    await screen.findByText("Modification");

    rendu.rerender(<Fenetre isOpen={false} onClose={onClose} />);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    rendu.rerender(<Fenetre isOpen onClose={onClose} />);

    await screen.findByText("Modification");
    expect(HistoriqueAPI.get).toHaveBeenCalledTimes(2);
  });

  it("se referme par sa croix", async () => {
    const { onClose } = rendre();
    await screen.findByText("Modification");

    await userEvent.click(screen.getByRole("button", { name: "Fermer la fenêtre" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("ce que la liste montre", () => {
  it("met l'ancienne valeur et la nouvelle côte à côte, sous le nom français du champ", async () => {
    vi.mocked(HistoriqueAPI.get).mockResolvedValue(
      page([entree({ changes: { freezable: { avant: true, apres: false } } })])
    );
    rendre();

    /* UN SEUL CHAMP : la transition tient sur la ligne, elle est donc montrée d'emblée. Il n'y a
       rien de plus à déplier, et la ligne n'est pas un bouton actif : promettre une ouverture qui
       n'ajouterait rien serait pire que de ne rien promettre. */
    expect(await screen.findByText("Congelable")).toBeInTheDocument();
    expect(screen.getByText("Oui")).toHaveClass("hist__avant");
    expect(screen.getByText("Non")).toHaveClass("hist__apres");
    expect(ligne()).toBeDisabled();
    expect(ligne()).not.toHaveAttribute("aria-expanded");
    expect(document.querySelector(".hist__chevron")).toBeNull();
  });

  /* Un secret modifié arrive avec ses deux valeurs nulles. Sans mention explicite, la ligne
     afficherait deux cases vides, qui se lisent « rien n'a changé ». */
  it("dit qu'un secret a changé sans jamais montrer sa valeur", async () => {
    vi.mocked(HistoriqueAPI.get).mockResolvedValue(
      page([entree({ changes: { cle_secrete: { avant: null, apres: null } } })])
    );
    rendre();

    // Une colonne que l'écran ne connaît pas s'affiche sous son nom brut, jamais escamotée.
    expect(await screen.findByText("cle_secrete")).toBeInTheDocument();
    expect(screen.getByText("modifié, contenu non conservé")).toBeInTheDocument();
    expect(document.querySelector(".hist__fleche")).toBeNull();
  });

  /* UN GESTE, UNE LIGNE. Un enregistrement tenu en plusieurs requêtes fait plusieurs écritures :
     elles portent la même opération et doivent se lire comme le geste unique qu'elles sont. */
  it("fond les écritures d'un même geste en une seule ligne", async () => {
    const operation = "11111111-2222-4333-8444-555555555555";
    vi.mocked(HistoriqueAPI.get).mockResolvedValue(
      page(
        [
          entree({ id: 9, operation_id: operation, changes: { title: { avant: "Dahl", apres: "Dahl de lentilles" } } }),
          entree({ id: 8, operation_id: operation, changes: { servings: { avant: 4, apres: 6 } } }),
          entree({ id: 7, operation_id: operation, changes: { description: { avant: null, apres: "ok" } } }),
        ],
        { total: 3 }
      )
    );
    rendre();

    /* Une seule ligne, qui NOMME ce qui a changé : « 3 champs » n'apprendrait rien et obligerait
       à ouvrir chaque ligne pour savoir de quoi on parle. */
    const resume = await screen.findByText("Titre, Portions, Description");
    expect(resume).toHaveAttribute("title", "Titre, Portions, Description");
    expect(screen.getAllByText("Modification")).toHaveLength(1);
    expect(ligne()).toBeEnabled();
    expect(ligne()).toHaveAttribute("aria-expanded", "false");

    // Déplié, on retrouve les trois champs avec leurs valeurs.
    await userEvent.click(ligne());
    expect(ligne()).toHaveAttribute("aria-expanded", "true");
    const detail = document.querySelector(".hist__champs") as HTMLElement;
    expect(within(detail).getByText("Titre")).toBeInTheDocument();
    expect(within(detail).getByText("Portions")).toBeInTheDocument();
    expect(within(detail).getByText("Description")).toBeInTheDocument();
    expect(within(detail).getByText("Dahl de lentilles")).toBeInTheDocument();
  });

  // Lu du plus récent au plus ancien, un geste qui crée la fiche reste une création.
  it("lit comme une création le geste qui crée la fiche", async () => {
    const operation = "33333333-4444-4555-8666-777777777777";
    vi.mocked(HistoriqueAPI.get).mockResolvedValue(
      page(
        [
          entree({ id: 12, operation_id: operation, changes: { servings: { avant: null, apres: 4 } } }),
          entree({
            id: 11,
            action: "created",
            operation_id: operation,
            changes: { title: { avant: null, apres: "Dahl de lentilles" } },
          }),
        ],
        { total: 2 }
      )
    );
    rendre();

    expect(await screen.findByText("Portions, Titre")).toBeInTheDocument();
    expect(screen.getAllByText("Création")).toHaveLength(1);
    expect(screen.queryByText("Modification")).toBeNull();
    expect(screen.getByText("Création").closest(".badge")).toHaveClass("badge--success");
    expect(document.querySelector(".hist__entree--created")).not.toBeNull();
  });

  // Une écriture sans champ suivi n'a rien à montrer : la ligne doit tenir debout quand même.
  it("affiche un événement sans champ, fait par personne", async () => {
    vi.mocked(HistoriqueAPI.get).mockResolvedValue(
      page([entree({ changes: null, author_type: "systeme", author_label: null })])
    );
    rendre();

    expect(await screen.findByText("Modification")).toBeInTheDocument();
    // « Automatique » est aussi le libellé d'une option de filtre : on vise la frise.
    const frise = document.querySelector(".hist__liste") as HTMLElement;
    expect(within(frise).getByText("Automatique")).toBeInTheDocument();
    expect(document.querySelector(".hist__resume")).toBeNull();
    expect(ligne()).toBeDisabled();
  });

  it("n'affiche pas de bloc de champs quand le diff est vide", async () => {
    vi.mocked(HistoriqueAPI.get).mockResolvedValue(page([entree({ changes: {} })]));
    rendre();

    await screen.findByText("Modification");
    // La fenêtre est rendue dans un portail : on interroge le document, pas le conteneur.
    expect(document.querySelector(".hist__champs")).toBeNull();
  });

  /* Le séparateur de jour ne paraît qu'au CHANGEMENT de jour : le répéter sur trente lignes
     consécutives noierait l'information utile. */
  it("groupe les entrées par jour, sans répéter la date", async () => {
    vi.mocked(HistoriqueAPI.get).mockResolvedValue(
      page([
        entree({ id: 9, occurred_at: "2026-03-12T11:00:00.000Z" }),
        entree({ id: 8, occurred_at: "2026-03-12T10:00:00.000Z" }),
        entree({ id: 7, occurred_at: "2026-03-10T10:00:00.000Z" }),
      ])
    );
    rendre();

    await waitFor(() => {
      expect(document.querySelectorAll(".hist__jour")).toHaveLength(2);
    });
    expect(screen.getByText("12 mars 2026")).toBeInTheDocument();
    expect(screen.getByText("10 mars 2026")).toBeInTheDocument();
    expect(screen.getByText("3 événements")).toBeInTheDocument();
  });

  it("annonce le nombre d'événements de la fiche, pas celui de la page", async () => {
    vi.mocked(HistoriqueAPI.get).mockResolvedValue(page([entree()], { total: 134, has_more: true }));
    rendre();

    expect(await screen.findByText("134 événements")).toBeInTheDocument();
  });

  it("écrit « 1 événement » au singulier", async () => {
    rendre();

    expect(await screen.findByText("1 événement")).toBeInTheDocument();
  });

  /* ZÉRO N'EST PAS RIEN. Un repos qui tombe à zéro et un champ vidé se ressemblaient à l'écran :
     l'un est une valeur, l'autre une absence, et la décision qui suit n'est pas la même. */
  it("distingue une valeur tombée à zéro d'un champ vidé", async () => {
    vi.mocked(HistoriqueAPI.get).mockResolvedValue(
      page([
        entree({
          changes: { rest_minutes: { avant: 30, apres: 0 }, description: { avant: "à revoir", apres: null } },
        }),
      ])
    );
    rendre();

    await screen.findByText("Modification");
    await userEvent.click(ligne());

    expect(screen.getByText("30")).toBeInTheDocument();
    expect(screen.getByText("0")).toBeInTheDocument();
    expect(screen.getByText("(vide)")).toBeInTheDocument();
  });

  it("dit « (vide) » plutôt que de laisser un blanc avant la flèche", async () => {
    vi.mocked(HistoriqueAPI.get).mockResolvedValue(
      page([entree({ changes: { description: { avant: null, apres: "à revoir" } } })])
    );
    rendre();

    expect(await screen.findByText("(vide)")).toBeInTheDocument();
    expect(screen.getByText("à revoir")).toHaveClass("hist__apres");
    // La flèche est bien là : il y a bien deux côtés, dont l'un est vide.
    expect(document.querySelector(".hist__fleche")).not.toBeNull();
  });

  /* UNE CRÉATION est un instantané, pas une transition : « (vide) → x » sur quinze lignes
     n'apprendrait rien, et la flèche n'aurait aucun sens. */
  it("montre une création comme un instantané, sans flèche", async () => {
    vi.mocked(HistoriqueAPI.get).mockResolvedValue(
      page([entree({ action: "created", changes: { servings: { avant: null, apres: 4 } } })])
    );
    rendre();

    expect(await screen.findByText("4")).toBeInTheDocument();
    expect(screen.getByText("Portions")).toBeInTheDocument();
    expect(document.querySelector(".hist__fleche")).toBeNull();
    expect(screen.queryByText("(vide)")).toBeNull();
  });

  it("montre la valeur d'AVANT quand une suppression n'a pas d'après", async () => {
    /* Une suppression porte un instantané, et la valeur qu'elle conserve peut se trouver du côté
       « avant ». L'afficher vide reviendrait à effacer la seule chose qui reste de la fiche. */
    vi.mocked(HistoriqueAPI.get).mockResolvedValue(
      page([entree({ action: "deleted", changes: { title: { avant: "Dahl de lentilles", apres: null } } })])
    );
    rendre();

    await screen.findByText("Suppression");
    expect(screen.getByText("Dahl de lentilles")).toHaveClass("hist__apres");
    expect(screen.getByText("Suppression").closest(".badge")).toHaveClass("badge--danger");
    expect(document.querySelector(".hist__fleche")).toBeNull();
  });

  /* Les codes rangés en base se lisent en français, et une liste se lit en entier : « 1 élément »
     des deux côtés de la flèche ne dirait pas ce qui a changé. */
  it("traduit le type de plat et montre les étapes d'une recette", async () => {
    vi.mocked(HistoriqueAPI.get).mockResolvedValue(
      page([
        entree({ id: 9, changes: { dish_type: { avant: "starter", apres: "salad" } } }),
        entree({
          id: 8,
          changes: {
            steps: {
              avant: [{ text: "Rincer.", timer_minutes: null }],
              apres: [{ text: "Rincer.", timer_minutes: 5 }],
            },
          },
        }),
      ])
    );
    rendre();

    expect(await screen.findByText("Entrée")).toBeInTheDocument();
    expect(screen.getByText("Salade")).toBeInTheDocument();
    expect(screen.getByText("1. Rincer.")).toBeInTheDocument();
    expect(screen.getByText("1. Rincer. (5 min)")).toBeInTheDocument();
  });

  /* Une valeur longue est COUPÉE, et son texte entier reste accessible en infobulle : une frise
     n'est pas faite pour lire un paragraphe. */
  it("coupe une valeur démesurée sans la perdre, des deux côtés de la flèche", async () => {
    const long = "détail ".repeat(60);
    const autre = "ancien ".repeat(60);
    vi.mocked(HistoriqueAPI.get).mockResolvedValue(
      page([entree({ changes: { description: { avant: autre, apres: long } } })])
    );
    rendre();

    await screen.findByText("Modification");
    const apres = document.querySelector(".hist__apres") as HTMLElement;
    expect(apres.textContent?.endsWith("…")).toBe(true);
    expect(apres.textContent).toHaveLength(141);
    expect(apres).toHaveAttribute("title", long);
    const avant = document.querySelector(".hist__avant") as HTMLElement;
    expect(avant.textContent?.endsWith("…")).toBe(true);
    expect(avant).toHaveAttribute("title", autre);
  });

  /* Le détail déplié est fait pour LIRE la valeur : il la montre en entier, sans infobulle, qui
     ne se lit ni au clavier ni au doigt. */
  it("montre la valeur entière dans le détail déplié", async () => {
    const long = "détail ".repeat(60);
    vi.mocked(HistoriqueAPI.get).mockResolvedValue(
      page([
        entree({
          changes: { title: { avant: "Dahl", apres: "Dahl de lentilles" }, description: { avant: null, apres: long } },
        }),
      ])
    );
    rendre();

    await screen.findByText("Modification");
    await userEvent.click(ligne());

    const valeurs = Array.from(document.querySelectorAll(".hist__champs .hist__apres"));
    expect(valeurs.some((valeur) => valeur.textContent === long)).toBe(true);
    for (const valeur of valeurs) expect(valeur).not.toHaveAttribute("title");
  });

  /* Un champ dont l'avant et l'après s'affichent pareil n'apprend rien : il disparaît de la
     ligne comme du détail. La trace en base, elle, reste complète. */
  it("n'affiche pas un champ qui ne dit rien", async () => {
    vi.mocked(HistoriqueAPI.get).mockResolvedValue(
      page([
        entree({
          changes: {
            /* Un aliment remplacé par un autre du même nom : la trace garde les noms, la ligne
               s'écrit pareil des deux côtés. */
            ingredients: { avant: [INGREDIENT], apres: [INGREDIENT] },
            description: { avant: "a", apres: "b" },
          },
        }),
      ])
    );
    rendre();

    // Un seul champ utile : sa transition s'affiche sur la ligne, sans dépliage.
    expect(await screen.findByText("Description")).toBeInTheDocument();
    expect(screen.queryByText("Ingrédients")).toBeNull();
    expect(ligne()).toBeDisabled();
  });

  /* Trois noms suffisent : au-delà, la ligne déborde et on déplie de toute façon. Le reste est
     compté plutôt que tronqué en silence. */
  it("nomme les trois premiers champs et compte le reste, accordé en nombre", async () => {
    vi.mocked(HistoriqueAPI.get).mockResolvedValue(
      page([
        entree({
          id: 9,
          changes: {
            title: { avant: "a", apres: "b" },
            description: { avant: "a", apres: "b" },
            servings: { avant: 1, apres: 2 },
            prep_minutes: { avant: 10, apres: 20 },
            freezable: { avant: false, apres: true },
          },
        }),
        entree({
          id: 8,
          occurred_at: "2026-09-27T08:00:00.000Z",
          changes: {
            title: { avant: "a", apres: "b" },
            description: { avant: "a", apres: "b" },
            servings: { avant: 1, apres: 2 },
            prep_minutes: { avant: 10, apres: 20 },
          },
        }),
      ])
    );
    rendre();

    const pluriel = await screen.findByText("Titre, Description, Portions et 2 autres");
    /* La liste ENTIÈRE en infobulle : si la largeur coupe le texte, les points de suspension du
       navigateur disent qu'il manque quelque chose, et le survol le donne sans déplier. */
    expect(pluriel).toHaveAttribute("title", "Titre, Description, Portions, Préparation (min), Congelable");
    expect(screen.getByText("Titre, Description, Portions et 1 autre")).toBeInTheDocument();
  });
});

describe("dépliage", () => {
  const DEUX_CHAMPS = {
    description: { avant: "a", apres: "b" },
    servings: { avant: 4, apres: 6 },
  };

  it("replie un événement qu'on vient d'ouvrir", async () => {
    // Le dépliage est une BASCULE : rouvrir puis refermer doit rendre la liste à son état initial,
    // sinon les détails s'empilent à l'écran au fil de la consultation.
    vi.mocked(HistoriqueAPI.get).mockResolvedValue(page([entree({ changes: DEUX_CHAMPS })]));
    rendre();
    await screen.findByText("Modification");
    expect(document.querySelector(".hist__champs")).toBeNull();

    await userEvent.click(ligne());
    expect(document.querySelector(".hist__champs")).toBeInTheDocument();

    await userEvent.click(ligne());
    expect(document.querySelector(".hist__champs")).toBeNull();
    expect(ligne()).toHaveAttribute("aria-expanded", "false");
  });

  it("déplie chaque événement pour lui-même", async () => {
    vi.mocked(HistoriqueAPI.get).mockResolvedValue(
      page([
        entree({ id: 9, changes: DEUX_CHAMPS }),
        entree({ id: 8, changes: DEUX_CHAMPS, author_label: "Dominique Martin" }),
      ])
    );
    rendre();
    const lignes = (await screen.findAllByText("Modification")).map(
      (badge) => badge.closest("button") as HTMLButtonElement
    );

    await userEvent.click(lignes[0]);
    expect(document.querySelectorAll(".hist__champs")).toHaveLength(1);
    expect(lignes[1]).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(lignes[1]);
    expect(document.querySelectorAll(".hist__champs")).toHaveLength(2);

    // Refermer le premier laisse le second ouvert.
    await userEvent.click(lignes[0]);
    expect(document.querySelectorAll(".hist__champs")).toHaveLength(1);
    expect(lignes[1]).toHaveAttribute("aria-expanded", "true");
  });
});

describe("filtres et recherche", () => {
  /* LES FILTRES PARTENT AU SERVEUR. Les appliquer à la page déjà reçue afficherait « aucun
     résultat » alors que la réponse se trouverait dans la page suivante. */
  it("envoie le type d'événement au serveur, et repart de la première page", async () => {
    rendre();
    await screen.findByText("Modification");

    await choisir("Événement", "Suppressions");

    await waitFor(() => {
      expect(dernierAppel()[3]).toEqual({ limit: 25, action: "deleted" });
    });
  });

  it("envoie le type d'auteur", async () => {
    rendre();
    await screen.findByText("Modification");

    await choisir("Auteur", "Automatique");

    await waitFor(() => {
      expect(dernierAppel()[3]).toEqual({ limit: 25, author: "systeme" });
    });
  });

  it("envoie le sens de lecture quand on remonte le fil, sans le compter comme un filtre", async () => {
    rendre();
    await screen.findByText("Modification");

    await choisir("Ordre", "Plus ancien d'abord");

    await waitFor(() => {
      expect(dernierAppel()[3]).toEqual({ limit: 25, order: "oldest" });
    });
    // L'ordre range, il ne restreint pas : il n'y a rien à « effacer ».
    await screen.findByText("Modification");
    expect(screen.queryByRole("button", { name: "Effacer les filtres" })).toBeNull();

    // Revenir au plus récent ne l'envoie plus : c'est l'ordre par défaut du serveur.
    await choisir("Ordre", "Plus récent d'abord");
    await waitFor(() => {
      expect(dernierAppel()[3]).toEqual({ limit: 25 });
    });
  });

  it("cumule les filtres, et propose de les effacer dans la barre quand il reste des résultats", async () => {
    rendre();
    await screen.findByText("Modification");

    await choisir("Événement", "Modifications");
    await choisir("Auteur", "Administrateurs");
    await waitFor(() => {
      expect(dernierAppel()[3]).toEqual({ limit: 25, action: "updated", author: "admin" });
    });

    // Un seul bouton d'effacement, dans la barre : la liste n'est pas vide.
    await screen.findByText("Modification");
    const effacer = screen.getByRole("button", { name: "Effacer les filtres" });
    expect(effacer.closest(".hist__barre")).not.toBeNull();
    await userEvent.click(effacer);

    await waitFor(() => {
      expect(dernierAppel()[3]).toEqual({ limit: 25 });
    });
    await screen.findByText("Modification");
    expect(screen.queryByRole("button", { name: "Effacer les filtres" })).toBeNull();
  });

  /* La recherche attend une pause dans la frappe : une requête par touche serait inutile, et la
     liste clignoterait à chaque lettre. */
  it("attend la fin de la frappe avant d'interroger le serveur", async () => {
    rendre();
    await screen.findByText("Modification");
    const appelsAvant = vi.mocked(HistoriqueAPI.get).mock.calls.length;
    const champ = screen.getByRole("searchbox");

    // Deux frappes coup sur coup : la première n'a pas le temps de partir.
    const debut = Date.now();
    fireEvent.change(champ, { target: { value: "dah" } });
    fireEvent.change(champ, { target: { value: "dahl" } });
    expect(vi.mocked(HistoriqueAPI.get).mock.calls.length).toBe(appelsAvant);

    await waitFor(() => {
      expect(vi.mocked(HistoriqueAPI.get).mock.calls.length).toBe(appelsAvant + 1);
    });
    expect(dernierAppel()[3]).toEqual({ limit: 25, search: "dahl" });
    // Pas avant le délai laissé à la frappe.
    expect(Date.now() - debut).toBeGreaterThanOrEqual(340);
  });

  /* DEUX vides qui ne disent pas la même chose : une fiche sans histoire, et une recherche sans
     résultat. Les confondre laisserait croire qu'il ne s'est jamais rien passé. */
  it("distingue « pas de résultat » de « pas d'historique », et offre d'effacer", async () => {
    rendre();
    await screen.findByText("Modification");

    vi.mocked(HistoriqueAPI.get).mockResolvedValue(page([]));
    await userEvent.type(screen.getByRole("searchbox"), "introuvable");

    expect(await screen.findByText("Aucun événement ne correspond à ces filtres.")).toBeInTheDocument();
    expect(screen.queryByText(/Aucune action enregistrée/)).toBeNull();
    // Pas de doublon : l'effacement est proposé au milieu de l'écran, pas dans la barre.
    const effacer = screen.getAllByRole("button", { name: "Effacer les filtres" });
    expect(effacer).toHaveLength(1);
    expect(effacer[0].closest(".hist__vide")).not.toBeNull();

    // Effacer les filtres ramène la liste complète, et vide le champ de recherche.
    vi.mocked(HistoriqueAPI.get).mockResolvedValue(page([entree()]));
    await userEvent.click(effacer[0]);

    expect(await screen.findByText("Modification")).toBeInTheDocument();
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(dernierAppel()[3]).toEqual({ limit: 25 });
  });
});

describe("feuilletage", () => {
  it("n'offre « voir la suite » que s'il reste quelque chose", async () => {
    rendre();

    await screen.findByText("Modification");
    expect(screen.queryByRole("button", { name: /entrées suivantes/ })).toBeNull();
  });

  /* Curseur et non décalage : on demande ce qui suit la DERNIÈRE entrée reçue. Un numéro de page
     ferait sauter ou répéter des lignes dès qu'une action survient pendant qu'on feuillette, et
     la table grossit précisément par la tête. */
  it("demande la suite à partir de la dernière entrée reçue, et l'ajoute", async () => {
    vi.mocked(HistoriqueAPI.get).mockResolvedValueOnce(
      page([entree({ id: 9 }), entree({ id: 8 })], { has_more: true, total: 3 })
    );
    rendre();
    await screen.findAllByText("Modification");

    const suite = reponseRetenue<PageHistorique>();
    vi.mocked(HistoriqueAPI.get).mockReturnValueOnce(suite.promesse);
    await userEvent.click(screen.getByRole("button", { name: /entrées suivantes/ }));

    // Pendant l'appel, le bouton laisse la place au chargement, la liste reste affichée.
    expect(screen.queryByRole("button", { name: /entrées suivantes/ })).toBeNull();
    expect(screen.getAllByText("Camille Rousseau (administrateur)")).toHaveLength(2);
    expect(screen.getByText("3 événements")).toBeInTheDocument();
    expect(dernierAppel()[3]).toEqual({ limit: 25, cursor: 8 });

    suite.livrer(page([entree({ id: 7, author_label: "Dominique Martin" })], { total: 3 }));

    expect(await screen.findByText("Dominique Martin (administrateur)")).toBeInTheDocument();
    // Les précédentes restent : on AJOUTE, on ne remplace pas.
    expect(screen.getAllByText("Camille Rousseau (administrateur)")).toHaveLength(2);
    // Plus rien à demander : le bouton ne revient pas.
    expect(screen.queryByRole("button", { name: /entrées suivantes/ })).toBeNull();
  });

  it("garde les filtres en demandant la suite", async () => {
    vi.mocked(HistoriqueAPI.get).mockResolvedValue(
      page([entree({ id: 9 })], { has_more: true, total: 9 })
    );
    rendre();
    await screen.findByText("Modification");

    await choisir("Auteur", "Automatique");
    await waitFor(() => {
      expect(dernierAppel()[3]).toEqual({ limit: 25, author: "systeme" });
    });

    await userEvent.click(await screen.findByRole("button", { name: /entrées suivantes/ }));

    expect(dernierAppel()[3]).toEqual({ limit: 25, author: "systeme", cursor: 9 });
  });

  it("dit l'échec du feuilletage sans perdre ce qui est déjà affiché, et laisse réessayer", async () => {
    vi.mocked(HistoriqueAPI.get).mockResolvedValueOnce(
      page([entree({ id: 9 })], { has_more: true, total: 2 })
    );
    rendre();
    await screen.findByText("Modification");

    vi.mocked(HistoriqueAPI.get).mockRejectedValueOnce(new Error("réseau"));
    await userEvent.click(screen.getByRole("button", { name: /entrées suivantes/ }));

    expect(await screen.findByText("L'historique n'a pas pu être chargé.")).toBeInTheDocument();
    expect(screen.getByText("Camille Rousseau (administrateur)")).toBeInTheDocument();

    // Un nouvel essai efface le message d'échec et reprend au même endroit.
    vi.mocked(HistoriqueAPI.get).mockResolvedValueOnce(
      page([entree({ id: 8, author_label: "Dominique Martin" })], { total: 2 })
    );
    await userEvent.click(await screen.findByRole("button", { name: /entrées suivantes/ }));

    expect(await screen.findByText("Dominique Martin (administrateur)")).toBeInTheDocument();
    expect(screen.queryByText("L'historique n'a pas pu être chargé.")).toBeNull();
    expect(dernierAppel()[3]).toEqual({ limit: 25, cursor: 9 });
  });

  /* Un serveur qui annoncerait une suite sans avoir envoyé la moindre entrée ne donne aucun
     curseur d'où repartir : le bouton ne doit alors rien demander, plutôt qu'une page au hasard. */
  it("ne demande rien quand une suite est annoncée sans aucune entrée d'où repartir", async () => {
    vi.mocked(HistoriqueAPI.get).mockResolvedValue(page([], { has_more: true, total: 0 }));
    rendre();

    await userEvent.click(await screen.findByRole("button", { name: /entrées suivantes/ }));

    expect(HistoriqueAPI.get).toHaveBeenCalledTimes(1);
  });
});

describe("accessibilité de la frise", () => {
  it("porte l'heure dans un élément de temps daté", async () => {
    rendre();

    await screen.findByText("Modification");
    const temps = document.querySelector("time") as HTMLElement;
    expect(temps).toHaveAttribute("dateTime", "2026-09-28T08:00:00.000Z");
    expect(temps.textContent).toMatch(/^\d{2}:\d{2}$/);
  });

  /* Chaque entrée ne porte que son HEURE : sans le séparateur, le lecteur d'écran ne saurait pas
     de quel jour il s'agit. */
  it("fait lire le séparateur de jour aux lecteurs d'écran", async () => {
    rendre();

    await screen.findByText("Modification");
    const jour = document.querySelector(".hist__jour");
    expect(jour).not.toHaveAttribute("aria-hidden");
    expect(within(jour as HTMLElement).getByText(/septembre 2026$/)).toBeInTheDocument();
  });

  it("n'écrit aucun tiret cadratin de ponctuation", async () => {
    vi.mocked(HistoriqueAPI.get).mockResolvedValue(page([]));
    rendre();

    const vide = await screen.findByText(/Aucune action enregistrée/);
    const fenetre = vide.closest(".modal-container") as HTMLElement;
    expect(fenetre.textContent?.match(/\S+\s—\s\S+/g) ?? []).toEqual([]);
  });
});
