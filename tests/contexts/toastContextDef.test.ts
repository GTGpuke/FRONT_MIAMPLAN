// Tests unitaires de la définition du contexte de toasts (src/contexts/toastContextDef.ts) :
// la valeur par défaut doit être inerte pour ne rien casser hors provider.
import { createElement } from "react";
import { renderHook } from "@testing-library/react";
import { useContext } from "react";
import { describe, expect, it } from "vitest";
import { ToastContext } from "../../src/contexts/toastContextDef";

describe("valeur par défaut du ToastContext", () => {
  it("push retourne une chaîne vide et ne jette pas", () => {
    const { result } = renderHook(() => useContext(ToastContext));
    expect(result.current.push({ variant: "success", message: "ignoré" })).toBe("");
  });

  it("update et dismiss sont des fonctions neutres", () => {
    const { result } = renderHook(() => useContext(ToastContext));
    expect(() => result.current.update("id", "texte")).not.toThrow();
    expect(() => result.current.dismiss("id")).not.toThrow();
    expect(result.current.update("id", "texte")).toBeUndefined();
    expect(result.current.dismiss("id")).toBeUndefined();
  });

  it("une valeur de provider remplace la valeur par défaut", () => {
    const valeur = { push: () => "id-fourni", update: () => {}, dismiss: () => {} };
    const { result } = renderHook(() => useContext(ToastContext), {
      wrapper: ({ children }) => createElement(ToastContext.Provider, { value: valeur }, children),
    });
    expect(result.current.push({ variant: "error", message: "x" })).toBe("id-fourni");
  });
});
