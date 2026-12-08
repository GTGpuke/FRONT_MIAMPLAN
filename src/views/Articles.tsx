import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { CreerArticleModal } from "../components/articles/CreerArticleModal";
import { PageHeader } from "../components/layout/PageHeader";
import FilAriane from "../components/navigation/FilAriane";
import DataTable from "../components/table/DataTable";
import type { DataTableColumn } from "../components/table/DataTable";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import CardHeader from "../components/ui/CardHeader";
import { PlusIcon } from "../components/ui/icons";
import SearchBar from "../components/ui/SearchBar";
import Tooltip from "../components/ui/Tooltip";
import { useArticles } from "../hooks/useArticles";
import { formatPriceOrDash } from "../lib/format";
import { lirePage } from "../lib/pageUrl";
import type { Article } from "../types/ArticleType";
import "../styles/views/Articles.scss";

/* LE PATRON D'UNE PAGE DE LISTE, à suivre pour toute nouvelle ressource :
 *   • la recherche et la page vivent dans l'ADRESSE : revenir d'une fiche rend la liste telle
 *     qu'on l'a laissée, et un lien copié ouvre la même vue ;
 *   • la recherche attend la fin de la frappe avant d'interroger le serveur ;
 *   • le tableau reçoit `loading` : il affiche son chargement, jamais « aucun résultat » avant la
 *     première réponse ; une liste qui n'a pas pu être chargée le dit, elle ne se fait pas passer
 *     pour une liste vide ;
 *   • la création vit dans SA fenêtre (CreerArticleModal) : la page sait seulement si elle est
 *     ouverte, et recharge sa liste quand un article est créé.
 */

const LIMIT = 10;

// Le temps laissé à la frappe avant d'interroger le serveur.
const DELAI_FRAPPE = 300;

export default function Articles() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { articles, total, loading, error, fetch } = useArticles();

  // ── Recherche et pagination, synchronisées dans l'adresse ────────
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const [page, setPage] = useState(() => lirePage(searchParams.get("page")));

  // ── Fenêtre de création ──────────────────────────────────────────
  const [createOpen, setCreateOpen] = useState(false);

  /* Une page au-delà de la dernière (adresse recopiée, dernier article d'une page supprimé)
     ramène à la dernière : sans cela, le tableau dirait « aucun article » sur une liste qui en a.
     L'ajustement se fait au rendu, une fois le total connu, et la page corrigée se recharge. */
  const dernierePage = Math.max(1, Math.ceil(total / LIMIT));
  if (!loading && !error && page > dernierePage) setPage(dernierePage);

  // Ce que dit le tableau quand il n'a aucune ligne : une panne, une recherche sans résultat, ou rien.
  const messageSansLigne = error
    ? "Les articles n'ont pas pu être chargés."
    : debouncedSearch
      ? "Aucun article ne correspond à la recherche."
      : "Aucun article.";

  useEffect(() => {
    const p = new URLSearchParams();
    if (page > 1) p.set("page", String(page));
    if (debouncedSearch) p.set("search", debouncedSearch);
    setSearchParams(p, { replace: true });
  }, [page, debouncedSearch, setSearchParams]);

  /* Seule une recherche MODIFIÉE ramène en page 1. Au montage, celle lue dans l'adresse est déjà
     appliquée, et la page avec elle : la remettre à 1 renverrait toujours en tête de liste au
     retour d'une fiche, et chargerait la liste deux fois. */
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

  const columns: DataTableColumn<Article>[] = [
    {
      key: "reference",
      label: "Référence",
      width: "20%",
      minWidth: 120,
      render: (a) => <span className="ar-ref">{a.reference}</span>,
    },
    {
      key: "name",
      label: "Nom",
      minWidth: 200,
      className: "data-table__cell--name",
      /* Le nom ouvre la fiche par un VRAI LIEN : le clic sur la ligne sert la souris, le lien
         donne au lecteur d'écran un rôle et un nom. Il arrête son propre clic, sans quoi la ligne
         naviguerait une seconde fois. */
      render: (a) => (
        <Link to={`/articles/${a.id}`} className="ar-lien" onClick={handleLienClick}>
          {a.name}
        </Link>
      ),
    },
    {
      key: "price",
      label: "Prix",
      width: "14%",
      minWidth: 100,
      className: "ar-cellule-montant",
      headerClassName: "ar-cellule-montant",
      render: (a) => formatPriceOrDash(a.price),
    },
    {
      /* Dans un tableau, un statut est une PASTILLE, jamais un texte : la couleur se lit d'un coup
         d'œil sur toute la colonne, et le libellé reste à portée, en infobulle. */
      key: "is_active",
      label: "Statut",
      width: 90,
      className: "ar-cellule-statut",
      headerClassName: "ar-cellule-statut",
      render: (a) => (
        <Tooltip content={a.is_active ? "Actif" : "Inactif"}>
          <Badge
            label=""
            variant={a.is_active ? "success" : "default"}
            ariaLabel={a.is_active ? "Actif" : "Inactif"}
          />
        </Tooltip>
      ),
    },
  ];

  return (
    <div className="articles">
      <FilAriane />
      <PageHeader title="Articles" />

      <div className="ar-carte">
        <CardHeader
          title="Liste des articles"
          search={
            <SearchBar value={search} onChange={setSearch} label="Rechercher un article (nom, référence)" />
          }
          actions={
            <Button
              title="Ajouter un article"
              icon={<PlusIcon />}
              size="sm"
              onClick={() => setCreateOpen(true)}
            />
          }
        />

        <DataTable
          columns={columns}
          rows={articles}
          getRowKey={(a) => a.id}
          loading={loading}
          onRowClick={(a) => navigate(`/articles/${a.id}`)}
          emptyMessage={messageSansLigne}
          pagination={{ page, pageSize: LIMIT, totalItems: total, onPageChange: setPage }}
        />
      </div>

      <CreerArticleModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => void charger()}
      />
    </div>
  );
}
