import { createElement, useContext } from "react";
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  FilArianeContext,
  type FilArianeContextValue,
} from "../../src/contexts/filArianeContextDef";

/* Tests unitaires de la définition du contexte de la frise (src/contexts/filArianeContextDef.ts) :
   hors du fournisseur (un écran rendu seul), la valeur par défaut doit être inerte et ne rien
   casser. */

describe("valeur par défaut du FilArianeContext", () => {
  it("porte une frise vide : pas de frise, rien à suivre", () => {
    const { result } = renderHook(() => useContext(FilArianeContext));

    expect(result.current.fil).toEqual([]);
  });

  it("offre des gestes neutres, qui ne jettent pas", () => {
    const { result } = renderHook(() => useContext(FilArianeContext));
    const etape = { cle: "k", idx: null, url: "/articles", titre: null, defilement: 0 };

    expect(result.current.aller(etape)).toBeUndefined();
    expect(result.current.retour()).toBeUndefined();
    expect(result.current.nommer("/articles", "Articles", false)).toBeUndefined();
    expect(result.current.garder(null)).toBeUndefined();
    // Une garde posée hors du fournisseur n'est jamais appelée : il n'y a pas de sortie à garder.
    const garde = vi.fn();
    result.current.garder(garde);
    result.current.aller(etape);
    expect(garde).not.toHaveBeenCalled();
  });

  it("une valeur de fournisseur remplace la valeur par défaut", () => {
    const valeur: FilArianeContextValue = {
      fil: [{ cle: "k", idx: 0, url: "/articles", titre: "Articles", defilement: 0 }],
      aller: vi.fn(),
      retour: vi.fn(),
      nommer: vi.fn(),
      garder: vi.fn(),
    };
    const { result } = renderHook(() => useContext(FilArianeContext), {
      wrapper: ({ children }) => createElement(FilArianeContext.Provider, { value: valeur }, children),
    });

    expect(result.current.fil).toHaveLength(1);
    result.current.retour();
    expect(valeur.retour).toHaveBeenCalledTimes(1);
  });
});
