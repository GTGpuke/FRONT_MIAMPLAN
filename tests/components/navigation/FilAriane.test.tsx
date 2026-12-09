import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import FilAriane from "../../../src/components/navigation/FilAriane";
import {
  FilArianeContext,
  type FilArianeContextValue,
} from "../../../src/contexts/filArianeContextDef";
import type { EtapeDuFil } from "../../../src/lib/filAriane";

/* Tests unitaires du retour et du fil des pages précédentes (src/components/navigation/FilAriane.tsx) :
   ce que le fil montre, ce que « Retour » fait, le double-clic qui ramène par un nom du fil, et le
   repli d'un long fil. Le suivi de la navigation est remplacé par un contexte posé à la main ;
   il est éprouvé de bout en bout par les tests d'intégration (fil-ariane.integration). */

function etape(url: string, titre: string | null = null): EtapeDuFil {
  return { cle: `k-${url}`, idx: null, url, titre, defilement: 0 };
}

function monter(fil: EtapeDuFil[]) {
  const aller = vi.fn();
  const valeur: FilArianeContextValue = {
    fil,
    aller,
    retour: vi.fn(),
    nommer: vi.fn(),
    garder: vi.fn(),
  };
  render(
    <FilArianeContext.Provider value={valeur}>
      <FilAriane />
    </FilArianeContext.Provider>
  );
  return aller;
}

describe("FilAriane", () => {
  it("ne montre rien quand aucune page n'est derrière celle affichée", () => {
    monter([etape("/recettes")]);
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(screen.queryByRole("button", { name: "Retour" })).toBeNull();
  });

  it("montre les seules pages d'avant, sans un seul lien", () => {
    monter([etape("/recettes"), etape("/recettes/a1", "Dahl de lentilles"), etape("/x/1")]);
    const fil = screen.getByRole("navigation", { name: "Pages précédentes" });
    expect(fil.textContent).toBe("RecettesDahl de lentilles");
    expect(within(fil).queryAllByRole("link")).toHaveLength(0);
  });

  it("« Retour » ramène à la dernière page du fil", async () => {
    const fiche = etape("/recettes/a1", "Dahl de lentilles");
    const aller = monter([etape("/recettes"), fiche, etape("/x/1")]);

    await userEvent.click(screen.getByRole("button", { name: "Retour" }));
    expect(aller).toHaveBeenCalledTimes(1);
    expect(aller).toHaveBeenCalledWith(fiche);
  });

  it("un nom du fil ramène à sa page au double-clic, jamais au clic simple", async () => {
    const liste = etape("/recettes");
    const aller = monter([liste, etape("/recettes/a1", "Dahl de lentilles"), etape("/x/1")]);
    const nom = screen.getByText("Recettes");
    expect(nom.closest(".fil-ariane__nom")?.getAttribute("title")).toBe(
      "Double-cliquer, ou Entrée au clavier, pour revenir à cette page"
    );

    await userEvent.click(nom);
    expect(aller).not.toHaveBeenCalled();

    await userEvent.dblClick(nom);
    expect(aller).toHaveBeenCalledTimes(1);
    expect(aller).toHaveBeenCalledWith(liste);
  });

  // Au clavier : la tabulation joint le nom, et Entrée ou Espace, gestes délibérés, y ramènent.
  it.each([
    ["Entrée", "{Enter}"],
    ["Espace", " "],
  ])("un nom du fil ramène à sa page par %s au clavier", async (_touche, frappe) => {
    const liste = etape("/recettes");
    const aller = monter([liste, etape("/recettes/a1", "Dahl de lentilles"), etape("/x/1")]);

    // « Retour » d'abord, le geste direct ; le fil ensuite.
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Retour" })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByText("Recettes").closest(".fil-ariane__nom")).toHaveFocus();
    // Une autre touche ne fait rien : seuls Entrée et Espace ramènent.
    await userEvent.keyboard("a");
    expect(aller).not.toHaveBeenCalled();
    await userEvent.keyboard(frappe);

    expect(aller).toHaveBeenCalledTimes(1);
    expect(aller).toHaveBeenCalledWith(liste);
  });

  it("replie le milieu d'un long fil, et en donne le détail au survol", async () => {
    const fil = ["/a", "/b", "/c", "/d", "/e", "/f"].map((url) =>
      etape(url, url.slice(1).toUpperCase())
    );
    monter(fil);
    // Les pages d'avant : A à E. Affichées : la première, le repli, puis les deux dernières.
    const frise = screen.getByRole("navigation", { name: "Pages précédentes" });
    expect(frise.textContent).toBe("A…DE");

    await userEvent.hover(within(frise).getByText("…"));
    expect(await screen.findByText("B / C")).toBeInTheDocument();
  });

  it("garde tout le fil quand il tient sur la ligne", () => {
    monter(["/a", "/b", "/c", "/d", "/e"].map((url) => etape(url, url.slice(1))));
    expect(screen.getByRole("navigation", { name: "Pages précédentes" }).textContent).toBe("abcd");
  });
});
