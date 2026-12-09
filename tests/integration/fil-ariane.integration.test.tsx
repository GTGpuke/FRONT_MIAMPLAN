import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, vi } from "vitest";
import {
  choisirDansLeCompte,
  frise,
  itIntegration,
  lienDeLaBarre,
  monterApplication,
  rechargerLaPage,
  reinitialiserNavigateur,
  revenir,
} from "./banc";
import { creerServeur, type ServeurFactice } from "./serveurFactice";
import { ID_RECETTE, uneFicheDeRecette, uneRecette, unePageDeRecettes } from "./gabarits";
import { CLE_FRISE } from "../../src/lib/identite";

/* Tests d'INTÉGRATION du retour et du fil des pages précédentes : le chemin réellement parcouru,
 * le retour qui rend une page telle qu'on l'a laissée (adresse et défilement), et l'état des
 * écrans porté par l'adresse pour que ce retour ait de quoi la rendre.
 * Vraie application, vrai routeur, vrai historique ; seul le serveur est doublé.
 *
 * Le repli d'un long fil (plus de quatre pages derrière soi) ne peut pas s'obtenir en parcourant
 * l'application, qui n'a que quatre niveaux (accueil, liste, fiche, modification) : il est éprouvé
 * sur le composant (tests/components/navigation/FilAriane.test.tsx). Les gardes de sortie, qu'aucun
 * écran de l'application ne sollicite, le sont sur leurs hooks (tests/hooks/useFilAriane.test.tsx) ;
 * le retour d'un pas, par les formulaires des recettes (recettes-formulaire.integration).
 */

const LISTE = /\/api\/recipes(\?|$)/;
const URL_FICHE = `/recettes/${ID_RECETTE}`;
// Le titre de la recette, tel que la carte et la fiche l'écrivent.
const TITRE = "Dahl de lentilles corail, au lait de coco";

let serveur: ServeurFactice;

function installerRecettes(total = 1) {
  serveur.get(LISTE, unePageDeRecettes([uneRecette()], { total }));
  serveur.get(`/api/recipes/${ID_RECETTE}`, uneFicheDeRecette());
}

function installerAdmins() {
  serveur.get(/\/api\/admins$/, { data: [], total: 0 });
}

function zone(): HTMLElement {
  return document.querySelector(".app-content") as HTMLElement;
}

function defiler(hauteur: number) {
  zone().scrollTop = hauteur;
  zone().dispatchEvent(new Event("scroll"));
}

function filStocke(): Array<{ url: string; titre: string | null; defilement: number }> {
  return JSON.parse(sessionStorage.getItem(CLE_FRISE) ?? "[]");
}

async function ouvrirLaFicheDepuisLaListe() {
  await userEvent.click(await screen.findByText(TITRE));
  await screen.findByRole("heading", { name: TITRE, level: 1 });
}

async function attendreLaListe() {
  await waitFor(() => {
    expect(window.location.pathname).toBe("/recettes");
  });
  await screen.findByText(TITRE);
}

beforeEach(() => {
  serveur = creerServeur();
});

afterEach(() => {
  reinitialiserNavigateur();
});

describe("le chemin parcouru", () => {
  itIntegration("une fiche ouverte directement remonte à son parent logique", async () => {
    installerRecettes();
    monterApplication({ url: URL_FICHE });

    await screen.findByRole("heading", { name: TITRE, level: 1 });
    // Le fil se lit d'abord : aucun lien, un nom n'y ramène qu'au double-clic.
    const fil = await frise();
    expect(fil.textContent).toBe("Recettes");
    expect(within(fil).queryAllByRole("link")).toHaveLength(0);

    await revenir();
    await attendreLaListe();
    // Revenue à la tête du chemin, la liste n'a plus rien derrière elle.
    expect(screen.queryByRole("navigation", { name: "Pages précédentes" })).toBeNull();
  });

  itIntegration("une page des onglets ouverte directement n'a rien derrière elle", async () => {
    installerRecettes();
    monterApplication({ url: "/recettes" });

    await screen.findByText(TITRE);
    expect(screen.queryByRole("navigation", { name: "Pages précédentes" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Retour" })).toBeNull();
    expect(filStocke().map((etape) => etape.url)).toEqual(["/recettes"]);
  });

  itIntegration("revenir rend la liste avec sa recherche et sa page, et à sa hauteur", async () => {
    installerRecettes(60);
    monterApplication({ url: "/recettes?page=2&search=dahl" });

    await ouvrirLaFicheDepuisLaListe();
    await revenir();
    await attendreLaListe();
    expect(window.location.search).toBe("?page=2&search=dahl");
    // La liste est descendue, puis quittée : sa hauteur est notée au départ.
    defiler(380);

    await ouvrirLaFicheDepuisLaListe();
    // Une fiche ouverte commence en haut.
    expect(zone().scrollTop).toBe(0);

    await revenir();
    await attendreLaListe();
    expect(window.location.search).toBe("?page=2&search=dahl");
    await waitFor(() => {
      expect(zone().scrollTop).toBe(380);
    });
    // La liste est redemandée telle qu'elle était : même page, même recherche.
    const dernier = serveur.appels.filter((a) => LISTE.test(a.url)).at(-1);
    expect(dernier?.url).toContain("page=2");
    expect(dernier?.url).toContain("search=dahl");
    expect(screen.getByLabelText("Rechercher une recette ou un ingrédient")).toHaveValue("dahl");
  });

  /* Un nom du fil ramène à sa page, de plusieurs pages en arrière si besoin, mais au double-clic
     seulement : « Retour » reste le geste direct, d'une page à la fois. */
  itIntegration("un nom du fil ramène plusieurs pages en arrière, au double-clic seulement", async () => {
    installerRecettes();
    monterApplication({ url: "/" });

    await userEvent.click(await screen.findByRole("button", { name: "Voir les recettes" }));
    expect((await frise()).textContent).toBe("Aujourd'hui");
    await ouvrirLaFicheDepuisLaListe();
    expect((await frise()).textContent).toBe("Aujourd'huiRecettes");

    // Un clic simple laisse la page en place.
    const nom = within(await frise()).getByText("Aujourd'hui");
    await userEvent.click(nom);
    expect(window.location.pathname).toBe(URL_FICHE);

    await userEvent.dblClick(nom);
    await waitFor(() => {
      expect(window.location.pathname).toBe("/");
    });
    expect(
      await screen.findByRole("heading", { name: "Aujourd'hui", level: 1 })
    ).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Pages précédentes" })).toBeNull();
  });

  itIntegration("« Retour » ne remonte que d'une page à la fois", async () => {
    installerRecettes();
    monterApplication({ url: "/" });
    await userEvent.click(await screen.findByRole("button", { name: "Voir les recettes" }));
    await ouvrirLaFicheDepuisLaListe();

    await revenir();
    await attendreLaListe();
    expect((await frise()).textContent).toBe("Aujourd'hui");

    await revenir();
    expect(
      await screen.findByRole("heading", { name: "Aujourd'hui", level: 1 })
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe("/");
  });

  itIntegration("la barre de navigation fait repartir le chemin de zéro", async () => {
    installerRecettes();
    installerAdmins();
    monterApplication({ url: URL_FICHE });

    await screen.findByRole("heading", { name: TITRE, level: 1 });
    await frise();
    await choisirDansLeCompte("Gestion Admin");

    await screen.findByRole("heading", { name: "Gestion Admin", level: 1 });
    expect(filStocke().map((etape) => etape.url)).toEqual(["/gestion-admin"]);

    // Même vers une page déjà parcourue : la barre ne « revient » pas, elle recommence.
    await userEvent.click(lienDeLaBarre("Recettes"));
    await screen.findByText(TITRE);
    expect(screen.queryByRole("navigation", { name: "Pages précédentes" })).toBeNull();
    expect(filStocke().map((etape) => etape.url)).toEqual(["/recettes"]);
  });

  itIntegration("le profil, par le menu du compte, fait aussi repartir le chemin de zéro", async () => {
    installerRecettes();
    monterApplication({ url: URL_FICHE });
    await screen.findByRole("heading", { name: TITRE, level: 1 });

    await choisirDansLeCompte("Mon profil");

    await screen.findByRole("heading", { name: "Camille Rousseau", level: 1 });
    expect(filStocke().map((etape) => etape.url)).toEqual(["/profile"]);
  });

  itIntegration("un rechargement garde le chemin, et une frise abîmée repart de la page", async () => {
    installerRecettes();
    monterApplication({ url: "/recettes?search=dahl" });
    await ouvrirLaFicheDepuisLaListe();

    // F5 : le stockage de session survit, le fil aussi, et le retour rend la liste recherchée.
    rechargerLaPage();
    await screen.findByRole("heading", { name: TITRE, level: 1 });
    expect((await frise()).textContent).toBe("Recettes");
    await revenir();
    await attendreLaListe();
    expect(window.location.search).toBe("?search=dahl");

    // Une valeur illisible dans le stockage : le fil repart de la page et de son parent logique,
    // et le retour mène à la liste par son adresse, sans la recherche qu'il ne connaît plus.
    await ouvrirLaFicheDepuisLaListe();
    sessionStorage.setItem(CLE_FRISE, "{abîmée");
    rechargerLaPage();
    await screen.findByRole("heading", { name: TITRE, level: 1 });
    expect((await frise()).textContent).toBe("Recettes");
    await revenir();
    await attendreLaListe();
    expect(window.location.search).toBe("");
  });

  itIntegration("le défilement de la page affichée est retenu quand l'onglet se ferme", async () => {
    installerRecettes();
    monterApplication({ url: URL_FICHE });
    await screen.findByRole("heading", { name: TITRE, level: 1 });

    defiler(260);
    window.dispatchEvent(new Event("pagehide"));

    const fil = filStocke();
    expect(fil[fil.length - 1].defilement).toBe(260);
    // Seule la page affichée porte ce défilement : son parent logique n'a jamais été vu.
    expect(fil[0].defilement).toBe(0);
  });
});

describe("le retour et l'avance du navigateur", () => {
  itIntegration("le retour du navigateur reprend le chemin à la page retrouvée", async () => {
    installerRecettes();
    monterApplication({ url: "/" });
    await userEvent.click(await screen.findByRole("button", { name: "Voir les recettes" }));
    await ouvrirLaFicheDepuisLaListe();
    expect((await frise()).textContent).toBe("Aujourd'huiRecettes");

    window.history.back();

    await attendreLaListe();
    expect((await frise()).textContent).toBe("Aujourd'hui");
  });

  /* Après un retour, l'avance du navigateur ramène à une page que le chemin ne connaît plus :
     rien ne dit d'où l'on vient, le chemin repart de la page et de son parent logique. */
  itIntegration("l'avance du navigateur vers une page oubliée repart de son parent logique", async () => {
    installerRecettes();
    monterApplication({ url: "/" });
    await userEvent.click(await screen.findByRole("button", { name: "Voir les recettes" }));
    await ouvrirLaFicheDepuisLaListe();

    window.history.back();
    await attendreLaListe();
    window.history.forward();

    await screen.findByRole("heading", { name: TITRE, level: 1 });
    await waitFor(() => {
      expect(filStocke().map((etape) => etape.url)).toEqual(["/recettes", URL_FICHE]);
    });
    expect((await frise()).textContent).toBe("Recettes");
  });
});

describe("la restauration du défilement", () => {
  /* Une page qui charge ses données n'est d'abord pas assez longue pour sa position d'avant : la
     frise réessaie jusqu'à ce qu'elle le soit. jsdom ne calcule aucune mise en page ; la zone est
     donc bornée à la main, comme le ferait un navigateur sur une page encore courte. */
  function zoneBornee(): { allonger: (hauteur: number) => void } {
    let valeur = 0;
    let maximum = 0;
    Object.defineProperty(zone(), "scrollTop", {
      configurable: true,
      get: () => valeur,
      set: (v: number) => {
        valeur = Math.min(v, maximum);
      },
    });
    return {
      allonger: (hauteur) => {
        maximum = hauteur;
      },
    };
  }

  async function partirPuisRevenir(page: { allonger: (h: number) => void }) {
    page.allonger(1000);
    defiler(500);
    await ouvrirLaFicheDepuisLaListe();
    // De retour, la liste est d'abord courte.
    page.allonger(100);
    await revenir();
    await waitFor(() => {
      expect(window.location.pathname).toBe("/recettes");
    });
  }

  itIntegration("attend que la page soit assez longue pour reprendre sa position", async () => {
    installerRecettes();
    monterApplication({ url: "/recettes" });
    await screen.findByText(TITRE);
    const page = zoneBornee();

    await partirPuisRevenir(page);
    expect(zone().scrollTop).toBe(100);
    // Les données arrivent, la page s'allonge : la position d'avant est reprise.
    page.allonger(1000);
    await waitFor(() => {
      expect(zone().scrollTop).toBe(500);
    });
  });

  itIntegration("cède dès que la personne fait défiler elle-même", async () => {
    installerRecettes();
    monterApplication({ url: "/recettes" });
    await screen.findByText(TITRE);
    const page = zoneBornee();

    await partirPuisRevenir(page);
    zone().dispatchEvent(new Event("wheel"));
    page.allonger(1000);
    await new Promise((r) => setTimeout(r, 120));
    expect(zone().scrollTop).toBe(100);
  });

  itIntegration("cède aussi au toucher et au clavier", async () => {
    installerRecettes();
    monterApplication({ url: "/recettes" });
    await screen.findByText(TITRE);
    const page = zoneBornee();

    await partirPuisRevenir(page);
    zone().dispatchEvent(new Event("touchstart"));
    page.allonger(1000);
    await new Promise((r) => setTimeout(r, 120));
    expect(zone().scrollTop).toBe(100);

    // Second aller-retour, interrompu cette fois par une touche du clavier.
    await partirPuisRevenir(page);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown" }));
    page.allonger(1000);
    await new Promise((r) => setTimeout(r, 120));
    expect(zone().scrollTop).toBe(100);
  });

  itIntegration("abandonne une restauration en cours quand on repart ailleurs", async () => {
    installerRecettes();
    monterApplication({ url: "/recettes" });
    await screen.findByText(TITRE);
    const page = zoneBornee();

    await partirPuisRevenir(page);
    // La liste n'a pas encore retrouvé sa position que l'on part déjà sur une autre page.
    await userEvent.click(lienDeLaBarre("Aujourd'hui"));
    await screen.findByRole("heading", { name: "Aujourd'hui", level: 1 });
    page.allonger(1000);
    await new Promise((r) => setTimeout(r, 120));

    // La nouvelle page commence en haut : l'ancienne position ne lui est pas appliquée.
    expect(zone().scrollTop).toBe(0);
  });

  itIntegration("n'insiste pas au-delà de son délai", async () => {
    installerRecettes();
    monterApplication({ url: "/recettes" });
    await screen.findByText(TITRE);
    const page = zoneBornee();

    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      await partirPuisRevenir(page);
      vi.advanceTimersByTime(6000);
      page.allonger(1000);
      vi.advanceTimersByTime(200);
      expect(zone().scrollTop).toBe(100);
    } finally {
      vi.useRealTimers();
    }
  });

  itIntegration("ne laisse aucune restauration en cours quand l'application se ferme", async () => {
    installerRecettes();
    const rendu = monterApplication({ url: "/recettes" });
    await screen.findByText(TITRE);
    const page = zoneBornee();
    await partirPuisRevenir(page);
    const zoneQuittee = zone();

    rendu.unmount();
    page.allonger(1000);
    await new Promise((r) => setTimeout(r, 120));

    // Plus d'écran, plus rien à restaurer : la zone n'est plus touchée après le démontage.
    expect(zoneQuittee.scrollTop).toBe(100);
  });
});
