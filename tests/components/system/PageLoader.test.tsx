// Tests unitaires du chargement d'une vue (src/components/system/PageLoader.tsx).
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PageLoader from "../../../src/components/system/PageLoader";

describe("PageLoader", () => {
  it("affiche le message de chargement dans le conteneur en ligne", () => {
    const { container } = render(<PageLoader />);
    expect(container.querySelector(".loading-inline")).toBeInTheDocument();
    expect(screen.getByText(/Chargement/)).toHaveClass("loading-subtitle");
  });

  it("reprend les trois anneaux et les trois points de l'écran de chargement", () => {
    const { container } = render(<PageLoader />);
    expect(container.querySelectorAll(".loading-ring")).toHaveLength(3);
    expect(container.querySelectorAll(".loading-dots > span")).toHaveLength(3);
  });

  it("ne rend pas le plein écran réservé au démarrage de l'application", () => {
    const { container } = render(<PageLoader />);
    expect(container.querySelector(".loading-screen")).not.toBeInTheDocument();
    expect(screen.queryByText("MiamPlan")).not.toBeInTheDocument();
  });
});
