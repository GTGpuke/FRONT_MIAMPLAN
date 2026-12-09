// Tests unitaires de l'écran de service indisponible (src/components/system/ServerError.tsx).
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ServerError from "../../../src/components/system/ServerError";

describe("ServerError", () => {
  it("affiche le titre, le message d'excuse et l'icône de connexion coupée", () => {
    const { container } = render(<ServerError onRetry={vi.fn()} onLogout={vi.fn()} />);
    expect(screen.getByRole("heading", { level: 1, name: "Service indisponible" })).toBeInTheDocument();
    expect(screen.getByText(/Impossible de joindre le serveur\./)).toHaveClass("server-error__message");
    expect(screen.getByText(/Vérifie ta connexion et réessaie\.$/)).toBeInTheDocument();
    expect(container.querySelector(".server-error__icon svg")).toBeInTheDocument();
  });

  it("déclenche onRetry au clic sur Réessayer", async () => {
    const onRetry = vi.fn();
    const onLogout = vi.fn();
    render(<ServerError onRetry={onRetry} onLogout={onLogout} />);
    await userEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onLogout).not.toHaveBeenCalled();
  });

  it("déclenche onLogout au clic sur Se déconnecter", async () => {
    const onRetry = vi.fn();
    const onLogout = vi.fn();
    render(<ServerError onRetry={onRetry} onLogout={onLogout} />);
    await userEvent.click(screen.getByRole("button", { name: "Se déconnecter" }));
    expect(onLogout).toHaveBeenCalledTimes(1);
    expect(onRetry).not.toHaveBeenCalled();
  });

  /* « Réessayer » a sa couleur propre, le vert d'eau, par la variante
     du design system et non par un bouton repeint. */
  it("présente « Réessayer » dans la variante vert d'eau du design system", () => {
    render(<ServerError onRetry={vi.fn()} onLogout={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Réessayer" })).toHaveClass("btn", "btn--accent");
  });

  it("expose deux boutons de type button", () => {
    render(<ServerError onRetry={vi.fn()} onLogout={vi.fn()} />);
    const boutons = screen.getAllByRole("button");
    expect(boutons).toHaveLength(2);
    for (const bouton of boutons) expect(bouton).toHaveAttribute("type", "button");
  });
});
