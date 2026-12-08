import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ChampsArticle } from "../../../src/components/articles/ChampsArticle";
import { COMMENTAIRE_MAX, SAISIE_VIDE } from "../../../src/lib/article";
import type { ErreursArticle, SaisieArticle } from "../../../src/lib/article";

/* Tests unitaires des champs d'un article (src/components/articles/ChampsArticle.tsx), écrits une
 * seule fois pour la fenêtre de création et pour la fiche. Le composant ne tient aucun état : il
 * affiche la saisie qu'on lui donne et remonte chaque frappe, saisie complète à l'appui.
 *
 * Le champ du prix est un champ numérique borné à zéro : il ne laisse passer ni lettre ni
 * négatif. Les messages « Saisis un nombre. » et « Le prix ne peut pas être négatif. » ne
 * peuvent donc pas naître d'une frappe ; ils sont éprouvés là où ils se décident
 * (tests/lib/article.test.ts), et ici seulement pour leur place sous le champ.
 */

const SAISIE: SaisieArticle = {
  reference: "REF-001",
  name: "Stylo bille bleu",
  price: "1.50",
  comment: "Par boîte de dix",
  is_active: true,
};

function rendre(
  props: Partial<{
    saisie: SaisieArticle;
    erreurs: ErreursArticle;
    disabled: boolean;
    autoFocus: boolean;
  }> = {}
) {
  const onChange = vi.fn();
  render(
    <ChampsArticle
      saisie={props.saisie ?? SAISIE}
      erreurs={props.erreurs ?? {}}
      onChange={onChange}
      disabled={props.disabled}
      autoFocus={props.autoFocus}
    />
  );
  return onChange;
}

// Les champs tels qu'un formulaire les tient : l'état vit chez le parent.
function Formulaire({ onChange }: { onChange: (saisie: SaisieArticle) => void }) {
  const [saisie, setSaisie] = useState<SaisieArticle>(SAISIE_VIDE);
  return (
    <ChampsArticle
      saisie={saisie}
      erreurs={{}}
      onChange={(suivante) => {
        setSaisie(suivante);
        onChange(suivante);
      }}
    />
  );
}

describe("ChampsArticle", () => {
  it("affiche la saisie reçue dans ses cinq champs", () => {
    rendre();

    expect(screen.getByLabelText("Référence")).toHaveValue("REF-001");
    expect(screen.getByLabelText("Prix (€)")).toHaveValue(1.5);
    expect(screen.getByLabelText("Nom")).toHaveValue("Stylo bille bleu");
    expect(screen.getByLabelText("Commentaire")).toHaveValue("Par boîte de dix");
    expect(screen.getByRole("checkbox", { name: "Article actif" })).toBeChecked();
  });

  it("reflète un article inactif", () => {
    rendre({ saisie: { ...SAISIE, is_active: false } });
    expect(screen.getByRole("checkbox", { name: "Article actif" })).not.toBeChecked();
  });

  it("remonte chaque frappe avec la saisie complète, les autres champs intacts", async () => {
    const onChange = rendre();

    await userEvent.type(screen.getByLabelText("Référence"), "X");
    expect(onChange).toHaveBeenLastCalledWith({ ...SAISIE, reference: "REF-001X" });

    await userEvent.type(screen.getByLabelText("Nom"), "!");
    expect(onChange).toHaveBeenLastCalledWith({ ...SAISIE, name: "Stylo bille bleu!" });

    await userEvent.type(screen.getByLabelText("Commentaire"), ".");
    expect(onChange).toHaveBeenLastCalledWith({ ...SAISIE, comment: "Par boîte de dix." });

    await userEvent.click(screen.getByRole("checkbox", { name: "Article actif" }));
    expect(onChange).toHaveBeenLastCalledWith({ ...SAISIE, is_active: false });
  });

  it("remonte le prix saisi, en chaîne : la conversion se fait à l'envoi", () => {
    const onChange = rendre();

    fireEvent.change(screen.getByLabelText("Prix (€)"), { target: { value: "2.75" } });
    expect(onChange).toHaveBeenLastCalledWith({ ...SAISIE, price: "2.75" });

    fireEvent.change(screen.getByLabelText("Prix (€)"), { target: { value: "" } });
    expect(onChange).toHaveBeenLastCalledWith({ ...SAISIE, price: "" });
  });

  // Le prix est borné à zéro : un négatif collé est ramené à la borne, jamais remonté tel quel.
  it("ramène à zéro un prix négatif collé dans le champ", () => {
    const onChange = rendre();

    fireEvent.change(screen.getByLabelText("Prix (€)"), { target: { value: "-4" } });
    expect(onChange).toHaveBeenLastCalledWith({ ...SAISIE, price: "0" });
    expect(screen.getByLabelText("Prix (€)")).toHaveAttribute("min", "0");
  });

  it("tient une saisie complète de bout en bout", async () => {
    const onChange = vi.fn();
    render(<Formulaire onChange={onChange} />);

    await userEvent.type(screen.getByLabelText("Référence"), "REF-002");
    await userEvent.type(screen.getByLabelText("Prix (€)"), "4.5");
    await userEvent.type(screen.getByLabelText("Nom"), "Cahier ligné");
    await userEvent.type(screen.getByLabelText("Commentaire"), "96 pages");
    await userEvent.click(screen.getByRole("checkbox", { name: "Article actif" }));
    // Quitter le prix le remet à deux décimales, comme partout dans le design system.
    expect(screen.getByLabelText("Prix (€)")).toHaveValue(4.5);

    expect(onChange).toHaveBeenLastCalledWith({
      reference: "REF-002",
      name: "Cahier ligné",
      price: "4.50",
      comment: "96 pages",
      is_active: false,
    });
  });

  it("affiche chaque erreur sous son champ", () => {
    rendre({
      erreurs: {
        reference: "Saisis une référence.",
        name: "Saisis un nom.",
        price: "Le prix ne peut pas être négatif.",
      },
    });

    expect(screen.getByLabelText("Référence")).toHaveAccessibleDescription(
      "Saisis une référence."
    );
    expect(screen.getByLabelText("Référence")).toBeInvalid();
    expect(screen.getByLabelText("Nom")).toHaveAccessibleDescription("Saisis un nom.");
    const messagePrix = screen.getByText("Le prix ne peut pas être négatif.");
    expect(messagePrix).toHaveClass("field__message--error");
    expect(messagePrix.closest(".field")).toContainElement(screen.getByLabelText("Prix (€)"));
  });

  it("ne marque aucun champ en erreur quand tout est bon", () => {
    rendre();

    expect(screen.getByLabelText("Référence")).not.toBeInvalid();
    expect(screen.getByLabelText("Nom")).not.toBeInvalid();
    expect(document.querySelectorAll(".field--error")).toHaveLength(0);
  });

  it("borne le commentaire à la longueur de sa colonne, et compte les caractères", () => {
    rendre();

    expect(screen.getByLabelText("Commentaire")).toHaveAttribute("maxlength", String(COMMENTAIRE_MAX));
    expect(screen.getByLabelText("Commentaire")).toHaveAttribute("rows", "3");
    expect(screen.getByText(`${SAISIE.comment.length}/${COMMENTAIRE_MAX}`)).toBeInTheDocument();
  });

  it("verrouille tous les champs pendant un enregistrement", () => {
    rendre({ disabled: true });

    expect(screen.getByLabelText("Référence")).toBeDisabled();
    expect(screen.getByLabelText("Prix (€)")).toBeDisabled();
    expect(screen.getByLabelText("Nom")).toBeDisabled();
    expect(screen.getByLabelText("Commentaire")).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: "Article actif" })).toBeDisabled();
  });

  // Le premier champ prend le curseur à l'ouverture de la fenêtre de création, pas sur la fiche.
  it("donne le curseur à la référence quand on le demande, et à personne sinon", () => {
    const { unmount } = render(
      <ChampsArticle saisie={SAISIE_VIDE} erreurs={{}} onChange={vi.fn()} autoFocus />
    );
    expect(screen.getByLabelText("Référence")).toHaveFocus();
    unmount();

    rendre({ saisie: SAISIE_VIDE });
    expect(screen.getByLabelText("Référence")).not.toHaveFocus();
  });

  it("range la référence et le prix sur une même rangée, le nom dessous", () => {
    rendre();

    const rangee = document.querySelector(".champs-article__rangee") as HTMLElement;
    expect(rangee).toContainElement(screen.getByLabelText("Référence"));
    expect(rangee).toContainElement(screen.getByLabelText("Prix (€)"));
    expect(rangee).not.toContainElement(screen.getByLabelText("Nom"));
  });
});
