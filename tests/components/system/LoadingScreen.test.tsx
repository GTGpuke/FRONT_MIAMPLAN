// Tests unitaires de l'écran de chargement plein écran (src/components/system/LoadingScreen.tsx).
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import LoadingScreen from "../../../src/components/system/LoadingScreen";

describe("LoadingScreen", () => {
  it("affiche le nom de l'application et le message de connexion", () => {
    render(<LoadingScreen />);
    expect(screen.getByText("MiamPlan")).toHaveClass("loading-title");
    expect(screen.getByText(/Connexion en cours/)).toHaveClass("loading-subtitle");
  });

  it("dessine les trois anneaux du spinner et les trois points animés", () => {
    const { container } = render(<LoadingScreen />);
    expect(container.querySelector(".loading-screen")).toBeInTheDocument();
    expect(container.querySelectorAll(".loading-ring")).toHaveLength(3);
    expect(container.querySelector(".loading-ring--outer")).toBeInTheDocument();
    expect(container.querySelector(".loading-ring--middle")).toBeInTheDocument();
    expect(container.querySelector(".loading-ring--inner")).toBeInTheDocument();
    expect(container.querySelectorAll(".loading-dots > span")).toHaveLength(3);
  });
});
