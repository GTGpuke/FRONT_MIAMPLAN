import { useState } from "react";
import { useParams } from "react-router";
import { ArticlesAPI } from "../../api/articles";
import { ChampsArticle } from "../../components/articles/ChampsArticle";
import { SupprimerArticleModal } from "../../components/articles/SupprimerArticleModal";
import { HistoriqueModal } from "../../components/historique/HistoriqueModal";
import FilAriane from "../../components/navigation/FilAriane";
import PageLoader from "../../components/system/PageLoader";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import { ClockIcon, PencilIcon, TrashIcon } from "../../components/ui/icons";
import { ReadOnlyField } from "../../components/ui/ReadOnlyField";
import { useAuth } from "../../contexts/AuthContext";
import { useArticle } from "../../hooks/useArticles";
import { useFilAriane, useTitreDePage } from "../../hooks/useFilAriane";
import { useOuverture } from "../../hooks/useOuverture";
import { useToast } from "../../hooks/useToast";
import { corpsDepuis, saisieDepuis, SAISIE_VIDE, validerSaisie } from "../../lib/article";
import type { ErreursArticle, SaisieArticle } from "../../lib/article";
import { formatPriceOrDash } from "../../lib/format";
import { HttpError, isSessionExpired } from "../../lib/http";
import "../../styles/views/ArticleDetail.scss";

/* LE PATRON D'UNE FICHE, à suivre pour toute nouvelle ressource :
 *   • le chargement s'affiche AVANT de pouvoir dire « introuvable » ;
 *   • la lecture et la modification ont la même géométrie (ReadOnlyField = un champ rempli) :
 *     passer en modification ne déplace rien ;
 *   • après un enregistrement, la fiche en mémoire est remplacée par la RÉPONSE du serveur ;
 *   • la suppression vit dans SA fenêtre (SupprimerArticleModal) ; une fois l'article supprimé,
 *     la frise ramène à la page d'avant ;
 *   • l'historique s'ouvre à la demande : son contenu n'est chargé qu'à l'ouverture.
 */

export default function ArticleDetail() {
  const { id } = useParams<{ id: string }>();
  const { retour } = useFilAriane();
  const { token } = useAuth();
  const { push } = useToast();
  const { article, loading, error, setArticle } = useArticle(id);

  // ── Modification des informations ────────────────────────────────
  const [editMode, setEditMode] = useState(false);
  const [saisie, setSaisie] = useState<SaisieArticle>(SAISIE_VIDE);
  const [erreurs, setErreurs] = useState<ErreursArticle>({});
  const [saving, setSaving] = useState(false);

  // ── Fenêtres ─────────────────────────────────────────────────────
  const [historiqueOpen, setHistoriqueOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  /* Le routeur garde cet écran d'un article à l'autre (/articles/:id) : sans remise à zéro, la
     modification en cours et ses erreurs survivraient au changement d'article, et « Enregistrer »
     écrirait la saisie de l'un sur l'autre. */
  useOuverture(id, () => {
    setEditMode(false);
    setErreurs({});
  });

  // La frise des pages précédentes nomme la fiche par son nom, dès qu'il est connu.
  useTitreDePage(article?.name);

  if (loading) return <PageLoader />;

  if (!article || !token) {
    return (
      <div className="article-detail">
        <FilAriane />
        <p className="ad-vide">{error ?? "Article introuvable."}</p>
      </div>
    );
  }

  const handleStartEdit = () => {
    setSaisie(saisieDepuis(article));
    setErreurs({});
    setEditMode(true);
  };

  const handleChange = (suivante: SaisieArticle) => {
    setSaisie(suivante);
    setErreurs({});
  };

  const handleSave = async () => {
    const trouvees = validerSaisie(saisie);
    setErreurs(trouvees);
    if (Object.keys(trouvees).length > 0) return;

    setSaving(true);
    try {
      const enregistre = await ArticlesAPI.update(token, article.id, corpsDepuis(saisie));
      setArticle(enregistre);
      setEditMode(false);
      push({ variant: "success", message: "Article enregistré." });
    } catch (e) {
      if (isSessionExpired(e)) return;
      if (e instanceof HttpError && e.status === 409) {
        setErreurs({ reference: e.detail ?? "Cette référence est déjà utilisée." });
      } else {
        const detail = e instanceof HttpError && e.status === 400 ? e.detail : null;
        push({ variant: "error", message: detail ?? "Erreur lors de l'enregistrement de l'article." });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="article-detail">
      <FilAriane />

      <div className="ad-entete">
        <div className="ad-entete__gauche">
          <h1 className="ad-titre">{article.name}</h1>
          <div className="ad-meta">
            <span>Référence : {article.reference}</span>
            <Badge
              label={article.is_active ? "Actif" : "Inactif"}
              variant={article.is_active ? "success" : "default"}
              icon={null}
            />
          </div>
        </div>
        <div className="ad-entete__actions">
          <Button
            variant="text"
            size="sm"
            title="Historique des actions"
            icon={<ClockIcon />}
            onClick={() => setHistoriqueOpen(true)}
          />
          <Button
            variant="danger"
            size="sm"
            title="Supprimer"
            icon={<TrashIcon />}
            onClick={() => setDeleteOpen(true)}
          />
        </div>
      </div>

      <section className="ad-carte">
        <div className="ad-carte__tete">
          <h2 className="ad-carte__titre">Informations</h2>
          {editMode ? (
            <div className="ad-actions">
              <Button title="Annuler" variant="secondary" size="sm" onClick={() => setEditMode(false)} disabled={saving} />
              <Button title="Enregistrer" size="sm" isLoading={saving} onClick={() => void handleSave()} />
            </div>
          ) : (
            <Button title="Modifier" icon={<PencilIcon />} variant="secondary" size="sm" onClick={handleStartEdit} />
          )}
        </div>

        {editMode ? (
          <ChampsArticle saisie={saisie} erreurs={erreurs} onChange={handleChange} disabled={saving} />
        ) : (
          <div className="ad-lecture">
            <div className="ad-lecture__rangee">
              <ReadOnlyField label="Référence">{article.reference}</ReadOnlyField>
              <ReadOnlyField label="Prix (€)">{formatPriceOrDash(article.price)}</ReadOnlyField>
            </div>
            <ReadOnlyField label="Nom">{article.name}</ReadOnlyField>
            <ReadOnlyField label="Commentaire">{article.comment ?? "—"}</ReadOnlyField>
          </div>
        )}
      </section>

      <HistoriqueModal
        isOpen={historiqueOpen}
        onClose={() => setHistoriqueOpen(false)}
        entite="article"
        id={article.id}
        sujet={article.name}
      />

      {/* Une fois l'article supprimé : retour à la page d'avant, telle qu'on l'a laissée (la liste
          garde sa recherche et sa page). */}
      <SupprimerArticleModal
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        token={token}
        article={article}
        onDeleted={retour}
      />
    </div>
  );
}
