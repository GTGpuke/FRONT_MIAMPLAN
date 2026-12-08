import { vi } from "vitest";

/* Faux serveur d'API pour les tests d'intégration : `fetch` est remplacé par un routeur qui
   répond selon la méthode et le chemin appelés. La couche http.ts, les API, les hooks, les
   contextes et les vues sont, eux, le VRAI code.

   Pourquoi un routeur plutôt qu'un `fetch` renvoyant une valeur fixe : une vue déclenche
   plusieurs appels (profil, liste, fiche) dans un ordre qui n'est pas garanti. Chaîner des
   `mockResolvedValueOnce` rend les tests dépendants de cet ordre, donc fragiles ; router par URL
   décrit l'état du serveur, pas la séquence des appels. */

export interface AppelEnregistre {
  methode: string;
  url: string;
  corps: unknown;
  entetes: Record<string, string>;
}

interface Reponse {
  statut: number;
  corps: unknown;
  // Texte brut renvoyé sur une erreur : http.ts en extrait le champ `error` du JSON pour
  // alimenter HttpError.detail.
  texte?: string;
}

type Gestionnaire = (appel: AppelEnregistre) => Reponse | Promise<Reponse>;

interface Regle {
  methode: string;
  motif: RegExp;
  gestionnaire: Gestionnaire;
}

export class ServeurFactice {
  private regles: Regle[] = [];
  readonly appels: AppelEnregistre[] = [];

  // Déclare une réponse. La DERNIÈRE règle déclarée qui correspond gagne, ce qui permet de
  // surcharger une réponse par défaut dans un test précis.
  quand(methode: string, chemin: string | RegExp, reponse: Reponse | Gestionnaire): this {
    const motif =
      typeof chemin === "string"
        ? new RegExp(chemin.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
        : chemin;
    const gestionnaire: Gestionnaire = typeof reponse === "function" ? reponse : () => reponse;
    this.regles.unshift({ methode: methode.toUpperCase(), motif, gestionnaire });
    return this;
  }

  get(chemin: string | RegExp, corps: unknown, statut = 200): this {
    return this.quand("GET", chemin, { statut, corps });
  }

  post(chemin: string | RegExp, corps: unknown, statut = 200): this {
    return this.quand("POST", chemin, { statut, corps });
  }

  patch(chemin: string | RegExp, corps: unknown, statut = 200): this {
    return this.quand("PATCH", chemin, { statut, corps });
  }

  // Une suppression répond 204, sans contenu, comme le serveur.
  supprime(chemin: string | RegExp, corps: unknown = null, statut = 204): this {
    return this.quand("DELETE", chemin, { statut, corps });
  }

  // Erreur avec le corps { error } que renvoient tous les contrôleurs du serveur : c'est ce motif
  // que l'écran affiche quand il reprend la raison d'un refus.
  echoue(methode: string, chemin: string | RegExp, statut: number, motif = "Erreur"): this {
    return this.quand(methode, chemin, {
      statut,
      corps: { error: motif },
      texte: JSON.stringify({ error: motif }),
    });
  }

  appelsVers(chemin: string, methode?: string): AppelEnregistre[] {
    return this.appels.filter(
      (appel) =>
        appel.url.includes(chemin) && (methode === undefined || appel.methode === methode)
    );
  }

  installer(): void {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (entree: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof entree === "string" ? entree : entree.toString();
        const methode = (init?.method ?? "GET").toUpperCase();
        const entetesRecues: Record<string, string> = {};
        const brutes = init?.headers as Record<string, string> | undefined;
        if (brutes) {
          for (const [cle, valeur] of Object.entries(brutes)) {
            entetesRecues[cle.toLowerCase()] = String(valeur);
          }
        }
        const corps: unknown = typeof init?.body === "string" ? JSON.parse(init.body) : null;

        const appel: AppelEnregistre = { methode, url, corps, entetes: entetesRecues };
        this.appels.push(appel);

        const regle = this.regles.find(
          (candidate) => candidate.methode === methode && candidate.motif.test(url)
        );
        if (!regle) {
          // Un appel non déclaré est une ERREUR de test, pas un 404 silencieux : sans cela, une
          // vue pourrait appeler une route oubliée et le test passerait quand même.
          throw new Error(
            `Aucune réponse déclarée pour ${methode} ${url}. Déclarez-la avec serveur.get/post/...`
          );
        }

        const { statut, corps: corpsReponse, texte } = await regle.gestionnaire(appel);
        const charge = texte ?? (corpsReponse === null ? "" : JSON.stringify(corpsReponse));
        return {
          ok: statut >= 200 && statut < 300,
          status: statut,
          statusText: statut === 200 ? "OK" : "Error",
          json: async () => corpsReponse,
          text: async () => charge,
          blob: async () => new Blob([charge]),
        } as unknown as Response;
      })
    );
  }
}

// Profil administrateur par défaut. Les noms de champs sont ceux du SCHÉMA DE RÉPONSE du serveur
// (routes d'authentification), et l'identifiant est un vrai UUID, comme en base.
export const PROFIL_ADMIN = {
  id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  email: "camille.rousseau@exemple.invalid",
  name: "Camille Rousseau",
  job_title: null as string | null,
};

// Serveur factice déjà installé, avec la réponse du profil administrateur (chargé par
// UserProvider avant tout rendu).
export function creerServeur(profil: Record<string, unknown> = {}): ServeurFactice {
  const serveur = new ServeurFactice();
  serveur.installer();
  serveur.get("/api/auth/me", { ...PROFIL_ADMIN, ...profil });
  return serveur;
}
