// Tests unitaires de la barre d'avancement du design system (src/components/ui/ProgressBar.tsx).
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProgressBar } from "../../../src/components/ui/ProgressBar";

describe("ProgressBar", () => {
  it("remplit la barre à la part demandée, en épaisseur de tableau par défaut", () => {
    const { container } = render(<ProgressBar value={42} />);
    const barre = container.firstElementChild as HTMLElement;
    expect(barre).toHaveClass("progress-bar", "progress-bar--sm");
    expect((barre.querySelector(".progress-bar__fill") as HTMLElement).style.width).toBe("42%");
  });

  it("ramène dans les bornes une part aberrante, plutôt que de déborder", () => {
    // Un avancement calculé sur des données incohérentes ne doit pas dessiner une barre
    // plus longue que son fond.
    const { container: trop } = render(<ProgressBar value={180} />);
    expect((trop.querySelector(".progress-bar__fill") as HTMLElement).style.width).toBe("100%");

    const { container: negatif } = render(<ProgressBar value={-5} />);
    expect((negatif.querySelector(".progress-bar__fill") as HTMLElement).style.width).toBe("0%");
  });

  // Un travail en cours anime sa barre ; au repos, rien ne bouge.
  it("ne s'anime que si on le demande", () => {
    const { container: auRepos } = render(<ProgressBar value={40} />);
    expect(auRepos.firstElementChild).not.toHaveClass("progress-bar--en-cours");

    const { container: enCours } = render(<ProgressBar value={40} animated />);
    expect(enCours.firstElementChild).toHaveClass("progress-bar", "progress-bar--en-cours");
  });

  it("est décorative par défaut : le chiffre à côté dit déjà tout", () => {
    const { container } = render(<ProgressBar value={30} />);
    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  it("s'annonce aux lecteurs d'écran dès qu'on la nomme", () => {
    render(<ProgressBar value={62.4} label="Avancement du paiement" />);
    const barre = screen.getByRole("progressbar", { name: "Avancement du paiement" });
    expect(barre).toHaveAttribute("aria-valuenow", "62");
    expect(barre).toHaveAttribute("aria-valuemin", "0");
    expect(barre).toHaveAttribute("aria-valuemax", "100");
    expect(barre).not.toHaveAttribute("aria-hidden");
  });

  it("accepte une couleur, une épaisseur d'encart et une classe d'appoint", () => {
    const { container } = render(
      <ProgressBar value={50} size="md" color="#4aab7c" className="paiement__score-jauge" />
    );
    const barre = container.firstElementChild as HTMLElement;
    expect(barre).toHaveClass("progress-bar--md", "paiement__score-jauge");
    expect((barre.querySelector(".progress-bar__fill") as HTMLElement).style.background).toBe(
      "rgb(74, 171, 124)"
    );
  });

  it("sans couleur donnée, garde celle du thème", () => {
    const { container } = render(<ProgressBar value={50} />);
    expect((container.querySelector(".progress-bar__fill") as HTMLElement).style.background).toBe(
      ""
    );
  });

  /* ⚠ SANS LES OPTIONS D'ÉTATS, RIEN NE CHANGE pour une barre d'avancement simple :
     ni classe de teinte, ni creux de barre d'états, ni largeur minimale. */
  it("reste une barre d'avancement simple quand on ne lui donne aucune teinte", () => {
    const { container } = render(<ProgressBar value={0.4} color="#4aab7c" />);
    const barre = container.firstElementChild as HTMLElement;
    expect(barre.className).toBe("progress-bar progress-bar--sm");
    const part = barre.querySelector(".progress-bar__fill") as HTMLElement;
    expect(part.className).toBe("progress-bar__fill");
    expect(part.style.minWidth).toBe("");
  });
});

/* La barre d'états : une teinte de statut, ou plusieurs parts à la suite. Elle se place dans
   une liste, sous les chiffres de ses colonnes. */
describe("ProgressBar en barre d'états", () => {
  it("remplit la part demandée, dans la teinte demandée", () => {
    const { container } = render(<ProgressBar value={38} tone="warning" size="xs" />);

    const barre = container.firstElementChild as HTMLElement;
    expect(barre).toHaveClass("progress-bar--etats", "progress-bar--xs");
    const part = container.querySelector(".progress-bar__fill");
    expect(part).toHaveStyle({ width: "38%" });
    expect(part).toHaveClass("progress-bar__fill--warning");
  });

  /* Une couleur donnée prime sur la teinte : la barre d'états garde son allure (creux, largeur
     minimale), et sa part prend la couleur qu'on lui passe. */
  it("laisse la couleur donnée primer sur la teinte", () => {
    const { container } = render(<ProgressBar value={50} tone="success" color="#4aab7c" />);

    expect(container.firstElementChild).toHaveClass("progress-bar--etats");
    expect((container.querySelector(".progress-bar__fill") as HTMLElement).style.background).toBe(
      "rgb(74, 171, 124)"
    );
  });

  /* ⚠ LES SEGMENTS SE SUIVENT DANS L'ORDRE DONNÉ, chacun avec sa part et sa teinte : c'est ce
     qui laisse lire d'un coup d'oeil ce qui est fait, ce qui attend et ce qui est refusé. Posés
     dans le désordre, la barre dirait toujours le même total et plus du tout la même histoire. */
  it("pose les segments à la suite, dans l'ordre donné", () => {
    const { container } = render(
      <ProgressBar
        segments={[
          { value: 60, tone: "accent" },
          { value: 20, tone: "warning" },
          { value: 10, tone: "danger" },
        ]}
      />
    );

    const parts = container.querySelectorAll(".progress-bar__fill");
    expect(parts).toHaveLength(3);
    expect(parts[0]).toHaveClass("progress-bar__fill--accent");
    expect(parts[0]).toHaveStyle({ width: "60%" });
    expect(parts[1]).toHaveClass("progress-bar__fill--warning");
    expect(parts[2]).toHaveClass("progress-bar__fill--danger");
  });

  /* ⚠ PLUSIEURS ÉTATS FONT UNE BARRE D'UN SEUL TENANT : découpée en segments séparés, chacun
     arrondi, la barre se lirait comme une série de petits morceaux. Une part unique, elle, garde
     son dessin, sa fin arrondie marquant où elle s'arrête. */
  it("rend une barre à plusieurs états d'un seul tenant, et une part unique à part", () => {
    const { container, rerender } = render(
      <ProgressBar
        segments={[
          { value: 70, tone: "accent" },
          { value: 30, tone: "neutral" },
        ]}
      />
    );
    expect(container.firstElementChild).toHaveClass("progress-bar--continue");

    rerender(<ProgressBar value={70} tone="accent" />);
    expect(container.firstElementChild).not.toHaveClass("progress-bar--continue");
  });

  /* ⚠ UNE PART NULLE NE LAISSE AUCUN LISERÉ. La largeur minimale qui garde visible une part
     infime ne doit pas dessiner trois pixels de couleur pour un état qui n'existe pas. Une part
     non nulle, elle, la garde. */
  it("ne dessine aucun liseré pour une part nulle, et garde le minimum aux autres", () => {
    const { container } = render(
      <ProgressBar
        segments={[
          { value: 0, tone: "accent" },
          { value: 100, tone: "neutral" },
        ]}
      />
    );

    const [nulle, pleine] = [...container.querySelectorAll(".progress-bar__fill")] as HTMLElement[];
    expect(nulle.style.minWidth).toBe("0px");
    expect(pleine.style.minWidth).toBe("");
  });

  /* ⚠ UNE PART « NaN » VAUT ZÉRO, et ce cas n'est pas théorique : un rapport sur zéro se
     produit à chaque fiche qui vient d'être créée. Le navigateur refuse « NaN% » et la barre
     disparaîtrait de la cellule sans erreur, ce qui se lit comme une colonne cassée. */
  it("retombe à zéro sur une part qui n'est pas un nombre", () => {
    const { container } = render(<ProgressBar value={0 / 0} tone="primary" />);

    expect(container.querySelector(".progress-bar__fill")).toHaveStyle({ width: "0%" });
  });

  // Plusieurs parts n'ont pas de valeur unique à annoncer : nommées, elles forment une image.
  it("s'annonce comme une image résumée quand elle porte plusieurs parts nommées", () => {
    render(
      <ProgressBar
        label="80 % validées"
        segments={[
          { value: 80, tone: "success" },
          { value: 20, tone: "neutral" },
        ]}
      />
    );

    expect(screen.getByRole("img", { name: "80 % validées" })).not.toHaveAttribute(
      "aria-valuenow"
    );
  });
});
