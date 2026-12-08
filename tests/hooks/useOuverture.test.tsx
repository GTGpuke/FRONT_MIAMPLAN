// Tests unitaires du hook useOuverture (src/hooks/useOuverture.ts) : l'état d'une fenêtre se remet
// à chaque OUVERTURE, jamais à la fermeture, où ses champs se videraient pendant qu'elle s'efface.
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useOuverture } from "../../src/hooks/useOuverture";

describe("useOuverture", () => {
  it("n'initialise rien tant que la fenêtre n'a pas été ouverte", () => {
    const initialiser = vi.fn();
    renderHook(({ cle }) => useOuverture(cle, initialiser), { initialProps: { cle: false } });

    expect(initialiser).not.toHaveBeenCalled();
  });

  it("initialise une fois à chaque ouverture, et jamais à la fermeture", () => {
    const initialiser = vi.fn();
    const { rerender } = renderHook(({ cle }) => useOuverture(cle, initialiser), {
      initialProps: { cle: false },
    });

    rerender({ cle: true });
    expect(initialiser).toHaveBeenCalledTimes(1);

    // Un nouveau rendu de la fenêtre ouverte ne la remet pas à zéro : la saisie en cours resterait.
    rerender({ cle: true });
    expect(initialiser).toHaveBeenCalledTimes(1);

    rerender({ cle: false });
    expect(initialiser).toHaveBeenCalledTimes(1);

    rerender({ cle: true });
    expect(initialiser).toHaveBeenCalledTimes(2);
  });

  it("donne la fiche visée, et repart de la nouvelle quand elle change", () => {
    const initialiser = vi.fn();
    const camille = { id: "a", name: "Camille Rousseau" };
    const dominique = { id: "b", name: "Dominique Martin" };
    const { rerender } = renderHook(
      ({ cle }: { cle: { id: string; name: string } | null }) => useOuverture(cle, initialiser),
      { initialProps: { cle: null as { id: string; name: string } | null } }
    );

    rerender({ cle: camille });
    expect(initialiser).toHaveBeenLastCalledWith(camille);

    rerender({ cle: null });
    rerender({ cle: dominique });
    expect(initialiser).toHaveBeenLastCalledWith(dominique);
    expect(initialiser).toHaveBeenCalledTimes(2);
  });
});
