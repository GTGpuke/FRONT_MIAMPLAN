import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Tooltip from "../../../src/components/ui/Tooltip";

/* Tests unitaires de l'infobulle du design system (src/components/ui/Tooltip.tsx) : affichage au
   survol et au focus, positionnement des quatre orientations et icônes exportées.
   Trois branches non couvertes, toutes inatteignables et de même nature : « if (!rect) » dans
   show(), qui ne court que sur le survol ou le focus du déclencheur, dont la référence est posée
   au rendu ; « if (!bulle) » dans le recentrage, qui ne court que lorsque la bulle est affichée,
   donc montée et référencée ; et la référence du déclencheur dans la bascule sous lui, posée au
   rendu comme pour show(). Le typage les impose, l'exécution non. */

// Rectangle stable du déclencheur : jsdom renvoie sinon des zéros partout.
const RECT = {
  x: 100,
  y: 50,
  left: 100,
  top: 50,
  right: 200,
  bottom: 70,
  width: 100,
  height: 20,
  toJSON: () => ({}),
} as DOMRect;

beforeEach(() => {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(RECT);
});

afterEach(() => {
  vi.restoreAllMocks();
});

function declencheur() {
  return document.querySelector(".tooltip-trigger") as HTMLElement;
}

describe("rendu du déclencheur", () => {
  it("enveloppe les enfants dans un déclencheur focalisable par défaut", () => {
    render(
      <Tooltip content="Aide">
        <span>Contenu</span>
      </Tooltip>
    );
    expect(declencheur()).toHaveAttribute("tabindex", "0");
    expect(screen.getByText("Contenu")).toBeInTheDocument();
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("retire le tabindex quand le déclencheur ne doit pas être focalisable", () => {
    render(
      <Tooltip content="Aide" focusable={false}>
        <span>Contenu</span>
      </Tooltip>
    );
    expect(declencheur()).not.toHaveAttribute("tabindex");
  });
});

describe("affichage et masquage", () => {
  it("affiche l'infobulle au survol et la masque à la sortie", async () => {
    render(<Tooltip content="Articles actifs uniquement.">?</Tooltip>);
    await userEvent.hover(declencheur());
    const bulle = screen.getByRole("tooltip");
    expect(bulle).toHaveTextContent("Articles actifs uniquement.");
    expect(bulle.querySelector(".tooltip__arrow")).toBeInTheDocument();
    await userEvent.unhover(declencheur());
    // La bulle attend un instant avant de partir : le pointeur peut aller la lire.
    await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());
  });

  it("affiche l'infobulle au focus et la masque au blur", () => {
    render(<Tooltip content="Aide">?</Tooltip>);
    fireEvent.focus(declencheur());
    expect(screen.getByRole("tooltip")).toBeInTheDocument();
    fireEvent.blur(declencheur());
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  /* WCAG 1.4.13 : la bulle se ferme à Échap. L'événement s'arrête là, sans quoi la fenêtre qui la
     contient, à l'écoute d'Échap sur window, se fermerait avec elle. */
  it("se ferme à Échap, sans laisser Échap fermer la fenêtre autour", () => {
    const fenetre = vi.fn();
    window.addEventListener("keydown", fenetre);
    try {
      render(<Tooltip content="Aide">?</Tooltip>);
      fireEvent.focus(declencheur());

      fireEvent.keyDown(declencheur(), { key: "Escape" });

      expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
      expect(fenetre).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener("keydown", fenetre);
    }
  });

  // WCAG 1.4.13 : le pointeur qui va lire la bulle la garde ouverte.
  it("reste ouverte quand le pointeur passe du déclencheur à la bulle", () => {
    vi.useFakeTimers();
    try {
      render(<Tooltip content="Aide détaillée">?</Tooltip>);
      fireEvent.mouseEnter(declencheur());

      fireEvent.mouseLeave(declencheur());
      fireEvent.mouseEnter(screen.getByRole("tooltip"));
      act(() => vi.advanceTimersByTime(5000));
      expect(screen.getByRole("tooltip")).toBeInTheDocument();

      fireEvent.mouseLeave(screen.getByRole("tooltip"));
      act(() => vi.advanceTimersByTime(5000));
      expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("rend l'infobulle dans le body, hors de l'arbre du déclencheur", async () => {
    const { container } = render(<Tooltip content="Aide">?</Tooltip>);
    await userEvent.hover(declencheur());
    const bulle = screen.getByRole("tooltip");
    expect(container).not.toContainElement(bulle);
    expect(document.body).toContainElement(bulle);
  });
});

describe("positionnement", () => {
  it("place l'infobulle au-dessus par défaut", async () => {
    render(<Tooltip content="Aide">?</Tooltip>);
    await userEvent.hover(declencheur());
    const bulle = screen.getByRole("tooltip");
    expect(bulle).toHaveClass("tooltip", "tooltip--top");
    expect(bulle).toHaveStyle({
      position: "fixed",
      left: "150px",
      top: "40px",
      transform: "translateX(-50%) translateY(-100%)",
      maxWidth: "220px",
    });
  });

  it("place l'infobulle en dessous", async () => {
    render(
      <Tooltip content="Aide" position="bottom">
        ?
      </Tooltip>
    );
    await userEvent.hover(declencheur());
    const bulle = screen.getByRole("tooltip");
    expect(bulle).toHaveClass("tooltip--bottom");
    expect(bulle).toHaveStyle({ left: "150px", top: "80px", transform: "translateX(-50%)" });
  });

  it("place l'infobulle à gauche", async () => {
    render(
      <Tooltip content="Aide" position="left">
        ?
      </Tooltip>
    );
    await userEvent.hover(declencheur());
    const bulle = screen.getByRole("tooltip");
    expect(bulle).toHaveClass("tooltip--left");
    expect(bulle).toHaveStyle({
      left: "90px",
      top: "60px",
      transform: "translateY(-50%) translateX(-100%)",
    });
  });

  it("place l'infobulle à droite", async () => {
    render(
      <Tooltip content="Aide" position="right">
        ?
      </Tooltip>
    );
    await userEvent.hover(declencheur());
    const bulle = screen.getByRole("tooltip");
    expect(bulle).toHaveClass("tooltip--right");
    expect(bulle).toHaveStyle({ left: "210px", top: "60px", transform: "translateY(-50%)" });
  });

  /* ⚠ LA LARGEUR VIENT DU CONTENU, et SEULEMENT pour les orientations centrées. Une bulle
     « position: fixed » posée par un « left » n'a pour largeur disponible que ce qui reste à
     droite de ce left ; « top » et « bottom » posent ce left au CENTRE du déclencheur, donc
     collées au bord droit elles n'étaient pas coupées mais ÉCRASÉES, 38 px au lieu de 244, soit
     deux ou trois lettres par ligne (mesuré dans Chrome).

     « left » et « right » sont exclues EXPRÈS : elles posent la bulle contre un côté du
     déclencheur, et la place restante de ce côté est précisément la contrainte à respecter. Les
     libérer les ferait sortir de la fenêtre au lieu de se tasser, ce qui serait pire.

     jsdom ne met rien en page et ne peut pas reproduire l'écrasement ; ce test garde au moins la
     règle qui l'empêche, et la frontière entre les deux familles d'orientation. */
  it.each([
    ["top", "max-content"],
    ["bottom", "max-content"],
    ["left", ""],
    ["right", ""],
  ] as const)("donne à l'orientation %s la largeur « %s »", async (position, attendue) => {
    render(
      <Tooltip content="Aide" position={position}>
        ?
      </Tooltip>
    );
    await userEvent.hover(declencheur());

    expect(screen.getByRole("tooltip").style.width).toBe(attendue);
  });

  it("respecte la largeur maximale demandée", async () => {
    render(
      <Tooltip content="Aide" maxWidth={400}>
        ?
      </Tooltip>
    );
    await userEvent.hover(declencheur());
    expect(screen.getByRole("tooltip")).toHaveStyle({ maxWidth: "400px" });
  });
});

/* ⚠ RAMENÉE DANS LA FENÊTRE. La bulle est centrée sur son déclencheur ; près d'un bord, et une
   fois sa largeur libérée (voir plus haut), elle en sort purement et simplement. Ce n'est pas un
   cas de coin : la dernière colonne d'un tableau porte souvent des infobulles. jsdom rend une
   fenêtre de 1024 px de large, et la bulle doit rester à 8 px de ses bords. */
describe("recentrage dans la fenêtre", () => {
  /* Le déclencheur et la bulle doivent rendre des rectangles DIFFÉRENTS : c'est tout le sujet,
     puisque le recentrage compare la seconde à la fenêtre. On les distingue par l'élément lui-même
     et non par son prototype : espionner HTMLSpanElement.prototype puis HTMLDivElement.prototype
     ne donne pas deux espions mais UN SEUL, vitest réutilisant celui que le beforeEach a déjà
     posé plus haut dans la chaîne, sur Element.prototype. */
  function poserLesRectangles(declencheur: Partial<DOMRect>, bulle: Partial<DOMRect>) {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
      this: Element
    ) {
      return { ...RECT, ...(this.classList.contains("tooltip") ? bulle : declencheur) } as DOMRect;
    });
  }

  function fleche() {
    return screen.getByRole("tooltip").querySelector(".tooltip__arrow") as HTMLElement;
  }

  // Pastille collée au bord droit, bulle de 244 px centrée dessus : elle dépassait de 86 px.
  it("décale vers la gauche ce qui sortait par la droite", async () => {
    poserLesRectangles(
      { left: 960, right: 1000, width: 40 },
      { left: 858, right: 1102, width: 244 }
    );
    render(<Tooltip content="Émilie Roux">?</Tooltip>);

    await userEvent.hover(declencheur());

    // Centrée, elle serait à 980 ; ramenée de 86 px, elle s'arrête à 8 px du bord.
    expect(screen.getByRole("tooltip")).toHaveStyle({ left: "894px" });
    // La flèche revient d'autant DANS la bulle : sans cela elle ne désignerait plus la pastille.
    expect(fleche()).toHaveStyle({ left: "208px" });
  });

  it("décale vers la droite ce qui sortait par la gauche", async () => {
    poserLesRectangles({ left: 10, right: 50, width: 40 }, { left: -92, right: 152, width: 244 });
    render(<Tooltip content="Émilie Roux">?</Tooltip>);

    await userEvent.hover(declencheur());

    expect(screen.getByRole("tooltip")).toHaveStyle({ left: "130px" });
    expect(fleche()).toHaveStyle({ left: "22px" });
  });

  /* La flèche ne sort JAMAIS de la bulle : au-delà, elle ne désignerait plus rien tout en ayant
     l'air de désigner quelque chose, ce qui est pire que de ne pas la bouger. */
  it.each([
    // Déclencheur collé au bord droit : la flèche butte sur le bord droit de la bulle.
    ["droit", { left: 1010, right: 1024, width: 14 }, { left: 895, right: 1139, width: 244 }, "234px"],
    // Et au bord gauche, sur les dix premiers pixels.
    ["gauche", { left: 0, right: 4, width: 4 }, { left: -120, right: 124, width: 244 }, "10px"],
  ])("borne la flèche au bord %s de la bulle", async (_bord, decl, bulle, attendu) => {
    poserLesRectangles(decl, bulle);
    render(<Tooltip content="Émilie Roux">?</Tooltip>);

    await userEvent.hover(declencheur());

    expect(fleche()).toHaveStyle({ left: attendu });
  });

  /* Le cas courant ne doit RIEN changer : une bulle qui rentre garde la position d'avant, et sa
     flèche le « left: 50% » de la feuille de style, sans style en ligne pour le contredire. */
  it("ne touche à rien quand la bulle rentre", async () => {
    poserLesRectangles({ left: 100, right: 200, width: 100 }, { left: 88, right: 332, width: 244 });
    render(<Tooltip content="Émilie Roux">?</Tooltip>);

    await userEvent.hover(declencheur());

    expect(screen.getByRole("tooltip")).toHaveStyle({
      left: "150px",
      transform: "translateX(-50%) translateY(-100%)",
    });
    expect(fleche().getAttribute("style")).toBeNull();
  });

  /* « left » et « right » ne centrent PAS la bulle sur le déclencheur : elle est posée d'un côté
     ou de l'autre, et la décaler horizontalement la détacherait de ce qu'elle désigne. */
  it("laisse les orientations latérales intactes", async () => {
    poserLesRectangles(
      { left: 960, right: 1000, width: 40 },
      { left: 858, right: 1102, width: 244 }
    );
    render(
      <Tooltip content="Émilie Roux" position="right">
        ?
      </Tooltip>
    );

    await userEvent.hover(declencheur());

    // Le bord droit du déclencheur plus l'écart, inchangé bien que la bulle déborde.
    expect(screen.getByRole("tooltip")).toHaveStyle({ left: "1010px" });
    expect(fleche().getAttribute("style")).toBeNull();
  });

  /* ⚠ UNE BULLE QUI SORTIRAIT PAR LE HAUT PASSE SOUS SON DÉCLENCHEUR : un texte long fait
     jusqu'à huit lignes, et le bord de la fenêtre le coupait sur une ligne en haut de l'écran. */
  it("pose dessous une bulle qui sortirait par le haut, et repart au-dessus ensuite", async () => {
    poserLesRectangles(
      { top: 20, bottom: 40, left: 100, right: 200, width: 100 },
      { top: -100, left: 88, right: 332, width: 244 }
    );
    render(<Tooltip content="Un long motif">?</Tooltip>);
    await userEvent.hover(declencheur());

    const bulle = screen.getByRole("tooltip");
    expect(bulle).toHaveClass("tooltip--bottom");
    // Sous le déclencheur, à l'écart habituel : son bas (40) plus 10.
    expect(bulle).toHaveStyle({ top: "50px", transform: "translateX(-50%)" });

    // L'affichage suivant repart au-dessus quand la place y est.
    await userEvent.unhover(declencheur());
    await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());
    poserLesRectangles({ left: 100, right: 200, width: 100 }, { top: 20, left: 88, right: 332, width: 244 });
    await userEvent.hover(declencheur());
    expect(screen.getByRole("tooltip")).toHaveClass("tooltip--top");
  });

  // Le recentrage appartient à l'affichage qui s'achève : le garder fausserait la mesure suivante.
  it("repart de zéro à l'affichage suivant", async () => {
    poserLesRectangles(
      { left: 960, right: 1000, width: 40 },
      { left: 858, right: 1102, width: 244 }
    );
    render(<Tooltip content="Émilie Roux">?</Tooltip>);
    await userEvent.hover(declencheur());
    expect(screen.getByRole("tooltip")).toHaveStyle({ left: "894px" });

    await userEvent.unhover(declencheur());
    await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());
    // Cette fois la bulle rentre : elle retrouve la position du cas courant, sans rien cumuler.
    poserLesRectangles({ left: 100, right: 200, width: 100 }, { left: 88, right: 332, width: 244 });
    await userEvent.hover(declencheur());

    expect(screen.getByRole("tooltip")).toHaveStyle({ left: "150px" });
    expect(fleche().getAttribute("style")).toBeNull();
  });
});
