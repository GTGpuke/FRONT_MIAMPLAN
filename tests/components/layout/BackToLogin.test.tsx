// Test unitaire du lien de retour à la connexion (src/components/layout/BackToLogin.tsx), commun
// aux écrans d'accès.
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { BackToLogin } from "../../../src/components/layout/BackToLogin";

describe("BackToLogin", () => {
  it("mène à l'écran de connexion", () => {
    render(
      <MemoryRouter initialEntries={["/forgot-password"]}>
        <BackToLogin />
      </MemoryRouter>
    );

    expect(screen.getByRole("link", { name: "← Retour à la connexion" })).toHaveAttribute("href", "/");
  });
});
