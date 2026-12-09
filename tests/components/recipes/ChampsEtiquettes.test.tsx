import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ChampsEtiquettes } from "../../../src/components/recipes/ChampsEtiquettes";

/* Les étiquettes d'une recette en saisie (src/components/recipes/ChampsEtiquettes.tsx). Le
   composant tient la saisie de l'étiquette à ajouter ; la liste, elle, remonte entière à chaque
   geste. Un refus se dit sous le champ, et rien ne remonte. Les règles elles-mêmes (longueur,
   doublon à la casse près, nombre) sont éprouvées dans lib/recipe.test. */

function rendre({ etiquettes = ["Hiver"], disabled = false }: { etiquettes?: string[]; disabled?: boolean } = {}) {
  const onChange = vi.fn();
  render(<ChampsEtiquettes etiquettes={etiquettes} onChange={onChange} disabled={disabled} />);
  return { onChange };
}

function champ() {
  return screen.getByLabelText("Nouvelle étiquette");
}

function taper(texte: string) {
  fireEvent.change(champ(), { target: { value: texte } });
}

function ajouter() {
  return userEvent.click(screen.getByRole("button", { name: "Ajouter l'étiquette" }));
}

describe("ChampsEtiquettes", () => {
  it("montre chaque étiquette en pastille, avec son bouton pour la retirer", () => {
    rendre({ etiquettes: ["Hiver", "Batch"] });

    const liste = screen.getByRole("list", { name: "Étiquettes de la recette" });
    expect(within(liste).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "Hiver",
      "Batch",
    ]);
    expect(within(liste).getByRole("button", { name: "Retirer l'étiquette Batch" })).toBeInTheDocument();
  });

  it("n'affiche aucune liste quand il n'y a pas d'étiquette", () => {
    rendre({ etiquettes: [] });

    expect(screen.queryByRole("list", { name: "Étiquettes de la recette" })).toBeNull();
  });

  it("retire l'étiquette visée, et elle seule", async () => {
    const { onChange } = rendre({ etiquettes: ["Hiver", "Batch", "Végé"] });

    await userEvent.click(screen.getByRole("button", { name: "Retirer l'étiquette Batch" }));

    expect(onChange).toHaveBeenCalledWith(["Hiver", "Végé"]);
  });

  it("ajoute l'étiquette saisie, sans ses espaces de bord, puis vide le champ", async () => {
    const { onChange } = rendre();

    taper("  Réconfortant ");
    await ajouter();

    expect(onChange).toHaveBeenCalledWith(["Hiver", "Réconfortant"]);
    expect(champ()).toHaveValue("");
  });

  it.each([
    ["une saisie vide", "   ", "Saisis une étiquette."],
    ["une étiquette déjà posée, à la casse près", "hiver", "Cette étiquette est déjà posée."],
    ["une étiquette trop longue", "a".repeat(33), "32 caractères au plus."],
  ])("refuse %s, sous le champ, sans rien remonter", async (_cas, saisie, motif) => {
    const { onChange } = rendre();

    taper(saisie);
    await ajouter();

    expect(champ()).toHaveAccessibleDescription(motif);
    expect(champ()).toHaveAttribute("aria-invalid", "true");
    expect(onChange).not.toHaveBeenCalled();
    // La saisie refusée reste là, pour être corrigée.
    expect(champ()).toHaveValue(saisie);
  });

  it("refuse une treizième étiquette", async () => {
    const douze = Array.from({ length: 12 }, (_, i) => `Étiquette ${i + 1}`);
    const { onChange } = rendre({ etiquettes: douze });

    taper("Une de trop");
    await ajouter();

    expect(champ()).toHaveAccessibleDescription("12 étiquettes au plus.");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("efface le refus dès que la saisie change", async () => {
    rendre();
    await ajouter();
    expect(champ()).toHaveAccessibleDescription("Saisis une étiquette.");

    taper("B");

    expect(champ()).not.toHaveAttribute("aria-invalid");
    expect(screen.queryByText("Saisis une étiquette.")).toBeNull();
  });

  // Pendant l'enregistrement de la recette, rien ne se saisit.
  it("désactive le champ et chaque bouton pendant l'envoi", () => {
    rendre({ disabled: true });

    expect(champ()).toBeDisabled();
    expect(screen.getByRole("button", { name: "Ajouter l'étiquette" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Retirer l'étiquette Hiver" })).toBeDisabled();
  });
});
