// Tests unitaires du lien « Mot de passe oublié ? » du profil
// (src/components/profile/AvecMotDePasseOublie.tsx).
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";
import { AvecMotDePasseOublie } from "../../../src/components/profile/AvecMotDePasseOublie";

describe("AvecMotDePasseOublie", () => {
  it("garde le champ, et mène à l'écran « Mot de passe oublié »", async () => {
    render(
      <MemoryRouter initialEntries={["/profile"]}>
        <Routes>
          <Route
            path="/profile"
            element={
              <AvecMotDePasseOublie>
                <input aria-label="Mot de passe actuel" />
              </AvecMotDePasseOublie>
            }
          />
          <Route path="/forgot-password" element={<p>Écran « Mot de passe oublié »</p>} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByLabelText("Mot de passe actuel")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("link", { name: "Mot de passe oublié ?" }));
    expect(screen.getByText("Écran « Mot de passe oublié »")).toBeInTheDocument();
  });
});
