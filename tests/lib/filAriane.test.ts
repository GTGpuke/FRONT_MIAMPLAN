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
    expect(parentsLogiques("/recettes/7")).toEqual(["/recettes"]);
    expect(parentsLogiques("/recettes/a1b2-c3")).toEqual(["/recettes"]);
  });

  it("n'en donne aucune aux pages des onglets", () => {
    for (const racine of ["/", "/recettes", "/gestion-admin", "/profile"]) {
      expect(parentsLogiques(racine)).toEqual([]);
    }
  });

  // Seule la fiche d'une liste connue a un parent : une adresse plus profonde ou inconnue n'en a pas.
  it("n'en invente pas pour une adresse qui n'est pas une fiche", () => {
    expect(parentsLogiques("/recettes/7/details")).toEqual([]);
    expect(parentsLogiques("/inconnue/7")).toEqual([]);
  });
});

describe("titreParDefaut et titreDe", () => {
  it("nomme chaque écran, et « Page » ce qui n'en est pas un", () => {
    expect(titreParDefaut("/")).toBe("Aujourd'hui");
    expect(titreParDefaut("/recettes")).toBe("Recettes");
    expect(titreParDefaut("/recettes/7")).toBe("Recette");
    expect(titreParDefaut("/gestion-admin")).toBe("Gestion Admin");
    expect(titreParDefaut("/profile")).toBe("Mon profil");
    expect(titreParDefaut("/inconnue")).toBe("Page");
  });

  it("préfère le titre donné par la page, et lit le défaut sur le chemin sans paramètres", () => {
    expect(titreDe(etape("/recettes?search=dahl&page=2", 1))).toBe("Recettes");
    expect(titreDe(etape("/recettes/7", 1, { titre: "Dahl de lentilles" }))).toBe(
      "Dahl de lentilles"
    );
  });
});

describe("cheminDe et estRacineDuFil", () => {
  it("sépare le chemin de ses paramètres", () => {
    expect(cheminDe("/recettes?search=été&page=2")).toBe("/recettes");
    expect(cheminDe("/recettes")).toBe("/recettes");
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
    const fil = suivreNavigation([], nav("POP", "/recettes/7", 0));
    expect(fil.map((e) => [e.url, e.idx])).toEqual([
      ["/recettes", null],
      ["/recettes/7", 0],
    ]);
    // Un parent logique n'a jamais été visité : sa clé le dit, et il n'a pas de titre propre.
    expect(fil[0]).toEqual({
      cle: "parent:/recettes",
      idx: null,
      url: "/recettes",
      titre: null,
      defilement: 0,
    });
  });

  it("ajoute la page ouverte au bout du chemin", () => {
    const fil = suivreNavigation([etape("/recettes", 0)], nav("PUSH", "/recettes/7", 1));
    expect(fil.map((e) => e.url)).toEqual(["/recettes", "/recettes/7"]);
  });

  it("retient l'adresse remplacée sur la page affichée, titre et défilement compris", () => {
    const depart = [
      etape("/", 0),
      etape("/recettes", 1, { titre: "Mes recettes", defilement: 120 }),
    ];
    const fil = suivreNavigation(depart, nav("REPLACE", "/recettes?search=été", 1));
    expect(fil[1]).toEqual({
      cle: "k-/recettes?search=été-1",
      idx: 1,
      url: "/recettes?search=été",
      titre: "Mes recettes",
      defilement: 120,
    });
  });

  it("reprend le chemin à une page déjà parcourue au lieu d'en faire une boucle", () => {
    const depart = [
      etape("/", 0),
      etape("/recettes", 1, { titre: "Mes recettes", defilement: 300 }),
      etape("/recettes/7", 2),
    ];
    const fil = suivreNavigation(depart, nav("PUSH", "/recettes", 3));
    expect(fil.map((e) => e.url)).toEqual(["/", "/recettes"]);
    // Une nouvelle visite : le titre reste, le défilement repart d'en haut.
    expect(fil[1]).toMatchObject({ idx: 3, titre: "Mes recettes", defilement: 0 });
  });

  it("remplace la page affichée par une autre comme une page ouverte à sa place", () => {
    // La fiche supprimée laisse la place à sa liste, déjà dans le chemin : le chemin y est repris.
    const depart = [etape("/recettes", 0), etape("/recettes/7", 1)];
    expect(
      suivreNavigation(depart, nav("REPLACE", "/recettes", 1)).map((e) => e.url)
    ).toEqual(["/recettes"]);
    // Une page nouvelle prend la place de la dernière, derrière celles qui restent.
    const autre = [etape("/", 0), etape("/recettes", 1)];
    expect(
      suivreNavigation(autre, nav("REPLACE", "/profile", 1)).map((e) => e.url)
    ).toEqual(["/", "/profile"]);
    // Seule page du chemin : elle repart de ses parents logiques.
    expect(
      suivreNavigation([etape("/gestion-admin", 0)], nav("REPLACE", "/recettes/7", 0)).map(
        (e) => e.url
      )
    ).toEqual(["/recettes", "/recettes/7"]);
  });

  it("revient à une étape connue, avec le défilement qu'elle avait", () => {
    const liste = etape("/recettes", 0, { defilement: 450 });
    const depart = [liste, etape("/recettes/7", 1)];
    const fil = suivreNavigation(depart, { ...nav("POP", "/recettes", 0), cle: liste.cle });
    expect(fil).toEqual([liste]);
  });

  it("repart des parents logiques sur une entrée d'historique inconnue", () => {
    const fil = suivreNavigation([etape("/profile", 0)], nav("POP", "/recettes/7", 5));
    expect(fil.map((e) => [e.url, e.idx])).toEqual([
      ["/recettes", null],
      ["/recettes/7", 5],
    ]);
  });

  it("repart de zéro sur un lien de la barre de navigation", () => {
    const depart = [etape("/recettes", 0), etape("/recettes/7", 1)];
    const fil = suivreNavigation(depart, nav("PUSH", "/gestion-admin", 2, { racine: true }));
    expect(fil.map((e) => e.url)).toEqual(["/gestion-admin"]);
  });
});

describe("deplacementVers", () => {
  const fil = [etape("/recettes", 3), etape("/recettes/7", 5)];

  it("recule dans l'historique vers une étape visitée", () => {
    expect(deplacementVers(fil, fil[0])).toEqual({ pas: -2 });
  });

  it("passe par l'adresse pour un parent logique, ou quand l'historique ne situe pas la page", () => {
    expect(deplacementVers(fil, etape("/recettes", null))).toEqual({ url: "/recettes" });
    const sansIndex = [etape("/recettes", 3), etape("/recettes/7", null)];
    expect(deplacementVers(sansIndex, sansIndex[0])).toEqual({ url: "/recettes" });
    // Une étape qui ne serait pas derrière la page affichée ne fait pas avancer l'historique.
    expect(deplacementVers(fil, etape("/profile", 9))).toEqual({ url: "/profile" });
    expect(deplacementVers([], etape("/profile", 1))).toEqual({ url: "/profile" });
  });
});

describe("avecDefilement", () => {
  it("retient le défilement sur la dernière étape, sans recopier un chemin inchangé", () => {
    const fil = [etape("/recettes", 0), etape("/recettes/7", 1)];
    expect(avecDefilement(fil, 240)[1].defilement).toBe(240);
    expect(avecDefilement(fil, 240)[0]).toBe(fil[0]);
    expect(avecDefilement(fil, 0)).toBe(fil);
    expect(avecDefilement([], 240)).toEqual([]);
  });
});

describe("filValide", () => {
  it("rend une frise qui a la forme attendue", () => {
    const fil = [etape("/recettes", null), etape("/recettes/7", 1, { titre: "Dahl" })];
    expect(filValide(fil)).toBe(fil);
  });

  it("rejette tout ce qui n'en a pas la forme", () => {
    expect(filValide("frise")).toEqual([]);
    expect(filValide(null)).toEqual([]);
    expect(filValide([null])).toEqual([]);
    expect(filValide(["/recettes"])).toEqual([]);
    expect(filValide([{ cle: 1, url: "/", idx: 1, titre: null, defilement: 0 }])).toEqual([]);
    expect(filValide([{ cle: "a", url: 2, idx: 1, titre: null, defilement: 0 }])).toEqual([]);
    expect(filValide([{ cle: "a", url: "/", idx: "1", titre: null, defilement: 0 }])).toEqual([]);
    expect(filValide([{ cle: "a", url: "/", idx: 1, titre: 3, defilement: 0 }])).toEqual([]);
    expect(filValide([{ cle: "a", url: "/", idx: 1, titre: null }])).toEqual([]);
  });
});
