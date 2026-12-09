import { render } from "@testing-library/react";
import type { ComponentType } from "react";
import { describe, expect, it } from "vitest";
import * as icons from "../../../src/components/ui/icons";

/* Tests unitaires de la collection d'icônes partagées (src/components/ui/icons.tsx). Les icônes
   n'ont ni taille ni couleur propres : la vérification porte sur l'inventaire des exports, le
   gabarit commun (viewBox, currentColor, épaisseur de trait) et quelques tracés caractéristiques. */

const TOUTES = Object.entries(icons) as [string, ComponentType][];

// Inventaire attendu : toute icône ajoutée ou renommée doit être répercutée ici.
const NOMS_ATTENDUS = [
  "AppleIcon",
  "ArchiveIcon",
  "ArrowLeftIcon",
  "BookIcon",
  "BowlIcon",
  "BurgerIcon",
  "CheckCircleIcon",
  "CheckIcon",
  "ChevronDownIcon",
  "ChevronRightIcon",
  "ChevronUpIcon",
  "CircleIcon",
  "ClockIcon",
  "CloseIcon",
  "CopyIcon",
  "ExclamationCircleIcon",
  "ExportIcon",
  "EyeIcon",
  "HistoryIcon",
  "HomeIcon",
  "InfoIcon",
  "LockIcon",
  "LogoutIcon",
  "MailIcon",
  "MinusIcon",
  "PencilIcon",
  "PlusIcon",
  "QuestionIcon",
  "RefreshIcon",
  "ResetIcon",
  "SearchIcon",
  "ShieldIcon",
  "TrashIcon",
  "TriangleIcon",
  "UndoIcon",
  "UnlockIcon",
  "UserIcon",
  "WarningIcon",
  "XCircleIcon",
  "XIcon",
];

const FORMES = ["path", "line", "polyline", "polygon", "circle", "rect"];

function svgDe(element: HTMLElement) {
  return element.querySelector("svg") as SVGSVGElement;
}

describe("inventaire", () => {
  it("expose exactement les icônes attendues", () => {
    expect(TOUTES.map(([nom]) => nom).sort()).toEqual(NOMS_ATTENDUS);
  });

  it("n'expose que des composants", () => {
    TOUTES.forEach(([, Icone]) => expect(typeof Icone).toBe("function"));
  });
});

describe("gabarit commun", () => {
  it.each(TOUTES)("%s rend un svg 24x24 fait de formes SVG", (_nom, Icone) => {
    const { container } = render(<Icone />);
    const svg = svgDe(container);
    expect(svg).toBeInTheDocument();
    expect(svg).toHaveAttribute("viewBox", "0 0 24 24");
    // Aucune classe ni dimension propre : taille et couleur viennent du contexte.
    expect(svg).not.toHaveAttribute("class");
    expect(svg).not.toHaveAttribute("width");
    expect(svg).not.toHaveAttribute("height");
    const enfants = Array.from(svg.children);
    expect(enfants.length).toBeGreaterThan(0);
    enfants.forEach((forme) => expect(FORMES).toContain(forme.tagName.toLowerCase()));
  });

  it.each(TOUTES)("%s prend sa couleur du contexte", (_nom, Icone) => {
    const { container } = render(<Icone />);
    const svg = svgDe(container);
    expect(svg).toHaveAttribute("fill", "none");
    expect(svg).toHaveAttribute("stroke", "currentColor");
    expect(svg).toHaveAttribute("stroke-linecap", "round");
    expect(["2", "2.5", "3"]).toContain(svg.getAttribute("stroke-width"));
  });
});

describe("tracés caractéristiques", () => {
  it("distingue les épaisseurs de trait selon l'usage", () => {
    const epaisseurs: Record<string, string> = {
      ArrowLeftIcon: "2.5",
      ChevronUpIcon: "2.5",
      ChevronDownIcon: "2.5",
      ChevronRightIcon: "2.5",
      CheckIcon: "2.5",
      XIcon: "2.5",
      PlusIcon: "2.5",
      // Croix épaisse dédiée à la fermeture d'un panneau, plus marquée que XIcon.
      CloseIcon: "3",
      WarningIcon: "2",
      MailIcon: "2",
    };
    Object.entries(epaisseurs).forEach(([nom, attendu]) => {
      const Icone = icons[nom as keyof typeof icons];
      const { container, unmount } = render(<Icone />);
      expect(svgDe(container).getAttribute("stroke-width")).toBe(attendu);
      unmount();
    });
  });

  // Le « i » a son point en haut, l'exclamation en bas : deux sens, deux icônes à ne pas confondre.
  it("distingue le « i » de l'information du point d'exclamation", () => {
    const { container: info } = render(<icons.InfoIcon />);
    expect(svgDe(info).querySelectorAll("line")[0]).toHaveAttribute("y1", "8");
    expect(svgDe(info).querySelectorAll("line")[0]).toHaveAttribute("y2", "8.01");
    const { container: exclamation } = render(<icons.ExclamationCircleIcon />);
    expect(svgDe(exclamation).querySelectorAll("line")[1]).toHaveAttribute("y1", "16");
    expect(svgDe(exclamation).querySelectorAll("line")[1]).toHaveAttribute("x2", "12.01");
  });

  it("dessine les croix et les coches d'un seul tenant", () => {
    const { container: croix } = render(<icons.XIcon />);
    expect(svgDe(croix).querySelectorAll("line")).toHaveLength(2);
    const { container: coche } = render(<icons.CheckIcon />);
    expect(svgDe(coche).querySelectorAll("polyline")).toHaveLength(1);
  });

  it("dessine l'avertissement avec un point plein", () => {
    const { container } = render(<icons.WarningIcon />);
    const cercles = svgDe(container).querySelectorAll("circle");
    expect(cercles).toHaveLength(2);
    expect(cercles[1]).toHaveAttribute("fill", "currentColor");
  });

  it("dessine le triangle d'avertissement en un chemin fermé", () => {
    const { container } = render(<icons.TriangleIcon />);
    expect(svgDe(container).querySelectorAll("path")).toHaveLength(1);
    expect(svgDe(container).querySelectorAll("line")).toHaveLength(2);
  });

  it("dessine les icônes rectangulaires avec un coin arrondi", () => {
    const rectangulaires = ["MailIcon", "LockIcon", "UnlockIcon"] as const;
    rectangulaires.forEach((nom) => {
      const Icone = icons[nom];
      const { container, unmount } = render(<Icone />);
      expect(svgDe(container).querySelector("rect")).toHaveAttribute("rx");
      unmount();
    });
  });

  /* Les deux cadenas ne diffèrent QUE par leur anse, et c'est tout ce qui les distingue à
     l'écran : fermé pour ce qui est interdit, ouvert pour ce qui est rouvert pour un temps après avoir été
     clos. Une copie hâtive de l'un vers l'autre donnerait deux icônes identiques, que rien ne
     signalerait puisque le reste du tracé est le même. */
  it("distingue le cadenas ouvert du cadenas fermé par son anse", () => {
    const { container: ferme } = render(<icons.LockIcon />);
    const { container: ouvert } = render(<icons.UnlockIcon />);
    const anse = (c: HTMLElement) => svgDe(c).querySelector("path")?.getAttribute("d");

    // Fermé : l'anse redescend jusqu'au boîtier des deux côtés (« V4 » final).
    expect(anse(ferme)).toBe("M8 11V7a4 4 0 0 1 8 0v4");
    // Ouvert : elle s'arrête en l'air, sans redescendre.
    expect(anse(ouvert)).toBe("M8 11V7a4 4 0 0 1 7.5-2");
    expect(anse(ouvert)).not.toBe(anse(ferme));
  });

  it("dessine les trois traits du menu burger", () => {
    const { container } = render(<icons.BurgerIcon />);
    expect(svgDe(container).querySelectorAll("line")).toHaveLength(3);
  });

  it("dessine la loupe de recherche avec un cercle et une poignée", () => {
    const { container } = render(<icons.SearchIcon />);
    expect(svgDe(container).querySelector("circle")).toHaveAttribute("r", "8");
    expect(svgDe(container).querySelectorAll("line")).toHaveLength(1);
  });
});
