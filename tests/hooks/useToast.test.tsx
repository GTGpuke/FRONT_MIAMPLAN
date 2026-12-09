// Tests unitaires du hook useToast (src/hooks/useToast.ts) : accès au contexte de
// notifications, avec et sans ToastProvider.
import { act, renderHook, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { ToastProvider } from "../../src/contexts/ToastContext";
import { useToast } from "../../src/hooks/useToast";

describe("useToast", () => {
  it("retourne la valeur par défaut inerte hors de tout ToastProvider", () => {
    const { result } = renderHook(() => useToast());
    // La valeur par défaut est neutre : push retourne une chaîne vide, rien ne casse.
    expect(result.current.push({ variant: "success", message: "ignoré" })).toBe("");
    expect(() => result.current.update("id", "texte")).not.toThrow();
    expect(() => result.current.dismiss("id")).not.toThrow();
  });

  it("retourne les fonctions vivantes du ToastProvider : push affiche un toast", async () => {
    const enveloppe = ({ children }: { children: ReactNode }) => (
      <ToastProvider>{children}</ToastProvider>
    );
    const { result } = renderHook(() => useToast(), { wrapper: enveloppe });

    let id = "";
    act(() => {
      id = result.current.push({ variant: "success", message: "Article enregistré." });
    });

    expect(id).not.toBe("");
    expect(screen.getByRole("alert")).toHaveTextContent("Article enregistré.");
  });
});
