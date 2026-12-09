// Tests unitaires du client HTTP partagé (src/lib/http.ts) : fetch est remplacé par un
// gabarit pour vérifier URL, méthode, en-têtes, corps et normalisation des erreurs.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  HttpError,
  UNAUTHORIZED_EVENT,
  http,
  isSessionExpired,
} from "../../src/lib/http";

// Le module lit VITE_API_URL au chargement : la même expression donne le préfixe attendu.
const BASE = import.meta.env.VITE_API_URL ?? "";

interface ReponseFactice {
  ok: boolean;
  status: number;
  statusText: string;
  json: () => Promise<unknown>;
  text: () => Promise<string>;
  blob: () => Promise<Blob>;
}

function fausseReponse(options: {
  status?: number;
  statusText?: string;
  corpsJson?: unknown;
  corpsTexte?: string;
  blob?: Blob;
} = {}): ReponseFactice {
  const status = options.status ?? 200;
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: options.statusText ?? "",
    json: async () => options.corpsJson ?? {},
    text: async () => options.corpsTexte ?? "",
    blob: async () => options.blob ?? new Blob(),
  };
}

let fetchFactice: ReturnType<typeof vi.fn>;

// Dernier appel enregistré par le gabarit fetch : URL et options d'initialisation.
function dernierAppel(): { url: string; init: RequestInit & { headers: Record<string, string> } } {
  const appel = fetchFactice.mock.calls.at(-1);
  expect(appel).toBeDefined();
  const [url, init] = appel as [string, RequestInit & { headers: Record<string, string> }];
  return { url, init };
}

beforeEach(() => {
  fetchFactice = vi.fn(async () => fausseReponse({ corpsJson: {} }));
  vi.stubGlobal("fetch", fetchFactice);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("http", () => {
  it("préfixe le chemin par l'URL de base et lit le JSON de la réponse", async () => {
    fetchFactice.mockResolvedValueOnce(fausseReponse({ corpsJson: { id: 7 } }));
    const resultat = await http<{ id: number }>("/api/exemple");
    expect(dernierAppel().url).toBe(`${BASE}/api/exemple`);
    expect(resultat).toEqual({ id: 7 });
  });

  it("n'envoie ni méthode ni corps par défaut (GET implicite)", async () => {
    await http("/api/exemple");
    const { init } = dernierAppel();
    expect(init.method).toBeUndefined();
    expect(init.body).toBeUndefined();
  });

  it("pose toujours la clé applicative X-App-Key", async () => {
    await http("/api/exemple");
    const { init } = dernierAppel();
    expect("X-App-Key" in init.headers).toBe(true);
    expect(init.headers["X-App-Key"]).toBe(import.meta.env.VITE_APP_KEY);
  });

  it("sérialise un corps objet en JSON avec le Content-Type adapté", async () => {
    await http("/api/exemple", { method: "POST", body: { nom: "Test", nombre: 3 } });
    const { init } = dernierAppel();
    expect(init.method).toBe("POST");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(init.body).toBe(JSON.stringify({ nom: "Test", nombre: 3 }));
  });

  it("ne pose pas de Content-Type sans corps", async () => {
    await http("/api/exemple", { method: "DELETE" });
    const { init } = dernierAppel();
    expect("Content-Type" in init.headers).toBe(false);
  });

  it("laisse passer un FormData tel quel, sans Content-Type (le navigateur pose le multipart)", async () => {
    const formulaire = new FormData();
    formulaire.append("champ", "valeur");
    await http("/api/exemple", { method: "POST", body: formulaire });
    const { init } = dernierAppel();
    expect(init.body).toBe(formulaire);
    expect("Content-Type" in init.headers).toBe(false);
  });

  it("fusionne les en-têtes de l'appelant après les en-têtes par défaut", async () => {
    await http("/api/exemple", {
      method: "POST",
      body: { a: 1 },
      headers: { Authorization: "Bearer jeton", "Content-Type": "text/plain" },
    });
    const { init } = dernierAppel();
    expect(init.headers.Authorization).toBe("Bearer jeton");
    // L'appelant peut surcharger le Content-Type par défaut.
    expect(init.headers["Content-Type"]).toBe("text/plain");
  });

  it("retourne null sur une réponse 204 sans corps", async () => {
    fetchFactice.mockResolvedValueOnce(fausseReponse({ status: 204 }));
    await expect(http("/api/exemple")).resolves.toBeNull();
  });

  it("jette une HttpError avec statut, message et motif métier sur une erreur JSON", async () => {
    fetchFactice.mockResolvedValueOnce(
      fausseReponse({
        status: 409,
        statusText: "Conflict",
        corpsTexte: JSON.stringify({ error: "Référence déjà utilisée." }),
      })
    );
    const erreur = await http("/api/exemple").catch((e: unknown) => e);
    expect(erreur).toBeInstanceOf(HttpError);
    const httpErreur = erreur as HttpError;
    expect(httpErreur.name).toBe("HttpError");
    expect(httpErreur.status).toBe(409);
    expect(httpErreur.detail).toBe("Référence déjà utilisée.");
    expect(httpErreur.message).toBe('409 Conflict: {"error":"Référence déjà utilisée."}');
  });

  it("laisse le motif à null quand le corps d'erreur n'est pas du JSON", async () => {
    fetchFactice.mockResolvedValueOnce(
      fausseReponse({ status: 502, corpsTexte: "<html>Bad Gateway</html>" })
    );
    const erreur = (await http("/api/exemple").catch((e: unknown) => e)) as HttpError;
    expect(erreur.detail).toBeNull();
  });

  it("laisse le motif à null quand le JSON d'erreur ne porte pas de champ error exploitable", async () => {
    fetchFactice.mockResolvedValueOnce(
      fausseReponse({ status: 400, corpsTexte: JSON.stringify({ message: "autre champ" }) })
    );
    const sansChamp = (await http("/api/exemple").catch((e: unknown) => e)) as HttpError;
    expect(sansChamp.detail).toBeNull();

    fetchFactice.mockResolvedValueOnce(
      fausseReponse({ status: 400, corpsTexte: JSON.stringify({ error: "   " }) })
    );
    const champVide = (await http("/api/exemple").catch((e: unknown) => e)) as HttpError;
    expect(champVide.detail).toBeNull();

    fetchFactice.mockResolvedValueOnce(
      fausseReponse({ status: 400, corpsTexte: JSON.stringify({ error: 42 }) })
    );
    const champNonTexte = (await http("/api/exemple").catch((e: unknown) => e)) as HttpError;
    expect(champNonTexte.detail).toBeNull();
  });

  it("émet l'événement global de session expirée sur un 401", async () => {
    const surEvenement = vi.fn();
    window.addEventListener(UNAUTHORIZED_EVENT, surEvenement);
    fetchFactice.mockResolvedValueOnce(fausseReponse({ status: 401, corpsTexte: "{}" }));
    await expect(http("/api/exemple")).rejects.toBeInstanceOf(HttpError);
    expect(surEvenement).toHaveBeenCalledTimes(1);
    window.removeEventListener(UNAUTHORIZED_EVENT, surEvenement);
  });

  it("n'émet pas l'événement de session expirée sur les autres erreurs", async () => {
    const surEvenement = vi.fn();
    window.addEventListener(UNAUTHORIZED_EVENT, surEvenement);
    fetchFactice.mockResolvedValueOnce(fausseReponse({ status: 500, corpsTexte: "boom" }));
    await expect(http("/api/exemple")).rejects.toBeInstanceOf(HttpError);
    expect(surEvenement).not.toHaveBeenCalled();
    window.removeEventListener(UNAUTHORIZED_EVENT, surEvenement);
  });
});

describe("isSessionExpired", () => {
  it("est vrai uniquement pour une HttpError 401", () => {
    expect(isSessionExpired(new HttpError(401, "401"))).toBe(true);
    expect(isSessionExpired(new HttpError(500, "500"))).toBe(false);
    expect(isSessionExpired(new Error("réseau"))).toBe(false);
    expect(isSessionExpired("texte")).toBe(false);
    expect(isSessionExpired(null)).toBe(false);
  });
});

describe("UNAUTHORIZED_EVENT", () => {
  it("garde sa valeur stable, partagée avec AuthContext", () => {
    expect(UNAUTHORIZED_EVENT).toBe("auth:unauthorized");
  });
});
