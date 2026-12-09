import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { PageHeader } from "../components/layout/PageHeader";
import FilAriane from "../components/navigation/FilAriane";
import { CarteRecette } from "../components/recipes/CarteRecette";
import Button from "../components/ui/Button";
import Chip from "../components/ui/Chip";
import LoadingDots from "../components/ui/LoadingDots";
import SearchBar from "../components/ui/SearchBar";
import { useRecipes } from "../hooks/useRecipes";
import { lirePage } from "../lib/pageUrl";
import {
  compteRecettes,
  FAMILLES,
  lireFamille,
  MINUTES_RAPIDE,
  typesDeLaFamille,
} from "../lib/recipe";
import type { Famille } from "../lib/recipe";
import "../styles/views/Recettes.scss";

/* LA LISTE DES RECETTES, comme « Mes recettes » de la maquette : le compte, le titre et la
   recherche en tête, les puces des familles de plats et des filtres, puis la grille des cartes.
   La recherche porte sur le titre ET sur les ingrédients (« ce que j'ai : poireau »). Elle suit le
   patron de la liste des aliments (views/Aliments.tsx) : recherche, filtres et page dans
   l'adresse, chargement avant tout « aucune », panne distincte d'une liste vide. Une recette
   s'ajoute par le bouton « + Recette » de la barre de navigation. */

// Une page de cartes : quelques rangées sur un grand écran.
const LIMIT = 48;

// Le temps laissé à la frappe avant d'interroger le serveur.
const DELAI_FRAPPE = 300;

export default function Recettes() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { recettes, total, loading, error, fetch } = useRecipes();

  // ── Recherche, filtres et page, synchronisés dans l'adresse ──────
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const [famille, setFamille] = useState<Famille | null>(() => lireFamille(searchParams.get("famille")));
  const [rapide, setRapide] = useState(searchParams.get("rapide") === "1");
  const [congelable, setCongelable] = useState(searchParams.get("congelable") === "1");
  const [page, setPage] = useState(() => lirePage(searchParams.get("page")));

  // Une page au-delà de la dernière ramène à la dernière (Aliments).
  const dernierePage = Math.max(1, Math.ceil(total / LIMIT));
  if (!loading && !error && page > dernierePage) setPage(dernierePage);

  const filtree = debouncedSearch !== "" || famille !== null || rapide || congelable;

  // Rien n'est compté avant la réponse du serveur, ni après une panne.
  const compte = loading || error ? "" : compteRecettes(total, filtree);

  const messageVide = error
    ? "Les recettes n'ont pas pu être chargées."
    : filtree
      ? "Aucune recette ne correspond à la recherche."
      : "Aucune recette. Ajoute la première avec « + Recette ».";

  useEffect(() => {
    const p = new URLSearchParams();
    if (page > 1) p.set("page", String(page));
    if (debouncedSearch) p.set("search", debouncedSearch);
    if (famille) p.set("famille", famille);
    if (rapide) p.set("rapide", "1");
    if (congelable) p.set("congelable", "1");
    setSearchParams(p, { replace: true });
  }, [page, debouncedSearch, famille, rapide, congelable, setSearchParams]);

  // Seule une recherche MODIFIÉE ramène en page 1 (Aliments).
  useEffect(() => {
    if (search === debouncedSearch) return;
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, DELAI_FRAPPE);
    return () => clearTimeout(t);
  }, [search, debouncedSearch]);

  const charger = useCallback(
    () =>
      fetch({
        page,
        limit: LIMIT,
        search: debouncedSearch || undefined,
        dish_type: famille ? typesDeLaFamille(famille) : undefined,
        max_minutes: rapide ? MINUTES_RAPIDE : undefined,
        freezable: congelable ? true : undefined,
      }),
    [fetch, page, debouncedSearch, famille, rapide, congelable]
  );

  useEffect(() => {
    void charger();
  }, [charger]);

  // Un filtre changé ramène en page 1 : la page d'avant ne veut plus rien dire.
  const handleFamille = (choisie: Famille | null) => {
    setFamille(choisie);
    setPage(1);
  };

  const handleRapide = () => {
    setRapide(!rapide);
    setPage(1);
  };

  const handleCongelable = () => {
    setCongelable(!congelable);
    setPage(1);
  };

  return (
    <div className="recettes">
      <FilAriane />
      <PageHeader
        title={
          <>
            Mes <em>recettes</em>
          </>
        }
        eyebrow={compte}
        actions={
          <SearchBar
            value={search}
            onChange={setSearch}
            label="Rechercher une recette ou un ingrédient"
          />
        }
      />

      <div className="re-filtres">
        <div className="re-puces" role="group" aria-label="Type de plat">
          <Chip label="Tout" pressed={famille === null} onClick={() => handleFamille(null)} />
          {FAMILLES.map(({ cle, libelle }) => (
            <Chip key={cle} label={libelle} pressed={famille === cle} onClick={() => handleFamille(cle)} />
          ))}
        </div>
        <span className="re-separateur" aria-hidden="true" />
        <div className="re-puces" role="group" aria-label="Filtres">
          <Chip label={`≤ ${MINUTES_RAPIDE} min`} pressed={rapide} onClick={handleRapide} variant="dashed" />
          <Chip label="Congelable" pressed={congelable} onClick={handleCongelable} variant="dashed" />
        </div>
      </div>

      {loading ? (
        <div className="re-etat">
          <LoadingDots />
        </div>
      ) : recettes.length === 0 ? (
        <p className="re-etat">{messageVide}</p>
      ) : (
        <ul className="re-grille">
          {recettes.map((recette) => (
            <li key={recette.id}>
              <CarteRecette recette={recette} />
            </li>
          ))}
        </ul>
      )}

      {!loading && dernierePage > 1 && (
        <nav className="re-pages" aria-label="Pages des recettes">
          <Button
            title="Page précédente"
            variant="secondary"
            size="sm"
            onClick={() => setPage(page - 1)}
            disabled={page <= 1}
          />
          <span className="re-page">
            Page {page} sur {dernierePage}
          </span>
          <Button
            title="Page suivante"
            variant="secondary"
            size="sm"
            onClick={() => setPage(page + 1)}
            disabled={page >= dernierePage}
          />
        </nav>
      )}
    </div>
  );
}
