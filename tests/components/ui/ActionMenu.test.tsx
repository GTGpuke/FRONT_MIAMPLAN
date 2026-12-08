import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import ActionMenu from "../../../src/components/ui/ActionMenu";
import type { ActionMenuItem } from "../../../src/components/ui/ActionMenu";

// Tests unitaires du menu d'actions (src/components/ui/ActionMenu.tsx) : déclencheur kebab, libellé
// ou contenu libre, ouverture en portail, positionnement, sélection d'une action, clavier et fermetures.
/* Branche non couverte, inatteignable : « if (!el) return » de place() ne court qu'à
   l'ouverture, quand la référence du déclencheur est déjà posée par le rendu. Filet défensif,
   sans chemin depuis l'interface. */

function rect(valeurs: Partial<DOMRect>): DOMRect {
  return {
    x: 0,
    y: 0,
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
    width: 0,
    height: 0,
    toJSON: () => ({}),
    ...valeurs,
  } as DOMRect;
}

function actions(surcharge: Partial<ActionMenuItem>[] = []): ActionMenuItem[] {
  const base: ActionMenuItem[] = [
    { key: "voir", label: "Voir", onSelect: vi.fn() },
    { key: "refuser", label: "Refuser", onSelect: vi.fn() },
  ];
  return base.map((item, i) => ({ ...item, ...surcharge[i] }));
}

// Trois entrées : de quoi vérifier qu'une entrée désactivée au milieu se saute.
function troisActions(surcharge: Partial<ActionMenuItem>[] = []): ActionMenuItem[] {
  return [
    ...actions(surcharge),
    { key: "supprimer", label: "Supprimer", onSelect: vi.fn(), ...surcharge[2] },
  ];
}

function declencheur() {
  return document.querySelector(".action-menu__trigger") as HTMLButtonElement;
}

function entree(nom: string) {
  return screen.getByRole("menuitem", { name: nom });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("déclencheur", () => {
  it("affiche le bouton kebab fermé avec le libellé accessible par défaut", () => {
    render(<ActionMenu items={actions()} />);
    const bouton = screen.getByRole("button", { name: "Actions" });
    expect(bouton).toHaveAttribute("aria-haspopup", "menu");
    expect(bouton).toHaveAttribute("aria-expanded", "false");
    expect(bouton).not.toHaveClass("action-menu__trigger--labeled");
    expect(bouton).not.toHaveClass("action-menu__trigger--custom");
    // Le kebab est fait de trois points.
    expect(bouton.querySelectorAll("svg circle")).toHaveLength(3);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("respecte le libellé accessible fourni", () => {
    render(<ActionMenu items={actions()} label="Actions de l'article" />);
    expect(screen.getByRole("button", { name: "Actions de l'article" })).toBeInTheDocument();
  });

  it("affiche un déclencheur texte avec chevron quand un libellé visible est demandé", () => {
    render(<ActionMenu items={actions()} triggerLabel="Actions groupées" />);
    const bouton = declencheur();
    expect(bouton).toHaveClass("action-menu__trigger--labeled");
    expect(bouton).toHaveTextContent("Actions groupées");
    expect(bouton.querySelector("svg polyline")).toBeInTheDocument();
  });

  // Un nom différent du texte lu empêcherait de commander le bouton à la voix (WCAG 2.5.3).
  it("se nomme par son libellé visible, que le libellé accessible ne remplace pas", () => {
    render(<ActionMenu items={actions()} label="Actions" triggerLabel="Actions groupées" />);
    const bouton = screen.getByRole("button", { name: "Actions groupées" });
    expect(bouton).not.toHaveAttribute("aria-label");
  });

  // L'avatar du compte, dans la barre de navigation : son contenu est décoratif, le libellé le nomme.
  it("affiche le contenu libre fourni à la place du kebab, nommé par le libellé accessible", () => {
    render(
      <ActionMenu
        items={actions()}
        label="Compte de Camille Rousseau"
        trigger={<span aria-hidden="true">CR</span>}
      />
    );
    const bouton = screen.getByRole("button", { name: "Compte de Camille Rousseau" });
    expect(bouton).toHaveClass("action-menu__trigger--custom");
    expect(bouton).not.toHaveClass("action-menu__trigger--labeled");
    expect(bouton).toHaveTextContent("CR");
    expect(bouton.querySelector("svg")).toBeNull();
  });

  it("marque le déclencheur ouvert à l'ouverture", async () => {
    render(<ActionMenu items={actions()} />);
    await userEvent.click(declencheur());
    expect(declencheur()).toHaveClass("action-menu__trigger--open");
    expect(declencheur()).toHaveAttribute("aria-expanded", "true");
  });
});

describe("contenu du menu", () => {
  it("liste les actions en éléments de menu dans un portail", async () => {
    const { container } = render(<ActionMenu items={actions()} />);
    await userEvent.click(declencheur());
    const menu = screen.getByRole("menu");
    expect(document.body).toContainElement(menu);
    expect(container).not.toContainElement(menu);
    // Le menu se nomme par son déclencheur.
    expect(menu).toHaveAccessibleName("Actions");
    expect(screen.getAllByRole("menuitem").map((b) => b.textContent)).toEqual([
      "Voir",
      "Refuser",
    ]);
  });

  // Les enveloppes ne s'interposent pas entre le menu et ses entrées, que seules les flèches
  // atteignent.
  it("rattache les entrées au menu et les retire de l'ordre de tabulation", async () => {
    render(<ActionMenu items={actions([{}, { separatorBefore: true }])} />);
    await userEvent.click(declencheur());
    const menu = screen.getByRole("menu");
    const enveloppes = Array.from(menu.children);
    expect(enveloppes).toHaveLength(2);
    for (const enveloppe of enveloppes) {
      expect(enveloppe).toHaveAttribute("role", "none");
    }
    for (const item of screen.getAllByRole("menuitem")) {
      expect(item).toHaveAttribute("tabindex", "-1");
    }
  });

  it("affiche l'icône d'une action quand elle est fournie", async () => {
    render(
      <ActionMenu
        items={actions([{ icon: <span data-testid="icone-voir" /> }])}
      />
    );
    await userEvent.click(declencheur());
    const item = screen.getByRole("menuitem", { name: "Voir" });
    expect(item.querySelector(".action-menu__icon")).toBeInTheDocument();
    expect(screen.getByTestId("icone-voir")).toBeInTheDocument();
    // L'action sans icône n'a pas de conteneur d'icône.
    expect(
      screen.getByRole("menuitem", { name: "Refuser" }).querySelector(".action-menu__icon")
    ).not.toBeInTheDocument();
  });

  /* LA TEINTE VA SUR LE CONTENEUR DE L'ICÔNE, PAS SUR L'ENTRÉE, et c'est tout ce qui distingue
     `iconTone` de `danger` : le libellé garde sa couleur de lecture, et le survol reste le fond
     commun du menu puisqu'il ne joue que sur « background ». Une teinte posée sur le bouton
     colorerait le texte, ce qu'on ne veut que pour une action vraiment destructrice. */
  it("teinte l'icône sans toucher à l'entrée, et seulement quand une teinte est demandée", async () => {
    render(
      <ActionMenu
        items={actions([
          { icon: <span />, iconTone: "success" },
          { icon: <span /> },
        ])}
      />
    );
    await userEvent.click(declencheur());

    const avecTeinte = screen.getByRole("menuitem", { name: "Voir" });
    expect(avecTeinte.querySelector(".action-menu__icon")).toHaveClass(
      "action-menu__icon--success"
    );
    expect(avecTeinte).not.toHaveClass("action-menu__item--danger");

    // Sans teinte, aucune classe modificatrice : la chaîne reste exactement celle de base.
    expect(
      screen.getByRole("menuitem", { name: "Refuser" }).querySelector(".action-menu__icon")
    ).toHaveAttribute("class", "action-menu__icon");
  });

  it("pose la classe destructive sur une action dangereuse", async () => {
    render(<ActionMenu items={actions([{}, { danger: true }])} />);
    await userEvent.click(declencheur());
    expect(screen.getByRole("menuitem", { name: "Refuser" })).toHaveClass(
      "action-menu__item--danger"
    );
    expect(screen.getByRole("menuitem", { name: "Voir" })).not.toHaveClass(
      "action-menu__item--danger"
    );
  });

  it("désactive une action indisponible", async () => {
    render(<ActionMenu items={actions([{}, { disabled: true }])} />);
    await userEvent.click(declencheur());
    expect(screen.getByRole("menuitem", { name: "Refuser" })).toBeDisabled();
  });

  it("insère un séparateur au-dessus de l'action demandée", async () => {
    render(<ActionMenu items={actions([{}, { separatorBefore: true }])} />);
    await userEvent.click(declencheur());
    const separateurs = screen.getAllByRole("separator");
    expect(separateurs).toHaveLength(1);
    expect(separateurs[0]).toHaveClass("action-menu__sep");
  });

  it("rend un menu vide quand aucune action n'est fournie", async () => {
    render(<ActionMenu items={[]} />);
    await userEvent.click(declencheur());
    expect(screen.getByRole("menu")).toBeEmptyDOMElement();
  });
});

describe("sélection d'une action", () => {
  it("déclenche l'action et referme le menu", async () => {
    const onSelect = vi.fn();
    render(<ActionMenu items={actions([{ onSelect }])} />);
    await userEvent.click(declencheur());
    await userEvent.click(screen.getByRole("menuitem", { name: "Voir" }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  // Une action qui ouvre une fenêtre doit pouvoir y porter le focus après coup, sans que le
  // menu le lui reprenne.
  it("rend le focus au déclencheur avant d'appeler l'action choisie", async () => {
    let focusAuChoix: Element | null = null;
    const onSelect = vi.fn(() => {
      focusAuChoix = document.activeElement;
    });
    render(<ActionMenu items={actions([{ onSelect }])} />);
    await userEvent.click(declencheur());
    await userEvent.click(entree("Voir"));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(focusAuChoix).toBe(declencheur());
    expect(declencheur()).toHaveFocus();
  });

  it("ne remonte pas le clic à la ligne cliquable qui contient le menu", async () => {
    const onLigne = vi.fn();
    const onSelect = vi.fn();
    render(
      <div onClick={onLigne}>
        <ActionMenu items={actions([{ onSelect }])} />
      </div>
    );
    await userEvent.click(declencheur());
    expect(onLigne).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("menuitem", { name: "Voir" }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onLigne).not.toHaveBeenCalled();
  });

  // Un clic tombé à côté du bouton, dans l'enveloppe du menu, ne doit pas ouvrir la ligne non plus.
  it("ne remonte pas à la ligne cliquable un clic tombé dans l'enveloppe du menu", async () => {
    const onLigne = vi.fn();
    const { container } = render(
      <div onClick={onLigne}>
        <ActionMenu items={actions()} />
      </div>
    );
    await userEvent.click(container.querySelector(".action-menu") as HTMLElement);
    expect(onLigne).not.toHaveBeenCalled();
    // À côté du bouton : le menu ne s'ouvre pas pour autant.
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("ne remonte pas le mousedown de la ligne cliquable", async () => {
    const onMouseDown = vi.fn();
    render(
      <div onMouseDown={onMouseDown}>
        <ActionMenu items={actions()} />
      </div>
    );
    await userEvent.click(declencheur());
    // Le clic a bien atteint le déclencheur (le menu est ouvert) : son mousedown n'est
    // pourtant pas remonté à la ligne.
    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(onMouseDown).not.toHaveBeenCalled();
  });

  it("ne déclenche rien au clic sur une action désactivée et laisse le menu ouvert", async () => {
    const onSelect = vi.fn();
    render(<ActionMenu items={actions([{}, { disabled: true, onSelect }])} />);
    await userEvent.click(declencheur());
    const item = screen.getByRole("menuitem", { name: "Refuser" });
    fireEvent.click(item);
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });

  it("referme le menu au second clic sur le déclencheur", async () => {
    render(<ActionMenu items={actions()} />);
    await userEvent.click(declencheur());
    await userEvent.click(declencheur());
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});

describe("clavier", () => {
  it("porte le focus sur la première entrée active à l'ouverture", async () => {
    render(<ActionMenu items={troisActions([{ disabled: true }])} />);
    await userEvent.click(declencheur());
    expect(entree("Refuser")).toHaveFocus();
  });

  // Le menu rouvert est d'abord rendu à son ancienne position, avant d'être replacé.
  it("porte de nouveau le focus dans le menu à sa réouverture", async () => {
    render(<ActionMenu items={actions()} />);
    await userEvent.click(declencheur());
    await userEvent.keyboard("{Escape}");
    await userEvent.keyboard("{Enter}");
    expect(entree("Voir")).toHaveFocus();
  });

  it("ouvre le menu à Flèche bas sur le déclencheur et y porte le focus", async () => {
    render(<ActionMenu items={actions()} />);
    declencheur().focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(entree("Voir")).toHaveFocus();
  });

  it("n'ouvre pas le menu aux autres touches sur le déclencheur", async () => {
    render(<ActionMenu items={actions()} />);
    declencheur().focus();
    await userEvent.keyboard("{ArrowUp}a");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(declencheur()).toHaveFocus();
  });

  it("passe d'une entrée active à l'autre aux flèches, en boucle, sans s'arrêter sur l'entrée désactivée", async () => {
    render(<ActionMenu items={troisActions([{}, { disabled: true }])} />);
    await userEvent.click(declencheur());
    expect(entree("Voir")).toHaveFocus();

    await userEvent.keyboard("{ArrowDown}");
    expect(entree("Supprimer")).toHaveFocus();
    // De la dernière, Flèche bas revient à la première.
    await userEvent.keyboard("{ArrowDown}");
    expect(entree("Voir")).toHaveFocus();
    // De la première, Flèche haut va à la dernière.
    await userEvent.keyboard("{ArrowUp}");
    expect(entree("Supprimer")).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}");
    expect(entree("Voir")).toHaveFocus();
  });

  it("va à la première et à la dernière entrée active avec Début et Fin", async () => {
    render(<ActionMenu items={troisActions([{ disabled: true }, {}, {}])} />);
    await userEvent.click(declencheur());
    await userEvent.keyboard("{End}");
    expect(entree("Supprimer")).toHaveFocus();
    await userEvent.keyboard("{Home}");
    expect(entree("Refuser")).toHaveFocus();
  });

  it("laisse les flèches sans effet quand toutes les entrées sont désactivées", async () => {
    render(<ActionMenu items={actions([{ disabled: true }, { disabled: true }])} />);
    declencheur().focus();
    await userEvent.keyboard("{Enter}");
    expect(screen.getByRole("menu")).toBeInTheDocument();
    // Aucune entrée où aller : le focus reste sur le déclencheur.
    expect(declencheur()).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{End}");
    expect(declencheur()).toHaveFocus();
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });

  it("ignore les autres touches quand le menu est ouvert", async () => {
    render(<ActionMenu items={actions()} />);
    await userEvent.click(declencheur());
    await userEvent.keyboard("a");
    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(entree("Voir")).toHaveFocus();
  });

  it("choisit l'entrée qui a le focus avec Entrée et rend le focus au déclencheur", async () => {
    const onSelect = vi.fn();
    render(<ActionMenu items={actions([{}, { onSelect }])} />);
    await userEvent.click(declencheur());
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(declencheur()).toHaveFocus();
  });

  // Le menu vit dans des lignes de tableau qui s'ouvrent à Entrée.
  it("ne remonte ni Entrée ni Espace au parent qui écoute le clavier", async () => {
    const onLigne = vi.fn();
    const onSelect = vi.fn();
    render(
      <div onKeyDown={onLigne}>
        <ActionMenu items={actions([{ onSelect }])} />
      </div>
    );
    declencheur().focus();
    await userEvent.keyboard("{Enter}");
    expect(entree("Voir")).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledTimes(1);
    await userEvent.keyboard(" ");
    expect(entree("Voir")).toHaveFocus();
    await userEvent.keyboard(" ");
    expect(onSelect).toHaveBeenCalledTimes(2);
    expect(onLigne).not.toHaveBeenCalled();
  });
});

describe("fermetures", () => {
  it("referme le menu au clic extérieur", async () => {
    render(<ActionMenu items={actions()} />);
    await userEvent.click(declencheur());
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("garde le menu ouvert au clic dans le menu", async () => {
    render(<ActionMenu items={actions()} />);
    await userEvent.click(declencheur());
    fireEvent.mouseDown(screen.getByRole("menu"));
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });

  it("garde le menu ouvert au mousedown sur le déclencheur", async () => {
    render(<ActionMenu items={actions()} />);
    await userEvent.click(declencheur());
    fireEvent.mouseDown(declencheur());
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });

  it("referme le menu à Échap et rend le focus au déclencheur", async () => {
    render(<ActionMenu items={actions()} />);
    await userEvent.click(declencheur());
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(declencheur()).toHaveFocus();
  });

  // La fenêtre qui contient le menu écoute Échap sur window (Modal) : seul le menu doit se
  // fermer.
  it("ne laisse pas remonter Échap à la fenêtre quand le menu est ouvert", async () => {
    const onFenetre = vi.fn();
    window.addEventListener("keydown", onFenetre);
    try {
      render(<ActionMenu items={actions()} />);
      await userEvent.click(declencheur());
      await userEvent.keyboard("{Escape}");
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
      expect(onFenetre).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener("keydown", onFenetre);
    }
  });

  it("laisse remonter Échap à la fenêtre quand le menu est fermé", async () => {
    const onFenetre = vi.fn();
    window.addEventListener("keydown", onFenetre);
    try {
      render(<ActionMenu items={actions()} />);
      declencheur().focus();
      await userEvent.keyboard("{Escape}");
      expect(onFenetre).toHaveBeenCalledTimes(1);
      expect(onFenetre.mock.calls[0][0]).toHaveProperty("key", "Escape");
    } finally {
      window.removeEventListener("keydown", onFenetre);
    }
  });

  it("referme le menu à Tab et laisse la tabulation repartir du déclencheur", async () => {
    render(
      <>
        <button type="button">Avant</button>
        <ActionMenu items={actions()} />
        <button type="button">Après</button>
      </>
    );
    await userEvent.click(declencheur());
    expect(entree("Voir")).toHaveFocus();
    await userEvent.tab();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Après" })).toHaveFocus();

    await userEvent.click(declencheur());
    await userEvent.tab({ shift: true });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Avant" })).toHaveFocus();
  });

  it("rend le focus au déclencheur à Tab, sans empêcher la tabulation", async () => {
    render(<ActionMenu items={actions()} />);
    await userEvent.click(declencheur());
    // fireEvent rend false quand le gestionnaire a empêché l'action par défaut.
    expect(fireEvent.keyDown(entree("Voir"), { key: "Tab" })).toBe(true);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(declencheur()).toHaveFocus();
  });

  // Le focus était dans le menu : il revient au déclencheur au lieu de tomber sur la page.
  it("referme le menu au redimensionnement de la fenêtre et rend le focus au déclencheur", async () => {
    render(<ActionMenu items={actions()} />);
    await userEvent.click(declencheur());
    await waitFor(() => expect(entree("Voir")).toHaveFocus());
    fireEvent(window, new Event("resize"));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(declencheur()).toHaveFocus();
  });

  // Le focus était ailleurs : il y reste, le menu ne le reprend pas.
  it("referme le menu dès qu'un conteneur scrolle, sans prendre un focus qu'il n'a pas", async () => {
    render(
      <>
        <ActionMenu items={actions()} />
        <button type="button">Ailleurs</button>
      </>
    );
    await userEvent.click(declencheur());
    screen.getByRole("button", { name: "Ailleurs" }).focus();
    fireEvent.scroll(window);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ailleurs" })).toHaveFocus();
  });

  it("retire les écouteurs globaux à la fermeture", async () => {
    const retraitDocument = vi.spyOn(document, "removeEventListener");
    const retraitFenetre = vi.spyOn(window, "removeEventListener");
    render(<ActionMenu items={actions()} />);
    await userEvent.click(declencheur());
    await userEvent.click(declencheur());
    expect(retraitDocument.mock.calls.some(([type]) => type === "mousedown")).toBe(true);
    expect(retraitFenetre.mock.calls.some(([type]) => type === "resize")).toBe(true);
    expect(retraitFenetre.mock.calls.some(([type]) => type === "scroll")).toBe(true);
  });
});

describe("positionnement", () => {
  it("ouvre vers le bas et aligne le menu sur le bord droit du déclencheur", async () => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
      rect({ left: 800, top: 100, right: 830, bottom: 130, width: 30, height: 30 })
    );
    render(<ActionMenu items={actions()} />);
    await userEvent.click(declencheur());
    // window.innerWidth vaut 1024 dans jsdom : 1024 - 830 = 194.
    expect(screen.getByRole("menu")).toHaveStyle({
      position: "fixed",
      right: "194px",
      top: "136px",
    });
  });

  it("ouvre vers le haut quand le bas de fenêtre est trop proche", async () => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
      rect({ left: 800, top: 740, right: 830, bottom: 760, width: 30, height: 20 })
    );
    render(<ActionMenu items={actions()} />);
    await userEvent.click(declencheur());
    // window.innerHeight vaut 768 dans jsdom : 768 - 740 + 6 = 34.
    const menu = screen.getByRole("menu");
    expect(menu).toHaveStyle({ bottom: "34px" });
    expect(menu.style.top).toBe("");
  });

  it("garde une marge minimale à droite quand le déclencheur dépasse la fenêtre", async () => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
      rect({ left: 1010, top: 100, right: 1200, bottom: 130, width: 190, height: 30 })
    );
    render(<ActionMenu items={actions()} />);
    await userEvent.click(declencheur());
    expect(screen.getByRole("menu")).toHaveStyle({ right: "8px" });
  });

  it("ouvre vers le bas quand il n'y a pas la place au-dessus", async () => {
    // Bas de fenêtre proche mais haut insuffisant : le menu descend quand même.
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
      rect({ left: 100, top: 40, right: 130, bottom: 760, width: 30, height: 720 })
    );
    render(<ActionMenu items={actions()} />);
    await userEvent.click(declencheur());
    expect(screen.getByRole("menu")).toHaveStyle({ top: "766px" });
  });
});
