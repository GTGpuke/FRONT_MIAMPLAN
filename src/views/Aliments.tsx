import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { CreerAlimentModal } from "../components/foods/CreerAlimentModal";
import { PageHeader } from "../components/layout/PageHeader";
import FilAriane from "../components/navigation/FilAriane";
import DataTable from "../components/table/DataTable";
import type { DataTableColumn } from "../components/table/DataTable";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import { PlusIcon } from "../components/ui/icons";
import SearchBar from "../components/ui/SearchBar";
import Tooltip from "../components/ui/Tooltip";
import { useFoods } from "../hooks/useFoods";
import { compteAliments, formatValeur, LIBELLE_SOURCE } from "../lib/food";
import { lirePage } from "../lib/pageUrl";
import type { Food, FoodDetail } from "../types/FoodType";
import "../styles/views/Aliments.scss";

/* LA LISTE DES ALIMENTS : ceux de la table Ciqual et les aliments personnels, cherchés par leur nom
   sans tenir compte des accents. Elle suit le patron de la liste des articles (views/Articles.tsx) :
   recherche et page dans l'adresse, chargement avant tout « aucun », panne distincte d'une liste
   vide. Sa disposition est celle de « Mes recettes » dans la maquette : le compte, le titre, la
   recherche et l'ajout en tête, la liste dans sa carte. Un aliment créé ouvre aussitôt sa fiche,
   où s'ajoutent ses conversions. */

const LIMIT = 25;

// Le temps laissé à la frappe avant d'interroger le serveur.
const DELAI_FRAPPE = 300;

export default function Aliments() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { aliments, total, loading, error, fetch } = useFoods();

  // ── Recherche et pagination, synchronisées dans l'adresse ────────
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const [page, setPage] = useState(() => lirePage(searchParams.get("page")));

  // ── Fenêtre de création ──────────────────────────────────────────
  const [createOpen, setCreateOpen] = useState(false);

  // Une page au-delà de la dernière ramène à la dernière (Articles).
  const dernierePage = Math.max(1, Math.ceil(total / LIMIT));
  if (!loading && !error && page > dernierePage) setPage(dernierePage);

  // Rien n'est compté avant la réponse du serveur, ni après une panne.
  const compte = loading || error ? "" : compteAliments(total, debouncedSearch !== "");

  const messageSansLigne = error
    ? "Les aliments n'ont pas pu être chargés."
    : debouncedSearch
      ? "Aucun aliment ne correspond à la recherche."
      : "Aucun aliment. Importe la table Ciqual ou ajoute un aliment.";

  useEffect(() => {
    const p = new URLSearchParams();
    if (page > 1) p.set("page", String(page));
    if (debouncedSearch) p.set("search", debouncedSearch);
    setSearchParams(p, { replace: true });
  }, [page, debouncedSearch, setSearchParams]);

  // Seule une recherche MODIFIÉE ramène en page 1 (Articles).
  useEffect(() => {
    if (search === debouncedSearch) return;
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, DELAI_FRAPPE);
    return () => clearTimeout(t);
  }, [search, debouncedSearch]);

  const charger = useCallback(
    () => fetch({ page, limit: LIMIT, search: debouncedSearch || undefined }),
    [fetch, page, debouncedSearch]
  );

  useEffect(() => {
    void charger();
  }, [charger]);

  const handleLienClick = (e: React.MouseEvent) => e.stopPropagation();
  const handleCreated = (aliment: FoodDetail) => navigate(`/aliments/${aliment.id}`);

  const columns: DataTableColumn<Food>[] = [
    {
      /* Le nom ouvre la fiche par un VRAI LIEN, qui arrête son propre clic (Articles). Sa source
         le suit en pastille, comme les étiquettes d'une recette de la maquette : les trois
         colonnes tiennent sur un téléphone sans défiler. */
      key: "name",
      label: "Nom",
      minWidth: 126,
      render: (a) => (
        <div className="al-nom">
          <Link to={`/aliments/${a.id}`} className="al-lien" onClick={handleLienClick}>
            {a.name}
          </Link>
          <Badge label={LIBELLE_SOURCE[a.source]} icon={null} />
        </div>
      ),
    },
    {
      key: "kcal_100g",
      label: "Énergie pour 100 g",
      // « 1 234,5 kcal » tient sur une ligne ; le libellé de l'en-tête se replie au besoin.
      width: 104,
      minWidth: 104,
      className: "al-cellule-valeur",
      headerClassName: "al-cellule-valeur",
      render: (a) => formatValeur(a.kcal_100g, "kcal"),
    },
    {
      // Un statut est une PASTILLE, son libellé en infobulle et pour le lecteur d'écran.
      key: "allergens_checked_at",
      label: "Allergènes",
      width: 96,
      className: "al-cellule-statut",
      headerClassName: "al-cellule-statut",
      render: (a) => {
        const libelle = a.allergens_checked_at ? "Vérifiés" : "À vérifier";
        return (
          <Tooltip content={libelle}>
            <Badge
              label=""
              variant={a.allergens_checked_at ? "success" : "warning"}
              ariaLabel={libelle}
            />
          </Tooltip>
        );
      },
    },
  ];

  return (
    <div className="aliments">
      <FilAriane />
      <PageHeader
        title={
          <>
            Mes <em>aliments</em>
          </>
        }
        eyebrow={compte}
        actions={
          <>
            <SearchBar value={search} onChange={setSearch} label="Rechercher un aliment" />
            <Button title="Ajouter un aliment" icon={<PlusIcon />} onClick={() => setCreateOpen(true)} />
          </>
        }
      />

      <div className="al-carte">
        <DataTable
          columns={columns}
          rows={aliments}
          getRowKey={(a) => a.id}
          loading={loading}
          onRowClick={(a) => navigate(`/aliments/${a.id}`)}
          emptyMessage={messageSansLigne}
          pagination={{ page, pageSize: LIMIT, totalItems: total, onPageChange: setPage }}
        />
      </div>

      <CreerAlimentModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={handleCreated}
      />
    </div>
  );
}
