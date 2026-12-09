// Tests unitaires de la modale du design system (src/components/modal/Modal.tsx).
import { useState } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Modal } from "../../../src/components/modal/Modal";

/* Branche non couverte, inatteignable : le « si le jeton figure dans la pile » du nettoyage
   (« if (position !== -1) »). Le jeton y est poussé par le MÊME effet, juste avant que ce
   nettoyage ne soit rendu : il s'y trouve donc toujours quand le nettoyage court. */

// L'inertie de l'arrière-plan cible #root : il n'existe pas dans le DOM de test par défaut.
let racine: HTMLDivElement;

beforeEach(() => {
  racine = document.createElement("div");
  racine.id = "root";
  document.body.appendChild(racine);
});

afterEach(() => {
  racine.remove();
  document.body.style.overflow = "";
});

function conteneur() {
  return screen.getByRole("dialog");
}

describe("affichage et fermeture", () => {
  it("ne rend rien quand elle est fermée", () => {
    render(
      <Modal isOpen={false} onClose={vi.fn()}>
        contenu
      </Modal>,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("s'affiche immédiatement quand elle est montée déjà ouverte", () => {
    render(
      <Modal isOpen onClose={vi.fn()}>
        contenu
      </Modal>,
    );
    expect(conteneur()).toBeInTheDocument();
    expect(screen.getByText("contenu")).toBeInTheDocument();
  });

  it("se porte sur le corps du document, hors de l'arbre applicatif", () => {
    const { container } = render(
      <Modal isOpen onClose={vi.fn()}>
        contenu
      </Modal>,
    );
    expect(container).toBeEmptyDOMElement();
    expect(document.body.querySelector(".modal-backdrop")).toBeInTheDocument();
  });

  it("s'annonce comme un dialogue modal focalisable par programme uniquement", () => {
    render(
      <Modal isOpen onClose={vi.fn()}>
        contenu
      </Modal>,
    );
    expect(conteneur()).toHaveAttribute("aria-modal", "true");
    expect(conteneur()).toHaveAttribute("tabindex", "-1");
  });

  it("s'ouvre après coup quand isOpen passe à vrai", async () => {
    const { rerender } = render(
      <Modal isOpen={false} onClose={vi.fn()}>
        contenu
      </Modal>,
    );
    rerender(
      <Modal isOpen onClose={vi.fn()}>
        contenu
      </Modal>,
    );
    await waitFor(() => expect(screen.getByRole("dialog")).toBeInTheDocument());
  });

  it("joue l'animation de sortie avant de disparaître", async () => {
    const { rerender } = render(
      <Modal isOpen onClose={vi.fn()}>
        contenu
      </Modal>,
    );
    rerender(
      <Modal isOpen={false} onClose={vi.fn()}>
        contenu
      </Modal>,
    );
    await waitFor(() =>
      expect(document.body.querySelector(".modal-backdrop--leaving")).toBeInTheDocument(),
    );
    expect(document.body.querySelector(".modal-container--leaving")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("ferme par le bouton de fermeture", async () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen onClose={onClose}>
        contenu
      </Modal>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Fermer la fenêtre" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("titre, pied et habillage", () => {
  it("relie le dialogue à son titre quand il en a un", () => {
    render(
      <Modal isOpen onClose={vi.fn()} title="Supprimer l'article">
        contenu
      </Modal>,
    );
    const titre = screen.getByRole("heading", { name: "Supprimer l'article" });
    expect(titre).toHaveClass("modal-title");
    expect(conteneur()).toHaveAttribute("aria-labelledby", titre.id);
  });

  it("n'annonce aucun titre quand il n'y en a pas", () => {
    render(
      <Modal isOpen onClose={vi.fn()}>
        contenu
      </Modal>,
    );
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    expect(conteneur()).not.toHaveAttribute("aria-labelledby");
  });

  it("donne un identifiant de titre distinct à deux modales superposées", () => {
    render(
      <>
        <Modal isOpen onClose={vi.fn()} title="Première">
          a
        </Modal>
        <Modal isOpen onClose={vi.fn()} title="Seconde">
          b
        </Modal>
      </>,
    );
    const premiere = screen.getByRole("heading", { name: "Première" });
    const seconde = screen.getByRole("heading", { name: "Seconde" });
    expect(premiere.id).not.toBe(seconde.id);
  });

  it("affiche le pied fourni dans la zone d'actions", () => {
    render(
      <Modal isOpen onClose={vi.fn()} footer={<button type="button">Valider</button>}>
        contenu
      </Modal>,
    );
    const actions = document.body.querySelector(".modal-actions");
    expect(actions).toBeInTheDocument();
    expect(actions).toContainElement(screen.getByRole("button", { name: "Valider" }));
  });

  it("n'affiche aucune zone d'actions sans pied", () => {
    render(
      <Modal isOpen onClose={vi.fn()}>
        contenu
      </Modal>,
    );
    expect(document.body.querySelector(".modal-actions")).not.toBeInTheDocument();
  });

  it("applique la taille moyenne et la taille large", () => {
    const { rerender } = render(
      <Modal isOpen onClose={vi.fn()} size="md">
        contenu
      </Modal>,
    );
    expect(conteneur()).toHaveClass("modal-container--medium");
    rerender(
      <Modal isOpen onClose={vi.fn()} size="lg">
        contenu
      </Modal>,
    );
    expect(conteneur()).toHaveClass("modal-container--wide");
  });

  it("n'ajoute aucun modificateur de taille en petit format ou sans taille", () => {
    const { rerender } = render(
      <Modal isOpen onClose={vi.fn()} size="sm">
        contenu
      </Modal>,
    );
    expect(conteneur().className).toBe("modal-container");
    rerender(
      <Modal isOpen onClose={vi.fn()}>
        contenu
      </Modal>,
    );
    expect(conteneur().className).toBe("modal-container");
  });

  it("ajoute la classe additionnelle fournie", () => {
    render(
      <Modal isOpen onClose={vi.fn()} className="modale-preuve">
        contenu
      </Modal>,
    );
    expect(conteneur()).toHaveClass("modal-container", "modale-preuve");
  });
});

describe("clic sur le fond", () => {
  it("ferme au clic sur le voile par défaut", async () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen onClose={onClose}>
        contenu
      </Modal>,
    );
    await userEvent.click(document.body.querySelector(".modal-backdrop") as HTMLElement);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("ne ferme pas au clic dans la fenêtre", async () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen onClose={onClose}>
        contenu
      </Modal>,
    );
    await userEvent.click(screen.getByText("contenu"));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("ignore le clic sur le voile quand la fermeture au fond est refusée", async () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen onClose={onClose} closeOnBackdropClick={false}>
        contenu
      </Modal>,
    );
    // La fenêtre est bien ouverte avant le geste, sinon le clic ne prouverait rien.
    expect(conteneur()).toBeInTheDocument();
    await userEvent.click(document.body.querySelector(".modal-backdrop") as HTMLElement);
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("fermeture au clavier", () => {
  it("ferme sur Échap par défaut", async () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen onClose={onClose}>
        contenu
      </Modal>,
    );
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("ignore les autres touches", async () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen onClose={onClose}>
        contenu
      </Modal>,
    );
    // La fenêtre est bien ouverte avant les frappes, sinon leur silence ne prouverait rien.
    expect(conteneur()).toBeInTheDocument();
    await userEvent.keyboard("{Enter}a");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("suit le refus du clic sur le fond quand la fermeture clavier n'est pas précisée", async () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen onClose={onClose} closeOnBackdropClick={false}>
        contenu
      </Modal>,
    );
    // La fenêtre est bien ouverte avant Échap, sinon son silence ne prouverait rien.
    expect(conteneur()).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("autorise Échap même quand le clic sur le fond est refusé, sur demande explicite", async () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen onClose={onClose} closeOnBackdropClick={false} closeOnEscape>
        contenu
      </Modal>,
    );
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("refuse Échap sur demande explicite, même avec le clic sur le fond autorisé", async () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen onClose={onClose} closeOnEscape={false}>
        contenu
      </Modal>,
    );
    // La fenêtre est bien ouverte avant Échap, sinon son silence ne prouverait rien.
    expect(conteneur()).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("ne ferme que la modale du dessus quand deux sont empilées", async () => {
    const fermerDessous = vi.fn();
    const fermerDessus = vi.fn();
    render(
      <>
        <Modal isOpen onClose={fermerDessous} title="Dessous">
          a
        </Modal>
        <Modal isOpen onClose={fermerDessus} title="Dessus">
          b
        </Modal>
      </>,
    );
    await userEvent.keyboard("{Escape}");
    expect(fermerDessus).toHaveBeenCalledTimes(1);
    expect(fermerDessous).not.toHaveBeenCalled();
  });

  it("rend Échap à la modale du dessous quand celle du dessus se retire", async () => {
    const fermerDessous = vi.fn();
    function Empilees() {
      const [dessus, setDessus] = useState(true);
      return (
        <>
          <Modal isOpen onClose={fermerDessous} title="Dessous">
            <button type="button" onClick={() => setDessus(false)}>
              Retirer
            </button>
          </Modal>
          <Modal isOpen={dessus} onClose={vi.fn()} title="Dessus">
            b
          </Modal>
        </>
      );
    }
    render(<Empilees />);
    await userEvent.click(screen.getByRole("button", { name: "Retirer" }));
    await waitFor(() =>
      expect(screen.queryByRole("heading", { name: "Dessus" })).not.toBeInTheDocument(),
    );
    await userEvent.keyboard("{Escape}");
    expect(fermerDessous).toHaveBeenCalledTimes(1);
  });
});

describe("verrouillage de l'arrière-plan", () => {
  it("verrouille le défilement et rend l'arrière-plan inerte pendant l'ouverture", () => {
    render(
      <Modal isOpen onClose={vi.fn()}>
        contenu
      </Modal>,
    );
    expect(document.body.style.overflow).toBe("hidden");
    expect(racine).toHaveAttribute("inert");
  });

  it("libère le défilement et l'arrière-plan à la fermeture", async () => {
    const { rerender } = render(
      <Modal isOpen onClose={vi.fn()}>
        contenu
      </Modal>,
    );
    rerender(
      <Modal isOpen={false} onClose={vi.fn()}>
        contenu
      </Modal>,
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    /* Le déverrouillage vit dans le NETTOYAGE de l'effet, après les minuteries de sortie : il
       n'est pas garanti dans le même tour que la disparition de la fenêtre. Des assertions
       synchrones rougissaient au hasard, sous charge de la suite. */
    await waitFor(() => {
      expect(document.body.style.overflow).toBe("");
      expect(racine).not.toHaveAttribute("inert");
    });
  });

  it("garde le verrou tant qu'une modale de la pile reste ouverte", async () => {
    function Empilees() {
      const [dessus, setDessus] = useState(true);
      return (
        <>
          <Modal isOpen onClose={vi.fn()} title="Dessous">
            <button type="button" onClick={() => setDessus(false)}>
              Retirer
            </button>
          </Modal>
          <Modal isOpen={dessus} onClose={vi.fn()} title="Dessus">
            b
          </Modal>
        </>
      );
    }
    render(<Empilees />);
    await userEvent.click(screen.getByRole("button", { name: "Retirer" }));
    await waitFor(() =>
      expect(screen.queryByRole("heading", { name: "Dessus" })).not.toBeInTheDocument(),
    );
    // Les nettoyages d'effets en attente passent d'abord : sans quoi le verrou serait lu avant eux.
    await act(async () => {});
    expect(document.body.style.overflow).toBe("hidden");
    expect(racine).toHaveAttribute("inert");
  });
});

describe("gestion du focus", () => {
  it("place le focus dans la fenêtre à l'ouverture", () => {
    render(
      <Modal isOpen onClose={vi.fn()}>
        contenu
      </Modal>,
    );
    expect(conteneur()).toHaveFocus();
  });

  it("laisse son focus à un contenu qui le réclame", () => {
    render(
      <Modal isOpen onClose={vi.fn()}>
        {/* Champ qui réclame le focus, comme la confirmation d'une suppression. */}
        <input aria-label="Confirmation" autoFocus />
      </Modal>,
    );
    expect(screen.getByLabelText("Confirmation")).toHaveFocus();
  });

  it("rend le focus à l'élément déclencheur à la fermeture", async () => {
    function Declencheur() {
      const [ouvert, setOuvert] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOuvert(true)}>
            Ouvrir
          </button>
          <Modal isOpen={ouvert} onClose={() => setOuvert(false)}>
            contenu
          </Modal>
        </>
      );
    }
    render(<Declencheur />);
    const declencheur = screen.getByRole("button", { name: "Ouvrir" });
    await userEvent.click(declencheur);
    await waitFor(() => expect(screen.getByRole("dialog")).toHaveFocus());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    /* La restitution du focus vit dans le NETTOYAGE de l'effet, après les minuteries de sortie :
       elle n'est donc pas garantie dans le même tour que la disparition de la fenêtre. Une
       assertion synchrone passait à vide et rougissait au hasard, sous charge de la suite. */
    await waitFor(() => expect(declencheur).toHaveFocus());
  });

  /* Le focus peut être porté par autre chose qu'un élément HTML : une icône SVG rendue
     focalisable, par exemple. La fenêtre s'ouvre quand même, prend le focus, et n'a simplement
     rien à quoi le rendre en se refermant. */
  it("s'ouvre aussi quand le focus d'origine n'est pas un élément HTML", async () => {
    function Declencheur() {
      const [ouvert, setOuvert] = useState(false);
      return (
        <>
          <svg tabIndex={0} role="img" aria-label="Aide" onClick={() => setOuvert(true)} />
          <Modal isOpen={ouvert} onClose={() => setOuvert(false)}>
            contenu
          </Modal>
        </>
      );
    }
    render(<Declencheur />);
    const icone = screen.getByRole("img", { name: "Aide" });
    icone.focus();
    expect(icone).toHaveFocus();

    await userEvent.click(icone);
    await waitFor(() => expect(screen.getByRole("dialog")).toHaveFocus());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    // Le nettoyage qui rendrait le focus passe d'abord : sans quoi l'assertion passerait à vide.
    await act(async () => {});

    // Rien n'a été retenu à l'ouverture : le focus n'est rendu à personne.
    expect(icone).not.toHaveFocus();
  });
});
