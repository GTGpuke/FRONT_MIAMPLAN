// Tests unitaires de l'encart du mot de passe de gestion
// (src/components/admins/ChampMotDePasseGestion.tsx), posé dans chaque fenêtre qui écrit.
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ChampMotDePasseGestion } from "../../../src/components/admins/ChampMotDePasseGestion";

describe("ChampMotDePasseGestion", () => {
  it("rappelle que l'action exige le mot de passe de gestion", () => {
    render(<ChampMotDePasseGestion value="" onChange={vi.fn()} />);

    expect(screen.getByText("Cette action requiert le mot de passe de gestion.")).toBeInTheDocument();
  });

  it("masque la saisie et remonte chaque frappe", () => {
    const onChange = vi.fn();
    render(<ChampMotDePasseGestion value="" onChange={onChange} />);

    const champ = screen.getByLabelText("Mot de passe de gestion");
    expect(champ).toHaveAttribute("type", "password");

    fireEvent.change(champ, { target: { value: "secret" } });
    expect(onChange).toHaveBeenCalledWith("secret");
  });
});
