import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { CreerAdminModal } from "../components/admins/CreerAdminModal";
import { ModifierAdminModal } from "../components/admins/ModifierAdminModal";
import { SupprimerAdminModal } from "../components/admins/SupprimerAdminModal";
import { PageHeader } from "../components/layout/PageHeader";
import FilAriane from "../components/navigation/FilAriane";
import DataTable from "../components/table/DataTable";
import type { DataTableColumn } from "../components/table/DataTable";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import CardHeader from "../components/ui/CardHeader";
import { PencilIcon, PlusIcon, TrashIcon, UserIcon } from "../components/ui/icons";
import SearchBar from "../components/ui/SearchBar";
import Tooltip from "../components/ui/Tooltip";
import { useUserContext } from "../contexts/UserContext";
import { useAdmins } from "../hooks/useAdmins";
import { lireTri } from "../lib/pageUrl";
import type { Admin } from "../types/AdminType";
import "../styles/views/GestionAdmin.scss";

/* La liste des administrateurs. Créer, modifier et supprimer vivent chacun dans SA fenêtre
   (components/admins) : la page sait seulement laquelle est ouverte, et sur quelle ligne. Comme
   pour les articles, la recherche et le tri vivent dans l'adresse : revenir à la liste la rend
   telle qu'on l'a laissée, et un lien copié ouvre la même vue. */

type SortKey = "name";
const COLONNES_TRIABLES: readonly SortKey[] = ["name"];

const MOTIF_PROPRE_COMPTE = "Tu ne peux pas supprimer ton propre compte";

export default function GestionAdmin() {
  const { user, setUser } = useUserContext();
  const { admins, loading, error, fetch: reloadAdmins } = useAdmins();
  const [searchParams, setSearchParams] = useSearchParams();

  // ── Recherche et tri, synchronisés dans l'adresse ────────────────
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [sort, setSort] = useState(() =>
    lireTri(searchParams.get("sort"), searchParams.get("direction"), COLONNES_TRIABLES)
  );

  // ── Fenêtres : laquelle est ouverte, et sur quelle ligne ─────────
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Admin | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Admin | null>(null);

  // Liste filtrée et triée dans le navigateur : le volume est réduit, tout est chargé.
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = q
      ? admins.filter(
          (a) =>
            a.name.toLowerCase().includes(q) ||
            a.email.toLowerCase().includes(q) ||
            (a.job_title ?? "").toLowerCase().includes(q)
        )
      : admins;
    if (!sort) return base;
    return [...base].sort((a, b) => {
      const cmp = a.name.localeCompare(b.name, "fr", { sensitivity: "base" });
      return sort.direction === "asc" ? cmp : -cmp;
    });
  }, [admins, search, sort]);

  useEffect(() => {
    const p = new URLSearchParams();
    if (search) p.set("search", search);
    if (sort) {
      p.set("sort", sort.column);
      p.set("direction", sort.direction);
    }
    setSearchParams(p, { replace: true });
  }, [search, sort, setSearchParams]);

  useEffect(() => {
    void reloadAdmins();
  }, [reloadAdmins]);

  // Un administrateur qui modifie son propre compte : le compte connecté en mémoire suit, poste
  // compris (le profil l'affiche).
  const handleUpdated = (updated: Admin) => {
    if (updated.id === user.id) {
      setUser({ ...user, name: updated.name, email: updated.email, job_title: updated.job_title });
    }
    void reloadAdmins();
  };

  /* Chaque colonne a sa part : sans elle, le poste prendrait sur le nom, et sur un téléphone le
     badge « Toi » déborderait sur la colonne voisine. Les minimums font défiler le tableau
     plutôt que de serrer le nom. */
  const columns: DataTableColumn<Admin, SortKey>[] = [
    {
      key: "name",
      label: "Administrateur",
      sortable: true,
      sortKey: "name",
      width: "28%",
      minWidth: 190,
      className: "data-table__cell--name",
      render: (a) => (
        <span className="ga-name">
          {a.name || "—"}
          {a.id === user.id && <Badge label="Toi" variant="default" icon={<UserIcon />} />}
        </span>
      ),
    },
    {
      key: "job_title",
      label: "Poste",
      width: "24%",
      minWidth: 150,
      render: (a) => a.job_title || "—",
    },
    {
      key: "email",
      label: "Email",
      width: "36%",
      minWidth: 230,
      render: (a) => a.email,
    },
    {
      key: "actions",
      label: "",
      width: 96,
      className: "data-table__cell--action",
      /* Son propre compte ne se supprime pas : le bouton désactivé, qui ne prend pas le focus, est
         enveloppé d'une infobulle qui, elle, le prend. Le motif se lit donc au clavier, et pas
         seulement au survol. */
      render: (a) => (
        <div className="ga-row-actions">
          <Button
            title="Modifier"
            ariaLabel={`Modifier ${a.name}`}
            variant="ghost"
            size="sm"
            iconOnly
            icon={<PencilIcon />}
            onClick={() => setEditTarget(a)}
          />
          {a.id === user.id ? (
            <Tooltip content={MOTIF_PROPRE_COMPTE}>
              <Button
                title={MOTIF_PROPRE_COMPTE}
                variant="ghost"
                size="sm"
                iconOnly
                icon={<TrashIcon />}
                disabled
              />
            </Tooltip>
          ) : (
            <Button
              title="Supprimer"
              ariaLabel={`Supprimer ${a.name}`}
              variant="ghost"
              size="sm"
              iconOnly
              icon={<TrashIcon />}
              className="ga-row-actions__danger"
              onClick={() => setDeleteTarget(a)}
            />
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="gestion-admin">
      <FilAriane />
      <PageHeader title="Gestion Admin" />

      <div className="ga-card">
        <CardHeader
          title="Administrateurs"
          search={
            <SearchBar value={search} onChange={setSearch} label="Rechercher un administrateur" />
          }
          actions={
            <Button
              title="Ajouter un administrateur"
              icon={<PlusIcon />}
              size="sm"
              onClick={() => setCreateOpen(true)}
            />
          }
        />

        {/* ⚠ LE SOUS-TITRE VIT SOUS LA RANGÉE, pas sous le seul titre. Le loger dans l'en-tête
            obligerait le composant partagé à prévoir un bloc titre à deux étages pour un cas
            unique, alors qu'une ligne pleine largeur dessous dit la même chose. */}
        <p className="ga-card__subtitle">
          Comptes ayant accès à l'espace d'administration. Toute modification est protégée par le
          mot de passe de gestion.
        </p>

        <DataTable
          columns={columns}
          rows={filtered}
          getRowKey={(a) => a.id}
          loading={loading}
          loadingMessage="Chargement des administrateurs…"
          emptyMessage={error ? "Les administrateurs n'ont pas pu être chargés." : "Aucun administrateur."}
          sort={sort}
          onSortChange={setSort}
        />
      </div>

      <CreerAdminModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => void reloadAdmins()}
      />
      <ModifierAdminModal
        admin={editTarget}
        onClose={() => setEditTarget(null)}
        onUpdated={handleUpdated}
      />
      <SupprimerAdminModal
        admin={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDeleted={() => void reloadAdmins()}
      />
    </div>
  );
}
