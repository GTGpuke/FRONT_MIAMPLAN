// Tests unitaires de la frise des pages parcourues (src/lib/filAriane.ts) : la logique pure, sans
// routeur ni stockage.
import { describe, expect, it } from "vitest";
import {
  avecDefilement,
  cheminDe,
  deplacementVers,
  estRacineDuFil,
  filValide,
  parentsLogiques,
  RACINE_DU_FIL,
  suivreNavigation,
  titreDe,
  titreParDefaut,
  type EtapeDuFil,
  type EvenementDeNavigation,
} from "../../src/lib/filAriane";

function etape(url: string, idx: number | null, surcharge: Partial<EtapeDuFil> = {}): EtapeDuFil {
  return { cle: `k-${url}`, idx, url, titre: null, defilement: 0, ...surcharge };
}

function nav(
  type: EvenementDeNavigation["type"],
  url: string,
  idx: number | null,
  surcharge: Partial<EvenementDeNavigation> = {}
): EvenementDeNavigation {
  return { type, cle: `k-${url}-${idx}`, idx, url, racine: false, ...surcharge };
}

describe("parentsLogiques", () => {
  it("donne sa liste pour parent à une fiche", () => {
    expect(parentsLogiques("/articles/7")).toEqual(["/articles"]);
    expect(parentsLogiques("/articles/a1b2-c3")).toEqual(["/articles"]);
  });

  it("n'en donne aucune aux pages des onglets", () => {
    for (const racine of ["/", "/articles", "/gestion-admin", "/profile"]) {
      expect(parentsLogiques(racine)).toEqual([]);
    }
  });

  // Seule la fiche d'une liste connue a un parent : une adresse plus profonde ou inconnue n'en a pas.
  it("n'en invente pas pour une adresse qui n'est pas une fiche", () => {
    expect(parentsLogiques("/articles/7/details")).toEqual([]);
    expect(parentsLogiques("/inconnue/7")).toEqual([]);
  });
});

describe("titreParDefaut et titreDe", () => {
  it("nomme chaque écran, et « Page » ce qui n'en est pas un", () => {
    expect(titreParDefaut("/")).toBe("Aujourd'hui");
    expect(titreParDefaut("/articles")).toBe("Articles");
    expect(titreParDefaut("/articles/7")).toBe("Article");
    expect(titreParDefaut("/gestion-admin")).toBe("Gestion Admin");
    expect(titreParDefaut("/profile")).toBe("Mon profil");
    expect(titreParDefaut("/inconnue")).toBe("Page");
  });

  it("préfère le titre donné par la page, et lit le défaut sur le chemin sans paramètres", () => {
    expect(titreDe(etape("/articles?search=stylo&page=2", 1))).toBe("Articles");
    expect(titreDe(etape("/articles/7", 1, { titre: "Stylo bille bleu" }))).toBe(
      "Stylo bille bleu"
    );
  });
});

describe("cheminDe et estRacineDuFil", () => {
  it("sépare le chemin de ses paramètres", () => {
    expect(cheminDe("/articles?search=été&page=2")).toBe("/articles");
    expect(cheminDe("/articles")).toBe("/articles");
  });

  it("ne reconnaît que la marque de la barre de navigation", () => {
    expect(estRacineDuFil(RACINE_DU_FIL)).toBe(true);
    expect(estRacineDuFil({ filAriane: "autre" })).toBe(false);
    expect(estRacineDuFil({})).toBe(false);
    expect(estRacineDuFil(null)).toBe(false);
    expect(estRacineDuFil(undefined)).toBe(false);
    expect(estRacineDuFil("racine")).toBe(false);
  });
});

describe("suivreNavigation", () => {
  it("commence le chemin par le parent logique d'une fiche ouverte directement", () => {
    const fil = suivreNavigation([], nav("POP", "/articles/7", 0));
    expect(fil.map((e) => [e.url, e.idx])).toEqual([
      ["/articles", null],
      ["/articles/7", 0],
    ]);
    // Un parent logique n'a jamais été visité : sa clé le dit, et il n'a pas de titre propre.
    expect(fil[0]).toEqual({
      cle: "parent:/articles",
      idx: null,
      url: "/articles",
      titre: null,
      defilement: 0,
    });
  });

  it("ajoute la page ouverte au bout du chemin", () => {
    const fil = suivreNavigation([etape("/articles", 0)], nav("PUSH", "/articles/7", 1));
    expect(fil.map((e) => e.url)).toEqual(["/articles", "/articles/7"]);
  });

  it("retient l'adresse remplacée sur la page affichée, titre et défilement compris", () => {
    const depart = [
      etape("/", 0),
      etape("/articles", 1, { titre: "Mes articles", defilement: 120 }),
    ];
    const fil = suivreNavigation(depart, nav("REPLACE", "/articles?search=été", 1));
    expect(fil[1]).toEqual({
      cle: "k-/articles?search=été-1",
      idx: 1,
      url: "/articles?search=été",
      titre: "Mes articles",
      defilement: 120,
    });
  });

  it("reprend le chemin à une page déjà parcourue au lieu d'en faire une boucle", () => {
    const depart = [
      etape("/", 0),
      etape("/articles", 1, { titre: "Mes articles", defilement: 300 }),
      etape("/articles/7", 2),
    ];
    const fil = suivreNavigation(depart, nav("PUSH", "/articles", 3));
    expect(fil.map((e) => e.url)).toEqual(["/", "/articles"]);
    // Une nouvelle visite : le titre reste, le défilement repart d'en haut.
    expect(fil[1]).toMatchObject({ idx: 3, titre: "Mes articles", defilement: 0 });
  });

  it("remplace la page affichée par une autre comme une page ouverte à sa place", () => {
    // La fiche supprimée laisse la place à sa liste, déjà dans le chemin : le chemin y est repris.
    const depart = [etape("/articles", 0), etape("/articles/7", 1)];
    expect(
      suivreNavigation(depart, nav("REPLACE", "/articles", 1)).map((e) => e.url)
    ).toEqual(["/articles"]);
    // Une page nouvelle prend la place de la dernière, derrière celles qui restent.
    const autre = [etape("/", 0), etape("/articles", 1)];
    expect(
      suivreNavigation(autre, nav("REPLACE", "/profile", 1)).map((e) => e.url)
    ).toEqual(["/", "/profile"]);
    // Seule page du chemin : elle repart de ses parents logiques.
    expect(
      suivreNavigation([etape("/gestion-admin", 0)], nav("REPLACE", "/articles/7", 0)).map(
        (e) => e.url
      )
    ).toEqual(["/articles", "/articles/7"]);
  });

  it("revient à une étape connue, avec le défilement qu'elle avait", () => {
    const liste = etape("/articles", 0, { defilement: 450 });
    const depart = [liste, etape("/articles/7", 1)];
    const fil = suivreNavigation(depart, { ...nav("POP", "/articles", 0), cle: liste.cle });
    expect(fil).toEqual([liste]);
  });

  it("repart des parents logiques sur une entrée d'historique inconnue", () => {
    const fil = suivreNavigation([etape("/profile", 0)], nav("POP", "/articles/7", 5));
    expect(fil.map((e) => [e.url, e.idx])).toEqual([
      ["/articles", null],
      ["/articles/7", 5],
    ]);
  });

  it("repart de zéro sur un lien de la barre de navigation", () => {
    const depart = [etape("/articles", 0), etape("/articles/7", 1)];
    const fil = suivreNavigation(depart, nav("PUSH", "/gestion-admin", 2, { racine: true }));
    expect(fil.map((e) => e.url)).toEqual(["/gestion-admin"]);
  });
});

describe("deplacementVers", () => {
  const fil = [etape("/articles", 3), etape("/articles/7", 5)];

  it("recule dans l'historique vers une étape visitée", () => {
    expect(deplacementVers(fil, fil[0])).toEqual({ pas: -2 });
  });

  it("passe par l'adresse pour un parent logique, ou quand l'historique ne situe pas la page", () => {
    expect(deplacementVers(fil, etape("/articles", null))).toEqual({ url: "/articles" });
    const sansIndex = [etape("/articles", 3), etape("/articles/7", null)];
    expect(deplacementVers(sansIndex, sansIndex[0])).toEqual({ url: "/articles" });
    // Une étape qui ne serait pas derrière la page affichée ne fait pas avancer l'historique.
    expect(deplacementVers(fil, etape("/profile", 9))).toEqual({ url: "/profile" });
    expect(deplacementVers([], etape("/profile", 1))).toEqual({ url: "/profile" });
  });
});

describe("avecDefilement", () => {
  it("retient le défilement sur la dernière étape, sans recopier un chemin inchangé", () => {
    const fil = [etape("/articles", 0), etape("/articles/7", 1)];
    expect(avecDefilement(fil, 240)[1].defilement).toBe(240);
    expect(avecDefilement(fil, 240)[0]).toBe(fil[0]);
    expect(avecDefilement(fil, 0)).toBe(fil);
    expect(avecDefilement([], 240)).toEqual([]);
  });
});

describe("filValide", () => {
  it("rend une frise qui a la forme attendue", () => {
    const fil = [etape("/articles", null), etape("/articles/7", 1, { titre: "Stylo" })];
    expect(filValide(fil)).toBe(fil);
  });

  it("rejette tout ce qui n'en a pas la forme", () => {
    expect(filValide("frise")).toEqual([]);
    expect(filValide(null)).toEqual([]);
    expect(filValide([null])).toEqual([]);
    expect(filValide(["/articles"])).toEqual([]);
    expect(filValide([{ cle: 1, url: "/", idx: 1, titre: null, defilement: 0 }])).toEqual([]);
    expect(filValide([{ cle: "a", url: 2, idx: 1, titre: null, defilement: 0 }])).toEqual([]);
    expect(filValide([{ cle: "a", url: "/", idx: "1", titre: null, defilement: 0 }])).toEqual([]);
    expect(filValide([{ cle: "a", url: "/", idx: 1, titre: 3, defilement: 0 }])).toEqual([]);
    expect(filValide([{ cle: "a", url: "/", idx: 1, titre: null }])).toEqual([]);
  });
});
