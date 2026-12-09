import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ChampsEtapes } from "../../../src/components/recipes/ChampsEtapes";
import { cleDErreur } from "../../../src/lib/recipe";
import type { ErreursRecette, SaisieEtape } from "../../../src/lib/recipe";

/* Les étapes d'une recette en saisie (src/components/recipes/ChampsEtapes.tsx). Le composant ne
   tient aucun état : il affiche les étapes reçues et remonte la liste ENTIÈRE à chaque geste. Les
   champs d'une étape se cherchent dans son groupe, nommé « Étape N ». */

const RINCER: SaisieEtape = { cle: "e-1", text: "Rincer les lentilles.", timer_minutes: "" };
const CUIRE: SaisieEtape = { cle: "e-2", text: "Cuire.", timer_minutes: "20" };

function rendre({
  steps = [RINCER, CUIRE],
  erreurs = {},
  disabled = false,
}: { steps?: SaisieEtape[]; erreurs?: ErreursRecette; disabled?: boolean } = {}) {
  const onChange = vi.fn();
  render(<ChampsEtapes steps={steps} erreurs={erreurs} onChange={onChange} disabled={disabled} />);
  return { onChange };
}

function etape(rang: number) {
  return within(screen.getByRole("group", { name: `Étape ${rang}` }));
}

async function ouvrirLeMenu(rang: number) {
  await userEvent.click(screen.getByRole("button", { name: `Actions sur l'étape ${rang}` }));
}

describe("lignes", () => {
  it("présente chaque étape dans un groupe numéroté, avec son texte et son minuteur", () => {
    rendre();

    expect(etape(1).getByRole("textbox")).toHaveValue("Rincer les lentilles.");
    expect(etape(2).getByRole("textbox")).toHaveValue("Cuire.");
    expect(etape(2).getByRole("spinbutton")).toHaveValue(20);
  });

  it("dit qu'il n'y a encore aucune étape", () => {
    rendre({ steps: [] });

    expect(screen.getByText("Aucune étape pour l'instant.")).toBeInTheDocument();
    expect(screen.queryByRole("group")).toBeNull();
  });

  it("remonte la liste entière, l'étape modifiée à sa place", () => {
    const { onChange } = rendre();

    fireEvent.change(etape(2).getByRole("textbox"), { target: { value: "Cuire 20 minutes." } });
    expect(onChange).toHaveBeenLastCalledWith([RINCER, { ...CUIRE, text: "Cuire 20 minutes." }]);

    fireEvent.change(etape(1).getByRole("spinbutton"), { target: { value: "5" } });
    expect(onChange).toHaveBeenLastCalledWith([{ ...RINCER, timer_minutes: "5" }, CUIRE]);
  });

  it("ajoute une étape vide en fin de liste", async () => {
    const { onChange } = rendre();

    await userEvent.click(screen.getByRole("button", { name: "Ajouter une étape" }));

    expect(onChange).toHaveBeenCalledWith([
      RINCER,
      CUIRE,
      { cle: expect.any(String), text: "", timer_minutes: "" },
    ]);
  });

  /* Un identifiant tiré du seul libellé serait le même à chaque étape : le libellé de la deuxième
     désignerait le champ de la première, et la deuxième n'aurait plus de nom pour un lecteur
     d'écran. */
  it("donne à chaque champ de chaque étape son propre identifiant, et son propre libellé", () => {
    rendre();

    const champs = [...screen.getAllByRole("textbox"), ...screen.getAllByRole("spinbutton")];
    expect(new Set(champs.map((champ) => champ.id)).size).toBe(champs.length);
    for (const rang of [1, 2]) {
      expect(etape(rang).getByRole("textbox")).toHaveAccessibleName("Ce qu'il faut faire");
      expect(etape(rang).getByRole("spinbutton")).toHaveAccessibleName("Minuteur en minutes (facultatif)");
    }
  });
});

describe("erreurs", () => {
  it("dit chaque erreur sous le champ de son étape", () => {
    rendre({
      erreurs: {
        [cleDErreur("text", "e-1")]: "Décris l'étape.",
        [cleDErreur("timer_minutes", "e-1")]: "Un nombre entier de minutes, de 1 à 2 880.",
      },
    });

    expect(etape(1).getByRole("textbox")).toHaveAccessibleDescription("Décris l'étape.");
    expect(etape(1).getByRole("spinbutton")).toHaveAccessibleDescription(
      "Un nombre entier de minutes, de 1 à 2 880."
    );
    expect(etape(1).getByRole("textbox")).toHaveAttribute("aria-invalid", "true");
  });

  it("dit l'erreur de la liste entière sous la liste", () => {
    rendre({ erreurs: { steps: "40 étapes au plus." } });

    expect(screen.getByRole("alert")).toHaveTextContent("40 étapes au plus.");
  });

  it("n'annonce rien sans erreur de liste", () => {
    rendre();

    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("menu d'une étape", () => {
  it("ne propose pas de monter la première ni de descendre la dernière", async () => {
    rendre();

    await ouvrirLeMenu(1);
    expect(screen.getByRole("menuitem", { name: "Monter" })).toBeDisabled();
    expect(screen.getByRole("menuitem", { name: "Descendre" })).toBeEnabled();
    await userEvent.keyboard("{Escape}");

    await ouvrirLeMenu(2);
    expect(screen.getByRole("menuitem", { name: "Monter" })).toBeEnabled();
    expect(screen.getByRole("menuitem", { name: "Descendre" })).toBeDisabled();
  });

  it("descend une étape d'un rang", async () => {
    const { onChange } = rendre();

    await ouvrirLeMenu(1);
    await userEvent.click(screen.getByRole("menuitem", { name: "Descendre" }));

    expect(onChange).toHaveBeenCalledWith([CUIRE, RINCER]);
  });

  it("monte une étape d'un rang", async () => {
    const { onChange } = rendre();

    await ouvrirLeMenu(2);
    await userEvent.click(screen.getByRole("menuitem", { name: "Monter" }));

    expect(onChange).toHaveBeenCalledWith([CUIRE, RINCER]);
  });

  it("retire l'étape visée, et elle seule", async () => {
    const { onChange } = rendre();

    await ouvrirLeMenu(1);
    await userEvent.click(screen.getByRole("menuitem", { name: "Retirer" }));

    expect(onChange).toHaveBeenCalledWith([CUIRE]);
  });
});

// Pendant l'enregistrement de la recette, rien ne se saisit ni ne se déplace.
describe("pendant l'envoi", () => {
  it("désactive les champs, l'ajout et chaque action du menu", async () => {
    rendre({ disabled: true });

    expect(etape(1).getByRole("textbox")).toBeDisabled();
    expect(etape(1).getByRole("spinbutton")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Ajouter une étape" })).toBeDisabled();

    await ouvrirLeMenu(1);
    for (const action of ["Monter", "Descendre", "Retirer"]) {
      expect(screen.getByRole("menuitem", { name: action })).toBeDisabled();
    }
  });
});
