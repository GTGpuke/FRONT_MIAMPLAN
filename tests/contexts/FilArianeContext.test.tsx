import { useRef, type ReactNode, type RefObject } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";
import { FilArianeProvider } from "../../src/contexts/FilArianeContext";
import { useFilAriane } from "../../src/hooks/useFilAriane";
import { titreDe } from "../../src/lib/filAriane";
import { CLE_FRISE } from "../../src/lib/identite";

/* Tests unitaires du suivi de la frise (src/contexts/FilArianeContext.tsx), pour ce qui tient à
 * la ZONE QUI DÉFILE : la hauteur de chaque page, notée à mesure et rendue au retour.
 *
 * Le chemin parcouru, le retour d'un pas, les titres et les gardes de sortie sont éprouvés avec
 * leurs hooks (tests/hooks/useFilAriane.test.tsx) ; l'historique du navigateur, le rechargement
 * et la restauration sur une page encore courte le sont par l'intégration
 * (tests/integration/fil-ariane.integration.test.tsx).
 */


function Sonde() {
  const { fil, aller } = useFilAriane();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  return (
    <div>
      <span data-testid="adresse">{pathname + search}</span>
      <span data-testid="fil">{fil.map(titreDe).join(" > ")}</span>
      <button type="button" onClick={() => aller(fil[0])}>
        aller à la première étape
      </button>
      <button type="button" onClick={() => navigate(-1)}>
        retour du navigateur
      </button>
    </div>
  );
}

function Pages() {
  return (
    <Routes>
      <Route
        path="/recettes"
        element={
          <div>
            <Link to="/recettes/7">ouvrir la fiche</Link>
            <Link to="/recettes?page=2" replace>
              page suivante
            </Link>
          </div>
        }
      />
      <Route path="/recettes/:id" element={<h1>Fiche</h1>} />
    </Routes>
  );
}

// Le fournisseur autour d'une zone qui défile, comme dans App.tsx.
function AvecZone({ children }: { children: ReactNode }) {
  const zone = useRef<HTMLDivElement>(null);
  return (
    <div ref={zone} data-testid="zone">
      <FilArianeProvider zone={zone}>{children}</FilArianeProvider>
    </div>
  );
}

function monter(depart: string, enveloppe: (contenu: ReactNode) => ReactNode) {
  return render(
    <MemoryRouter initialEntries={[depart]} useTransitions={false}>
      {enveloppe(
        <>
          <Sonde />
          <Pages />
        </>
      )}
    </MemoryRouter>
  );
}

function zone(): HTMLElement {
  return screen.getByTestId("zone");
}

function defiler(hauteur: number) {
  zone().scrollTop = hauteur;
  zone().dispatchEvent(new Event("scroll"));
}

function filStocke(): Array<{ url: string; defilement: number }> {
  return JSON.parse(sessionStorage.getItem(CLE_FRISE) ?? "[]");
}

beforeEach(() => {
  sessionStorage.clear();
});

describe("FilArianeProvider et la zone qui défile", () => {
  it("note la hauteur de la page quittée, et ouvre la suivante en haut", async () => {
    monter("/recettes", (contenu) => <AvecZone>{contenu}</AvecZone>);
    defiler(320);

    await userEvent.click(screen.getByRole("link", { name: "ouvrir la fiche" }));

    expect(zone().scrollTop).toBe(0);
    expect(filStocke().map((etape) => [etape.url, etape.defilement])).toEqual([
      ["/recettes", 320],
      ["/recettes/7", 0],
    ]);
  });

  /* Une adresse REMPLACÉE reste la même page, à la même hauteur : une liste remplace son adresse
     à chaque changement de page ou de recherche, et ne doit pas remonter en haut pour autant. */
  it("garde la hauteur de la page quand son adresse est remplacée", async () => {
    monter("/recettes", (contenu) => <AvecZone>{contenu}</AvecZone>);
    defiler(320);

    await userEvent.click(screen.getByRole("link", { name: "page suivante" }));

    expect(screen.getByTestId("adresse")).toHaveTextContent("/recettes?page=2");
    expect(zone().scrollTop).toBe(320);
    // Une seule étape, dont l'adresse suit : c'est ce que le retour rendra.
    expect(filStocke().map((etape) => etape.url)).toEqual(["/recettes?page=2"]);
  });

  it("rend à une page retrouvée la hauteur où elle avait été quittée", async () => {
    monter("/recettes", (contenu) => <AvecZone>{contenu}</AvecZone>);
    defiler(320);
    await userEvent.click(screen.getByRole("link", { name: "ouvrir la fiche" }));
    defiler(40);

    await userEvent.click(screen.getByRole("button", { name: "retour du navigateur" }));

    expect(screen.getByTestId("adresse")).toHaveTextContent("/recettes");
    expect(screen.getByTestId("fil")).toHaveTextContent("Recettes");
    expect(zone().scrollTop).toBe(320);
  });

  // Rejointe par son adresse et non par un retour, une page est OUVERTE : elle commence en haut.
  it("ouvre en haut une page rejointe par son adresse", async () => {
    monter("/recettes/7", (contenu) => <AvecZone>{contenu}</AvecZone>);
    defiler(40);

    await userEvent.click(screen.getByRole("button", { name: "aller à la première étape" }));

    expect(screen.getByTestId("adresse")).toHaveTextContent("/recettes");
    expect(zone().scrollTop).toBe(0);
  });

  it("range la hauteur de la page affichée quand l'onglet se ferme", () => {
    monter("/recettes", (contenu) => <AvecZone>{contenu}</AvecZone>);

    defiler(180);
    window.dispatchEvent(new Event("pagehide"));

    expect(filStocke()[0].defilement).toBe(180);
  });

  it("n'écoute plus ni le défilement ni la fermeture une fois démonté", () => {
    const { unmount } = monter("/recettes", (contenu) => <AvecZone>{contenu}</AvecZone>);
    const zoneQuittee = zone();
    defiler(180);

    unmount();
    sessionStorage.clear();
    zoneQuittee.scrollTop = 500;
    zoneQuittee.dispatchEvent(new Event("scroll"));
    window.dispatchEvent(new Event("pagehide"));

    expect(sessionStorage.getItem(CLE_FRISE)).toBeNull();
  });
});

describe("FilArianeProvider sans zone qui défile", () => {
  /* La zone est une référence : rien n'oblige à ce qu'elle soit posée (un écran rendu hors de la
     coquille). Le chemin est alors suivi quand même, sans rien noter ni restaurer. */
  function SansZone({ children }: { children: ReactNode }) {
    const zoneAbsente: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
    return <FilArianeProvider zone={zoneAbsente}>{children}</FilArianeProvider>;
  }

  it("suit le chemin et ramène à une étape sans rien noter du défilement", async () => {
    monter("/recettes", (contenu) => <SansZone>{contenu}</SansZone>);

    await userEvent.click(screen.getByRole("link", { name: "ouvrir la fiche" }));
    expect(screen.getByTestId("fil")).toHaveTextContent("Recettes > Recette");
    expect(filStocke().map((etape) => [etape.url, etape.defilement])).toEqual([
      ["/recettes", 0],
      ["/recettes/7", 0],
    ]);

    await userEvent.click(screen.getByRole("button", { name: "aller à la première étape" }));
    expect(screen.getByTestId("adresse")).toHaveTextContent("/recettes");
  });

  it("ne range rien à la fermeture de l'onglet", () => {
    monter("/recettes", (contenu) => <SansZone>{contenu}</SansZone>);
    sessionStorage.clear();

    window.dispatchEvent(new Event("pagehide"));

    expect(sessionStorage.getItem(CLE_FRISE)).toBeNull();
  });
});
