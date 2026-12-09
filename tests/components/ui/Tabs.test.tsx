// Tests unitaires des onglets du design system (src/components/ui/Tabs.tsx).
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import Tabs from "../../../src/components/ui/Tabs";

const ITEMS = [
  { value: "all", label: "Tous les articles" },
  { value: "recent", label: "Dernières inscriptions" },
  { value: "archive", label: "Archivées" },
];

function rendre(active = "all", onChange = vi.fn()) {
  render(<Tabs items={ITEMS} active={active} onChange={onChange} ariaLabel="Vue des articles" />);
  return onChange;
}

describe("Tabs", () => {
  /* ⚠ LE RÔLE EST LE SUJET, pas la décoration. Avec des boutons côte à côte, un lecteur d'écran
     annoncerait trois boutons sans rapport, au lieu de trois vues d'une même chose dont une est
     ouverte. C'est ce que ce cas protège. */
  it("s'annonce comme une liste d'onglets, et dit lequel est ouvert", () => {
    rendre("recent");

    expect(screen.getByRole("tablist", { name: "Vue des articles" })).toBeInTheDocument();
    expect(screen.getAllByRole("tab")).toHaveLength(3);
    expect(screen.getByRole("tab", { name: "Dernières inscriptions" })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    expect(screen.getByRole("tab", { name: "Tous les articles" })).toHaveAttribute(
      "aria-selected",
      "false"
    );
  });

  /* Un seul onglet est atteignable à la tabulation : on entre dans la rangée, puis on se déplace
     aux flèches. C'est ce qui distingue des onglets d'une file de boutons, où chacun se tabule. */
  it("n'expose à la tabulation que l'onglet ouvert", () => {
    rendre("recent");

    expect(screen.getByRole("tab", { name: "Dernières inscriptions" })).toHaveAttribute(
      "tabindex",
      "0"
    );
    expect(screen.getByRole("tab", { name: "Tous les articles" })).toHaveAttribute(
      "tabindex",
      "-1"
    );
  });

  it("change d'onglet au clic, et prévient aussi au clic sur l'onglet déjà ouvert", async () => {
    const onChange = rendre("all");

    await userEvent.click(screen.getByRole("tab", { name: "Archivées" }));
    expect(onChange).toHaveBeenCalledWith("archive");

    // Le composant ne filtre pas le clic sur l'onglet déjà ouvert : c'est à l'appelant de
    // décider.
    onChange.mockClear();
    await userEvent.click(screen.getByRole("tab", { name: "Tous les articles" }));
    expect(onChange).toHaveBeenCalledWith("all");
  });

  /* ⚠ LES FLÈCHES, et elles bouclent. Sans ce cas, le clavier serait du code jamais exercé. */
  it("se parcourt aux flèches, en bouclant aux deux bouts", async () => {
    const onChange = rendre("all");
    const premier = screen.getByRole("tab", { name: "Tous les articles" });
    premier.focus();

    await userEvent.keyboard("{ArrowRight}");
    expect(onChange).toHaveBeenCalledWith("recent");
    expect(screen.getByRole("tab", { name: "Dernières inscriptions" })).toHaveFocus();

    // Depuis le PREMIER, la flèche gauche repart du dernier : la rangée est cyclique.
    onChange.mockClear();
    premier.focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(onChange).toHaveBeenCalledWith("archive");
    expect(screen.getByRole("tab", { name: "Archivées" })).toHaveFocus();
  });

  it("saute au premier et au dernier avec Début et Fin", async () => {
    const onChange = rendre("recent");
    screen.getByRole("tab", { name: "Dernières inscriptions" }).focus();

    await userEvent.keyboard("{End}");
    expect(onChange).toHaveBeenCalledWith("archive");

    onChange.mockClear();
    screen.getByRole("tab", { name: "Dernières inscriptions" }).focus();
    await userEvent.keyboard("{Home}");
    expect(onChange).toHaveBeenCalledWith("all");
  });

  // Une touche étrangère ne doit ni déplacer le focus, ni changer d'onglet, ni empêcher la
  // saisie : le composant ne capture que ce qu'il traite.
  it("laisse passer les touches qu'il ne traite pas", async () => {
    const onChange = rendre("all");
    screen.getByRole("tab", { name: "Tous les articles" }).focus();

    await userEvent.keyboard("{ArrowDown}");

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("tab", { name: "Tous les articles" })).toHaveFocus();
  });
});
