import { afterEach, beforeEach, vi } from "vitest";

/* Le fetch factice des tests du client API (src/api) : chaque test part d'un fetch neuf, qui
   répond par défaut un succès, et le vrai est rendu après lui. Ce qui est éprouvé, c'est ce que
   le client envoie (adresse, méthode, en-têtes, corps) et ce qu'il fait de la réponse. */

// Le client lit VITE_API_URL au chargement : la même expression donne le préfixe attendu.
export const BASE = import.meta.env.VITE_API_URL ?? "";
export const JETON = "jeton-test";

// Une réponse HTTP réduite à ce que lit le client.
export function reponse(statut: number, corps: unknown) {
  return {
    ok: statut >= 200 && statut < 300,
    status: statut,
    statusText: statut === 200 ? "OK" : "Autre",
    json: async () => corps,
    text: async () => JSON.stringify(corps),
    blob: async () => new Blob(),
  };
}

export const reponseJson = (corps: unknown) => reponse(200, corps);

// Réassigné avant chaque test : l'import suit la valeur courante.
export let fetchFactice: ReturnType<typeof vi.fn>;

// À appeler en tête du fichier de test, avec la réponse par défaut du serveur.
export function utiliserFetchFactice(corpsParDefaut: unknown = {}) {
  beforeEach(() => {
    fetchFactice = vi.fn(async () => reponse(200, corpsParDefaut));
    vi.stubGlobal("fetch", fetchFactice);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });
}

// Le dernier appel parti : son adresse et ses options.
export function dernierAppel() {
  const [url, init] = fetchFactice.mock.calls.at(-1) as [
    string,
    RequestInit & { headers: Record<string, string> },
  ];
  return { url, init };
}
