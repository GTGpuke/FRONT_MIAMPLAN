// Tests unitaires de la saisie d'un article (src/lib/article.ts) : ce que le formulaire tient,
// comment il se contrôle et ce qu'il envoie. Les mêmes règles vivent côté serveur.
import { describe, expect, it } from "vitest";
import {
  COMMENTAIRE_MAX,
  corpsDepuis,
  NOM_MAX,
  REFERENCE_MAX,
  SAISIE_VIDE,
  saisieDepuis,
  validerSaisie,
  type SaisieArticle,
} from "../../src/lib/article";
import type { Article } from "../../src/types/ArticleType";

function saisie(surcharge: Partial<SaisieArticle> = {}): SaisieArticle {
  return {
    reference: "REF-001",
    name: "Stylo bille bleu",
    price: "1,50",
    comment: "",
    is_active: true,
    ...surcharge,
  };
}

function article(surcharge: Partial<Article> = {}): Article {
  return {
    id: "a1",
    reference: "REF-001",
    name: "Stylo bille bleu",
    price: 1.5,
    comment: "Par boîte de dix",
    is_active: true,
    ...surcharge,
  };
}

describe("bornes de saisie", () => {
  // Les longueurs des colonnes, à tenir égales à celles du serveur (routes des articles).
  it("reprend les longueurs des colonnes", () => {
    expect(REFERENCE_MAX).toBe(64);
    expect(NOM_MAX).toBe(255);
    expect(COMMENTAIRE_MAX).toBe(2000);
  });
});

describe("SAISIE_VIDE", () => {
  it("part de champs vides et d'un article actif", () => {
    expect(SAISIE_VIDE).toEqual({
      reference: "",
      name: "",
      price: "",
      comment: "",
      is_active: true,
    });
  });
});

describe("saisieDepuis", () => {
  it("ouvre une fiche en modification, le prix à deux décimales", () => {
    expect(saisieDepuis(article())).toEqual({
      reference: "REF-001",
      name: "Stylo bille bleu",
      price: "1.50",
      comment: "Par boîte de dix",
      is_active: true,
    });
  });

  it("rend des champs vides pour un prix et un commentaire absents", () => {
    const ouverte = saisieDepuis(article({ price: null, comment: null, is_active: false }));
    expect(ouverte.price).toBe("");
    expect(ouverte.comment).toBe("");
    expect(ouverte.is_active).toBe(false);
  });

  // Zéro est un prix, pas une absence.
  it("garde un prix nul comme une valeur", () => {
    expect(saisieDepuis(article({ price: 0 })).price).toBe("0.00");
  });
});

describe("validerSaisie", () => {
  it("ne trouve rien à redire à une saisie complète", () => {
    expect(validerSaisie(saisie())).toEqual({});
  });

  it("exige une référence et un nom, espaces de bord ignorés", () => {
    expect(validerSaisie(saisie({ reference: "   ", name: "" }))).toEqual({
      reference: "Saisis une référence.",
      name: "Saisis un nom.",
    });
  });

  it("refuse une référence ou un nom plus longs que leur colonne", () => {
    expect(
      validerSaisie(
        saisie({ reference: "R".repeat(REFERENCE_MAX + 1), name: "N".repeat(NOM_MAX + 1) })
      )
    ).toEqual({
      reference: "64 caractères au plus.",
      name: "255 caractères au plus.",
    });
  });

  // La longueur se mesure sans les espaces de bord, comme ce qui part au serveur.
  it("accepte une référence et un nom à la longueur exacte de leur colonne", () => {
    expect(
      validerSaisie(
        saisie({ reference: ` ${"R".repeat(REFERENCE_MAX)} `, name: ` ${"N".repeat(NOM_MAX)} ` })
      )
    ).toEqual({});
  });

  it("laisse le prix facultatif", () => {
    expect(validerSaisie(saisie({ price: "" }))).toEqual({});
    expect(validerSaisie(saisie({ price: "   " }))).toEqual({});
  });

  it("refuse un prix qui n'est pas un nombre", () => {
    expect(validerSaisie(saisie({ price: "douze" }))).toEqual({ price: "Saisis un nombre." });
  });

  it("refuse un prix négatif, et accepte zéro", () => {
    expect(validerSaisie(saisie({ price: "-1" }))).toEqual({
      price: "Le prix ne peut pas être négatif.",
    });
    expect(validerSaisie(saisie({ price: "0" }))).toEqual({});
  });

  it("dit toutes les erreurs à la fois, une par champ", () => {
    expect(validerSaisie(saisie({ reference: "", name: "", price: "x" }))).toEqual({
      reference: "Saisis une référence.",
      name: "Saisis un nom.",
      price: "Saisis un nombre.",
    });
  });
});

describe("corpsDepuis", () => {
  it("envoie les textes sans espaces de bord et le prix en nombre", () => {
    expect(
      corpsDepuis(
        saisie({
          reference: "  REF-001 ",
          name: " Stylo bille bleu  ",
          price: " 1,50 ",
          comment: "  Par boîte de dix ",
        })
      )
    ).toEqual({
      reference: "REF-001",
      name: "Stylo bille bleu",
      price: 1.5,
      comment: "Par boîte de dix",
      is_active: true,
    });
  });

  it("envoie null pour un prix et un commentaire laissés vides", () => {
    const corps = corpsDepuis(saisie({ price: "", comment: "   ", is_active: false }));
    expect(corps.price).toBeNull();
    expect(corps.comment).toBeNull();
    expect(corps.is_active).toBe(false);
  });
});
