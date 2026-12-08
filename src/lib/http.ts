// Vide par défaut → appels en relatif (/api/...) sur la même origine, proxifiés vers le backend par nginx.
// Sans le `?? ""`, une variable non définie produirait une URL « undefined/api/... » → requêtes cassées.
const BASE_URL = import.meta.env.VITE_API_URL ?? "";
const APP_KEY = import.meta.env.VITE_APP_KEY;

// Événement global émis quand le backend répond 401 (token expiré ou invalide).
// AuthContext l'écoute pour fermer proprement la session en cours.
export const UNAUTHORIZED_EVENT = "auth:unauthorized";

export class HttpError extends Error {
  readonly status: number;
  /* Motif métier renvoyé par le backend (champ `error` du corps JSON), null si le corps n'en
     porte pas : permet d'afficher la raison exacte d'un refus (400/409) sans dupliquer les
     libellés côté front. */
  readonly detail: string | null;
  constructor(status: number, message: string, detail: string | null = null) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.detail = detail;
  }
}

// L'en-tête du jeton de session, commun à tous les modules d'API.
export const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

// Vrai si l'erreur est un 401 : la fin de session est déjà gérée globalement (AuthContext),
// les hooks s'en servent pour ne pas empiler un toast d'erreur par-dessus la déconnexion.
export function isSessionExpired(err: unknown): boolean {
  return err instanceof HttpError && err.status === 401;
}

type HttpOptions = Omit<RequestInit, "body"> & { body?: unknown };

// Extrait le champ `error` d'un corps d'erreur JSON (convention de tous les contrôleurs backend).
// Retourne null si le corps n'est pas du JSON ou ne porte pas de motif exploitable.
function errorDetail(text: string): string | null {
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed && typeof parsed === "object" && "error" in parsed) {
      const { error } = parsed as { error?: unknown };
      if (typeof error === "string" && error.trim().length > 0) return error;
    }
  } catch {
    /* Corps non JSON (page d'erreur nginx, timeout) : aucun motif à afficher. */
  }
  return null;
}

// Exécute la requête et normalise les erreurs.
async function request(path: string, { body, headers, ...opts }: HttpOptions): Promise<Response> {
  // FormData est envoyé tel quel : le navigateur pose lui-même le Content-Type multipart (boundary).
  const isFormData = body instanceof FormData;
  const res = await fetch(`${BASE_URL}${path}`, {
    ...opts,
    headers: {
      ...(body !== undefined && !isFormData ? { "Content-Type": "application/json" } : {}),
      "X-App-Key": APP_KEY,
      ...headers,
    },
    body: isFormData ? (body as FormData) : body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const text = await res.text();
    if (res.status === 401) {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    throw new HttpError(res.status, `${res.status} ${res.statusText}: ${text}`, errorDetail(text));
  }

  return res;
}

export async function http<T = unknown>(path: string, opts: HttpOptions = {}): Promise<T> {
  const res = await request(path, opts);
  if (res.status === 204) return null as T;
  return res.json() as Promise<T>;
}
