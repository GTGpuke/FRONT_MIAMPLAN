import { useRef, useState, type ReactNode } from "react";
import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter, Route, Routes, useLocation } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FilArianeProvider } from "../../src/contexts/FilArianeContext";
import { useFilAriane, useGardeDeSortie, useTitreDePage } from "../../src/hooks/useFilAriane";
import { RACINE_DU_FIL, titreDe } from "../../src/lib/filAriane";
import { CLE_FRISE } from "../../src/lib/identite";

/* Tests unitaires des hooks de la frise (src/hooks/useFilAriane.ts), montés dans le VRAI
 * fournisseur (src/contexts/FilArianeContext.tsx) et un routeur en mémoire.
 *
 * Ce que ce fichier éprouve et que les écrans de l'application ne sollicitent pas : `retour` (revenir
 * d'un pas sans garde), `useGardeDeSortie` (protéger des modifications non enregistrées) et
 * `useTitreDePage` avec un chemin (nommer une autre étape). Ce sont des briques offertes aux
 * projets ; les écrans de l'application n'utilisent que la frise et le titre de la fiche.
 *
 * Le suivi de la navigation dans un vrai navigateur (historique, rechargement, défilement) est
 * éprouvé par l'intégration (fil-ariane.integration).
 */


// La zone qui défile et le fournisseur, comme dans App.tsx.
function Coquille({ children }: { children: ReactNode }) {
  const zone = useRef<HTMLDivElement>(null);
  return (
    <div ref={zone} data-testid="zone">
      <FilArianeProvider zone={zone}>{children}</FilArianeProvider>
    </div>
  );
}

// La frise telle que le contexte la tient, et l'adresse affichée.
function Sonde() {
  const { fil, aller, retour } = useFilAriane();
  const { pathname, search } = useLocation();
  return (
    <div>
      <span data-testid="adresse">{pathname + search}</span>
      <span data-testid="fil">{fil.map(titreDe).join(" > ")}</span>
      <span data-testid="urls">{fil.map((etape) => etape.url).join(" > ")}</span>
      <button type="button" onClick={retour}>
        revenir d'un pas
      </button>
      <button type="button" onClick={() => aller(fil[0])}>
        aller à la première étape
      </button>
    </div>
  );
}

function PageListe() {
  return (
    <div>
      <h1>Liste</h1>
      <Link to="/recettes/7">ouvrir la fiche</Link>
      <Link to="/gestion-admin" state={RACINE_DU_FIL}>
        par la barre de navigation
      </Link>
    </div>
  );
}

function PageFiche({ titre, titreDeLaListe }: { titre?: string | null; titreDeLaListe?: string }) {
  useTitreDePage(titre);
  useTitreDePage(titreDeLaListe, "/recettes");
  return (
    <div>
      <h1>Fiche</h1>
      <Link to="/profile">ouvrir une sous-page</Link>
    </div>
  );
}

// Une page qui garde sa sortie tant que « modifiee » est vrai, et demande confirmation.
function PageGardee({ demander }: { demander: (continuer: () => void) => void }) {
  const [modifiee, setModifiee] = useState(true);
  useGardeDeSortie(modifiee, demander);
  return (
    <div>
      <h1>Page gardée</h1>
      <button type="button" onClick={() => setModifiee(false)}>
        enregistrer
      </button>
    </div>
  );
}

function monter(depart: string | string[], routes: ReactNode) {
  const entrees = Array.isArray(depart) ? depart : [depart];
  return render(
    <MemoryRouter initialEntries={entrees} useTransitions={false}>
      <Coquille>
        <Sonde />
        <Routes>{routes}</Routes>
      </Coquille>
    </MemoryRouter>
  );
}

function fil(): string {
  return screen.getByTestId("fil").textContent ?? "";
}

function adresse(): string {
  return screen.getByTestId("adresse").textContent ?? "";
}

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});

describe("useFilAriane", () => {
  it("rend une frise vide et des gestes inertes hors du fournisseur", () => {
    const { result } = renderHook(() => useFilAriane());

    expect(result.current.fil).toEqual([]);
    expect(() => {
      result.current.aller({ cle: "k", idx: null, url: "/", titre: null, defilement: 0 });
      result.current.retour();
      result.current.nommer("/", "Accueil", false);
      result.current.garder(null);
    }).not.toThrow();
  });

  it("suit le chemin parcouru, et le garde dans le stockage de session", async () => {
    monter(
      "/recettes",
      <>
        <Route path="/recettes" element={<PageListe />} />
        <Route path="/recettes/:id" element={<PageFiche />} />
      </>
    );
    expect(fil()).toBe("Recettes");

    await userEvent.click(screen.getByRole("link", { name: "ouvrir la fiche" }));

    expect(fil()).toBe("Recettes > Recette");
    const stocke = JSON.parse(sessionStorage.getItem(CLE_FRISE) ?? "[]") as Array<{ url: string }>;
    expect(stocke.map((etape) => etape.url)).toEqual(["/recettes", "/recettes/7"]);
  });

  it("repart de zéro sur un lien marqué comme venant de la barre de navigation", async () => {
    monter(
      ["/recettes"],
      <>
        <Route path="/recettes" element={<PageListe />} />
        <Route path="/gestion-admin" element={<h1>Gestion</h1>} />
      </>
    );

    await userEvent.click(screen.getByRole("link", { name: "par la barre de navigation" }));

    expect(fil()).toBe("Gestion Admin");
  });

  it("reprend la frise gardée par le stockage de session", () => {
    sessionStorage.setItem(
      CLE_FRISE,
      JSON.stringify([
        { cle: "ancienne", idx: null, url: "/recettes?page=3", titre: "Mes recettes", defilement: 120 },
        { cle: "default", idx: null, url: "/recettes/7", titre: "Dahl de lentilles", defilement: 0 },
      ])
    );
    monter("/recettes/7", <Route path="/recettes/:id" element={<PageFiche />} />);

    // L'entrée d'historique est retrouvée par sa clé : le chemin d'avant est repris tel quel.
    expect(fil()).toBe("Mes recettes > Dahl de lentilles");
    expect(screen.getByTestId("urls")).toHaveTextContent("/recettes?page=3 > /recettes/7");
  });

  it.each([
    ["une valeur illisible", "{abîmée"],
    ["une valeur qui n'a pas la forme d'une frise", JSON.stringify([{ url: 3 }])],
  ])("repart de la page affichée quand le stockage porte %s", (_cas, valeur) => {
    sessionStorage.setItem(CLE_FRISE, valeur);
    monter("/recettes/7", <Route path="/recettes/:id" element={<PageFiche />} />);

    expect(fil()).toBe("Recettes > Recette");
  });
});

describe("retour", () => {
  /* Revenir d'un pas SANS garde : après une action menée à terme, il n'y a plus rien à perdre. */
  it("ramène à la page d'avant, avec les paramètres qu'elle avait", async () => {
    monter(
      "/recettes?search=dahl&page=2",
      <>
        <Route path="/recettes" element={<PageListe />} />
        <Route path="/recettes/:id" element={<PageFiche />} />
      </>
    );
    await userEvent.click(screen.getByRole("link", { name: "ouvrir la fiche" }));
    expect(adresse()).toBe("/recettes/7");

    await userEvent.click(screen.getByRole("button", { name: "revenir d'un pas" }));

    expect(adresse()).toBe("/recettes?search=dahl&page=2");
    expect(fil()).toBe("Recettes");
  });

  it("ramène à l'accueil quand il n'y a rien derrière la page", async () => {
    monter(
      "/profile",
      <>
        <Route path="/profile" element={<h1>Profil</h1>} />
        <Route path="/" element={<h1>Accueil</h1>} />
      </>
    );
    expect(fil()).toBe("Mon profil");

    await userEvent.click(screen.getByRole("button", { name: "revenir d'un pas" }));

    expect(adresse()).toBe("/");
    expect(screen.getByRole("heading", { name: "Accueil" })).toBeInTheDocument();
  });

  it("passe par l'adresse du parent logique d'une fiche ouverte directement", async () => {
    monter(
      "/recettes/7",
      <>
        <Route path="/recettes" element={<PageListe />} />
        <Route path="/recettes/:id" element={<PageFiche />} />
      </>
    );
    expect(fil()).toBe("Recettes > Recette");

    await userEvent.click(screen.getByRole("button", { name: "revenir d'un pas" }));

    expect(adresse()).toBe("/recettes");
    expect(fil()).toBe("Recettes");
  });
});

describe("useTitreDePage", () => {
  it("donne son titre à la page affichée dès qu'il est connu", async () => {
    function Fiche() {
      const [nom, setNom] = useState<string | null>(null);
      useTitreDePage(nom);
      return (
        <button type="button" onClick={() => setNom("Dahl de lentilles")}>
          charger
        </button>
      );
    }
    monter("/recettes/7", <Route path="/recettes/:id" element={<Fiche />} />);
    // Tant que le nom n'est pas connu, le titre par défaut de la route.
    expect(fil()).toBe("Recettes > Recette");

    await userEvent.click(screen.getByRole("button", { name: "charger" }));

    expect(fil()).toBe("Recettes > Dahl de lentilles");
    // Le titre suit dans le stockage : un rechargement le retrouve.
    expect(sessionStorage.getItem(CLE_FRISE)).toContain("Dahl de lentilles");
  });

  it("ne nomme rien tant que le titre est vide", () => {
    monter(
      "/recettes/7",
      <Route path="/recettes/:id" element={<PageFiche titre="" />} />
    );

    expect(fil()).toBe("Recettes > Recette");
  });

  it("suit un titre qui change", async () => {
    function Fiche() {
      const [nom, setNom] = useState("Dahl de lentilles");
      useTitreDePage(nom);
      return (
        <button type="button" onClick={() => setNom("Dahl de pois cassés")}>
          renommer
        </button>
      );
    }
    monter("/recettes/7", <Route path="/recettes/:id" element={<Fiche />} />);
    expect(fil()).toBe("Recettes > Dahl de lentilles");

    await userEvent.click(screen.getByRole("button", { name: "renommer" }));

    expect(fil()).toBe("Recettes > Dahl de pois cassés");
  });

  /* Avec un chemin, la page nomme une AUTRE étape du fil, sans remplacer le titre que sa propre
     page lui a donné. */
  it("nomme une autre étape du chemin quand elle n'a pas encore de titre", () => {
    monter(
      "/recettes/7",
      <Route
        path="/recettes/:id"
        element={<PageFiche titre="Dahl de lentilles" titreDeLaListe="Catalogue" />}
      />
    );

    expect(fil()).toBe("Catalogue > Dahl de lentilles");
  });

  it("ne remplace pas le titre qu'une autre étape s'est donné elle-même", () => {
    sessionStorage.setItem(
      CLE_FRISE,
      JSON.stringify([
        { cle: "ancienne", idx: null, url: "/recettes", titre: "Mes recettes", defilement: 0 },
        { cle: "default", idx: null, url: "/recettes/7", titre: null, defilement: 0 },
      ])
    );
    monter(
      "/recettes/7",
      <Route
        path="/recettes/:id"
        element={<PageFiche titre="Dahl de lentilles" titreDeLaListe="Catalogue" />}
      />
    );

    expect(fil()).toBe("Mes recettes > Dahl de lentilles");
  });

  /* Après un rechargement, la frise relue du stockage porte déjà le titre de la fiche : la page
     qui se renomme à l'identique ne réécrit rien. */
  it("n'écrit rien quand le titre est déjà celui de l'étape", () => {
    sessionStorage.setItem(
      CLE_FRISE,
      JSON.stringify([
        { cle: "ancienne", idx: null, url: "/recettes", titre: null, defilement: 0 },
        { cle: "default", idx: null, url: "/recettes/7", titre: "Dahl de lentilles", defilement: 0 },
      ])
    );
    const ecritures = vi.spyOn(Storage.prototype, "setItem");
    try {
      monter(
        "/recettes/7",
        <Route path="/recettes/:id" element={<PageFiche titre="Dahl de lentilles" />} />
      );

      expect(fil()).toBe("Recettes > Dahl de lentilles");
      // Une seule écriture : celle de la navigation, pas une seconde pour le titre.
      expect(ecritures.mock.calls.filter(([cle]) => cle === CLE_FRISE)).toHaveLength(1);
    } finally {
      ecritures.mockRestore();
    }
  });
});

describe("useGardeDeSortie", () => {
  function routesGardees(demander: (continuer: () => void) => void) {
    return (
      <>
        <Route path="/recettes" element={<PageListe />} />
        <Route path="/recettes/:id" element={<PageGardee demander={demander} />} />
      </>
    );
  }

  /* Tant que la page a des modifications non enregistrées, quitter par la frise passe d'abord
     par sa demande de confirmation. */
  it("retient la sortie par la frise tant que la confirmation n'est pas donnée", async () => {
    const attente: { continuer?: () => void } = {};
    const demander = vi.fn((suite: () => void) => {
      attente.continuer = suite;
    });
    monter("/recettes/7", routesGardees(demander));

    await userEvent.click(screen.getByRole("button", { name: "aller à la première étape" }));

    expect(demander).toHaveBeenCalledTimes(1);
    // Rien n'a bougé : la page attend la réponse.
    expect(adresse()).toBe("/recettes/7");

    act(() => {
      attente.continuer?.();
    });
    await waitFor(() => {
      expect(adresse()).toBe("/recettes");
    });
  });

  it("laisse la page en place quand la confirmation est refusée", async () => {
    const demander = vi.fn();
    monter("/recettes/7", routesGardees(demander));

    await userEvent.click(screen.getByRole("button", { name: "aller à la première étape" }));

    expect(demander).toHaveBeenCalledTimes(1);
    expect(adresse()).toBe("/recettes/7");
    expect(screen.getByRole("heading", { name: "Page gardée" })).toBeInTheDocument();
  });

  it("lève la garde dès que la page n'a plus rien à perdre", async () => {
    const demander = vi.fn();
    monter("/recettes/7", routesGardees(demander));

    await userEvent.click(screen.getByRole("button", { name: "enregistrer" }));
    await userEvent.click(screen.getByRole("button", { name: "aller à la première étape" }));

    expect(demander).not.toHaveBeenCalled();
    expect(adresse()).toBe("/recettes");
  });

  // « retour » sert après une action menée à terme : il ne repasse pas par la garde.
  it("ne retient pas un retour d'un pas, qui suit une action menée à terme", async () => {
    const demander = vi.fn();
    monter("/recettes/7", routesGardees(demander));

    await userEvent.click(screen.getByRole("button", { name: "revenir d'un pas" }));

    expect(demander).not.toHaveBeenCalled();
    expect(adresse()).toBe("/recettes");
  });

  it("retire la garde quand la page gardée est quittée", async () => {
    const demander = vi.fn((suite: () => void) => suite());
    monter(
      "/recettes/7",
      <>
        <Route path="/recettes" element={<PageListe />} />
        <Route path="/recettes/:id" element={<PageGardee demander={demander} />} />
      </>
    );

    // Première sortie : confirmée aussitôt.
    await userEvent.click(screen.getByRole("button", { name: "aller à la première étape" }));
    await waitFor(() => {
      expect(adresse()).toBe("/recettes");
    });
    expect(demander).toHaveBeenCalledTimes(1);

    // La liste n'est pas gardée : la garde de la fiche n'a pas survécu à son démontage.
    await userEvent.click(screen.getByRole("button", { name: "aller à la première étape" }));
    expect(demander).toHaveBeenCalledTimes(1);
  });

  // La garde appelle toujours la DERNIÈRE demande donnée par la page, sans être reposée.
  it("appelle la dernière version de la demande", async () => {
    const premiere = vi.fn();
    const seconde = vi.fn();
    function Page() {
      const [version, setVersion] = useState(1);
      useGardeDeSortie(true, version === 1 ? premiere : seconde);
      return (
        <button type="button" onClick={() => setVersion(2)}>
          changer la demande
        </button>
      );
    }
    monter(
      "/recettes/7",
      <>
        <Route path="/recettes" element={<PageListe />} />
        <Route path="/recettes/:id" element={<Page />} />
      </>
    );

    await userEvent.click(screen.getByRole("button", { name: "changer la demande" }));
    await userEvent.click(screen.getByRole("button", { name: "aller à la première étape" }));

    expect(premiere).not.toHaveBeenCalled();
    expect(seconde).toHaveBeenCalledTimes(1);
  });
});
