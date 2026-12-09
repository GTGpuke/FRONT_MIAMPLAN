// Tests unitaires de la carte d'indicateur partagée (src/components/ui/StatCard.tsx).
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import StatCard from "../../../src/components/ui/StatCard";

describe("StatCard", () => {
  it("affiche le libellé, le chiffre et sa précision", () => {
    render(<StatCard label="Articles actifs" value="6 047" annotation="1 200 validées" />);

    expect(screen.getByText("Articles actifs")).toBeInTheDocument();
    expect(screen.getByText("6 047")).toBeInTheDocument();
    expect(screen.getByText("1 200 validées")).toBeInTheDocument();
  });

  /* La jauge se résume en UNE phrase chiffrée, pas en une collection de rectangles : c'est le
     rapport qui porte l'information, et il n'est écrit nulle part ailleurs sur la carte. */
  it("résume sa jauge pour les technologies d'assistance", () => {
    render(
      <StatCard
        label="Articles actifs"
        value="1 500"
        total={1500}
        segments={[
          { value: 1200, tone: "success", label: "validées" },
          { value: 250, tone: "warning", label: "à valider" },
        ]}
      />
    );

    /* Les espaces sont comparées APRÈS normalisation : « toLocaleString("fr-FR") » sépare les
       milliers par une espace fine insécable (U+202F), que personne ne tape à la main. */
    const jauge = screen.getByRole("img");
    expect(jauge.getAttribute("aria-label")?.replace(/\s/g, " ")).toBe(
      "1 200 validées, 250 à valider"
    );
  });

  it("donne à chaque part sa largeur et sa teinte", () => {
    const { container } = render(
      <StatCard
        label="Reste à payer"
        value="600"
        total={1200}
        segments={[{ value: 600, tone: "success", label: "à payer" }]}
      />
    );

    const part = container.querySelector(".stat-card__part");
    expect(part).toHaveClass("stat-card__part--success");
    expect(part).toHaveStyle({ width: "50%" });
  });

  // Le rouge de refus, pour ce qui ne va pas.
  it("sait teinter une part en rouge", () => {
    const { container } = render(
      <StatCard
        label="Déçus"
        value="25 %"
        total={4}
        segments={[{ value: 1, tone: "danger", label: "déçu" }]}
      />
    );

    const part = container.querySelector(".stat-card__part");
    expect(part).toHaveClass("stat-card__part--danger");
    expect(part).toHaveStyle({ width: "25%" });
  });

  /* ⚠ SANS RÉFÉRENCE, AUCUNE JAUGE. À total zéro, chaque part vaudrait l'infini : la barre
     serait pleine et annoncerait un rapport qui n'existe pas. Le cas arrive pour de vrai, tant
     que rien n'a encore été saisi. */
  it("ne dessine aucune jauge quand la référence est absente ou nulle", () => {
    const { container, rerender } = render(
      <StatCard
        label="Reste à payer"
        value="0"
        total={0}
        segments={[{ value: 0, tone: "success", label: "à payer" }]}
      />
    );
    expect(container.querySelector(".stat-card__gauge")).toBeNull();

    rerender(
      <StatCard
        label="Reste à payer"
        value="0"
        segments={[{ value: 5, tone: "success", label: "à payer" }]}
      />
    );
    expect(container.querySelector(".stat-card__gauge")).toBeNull();
  });

  /* LA FRISE REMPLACE LA JAUGE, elle ne s'y ajoute pas : les deux racontent la même case sous
     le chiffre, et les empiler déformerait la hauteur de la carte. */
  it("dessine une barre par période, haute selon sa valeur dans la série", () => {
    const { container } = render(
      <StatCard
        label="Articles actifs"
        value="6 047"
        sparkline={[
          { label: "mai 2026", value: 0 },
          { label: "juin 2026", value: 406 },
          { label: "juillet 2026", value: 812 },
        ]}
      />
    );

    const blocs = container.querySelectorAll(".stat-card__bloc");
    expect(blocs).toHaveLength(3);
    /* Le plus fort touche le haut, le milieu est à la moitié, et le mois vide tombe à zéro : sa
       visibilité tient alors à la hauteur minimale de la feuille, pas à une valeur en ligne. */
    expect(blocs[2]).toHaveStyle({ height: "100%" });
    expect(blocs[1]).toHaveStyle({ height: "50%" });
    expect(blocs[0]).toHaveStyle({ height: "0%" });
    expect(container.querySelector(".stat-card__gauge")).toBeNull();
  });

  /* ⚠ UN MOIS À ZÉRO RESTE ANNONCÉ. Sa barre est au ras du sol, invisible à l'oeil sans la
     hauteur minimale de la feuille : son libellé, lui, le nomme et le chiffre. Une barre par
     bouton plutôt qu'un résumé unique : on atteint un mois sans écouter les six. */
  it("nomme et chiffre chaque période, bouton par bouton", () => {
    render(
      <StatCard
        label="Articles actifs"
        value="6 047"
        sparkline={[
          { label: "mai 2026", value: 0 },
          { label: "juin 2026", value: 1406 },
        ]}
      />
    );

    const barres = screen.getAllByRole("button");
    /* Les espaces sont comparées APRÈS normalisation : « toLocaleString("fr-FR") » sépare les
       milliers par une espace fine insécable (U+202F), que personne ne tape à la main. */
    const nom = (b: HTMLElement) => b.getAttribute("aria-label")?.replace(/\s/g, " ");
    expect(nom(barres[0])).toBe("mai 2026 : 0");
    expect(nom(barres[1])).toBe("juin 2026 : 1 406");
  });

  /* LE CHIFFRE SE DEMANDE, il ne s'impose pas : la frise montre une forme, et le clic écrit le
     nombre du mois juste en dessous. Recliquer la même barre repose la légende, sans avoir à
     viser ailleurs. */
  /* ⚠ UNE FRISE VIDE GARDE SA PLACE : pendant le chargement, la série est vide, et sans bande ni
     ligne de légende réservées toute la rangée grandirait à l'arrivée des chiffres. */
  it("réserve la bande et la légende d'une frise encore vide", () => {
    const { container } = render(<StatCard label="Articles actifs" value="…" sparkline={[]} />);

    expect(container.querySelector(".stat-card__frise")).toBeEmptyDOMElement();
    expect(container.querySelector(".stat-card__legende")).toBeEmptyDOMElement();
  });

  it("écrit sous la frise le chiffre de la barre cliquée, et le retire au second clic", () => {
    const { container } = render(
      <StatCard
        label="Articles actifs"
        value="6 047"
        sparkline={[
          { label: "mai 2026", value: 406 },
          { label: "juin 2026", value: 1406 },
        ]}
      />
    );

    const legende = () => container.querySelector(".stat-card__legende")?.textContent;
    expect(legende()).toBe("");

    const mai = screen.getByRole("button", { name: /mai 2026/ });
    fireEvent.click(mai);
    expect(legende()?.replace(/\s/g, " ")).toBe("mai 2026 : 406");
    expect(mai).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(mai);
    expect(legende()).toBe("");
    expect(mai).toHaveAttribute("aria-pressed", "false");
  });

  /* ⚠ LE DERNIER MOIS EST CELUI EN COURS, et il n'est pas comparable aux autres : il ne compte
     que les jours écoulés. Sa teinte le dit sans légende, et seule la DERNIÈRE barre la porte. */
  it("distingue le mois en cours de ceux qui sont clos", () => {
    const { container } = render(
      <StatCard
        label="Articles actifs"
        value="6 047"
        sparkline={[
          { label: "mai 2026", value: 406 },
          { label: "juin 2026", value: 1406 },
          { label: "juillet 2026", value: 300 },
        ]}
      />
    );

    const barres = container.querySelectorAll(".stat-card__bloc");
    expect(barres[0]).not.toHaveClass("stat-card__bloc--courant");
    expect(barres[1]).not.toHaveClass("stat-card__bloc--courant");
    expect(barres[2]).toHaveClass("stat-card__bloc--courant");
  });

  /* ⚠ UNE SÉRIE ENTIÈREMENT À ZÉRO NE DIVISE PAS PAR ZÉRO. Le cas arrive pour de vrai : une
     base neuve, ou six mois sans la moindre création. Les barres tombent au ras du sol, et c'est
     la hauteur minimale de la feuille qui les laisse visibles. */
  it("ne divise pas par zéro quand toute la série est vide", () => {
    const { container } = render(
      <StatCard
        label="Articles actifs"
        value="0"
        sparkline={[
          { label: "mai 2026", value: 0 },
          { label: "juin 2026", value: 0 },
        ]}
      />
    );

    const blocs = container.querySelectorAll(".stat-card__bloc");
    expect(blocs).toHaveLength(2);
    for (const bloc of blocs) expect(bloc).toHaveStyle({ height: "0px" });
  });

  // Une référence seule ne fait pas une jauge : sans parts à y rapporter, il n'y a rien à dessiner.
  it("ne dessine aucune jauge quand la référence arrive sans parts", () => {
    const { container } = render(<StatCard label="Articles actifs" value="6 047" total={1500} />);

    expect(screen.queryByRole("img")).toBeNull();
    expect(container.querySelector(".progress-bar")).toBeNull();
  });

  /* Les chiffres rechargés peuvent arriver sans frise : la période choisie juste avant n'a plus
     rien à désigner, et la carte ne doit ni casser ni garder un chiffre orphelin. */
  it("oublie le chiffre de la période choisie quand la frise disparaît", () => {
    const frise = [
      { label: "mai 2026", value: 406 },
      { label: "juin 2026", value: 1406 },
    ];
    const { container, rerender } = render(
      <StatCard label="Articles actifs" value="6 047" sparkline={frise} />
    );
    fireEvent.click(screen.getByRole("button", { name: /juin 2026/ }));
    expect(container.querySelector(".stat-card__legende")?.textContent).toContain("juin 2026");

    rerender(<StatCard label="Articles actifs" value="6 047" />);

    expect(screen.queryByText(/juin 2026/)).toBeNull();
    expect(screen.getByText("6 047")).toBeInTheDocument();
  });

  it("n'ajoute une infobulle au libellé que si on lui en donne une", () => {
    const { container, rerender } = render(<StatCard label="Articles actifs" value="6 047" />);
    expect(container.querySelector(".tooltip-trigger")).toBeNull();

    rerender(<StatCard label="Articles actifs" value="6 047" tooltip="Tous les articles." />);
    expect(container.querySelector(".tooltip-trigger")).not.toBeNull();
  });
});
