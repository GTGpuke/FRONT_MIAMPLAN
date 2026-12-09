import { cleanup, render, screen, within, type RenderResult } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { it } from "vitest";
import App from "../../src/App";
import { CLE_JETON } from "../../src/lib/identite";

/* Banc d'intégration : monte la VRAIE application (App.tsx, donc le vrai arbre de fournisseurs et
   le vrai routeur) à une URL donnée, avec ou sans session.

   Ce que ces tests couvrent et qu'aucun test unitaire ne voit :
     • le routage réel (une route protégée sans session doit mener à l'écran de connexion) ;
     • la chaîne complète vue → hook → API → http.ts → réponse serveur → rendu ;
     • les en-têtes réellement envoyés (clé applicative, jeton porteur, mot de passe de gestion) ;
     • les enchaînements d'écran (connexion, expiration de session en cours de navigation, retour
       à une liste telle qu'on l'a laissée). */

export const JETON_DE_TEST = "jeton-administrateur-pour-les-tests";

/* Un test d'intégration monte l'application ENTIÈRE : le délai par défaut de Vitest suffit
   quand un fichier tourne seul, mais plus quand les fichiers d'intégration tournent en
   parallèle. Ce délai n'est écrit qu'ici, au lieu d'être recopié dans chaque fichier ; un
   test paramétré (it.each) le reprend par son nom. Le comportement testé, lui, est inchangé. */
export const DELAI_INTEGRATION = 30000;

export function itIntegration(
  titre: string,
  corps: () => Promise<void>,
  delai = DELAI_INTEGRATION
) {
  return it(titre, corps, delai);
}

export interface OptionsBanc {
  // URL de départ (le routeur de l'application est un BrowserRouter : l'historique est posé
  // avant le montage).
  url?: string;
  // Session existante. "aucune" pour arriver déconnecté (écran de connexion).
  session?: "locale" | "onglet" | "aucune";
  jeton?: string;
}

// La session est posée sous la clé de l'application (lib/identite), comme le ferait une connexion.
export function monterApplication(options: OptionsBanc = {}): RenderResult {
  const { url = "/", session = "locale", jeton = JETON_DE_TEST } = options;

  localStorage.clear();
  sessionStorage.clear();
  if (session === "locale") localStorage.setItem(CLE_JETON, jeton);
  if (session === "onglet") sessionStorage.setItem(CLE_JETON, jeton);

  window.history.pushState({}, "", url);
  return render(<App />);
}

/* UN VRAI RECHARGEMENT DE PAGE (F5), par opposition à reinitialiserNavigateur, qui simule un
   onglet neuf. La différence est tout l'intérêt : un F5 démonte l'application et la remonte, mais
   il NE VIDE PAS le stockage de session. C'est ce qui permet de vérifier qu'un écran retrouve sa
   position de travail au lieu de repartir de zéro.
   Le jeton n'est pas reposé : il vit déjà dans le stockage, exactement comme dans un navigateur. */
export function rechargerLaPage(url?: string): RenderResult {
  cleanup();
  if (url !== undefined) window.history.pushState({}, "", url);
  return render(<App />);
}

// Nettoyage du stockage et de l'historique entre deux tests.
export function reinitialiserNavigateur(): void {
  localStorage.clear();
  sessionStorage.clear();
  window.history.pushState({}, "", "/");
}

/* LE FIL DES PAGES PRÉCÉDENTES, à lire seulement, et le bouton « Retour » posé juste à côté, qui
   ramène à la dernière page du fil. */
export async function frise(): Promise<HTMLElement> {
  return screen.findByRole("navigation", { name: "Pages précédentes" });
}

// Le « Retour » cherché à côté du fil : une fenêtre ouverte peut porter un bouton du même nom.
export async function revenir(): Promise<void> {
  const bloc = (await frise()).parentElement as HTMLElement;
  await userEvent.click(within(bloc).getByRole("button", { name: "Retour" }));
}

// La fenêtre ouverte qui porte ce titre : ses champs et ses boutons se cherchent dans elle.
export function fenetreIntitulee(titre: string): HTMLElement {
  return screen.getByRole("heading", { name: titre }).closest(".modal-container") as HTMLElement;
}

// Un onglet de la barre de navigation, cherché DANS elle : la frise porte souvent le même nom.
export function lienDeLaBarre(nom: string | RegExp): HTMLElement {
  return within(screen.getByRole("navigation", { name: "Navigation principale" })).getByRole(
    "link",
    { name: nom }
  );
}

// L'avatar de la barre de navigation, qui ouvre le menu du compte.
export function avatarDuCompte(): HTMLElement {
  return screen.getByRole("button", { name: /^Compte de / });
}

// Une entrée du menu du compte : le profil, la gestion des administrateurs, la déconnexion.
export async function choisirDansLeCompte(entree: string): Promise<void> {
  await userEvent.click(avatarDuCompte());
  await userEvent.click(await screen.findByRole("menuitem", { name: entree }));
}
