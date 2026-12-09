import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { useContext } from "react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../../src/contexts/ToastContext";
import { ToastContext } from "../../src/contexts/toastContextDef";

/* Tests unitaires du fournisseur de toasts (src/contexts/ToastContext.tsx) : affichage,
   disparition automatique minutée, toasts identiques regroupés sous un compteur, toasts
   persistants, mise à jour et fermeture manuelle. */

function enveloppe({ children }: { children: ReactNode }) {
  return <ToastProvider>{children}</ToastProvider>;
}

function rendreContexte() {
  return renderHook(() => useContext(ToastContext), { wrapper: enveloppe });
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("push", () => {
  it("affiche le toast avec sa variante, son message et sa barre de progression", () => {
    const { result } = rendreContexte();
    let id = "";
    act(() => {
      id = result.current.push({ variant: "success", message: "Article enregistré." });
    });
    expect(id).not.toBe("");
    const toast = screen.getByRole("alert");
    expect(toast).toHaveTextContent("Article enregistré.");
    expect(toast).toHaveClass("alert--success");
    expect(toast.querySelector(".toast__progress")).not.toBeNull();
  });

  it("retire le toast tout seul après sa durée puis l'animation de sortie", () => {
    const { result } = rendreContexte();
    act(() => {
      result.current.push({ variant: "info", message: "Information." });
    });
    // Durée par défaut : 3,5 secondes, puis 200 ms d'animation de sortie.
    act(() => {
      vi.advanceTimersByTime(3500);
    });
    expect(screen.getByRole("alert")).toHaveClass("toast--leaving");
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("respecte une durée personnalisée", () => {
    const { result } = rendreContexte();
    act(() => {
      result.current.push({ variant: "info", message: "Bref.", duration: 1000 });
    });
    act(() => {
      vi.advanceTimersByTime(999);
    });
    expect(screen.getByRole("alert")).not.toHaveClass("toast--leaving");
    act(() => {
      vi.advanceTimersByTime(1 + 200);
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("empile plusieurs toasts simultanés", () => {
    const { result } = rendreContexte();
    act(() => {
      result.current.push({ variant: "success", message: "Premier." });
      result.current.push({ variant: "error", message: "Second." });
    });
    expect(screen.getAllByRole("alert")).toHaveLength(2);
  });

  it("affiche la variante caution avec son icône propre", () => {
    /* « caution » est la variante jaune, pour ce qui ne doit pas être manqué.
       Sans son cas dans l'aiguillage d'icônes, le toast s'afficherait sans
       pictogramme : l'avertissement perdrait ce qui le rend visible. */
    const { result } = rendreContexte();
    act(() => {
      result.current.push({ variant: "caution", message: "Dernier mois avant l'échéance." });
    });
    const toast = screen.getByRole("alert");
    expect(toast).toHaveClass("alert--caution");
    expect(toast.querySelector(".alert__icon svg")).not.toBeNull();
  });

  it("affiche la variante info avec son « i » cerclé", () => {
    // Les toasts prennent l'icône des messages (AlertIcon) : sans celle d'« info », la place
    // réservée resterait vide, le texte en retrait.
    const { result } = rendreContexte();
    act(() => {
      result.current.push({ variant: "info", message: "Email non envoyé." });
    });
    const toast = screen.getByRole("alert");
    expect(toast).toHaveClass("alert--info");
    expect(toast.querySelector(".alert__icon svg circle")).not.toBeNull();
  });
});

/* Un même toast (même variante, même message) poussé en rafale ne s'empile pas : un seul toast
   affiché, un compteur x2, x3…, et sa disparition repart de zéro à chaque occurrence. */
describe("toasts identiques", () => {
  function compteur() {
    return screen.getByRole("alert").querySelector(".toast__count");
  }

  it("ne s'empile pas : un seul toast, compteur x2 puis x3, même identifiant", () => {
    const { result } = rendreContexte();
    const ids: string[] = [];
    act(() => {
      ids.push(result.current.push({ variant: "error", message: "Échec de l'envoi." }));
    });
    // Un toast unique n'affiche aucun compteur.
    expect(compteur()).toBeNull();
    act(() => {
      ids.push(result.current.push({ variant: "error", message: "Échec de l'envoi." }));
    });
    expect(compteur()).toHaveTextContent("x2");
    act(() => {
      ids.push(result.current.push({ variant: "error", message: "Échec de l'envoi." }));
    });
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(compteur()).toHaveTextContent("x3");
    expect(new Set(ids).size).toBe(1);
  });

  it("une autre variante ou un autre message reste un toast à part", () => {
    const { result } = rendreContexte();
    act(() => {
      result.current.push({ variant: "error", message: "Échec." });
      result.current.push({ variant: "warning", message: "Échec." });
      result.current.push({ variant: "error", message: "Autre échec." });
    });
    expect(screen.getAllByRole("alert")).toHaveLength(3);
    expect(document.querySelector(".toast__count")).toBeNull();
  });

  // Le compteur ne monte que sur le toast poussé à nouveau : son voisin ne bouge pas.
  it("ne compte que le toast poussé à nouveau, pas celui affiché à côté", () => {
    const { result } = rendreContexte();
    act(() => {
      result.current.push({ variant: "error", message: "Échec de l'envoi." });
      result.current.push({ variant: "info", message: "Copié." });
    });
    act(() => {
      result.current.push({ variant: "error", message: "Échec de l'envoi." });
    });

    const toasts = screen.getAllByRole("alert");
    expect(toasts).toHaveLength(2);
    expect(toasts[0].querySelector(".toast__count")).toHaveTextContent("x2");
    expect(toasts[1].querySelector(".toast__count")).toBeNull();
  });

  // Retirer un toast n'oublie que lui : son voisin, poussé à nouveau, continue de compter.
  it("fermer un toast laisse son voisin regrouper ses occurrences", () => {
    const { result } = rendreContexte();
    let premier = "";
    act(() => {
      premier = result.current.push({ variant: "error", message: "Échec de l'envoi." });
      result.current.push({ variant: "info", message: "Copié." });
    });
    act(() => {
      result.current.dismiss(premier);
      vi.advanceTimersByTime(200);
    });
    act(() => {
      result.current.push({ variant: "info", message: "Copié." });
    });

    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(compteur()).toHaveTextContent("x2");
  });

  it("chaque nouvelle occurrence relance la disparition", () => {
    const { result } = rendreContexte();
    const pousser = () => result.current.push({ variant: "info", message: "Copié." });
    act(() => {
      pousser();
    });
    act(() => {
      vi.advanceTimersByTime(3000);
      pousser();
    });
    // 6 s après le premier envoi, mais 3 s seulement après le dernier : toujours là.
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByRole("alert")).not.toHaveClass("toast--leaving");
    act(() => {
      vi.advanceTimersByTime(500 + 200);
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("le compte à rebours repart de zéro à chaque occurrence", () => {
    const { result } = rendreContexte();
    act(() => {
      result.current.push({ variant: "success", message: "Enregistré." });
    });
    const avant = screen.getByRole("alert").querySelector(".toast__progress");
    act(() => {
      result.current.push({ variant: "success", message: "Enregistré." });
    });
    const apres = screen.getByRole("alert").querySelector(".toast__progress");
    // Une NOUVELLE barre : son animation recommence au début.
    expect(apres).not.toBeNull();
    expect(apres).not.toBe(avant);
  });

  it("une fois sorti, le même toast repart sans compteur", () => {
    const { result } = rendreContexte();
    act(() => {
      result.current.push({ variant: "info", message: "Information." });
      result.current.push({ variant: "info", message: "Information." });
    });
    act(() => {
      vi.advanceTimersByTime(3500);
    });
    // Pendant son animation de sortie, il ne revient pas : le nouveau est un toast neuf.
    act(() => {
      result.current.push({ variant: "info", message: "Information." });
    });
    expect(screen.getAllByRole("alert")).toHaveLength(2);
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(document.querySelector(".toast__count")).toBeNull();
  });

  it("fermé à la croix, il repart lui aussi sans compteur", () => {
    const { result } = rendreContexte();
    act(() => {
      result.current.push({ variant: "warning", message: "Attention." });
      result.current.push({ variant: "warning", message: "Attention." });
    });
    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
    act(() => {
      vi.advanceTimersByTime(200);
      result.current.push({ variant: "warning", message: "Attention." });
    });
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(compteur()).toBeNull();
    // Le minuteur du toast fermé ne retire pas son successeur avant l'heure.
    act(() => {
      vi.advanceTimersByTime(3400);
    });
    expect(screen.getByRole("alert")).not.toHaveClass("toast--leaving");
  });

  it("deux persistants identiques restent deux toasts : chacun suit son propre travail", () => {
    const { result } = rendreContexte();
    let premier = "";
    let second = "";
    act(() => {
      premier = result.current.push({ variant: "progress", message: "Envoi…", sticky: true });
      second = result.current.push({ variant: "progress", message: "Envoi…", sticky: true });
    });
    expect(premier).not.toBe(second);
    expect(screen.getAllByRole("alert")).toHaveLength(2);
  });

  it("un persistant ne se fond jamais dans un toast minuté identique, qui l'emporterait", () => {
    const { result } = rendreContexte();
    let minute = "";
    let persistant = "";
    act(() => {
      minute = result.current.push({ variant: "progress", message: "Envoi…" });
      persistant = result.current.push({ variant: "progress", message: "Envoi…", sticky: true });
    });
    expect(persistant).not.toBe(minute);
    // Le minuté s'en va à son terme ; le persistant reste, son travail n'est pas fini.
    act(() => {
      vi.advanceTimersByTime(3500 + 200);
    });
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(screen.getByRole("alert").querySelector(".toast__progress")).toBeNull();
  });

  it("un toast dont le message a changé ne regroupe plus son ancien texte", () => {
    const { result } = rendreContexte();
    let id = "";
    act(() => {
      id = result.current.push({ variant: "info", message: "Étape 1." });
    });
    act(() => {
      result.current.update(id, "Étape 2.");
      result.current.push({ variant: "info", message: "Étape 1." });
    });
    const messages = screen
      .getAllByRole("alert")
      .map((toast) => toast.querySelector(".alert__message")?.textContent);
    expect(messages).toEqual(["Étape 2.", "Étape 1."]);
  });
});

describe("toasts persistants", () => {
  it("un toast sticky reste affiché sans barre de progression", () => {
    const { result } = rendreContexte();
    act(() => {
      result.current.push({ variant: "progress", message: "Travail en cours…", sticky: true });
    });
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    const toast = screen.getByRole("alert");
    expect(toast).toHaveTextContent("Travail en cours…");
    // Pas de compte à rebours : pas de barre de progression.
    expect(toast.querySelector(".toast__progress")).toBeNull();
  });

  it("update fait vivre le message d'un toast affiché", () => {
    const { result } = rendreContexte();
    let id = "";
    act(() => {
      id = result.current.push({ variant: "progress", message: "Étape 1…", sticky: true });
    });
    act(() => {
      result.current.update(id, "Étape 2…");
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Étape 2…");
  });

  it("update ne touche QUE le toast visé quand plusieurs sont affichés", () => {
    /* Les travaux longs (imports, envois groupés) empilent plusieurs toasts
       persistants : une mise à jour qui écraserait le message des autres ferait perdre la
       progression des travaux voisins. */
    const { result } = rendreContexte();
    let premier = "";
    act(() => {
      premier = result.current.push({ variant: "progress", message: "Envoi 1…", sticky: true });
      result.current.push({ variant: "progress", message: "Envoi 2…", sticky: true });
    });

    act(() => {
      result.current.update(premier, "Envoi 1 terminé.");
    });

    // Le texte est lu sur le message seul : le contenu du toast porte aussi la croix.
    const messages = screen
      .getAllByRole("alert")
      .map((toast) => toast.querySelector(".alert__message")?.textContent);
    expect(messages).toEqual(["Envoi 1 terminé.", "Envoi 2…"]);
  });

  it("dismiss retire un toast persistant après l'animation de sortie", () => {
    const { result } = rendreContexte();
    let id = "";
    act(() => {
      id = result.current.push({ variant: "progress", message: "En cours…", sticky: true });
    });
    act(() => {
      result.current.dismiss(id);
    });
    expect(screen.getByRole("alert")).toHaveClass("toast--leaving");
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("fermeture manuelle", () => {
  it("la croix retire le toast avant son terme", () => {
    const { result } = rendreContexte();
    act(() => {
      result.current.push({ variant: "warning", message: "À fermer." });
    });
    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

/* ⚠ AUCUN MINUTEUR NE SURVIT AU FOURNISSEUR. Un toast encore affiché au démontage (fin de
   session, fin d'un test) appellerait setToasts après coup : une erreur non gérée, « window is
   not defined », l'environnement de test étant déjà détruit. */
describe("démontage du fournisseur", () => {
  it("annule la disparition d'un toast encore affiché", () => {
    const { result, unmount } = rendreContexte();
    act(() => {
      result.current.push({ variant: "info", message: "Encore là." });
    });
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("annule aussi l'animation de sortie en cours", () => {
    const { result, unmount } = rendreContexte();
    act(() => {
      result.current.dismiss(result.current.push({ variant: "info", message: "Sur le départ." }));
    });
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("rendu du fournisseur", () => {
  it("rend les enfants et monte le conteneur de toasts dans le body", () => {
    render(
      <ToastProvider>
        <span>contenu applicatif</span>
      </ToastProvider>
    );
    expect(screen.getByText("contenu applicatif")).toBeInTheDocument();
    expect(document.body.querySelector(".toast-container")).not.toBeNull();
  });
});
