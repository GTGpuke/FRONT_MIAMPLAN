import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";
import { useLocation, useNavigate, useNavigationType } from "react-router";
import {
  avecDefilement,
  cheminDe,
  deplacementVers,
  estRacineDuFil,
  filValide,
  suivreNavigation,
  type EtapeDuFil,
} from "../lib/filAriane";
import { FilArianeContext, type GardeDeSortie } from "./filArianeContextDef";
import { CLE_FRISE } from "../lib/identite";

/* LE SUIVI DE LA FRISE, posé une fois autour des écrans.
 *
 * Il écoute chaque navigation, en tient le chemin (lib/filAriane), et le garde dans le stockage de
 * SESSION : un rechargement retrouve sa frise, un nouvel onglet commence la sienne. Il retient aussi
 * le défilement de chaque page, pour la rendre à la hauteur où on l'a quittée.
 */


// Le temps laissé à une page pour charger de quoi défiler jusqu'à sa position d'avant.
const DELAI_RESTAURATION_MS = 5000;
const INTERVALLE_RESTAURATION_MS = 50;

function lireFilStocke(): EtapeDuFil[] {
  const brut = sessionStorage.getItem(CLE_FRISE);
  if (!brut) return [];
  try {
    return filValide(JSON.parse(brut));
  } catch {
    // Valeur abîmée : la frise repart de la page affichée.
    return [];
  }
}

function stockerFil(fil: EtapeDuFil[]): void {
  sessionStorage.setItem(CLE_FRISE, JSON.stringify(fil));
}

// Position de l'entrée affichée dans l'historique, que le routeur note dans history.state.
function indexHistorique(): number | null {
  const idx = (window.history.state as { idx?: unknown } | null)?.idx;
  return typeof idx === "number" ? idx : null;
}

/* Remet la zone à la hauteur voulue. Une page qui charge ses données n'est d'abord pas assez
   longue pour l'atteindre : on réessaie jusqu'à ce qu'elle le soit, sans insister au-delà du délai,
   et on s'arrête dès que la personne fait défiler elle-même. Rend de quoi abandonner. */
function restaurerDefilement(zone: HTMLElement, cible: number): () => void {
  zone.scrollTop = cible;
  if (cible === 0) return () => {};
  const debut = Date.now();
  let minuterie: number | undefined;
  const abandonner = () => {
    window.clearTimeout(minuterie);
    zone.removeEventListener("wheel", abandonner);
    zone.removeEventListener("touchstart", abandonner);
    window.removeEventListener("keydown", abandonner);
  };
  const tenter = () => {
    zone.scrollTop = cible;
    if (Math.abs(zone.scrollTop - cible) <= 1 || Date.now() - debut > DELAI_RESTAURATION_MS) {
      abandonner();
      return;
    }
    minuterie = window.setTimeout(tenter, INTERVALLE_RESTAURATION_MS);
  };
  zone.addEventListener("wheel", abandonner, { passive: true });
  zone.addEventListener("touchstart", abandonner, { passive: true });
  window.addEventListener("keydown", abandonner);
  tenter();
  return abandonner;
}

interface FilArianeProviderProps {
  // La zone qui défile : le contenu de l'application, pas la fenêtre.
  zone: RefObject<HTMLElement | null>;
  children: ReactNode;
}

export function FilArianeProvider({ zone, children }: FilArianeProviderProps) {
  const location = useLocation();
  const type = useNavigationType();
  const navigate = useNavigate();
  const [fil, setFil] = useState<EtapeDuFil[]>(lireFilStocke);
  // La frise à jour, lisible sans attendre un rendu (titres et gardes arrivent dans la foulée).
  const filRef = useRef(fil);
  const defilementRef = useRef(0);
  const gardeRef = useRef<GardeDeSortie | null>(null);
  const premierPassage = useRef(true);
  // De quoi abandonner la restauration du défilement en cours, s'il y en a une.
  const restaurationRef = useRef<(() => void) | null>(null);

  const appliquer = useCallback((suivant: EtapeDuFil[]) => {
    filRef.current = suivant;
    setFil(suivant);
    stockerFil(suivant);
  }, []);

  /* Le défilement de la page affichée, noté à mesure. Au départ de la page (rechargement,
     fermeture), il est rangé avec la frise : le rechargement la rend à la même hauteur. */
  useEffect(() => {
    const el = zone.current;
    if (!el) return;
    const noter = () => {
      defilementRef.current = el.scrollTop;
    };
    const retenir = () => stockerFil(avecDefilement(filRef.current, el.scrollTop));
    el.addEventListener("scroll", noter, { passive: true });
    window.addEventListener("pagehide", retenir);
    return () => {
      el.removeEventListener("scroll", noter);
      window.removeEventListener("pagehide", retenir);
    };
  }, [zone]);

  /* Chaque navigation. En effet de MISE EN PAGE : la nouvelle page est en place, mais pas encore
     peinte, et le défilement noté est toujours celui de la page quittée (le navigateur n'a pas
     encore signalé le sien). Au premier passage, la frise vient du stockage et son défilement
     est le bon : rien n'est noté par-dessus. */
  useLayoutEffect(() => {
    const precedent = premierPassage.current
      ? filRef.current
      : avecDefilement(filRef.current, defilementRef.current);
    premierPassage.current = false;
    const suivant = suivreNavigation(precedent, {
      type,
      cle: location.key,
      idx: indexHistorique(),
      url: location.pathname + location.search,
      racine: estRacineDuFil(location.state),
    });
    appliquer(suivant);
    /* Une adresse remplacée reste la même page, à la même hauteur, et une restauration en cours
       se poursuit : chaque liste remplace son adresse au chargement, justement quand elle est
       encore trop courte pour sa position d'avant. */
    const el = zone.current;
    if (!el || type === "REPLACE") return;
    restaurationRef.current?.();
    // Une page ouverte commence en haut ; une page retrouvée reprend où on l'a quittée.
    const cible = type === "POP" ? suivant[suivant.length - 1].defilement : 0;
    defilementRef.current = cible;
    restaurationRef.current = restaurerDefilement(el, cible);
  }, [location.key, location.pathname, location.search, location.state, type, zone, appliquer]);

  // Plus d'écran, plus rien à restaurer.
  useEffect(() => () => restaurationRef.current?.(), []);

  const naviguerVers = useCallback(
    (cible: EtapeDuFil) => {
      const deplacement = deplacementVers(filRef.current, cible);
      if ("pas" in deplacement) navigate(deplacement.pas);
      else navigate(deplacement.url);
    },
    [navigate]
  );

  const aller = useCallback(
    (cible: EtapeDuFil) => {
      const garde = gardeRef.current;
      if (garde) garde(() => naviguerVers(cible));
      else naviguerVers(cible);
    },
    [naviguerVers]
  );

  const retour = useCallback(() => {
    const precedente = filRef.current[filRef.current.length - 2];
    if (precedente) naviguerVers(precedente);
    else navigate("/");
  }, [naviguerVers, navigate]);

  const nommer = useCallback(
    (chemin: string, titre: string, seulementSiVide: boolean) => {
      let change = false;
      const suivant = filRef.current.map((etape) => {
        if (cheminDe(etape.url) !== chemin || etape.titre === titre) return etape;
        if (seulementSiVide && etape.titre !== null) return etape;
        change = true;
        return { ...etape, titre };
      });
      if (change) appliquer(suivant);
    },
    [appliquer]
  );

  const garder = useCallback((garde: GardeDeSortie | null) => {
    gardeRef.current = garde;
  }, []);

  const valeur = useMemo(
    () => ({ fil, aller, retour, nommer, garder }),
    [fil, aller, retour, nommer, garder]
  );

  return <FilArianeContext.Provider value={valeur}>{children}</FilArianeContext.Provider>;
}
