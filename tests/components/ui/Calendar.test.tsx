// Tests unitaires du calendrier du design system (src/components/ui/Calendar.tsx) : grille du
// mois, navigation, sélection, saisie manuelle et actions du pied de page.
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import Calendar from "../../../src/components/ui/Calendar";

function jours() {
  return Array.from(document.querySelectorAll(".calendar__day")) as HTMLElement[];
}

function mois() {
  return document.querySelector(".calendar__month") as HTMLElement;
}

function dateAffichee() {
  return document.querySelector(".calendar__selected-date") as HTMLElement;
}

function rendre(props: Partial<React.ComponentProps<typeof Calendar>> = {}) {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  const rendu = render(
    <Calendar value={props.value ?? null} onConfirm={onConfirm} onCancel={onCancel} label={props.label} />
  );
  return { ...rendu, onConfirm, onCancel };
}

describe("rendu de base", () => {
  it("affiche le libellé par défaut", () => {
    rendre();
    expect(screen.getByText("Sélectionner une date")).toHaveClass("calendar__label");
  });

  it("respecte le libellé fourni", () => {
    rendre({ label: "Date de livraison" });
    expect(screen.getByText("Date de livraison")).toBeInTheDocument();
  });

  // Les initiales sont tues pour un lecteur d'écran : chaque jour porte son nom complet.
  it("affiche les sept initiales de jours de la semaine, tues pour un lecteur d'écran", () => {
    rendre();
    const entetes = Array.from(document.querySelectorAll(".calendar__weekday"));
    expect(entetes.map((e) => e.textContent)).toEqual(["D", "L", "M", "M", "J", "V", "S"]);
    entetes.forEach((e) => expect(e).toHaveAttribute("aria-hidden", "true"));
  });

  it("annonce le mois affiché, en texte et non en bouton", () => {
    rendre({ value: "2026-05-10" });
    expect(mois()).toHaveAttribute("aria-live", "polite");
    expect(mois().tagName).toBe("SPAN");
    expect(screen.queryByRole("button", { name: /Mai 2026/ })).toBeNull();
  });

  it("ouvre sur le mois de la valeur fournie avec la bonne grille", () => {
    // Mai 2026 : 31 jours, le 1er tombe un vendredi (5 cases vides en tête).
    rendre({ value: "2026-05-10" });
    expect(mois()).toHaveTextContent("Mai 2026");
    expect(jours()).toHaveLength(31);
    const grille = document.querySelector(".calendar__grid") as HTMLElement;
    // 7 en-têtes + 5 cases vides avant le premier jour.
    const vides = Array.from(grille.children).filter((c) => c.tagName === "SPAN" && !c.className);
    expect(vides).toHaveLength(5);
  });

  it("affiche la date choisie au format court", () => {
    rendre({ value: "2026-05-10" });
    expect(dateAffichee()).toHaveTextContent("dim. 10 mai");
    expect(jours()[9]).toHaveClass("calendar__day--selected");
  });

  it("nomme chaque jour en entier et dit le jour choisi autrement que par la couleur", () => {
    rendre({ value: "2026-05-10" });
    const choisi = screen.getByRole("button", { name: "dimanche 10 mai 2026" });
    expect(choisi).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "lundi 11 mai 2026" })).toHaveAttribute(
      "aria-pressed",
      "false"
    );
  });

  /* Le jour est fixé (un 15 juin, mois de 30 jours) : lu à part, il pourrait changer à minuit,
     ou en fin de mois, entre le calcul et le rendu. */
  it("n'affiche aucune date sans valeur et ouvre sur le mois courant", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date(2026, 5, 15, 12));
      rendre();
      expect(dateAffichee().textContent?.trim()).toBe("");
      expect(document.querySelectorAll(".calendar__day--selected")).toHaveLength(0);
      expect(jours()).toHaveLength(30);
    } finally {
      vi.useRealTimers();
    }
  });

  it("met en avant le jour du jour sans le marquer comme choisi", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date(2026, 5, 15, 12));
      rendre();
      const cellule = jours().find((j) => j.textContent === "15");
      expect(cellule).toHaveClass("calendar__day--today");
      expect(cellule).not.toHaveClass("calendar__day--selected");
      // Le jour du jour se dit aussi au lecteur d'écran, et lui seul.
      expect(cellule).toHaveAttribute("aria-current", "date");
      expect(document.querySelectorAll("[aria-current]")).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("navigation entre les mois", () => {
  it("recule d'un mois", async () => {
    rendre({ value: "2026-05-10" });
    await userEvent.click(screen.getByLabelText("Mois précédent"));
    expect(mois()).toHaveTextContent("Avril 2026");
    expect(jours()).toHaveLength(30);
  });

  it("avance d'un mois", async () => {
    rendre({ value: "2026-05-10" });
    await userEvent.click(screen.getByLabelText("Mois suivant"));
    expect(mois()).toHaveTextContent("Juin 2026");
    expect(jours()).toHaveLength(30);
  });

  it("bascule sur décembre de l'année précédente depuis janvier", async () => {
    rendre({ value: "2026-01-20" });
    await userEvent.click(screen.getByLabelText("Mois précédent"));
    expect(mois()).toHaveTextContent("Décembre 2025");
  });

  it("bascule sur janvier de l'année suivante depuis décembre", async () => {
    rendre({ value: "2026-12-05" });
    await userEvent.click(screen.getByLabelText("Mois suivant"));
    expect(mois()).toHaveTextContent("Janvier 2027");
  });

  it("garde la date choisie sans la surligner hors de son mois", async () => {
    rendre({ value: "2026-05-10" });
    await userEvent.click(screen.getByLabelText("Mois suivant"));
    expect(dateAffichee()).toHaveTextContent("dim. 10 mai");
    expect(document.querySelectorAll(".calendar__day--selected")).toHaveLength(0);
  });
});

describe("sélection d'un jour", () => {
  it("choisit le jour cliqué et l'affiche en en-tête", async () => {
    rendre({ value: "2026-05-10" });
    await userEvent.click(screen.getByRole("button", { name: "vendredi 22 mai 2026" }));
    expect(dateAffichee()).toHaveTextContent("ven. 22 mai");
    expect(jours()[21]).toHaveClass("calendar__day--selected");
    expect(jours()[9]).not.toHaveClass("calendar__day--selected");
  });

  it("choisit un jour du mois affiché après navigation", async () => {
    const { onConfirm } = rendre({ value: "2026-05-10" });
    await userEvent.click(screen.getByLabelText("Mois suivant"));
    await userEvent.click(screen.getByRole("button", { name: "mercredi 3 juin 2026" }));
    await userEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(onConfirm).toHaveBeenCalledWith("2026-06-03");
  });
});

describe("pied de page", () => {
  it("confirme la date choisie au format ISO", async () => {
    const { onConfirm } = rendre({ value: "2026-05-10" });
    await userEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(onConfirm).toHaveBeenCalledWith("2026-05-10");
  });

  it("confirme null quand aucune date n'est choisie", async () => {
    const { onConfirm } = rendre();
    await userEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(onConfirm).toHaveBeenCalledWith(null);
  });

  it("efface la date sans fermer, puis confirme null", async () => {
    const { onConfirm } = rendre({ value: "2026-05-10" });
    await userEvent.click(screen.getByRole("button", { name: "Effacer" }));
    expect(dateAffichee().textContent?.trim()).toBe("");
    expect(document.querySelectorAll(".calendar__day--selected")).toHaveLength(0);
    await userEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(onConfirm).toHaveBeenCalledWith(null);
  });

  it("remonte l'annulation", async () => {
    const { onCancel, onConfirm } = rendre({ value: "2026-05-10" });
    await userEvent.click(screen.getByRole("button", { name: "Annuler" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

describe("saisie manuelle", () => {
  it("bascule vers un champ date prérempli et revient à l'affichage", async () => {
    rendre({ value: "2026-05-10" });
    await userEvent.click(screen.getByLabelText("Saisir manuellement"));
    const saisie = document.querySelector(".calendar__text-input") as HTMLInputElement;
    expect(saisie).toHaveAttribute("type", "date");
    expect(saisie).toHaveValue("2026-05-10");
    // Le champ a un nom, et le bouton dit qu'il est enfoncé.
    expect(screen.getByLabelText("Saisir la date")).toBe(saisie);
    expect(screen.getByLabelText("Saisir manuellement")).toHaveAttribute("aria-pressed", "true");
    expect(dateAffichee()).not.toBeInTheDocument();

    await userEvent.click(screen.getByLabelText("Saisir manuellement"));
    expect(document.querySelector(".calendar__text-input")).not.toBeInTheDocument();
    expect(dateAffichee()).toBeInTheDocument();
  });

  it("part d'un champ vide quand aucune valeur n'est fournie", async () => {
    rendre();
    await userEvent.click(screen.getByLabelText("Saisir manuellement"));
    expect(document.querySelector(".calendar__text-input")).toHaveValue("");
  });

  it("applique la date saisie sur Entrée et recentre la grille", async () => {
    rendre({ value: "2026-05-10" });
    await userEvent.click(screen.getByLabelText("Saisir manuellement"));
    const saisie = document.querySelector(".calendar__text-input") as HTMLInputElement;
    fireEvent.change(saisie, { target: { value: "2027-02-03" } });
    fireEvent.keyDown(saisie, { key: "Enter" });
    expect(document.querySelector(".calendar__text-input")).not.toBeInTheDocument();
    expect(mois()).toHaveTextContent("Février 2027");
    expect(dateAffichee()).toHaveTextContent("mer. 3 févr.");
  });

  it("ignore les autres touches dans le champ de saisie", async () => {
    rendre({ value: "2026-05-10" });
    await userEvent.click(screen.getByLabelText("Saisir manuellement"));
    const saisie = document.querySelector(".calendar__text-input") as HTMLInputElement;
    fireEvent.change(saisie, { target: { value: "2027-02-03" } });
    fireEvent.keyDown(saisie, { key: "a" });
    expect(document.querySelector(".calendar__text-input")).toBeInTheDocument();
  });

  it("sort du mode saisie sans rien changer quand le champ est vidé sur Entrée", async () => {
    rendre({ value: "2026-05-10" });
    await userEvent.click(screen.getByLabelText("Saisir manuellement"));
    const saisie = document.querySelector(".calendar__text-input") as HTMLInputElement;
    fireEvent.change(saisie, { target: { value: "" } });
    fireEvent.keyDown(saisie, { key: "Enter" });
    expect(document.querySelector(".calendar__text-input")).not.toBeInTheDocument();
    // La date précédemment choisie est conservée : seul le mode saisie est quitté.
    expect(dateAffichee()).toHaveTextContent("dim. 10 mai");
  });

  it("confirme la valeur du champ de saisie sans passer par Entrée", async () => {
    const { onConfirm } = rendre({ value: "2026-05-10" });
    await userEvent.click(screen.getByLabelText("Saisir manuellement"));
    fireEvent.change(document.querySelector(".calendar__text-input") as HTMLInputElement, {
      target: { value: "2026-07-14" },
    });
    await userEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(onConfirm).toHaveBeenCalledWith("2026-07-14");
  });

  it("confirme null quand le champ de saisie est vide", async () => {
    const { onConfirm } = rendre({ value: "2026-05-10" });
    await userEvent.click(screen.getByLabelText("Saisir manuellement"));
    fireEvent.change(document.querySelector(".calendar__text-input") as HTMLInputElement, {
      target: { value: "" },
    });
    await userEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(onConfirm).toHaveBeenCalledWith(null);
  });

  it("vide aussi le champ de saisie via Effacer", async () => {
    rendre({ value: "2026-05-10" });
    await userEvent.click(screen.getByRole("button", { name: "Effacer" }));
    await userEvent.click(screen.getByLabelText("Saisir manuellement"));
    expect(document.querySelector(".calendar__text-input")).toHaveValue("");
  });
});
