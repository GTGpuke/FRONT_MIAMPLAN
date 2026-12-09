import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect } from "vitest";
import { CLE_JETON } from "../../src/lib/identite";
import {
  choisirDansLeCompte,
  itIntegration,
  JETON_DE_TEST,
  monterApplication,
  reinitialiserNavigateur,
} from "./banc";
import { reponseRetenue, unePageDeRecettes } from "./gabarits";
import { creerServeur, PROFIL_ADMIN, type ServeurFactice } from "./serveurFactice";

/* Tests d'INTÉGRATION de la session : arrivée avec ou sans jeton, connexion, « se souvenir de
   moi », expiration (401) et serveur indisponible, sur la vraie application (App.tsx) et le vrai
   routeur. Seul le serveur est doublé. */

let serveur: ServeurFactice;

beforeEach(() => {
  serveur = creerServeur();
});

afterEach(() => {
  reinitialiserNavigateur();
});

async function saisirIdentifiants(email: string, motDePasse: string) {
  await screen.findByRole("heading", { name: "Connexion" });
  await userEvent.type(screen.getByLabelText("Email"), email);
  await userEvent.type(screen.getByLabelText("Mot de passe"), motDePasse);
}

async function seConnecter(email = "camille.rousseau@exemple.invalid", motDePasse = "Admin1234!") {
  await saisirIdentifiants(email, motDePasse);
  await userEvent.click(screen.getByRole("button", { name: "Connexion" }));
}

describe("arrivée sur une route protégée", () => {
  itIntegration("sans session : l'écran de connexion s'affiche, et AUCUN appel n'est tenté", async () => {
    monterApplication({ url: "/recettes", session: "aucune" });

    expect(await screen.findByRole("heading", { name: "Connexion" })).toBeInTheDocument();
    expect(serveur.appels).toHaveLength(0);
    // Sans expiration à signaler, aucun avertissement de session.
    expect(screen.queryByText(/Ta session a expiré/)).toBeNull();
  });

  itIntegration("avec session : le profil est lu avec le jeton porteur et la clé applicative", async () => {
    monterApplication({ url: "/", session: "locale" });

    expect(await screen.findByRole("heading", { name: "Aujourd'hui", level: 1 })).toBeInTheDocument();
    const appel = serveur.appelsVers("/api/auth/me")[0];
    expect(appel.entetes.authorization).toBe(`Bearer ${JETON_DE_TEST}`);
    // La clé applicative est posée par http.ts sur TOUS les appels : sans elle, le serveur
    // répond 401 avant même l'authentification.
    expect("x-app-key" in appel.entetes).toBe(true);
  });

  itIntegration("une session de l'ONGLET (sans « se souvenir de moi ») ouvre aussi l'application", async () => {
    monterApplication({ url: "/", session: "onglet" });

    expect(await screen.findByRole("heading", { name: "Aujourd'hui", level: 1 })).toBeInTheDocument();
    expect(serveur.appelsVers("/api/auth/me")[0].entetes.authorization).toBe(
      `Bearer ${JETON_DE_TEST}`
    );
  });

  itIntegration("l'écran de chargement tient tant que le profil n'est pas arrivé", async () => {
    const profil = reponseRetenue<typeof PROFIL_ADMIN>();
    serveur.quand("GET", "/api/auth/me", async () => ({ statut: 200, corps: await profil.promesse }));
    monterApplication({ url: "/", session: "locale" });

    expect(await screen.findByText("Connexion en cours")).toBeInTheDocument();
    expect(screen.getByText("MiamPlan")).toHaveClass("loading-title");
    // Ni l'écran de connexion ni l'application ne se montrent avant la réponse.
    expect(screen.queryByRole("heading", { name: "Connexion" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Aujourd'hui" })).toBeNull();

    profil.livrer(PROFIL_ADMIN);
    expect(await screen.findByRole("heading", { name: "Aujourd'hui", level: 1 })).toBeInTheDocument();
    expect(screen.queryByText("Connexion en cours")).toBeNull();
  });
});

describe("serveur indisponible au chargement du profil", () => {
  /* `window.location.reload` n'est pas remplaçable par un espion sous jsdom (les membres de
     Location sont non configurables). Les deux rappels sont donc exercés pour de vrai et
     vérifiés par leurs effets observables : l'écran reste en place et la session survit pour
     « Réessayer », la session est purgée pour « Se déconnecter ». */
  itIntegration("une panne (500) affiche « Service indisponible », sans fermer la session", async () => {
    serveur.echoue("GET", "/api/auth/me", 500, "Erreur interne du serveur.");
    monterApplication({ url: "/", session: "locale" });

    expect(
      await screen.findByRole("heading", { name: "Service indisponible", level: 1 })
    ).toBeInTheDocument();
    expect(screen.getByText(/Impossible de joindre le serveur/)).toBeInTheDocument();
    // Une panne n'est pas une expiration : le jeton reste, et l'écran de connexion ne s'affiche pas.
    expect(localStorage.getItem(CLE_JETON)).toBe(JETON_DE_TEST);
    expect(screen.queryByRole("heading", { name: "Connexion" })).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(localStorage.getItem(CLE_JETON)).toBe(JETON_DE_TEST);
    expect(screen.getByRole("heading", { name: "Service indisponible" })).toBeInTheDocument();
  });

  itIntegration("un serveur injoignable (réseau coupé) affiche le même écran", async () => {
    serveur.quand("GET", "/api/auth/me", () => {
      throw new TypeError("Failed to fetch");
    });
    monterApplication({ url: "/", session: "onglet" });

    expect(
      await screen.findByRole("heading", { name: "Service indisponible", level: 1 })
    ).toBeInTheDocument();
    expect(sessionStorage.getItem(CLE_JETON)).toBe(JETON_DE_TEST);
  });

  itIntegration("« Se déconnecter » purge la session depuis l'écran de panne", async () => {
    serveur.echoue("GET", "/api/auth/me", 500, "Erreur interne du serveur.");
    monterApplication({ url: "/", session: "locale" });

    await screen.findByRole("heading", { name: "Service indisponible", level: 1 });
    await userEvent.click(screen.getByRole("button", { name: "Se déconnecter" }));

    await waitFor(() => {
      expect(localStorage.getItem(CLE_JETON)).toBeNull();
    });
    expect(sessionStorage.getItem(CLE_JETON)).toBeNull();
  });
});

describe("expiration de la session (401)", () => {
  itIntegration("un jeton expiré dès le profil ferme la session et ramène à la connexion", async () => {
    // Chaîne complète : http.ts émet l'événement global, AuthContext purge le stockage,
    // UserProvider retombe sur l'écran de connexion.
    serveur.echoue("GET", "/api/auth/me", 401, "Jeton invalide ou expiré.");
    monterApplication({ url: "/", session: "locale" });

    expect(await screen.findByRole("heading", { name: "Connexion" })).toBeInTheDocument();
    expect(
      screen.getByText("Ta session a expiré, reconnecte-toi.")
    ).toBeInTheDocument();
    expect(localStorage.getItem(CLE_JETON)).toBeNull();
    expect(sessionStorage.getItem(CLE_JETON)).toBeNull();
    // Ce n'est pas une panne : l'écran « Service indisponible » ne s'affiche pas.
    expect(screen.queryByRole("heading", { name: "Service indisponible" })).toBeNull();
  });

  itIntegration("un 401 en cours de navigation ferme la session, sans toast d'erreur par-dessus", async () => {
    serveur.echoue("GET", "/api/recipes", 401, "Jeton invalide ou expiré.");
    monterApplication({ url: "/recettes", session: "onglet" });

    expect(await screen.findByRole("heading", { name: "Connexion" })).toBeInTheDocument();
    expect(
      screen.getByText("Ta session a expiré, reconnecte-toi.")
    ).toBeInTheDocument();
    expect(sessionStorage.getItem(CLE_JETON)).toBeNull();
    // La déconnexion suffit : aucun « Erreur lors du chargement des recettes. » ne s'y ajoute.
    expect(screen.queryByText("Erreur lors du chargement des recettes.")).toBeNull();
  });

  itIntegration("après une expiration, une reconnexion rouvre l'application et efface l'avertissement", async () => {
    let expire = true;
    serveur.quand("GET", "/api/auth/me", () =>
      expire
        ? { statut: 401, corps: null, texte: JSON.stringify({ error: "Jeton invalide ou expiré." }) }
        : { statut: 200, corps: PROFIL_ADMIN }
    );
    serveur.post("/api/auth/login", { token: "jeton-tout-neuf" });
    monterApplication({ url: "/", session: "locale" });

    await screen.findByText("Ta session a expiré, reconnecte-toi.");
    expire = false;
    await seConnecter();

    expect(await screen.findByRole("heading", { name: "Aujourd'hui", level: 1 })).toBeInTheDocument();
    expect(screen.queryByText(/Ta session a expiré/)).toBeNull();
    expect(sessionStorage.getItem(CLE_JETON)).toBe("jeton-tout-neuf");
  });

  itIntegration("un refus de connexion prend la place de l'avertissement d'expiration", async () => {
    serveur.echoue("GET", "/api/auth/me", 401, "Jeton invalide ou expiré.");
    serveur.echoue("POST", "/api/auth/login", 401, "Identifiants invalides.");
    monterApplication({ url: "/", session: "locale" });

    await screen.findByText("Ta session a expiré, reconnecte-toi.");
    await seConnecter();

    expect(await screen.findByText("Email ou mot de passe incorrect.")).toBeInTheDocument();
    expect(screen.queryByText(/Ta session a expiré/)).toBeNull();
  });
});

describe("connexion depuis l'écran de connexion", () => {
  itIntegration("une connexion réussie ouvre l'accueil et garde le jeton pour l'onglet", async () => {
    serveur.post("/api/auth/login", { token: "jeton-tout-neuf" });
    monterApplication({ url: "/", session: "aucune" });

    await seConnecter();

    expect(await screen.findByRole("heading", { name: "Aujourd'hui", level: 1 })).toBeInTheDocument();
    // Case « se souvenir de moi » décochée : le jeton vit dans la session de l'onglet.
    expect(sessionStorage.getItem(CLE_JETON)).toBe("jeton-tout-neuf");
    expect(localStorage.getItem(CLE_JETON)).toBeNull();
    // Le profil est lu avec le jeton reçu, pas avec un ancien.
    expect(serveur.appelsVers("/api/auth/me")[0].entetes.authorization).toBe(
      "Bearer jeton-tout-neuf"
    );
  });

  itIntegration("« Se souvenir de moi » coché conserve le jeton après fermeture (stockage local)", async () => {
    serveur.post("/api/auth/login", { token: "jeton-persistant" });
    monterApplication({ url: "/", session: "aucune" });

    await saisirIdentifiants("camille.rousseau@exemple.invalid", "Admin1234!");
    await userEvent.click(screen.getByRole("checkbox", { name: "Se souvenir de moi" }));
    await userEvent.click(screen.getByRole("button", { name: "Connexion" }));

    await waitFor(() => {
      expect(localStorage.getItem(CLE_JETON)).toBe("jeton-persistant");
    });
    expect(sessionStorage.getItem(CLE_JETON)).toBeNull();
    expect(serveur.appelsVers("/api/auth/login")[0].corps).toMatchObject({ remember: true });
  });

  itIntegration("la requête porte l'adresse, le mot de passe et la mémorisation, sans jeton", async () => {
    serveur.post("/api/auth/login", { token: "jeton" });
    monterApplication({ url: "/", session: "aucune" });

    await seConnecter();

    await waitFor(() => {
      expect(serveur.appelsVers("/api/auth/login")).toHaveLength(1);
    });
    const appel = serveur.appelsVers("/api/auth/login")[0];
    expect(appel.methode).toBe("POST");
    expect(appel.corps).toEqual({
      email: "camille.rousseau@exemple.invalid",
      password: "Admin1234!",
      remember: false,
    });
    expect("authorization" in appel.entetes).toBe(false);
    expect("x-app-key" in appel.entetes).toBe(true);
  });

  /* L'adresse part SANS ses espaces de bord : un clavier mobile, un gestionnaire de mots de
     passe ou un copier-coller en ajoute une sans qu'elle se voie. Le mot de passe, lui, n'est
     jamais touché : une espace peut en faire partie. */
  itIntegration("l'adresse part sans espaces de bord, le mot de passe tel quel", async () => {
    serveur.post("/api/auth/login", { token: "jeton" });
    monterApplication({ url: "/", session: "aucune" });

    await seConnecter("  camille.rousseau@exemple.invalid ", " Mot de passe 1! ");

    await waitFor(() => {
      expect(serveur.appelsVers("/api/auth/login")).toHaveLength(1);
    });
    expect(serveur.appelsVers("/api/auth/login")[0].corps).toEqual({
      email: "camille.rousseau@exemple.invalid",
      password: " Mot de passe 1! ",
      remember: false,
    });
  });

  itIntegration("un champ laissé vide est dit sous lui, sans appel au serveur", async () => {
    // Le serveur aurait refusé l'envoi comme des identifiants faux : l'écran le dit lui-même.
    monterApplication({ url: "/", session: "aucune" });

    await screen.findByRole("heading", { name: "Connexion" });
    await userEvent.click(screen.getByRole("button", { name: "Connexion" }));

    expect(await screen.findByText("Saisis ton adresse email.")).toBeInTheDocument();
    expect(screen.getByText("Saisis ton mot de passe.")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
    expect(serveur.appelsVers("/api/auth/login")).toHaveLength(0);

    // Une saisie efface l'erreur de son champ, et seulement la sienne.
    await userEvent.type(screen.getByLabelText("Email"), "a");
    expect(screen.queryByText("Saisis ton adresse email.")).not.toBeInTheDocument();
    expect(screen.getByText("Saisis ton mot de passe.")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Mot de passe"), "x");
    expect(screen.queryByText("Saisis ton mot de passe.")).not.toBeInTheDocument();
  });

  // Une adresse faite d'espaces n'est pas une adresse : rien ne part.
  itIntegration("une adresse faite d'espaces est refusée comme une adresse vide", async () => {
    monterApplication({ url: "/", session: "aucune" });

    await saisirIdentifiants("   ", "Admin1234!");
    await userEvent.click(screen.getByRole("button", { name: "Connexion" }));

    expect(await screen.findByText("Saisis ton adresse email.")).toBeInTheDocument();
    expect(screen.queryByText("Saisis ton mot de passe.")).toBeNull();
    expect(serveur.appels).toHaveLength(0);
  });
});

describe("connexion refusée", () => {
  /* ⚠ UN REFUS D'IDENTIFIANTS RESTE VAGUE (anti-énumération) : le serveur répond 401 que
     l'adresse soit inconnue ou le mot de passe faux, et l'écran ne reprend JAMAIS son motif. */
  itIntegration("un refus (401) affiche un message vague et fermable, sans ouvrir de session", async () => {
    serveur.echoue("POST", "/api/auth/login", 401, "Identifiants invalides.");
    monterApplication({ url: "/", session: "aucune" });

    await seConnecter("camille.rousseau@exemple.invalid", "mauvais");

    expect(await screen.findByText("Email ou mot de passe incorrect.")).toBeInTheDocument();
    expect(screen.queryByText("Identifiants invalides.")).toBeNull();
    expect(sessionStorage.getItem(CLE_JETON)).toBeNull();
    expect(localStorage.getItem(CLE_JETON)).toBeNull();
    // Un 401 à la connexion n'est pas une session expirée : aucun avertissement de session.
    expect(screen.queryByText(/Ta session a expiré/)).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Fermer" }));
    await waitFor(() => {
      expect(screen.queryByText("Email ou mot de passe incorrect.")).toBeNull();
    });
  });

  itIntegration("une saisie refusée par le schéma du serveur (400) reste tout aussi vague", async () => {
    serveur.echoue("POST", "/api/auth/login", 400, "body/email must match format \"email\"");
    monterApplication({ url: "/", session: "aucune" });

    await seConnecter("camille", "mauvais");

    expect(await screen.findByText("Email ou mot de passe incorrect.")).toBeInTheDocument();
    expect(screen.queryByText(/must match format/)).toBeNull();
  });

  itIntegration("trop de tentatives (429) le dit, sans le confondre avec un mot de passe faux", async () => {
    serveur.echoue("POST", "/api/auth/login", 429, "Trop de tentatives de connexion.");
    monterApplication({ url: "/", session: "aucune" });

    await seConnecter("camille.rousseau@exemple.invalid", "mauvais");

    expect(
      await screen.findByText("Trop de tentatives de connexion. Réessaie dans quelques minutes.")
    ).toBeInTheDocument();
    expect(screen.queryByText("Email ou mot de passe incorrect.")).toBeNull();
  });

  itIntegration("une panne du serveur est dite comme telle, jamais comme un mot de passe faux", async () => {
    serveur.echoue("POST", "/api/auth/login", 500, "Erreur interne du serveur.");
    monterApplication({ url: "/", session: "aucune" });

    await seConnecter();

    expect(
      await screen.findByText(
        "Connexion impossible pour le moment. Réessaie dans quelques instants."
      )
    ).toBeInTheDocument();
    expect(screen.queryByText("Email ou mot de passe incorrect.")).toBeNull();
    // Le bouton sort de son état de chargement : une nouvelle tentative est possible.
    expect(screen.getByRole("button", { name: "Connexion" })).toBeEnabled();
  });

  itIntegration("un serveur injoignable (réseau coupé) est dit comme une panne", async () => {
    serveur.quand("POST", "/api/auth/login", () => {
      throw new TypeError("Failed to fetch");
    });
    monterApplication({ url: "/", session: "aucune" });

    await seConnecter();

    expect(
      await screen.findByText(
        "Connexion impossible pour le moment. Réessaie dans quelques instants."
      )
    ).toBeInTheDocument();
  });

  itIntegration("une nouvelle tentative efface le message de la précédente", async () => {
    const reponse = reponseRetenue<{ token: string }>();
    let essais = 0;
    serveur.quand("POST", "/api/auth/login", async () => {
      essais += 1;
      if (essais === 1) {
        return { statut: 401, corps: null, texte: JSON.stringify({ error: "Identifiants invalides." }) };
      }
      return { statut: 200, corps: await reponse.promesse };
    });
    monterApplication({ url: "/", session: "aucune" });

    await seConnecter("camille.rousseau@exemple.invalid", "mauvais");
    await screen.findByText("Email ou mot de passe incorrect.");

    await userEvent.click(screen.getByRole("button", { name: "Connexion" }));
    // Pendant le second essai, le refus du premier ne reste pas affiché.
    await waitFor(() => {
      expect(screen.queryByText("Email ou mot de passe incorrect.")).toBeNull();
    });
    reponse.livrer({ token: "jeton-du-second-essai" });
    expect(await screen.findByRole("heading", { name: "Aujourd'hui", level: 1 })).toBeInTheDocument();
  });
});

describe("déconnexion", () => {
  itIntegration("se confirme, purge le jeton et ramène à la connexion sans avertissement", async () => {
    monterApplication({ url: "/", session: "locale" });
    await screen.findByRole("heading", { name: "Aujourd'hui", level: 1 });

    await choisirDansLeCompte("Déconnexion");
    expect(
      await screen.findByText("Ta session se ferme : il faudra te reconnecter pour revenir dans l'application.")
    ).toBeInTheDocument();
    // Tant que la confirmation n'est pas donnée, la session tient.
    expect(localStorage.getItem(CLE_JETON)).toBe(JETON_DE_TEST);

    await userEvent.click(screen.getByRole("button", { name: "Se déconnecter" }));

    expect(await screen.findByRole("heading", { name: "Connexion" })).toBeInTheDocument();
    expect(localStorage.getItem(CLE_JETON)).toBeNull();
    // Une déconnexion voulue n'est pas une expiration.
    expect(screen.queryByText(/Ta session a expiré/)).toBeNull();
  });

  itIntegration("s'abandonne sans rien fermer", async () => {
    serveur.get("/api/recipes", unePageDeRecettes());
    monterApplication({ url: "/recettes", session: "locale" });
    await screen.findByText("Dahl de lentilles corail, au lait de coco");

    await choisirDansLeCompte("Déconnexion");
    await screen.findByText("Ta session se ferme : il faudra te reconnecter pour revenir dans l'application.");
    await userEvent.click(screen.getByRole("button", { name: "Annuler" }));

    await waitFor(() => {
      expect(screen.queryByText("Ta session se ferme : il faudra te reconnecter pour revenir dans l'application.")).toBeNull();
    });
    expect(localStorage.getItem(CLE_JETON)).toBe(JETON_DE_TEST);
    expect(screen.getByText("Dahl de lentilles corail, au lait de coco")).toBeInTheDocument();
  });
});
