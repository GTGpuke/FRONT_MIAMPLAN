import { useState } from "react";
import { ArticlesAPI } from "../../api/articles";
import { useToast } from "../../hooks/useToast";
import { isSessionExpired } from "../../lib/http";
import type { Article } from "../../types/ArticleType";
import { ConfirmModal } from "../modal/ConfirmModal";

/* La confirmation de suppression d'un article. Rien n'est annoncé avant la réponse du serveur ;
   une fois l'article supprimé, la fiche n'existe plus : `onDeleted` laisse la vue quitter la page. */

interface SupprimerArticleModalProps {
  isOpen: boolean;
  onClose: () => void;
  // Le jeton vient de la fiche, qui ne s'affiche pas sans lui.
  token: string;
  article: Article;
  onDeleted: () => void;
}

export function SupprimerArticleModal({ isOpen, onClose, token, article, onDeleted }: SupprimerArticleModalProps) {
  const { push } = useToast();

  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await ArticlesAPI.remove(token, article.id);
      push({ variant: "success", message: "Article supprimé." });
      onDeleted();
    } catch (e) {
      if (!isSessionExpired(e)) {
        push({ variant: "error", message: "Erreur lors de la suppression de l'article." });
      }
      setDeleting(false);
      onClose();
    }
  };

  return (
    <ConfirmModal
      isOpen={isOpen}
      onClose={onClose}
      title="Supprimer l'article"
      confirmLabel="Supprimer"
      confirmVariant="danger"
      isLoading={deleting}
      onConfirm={() => void handleDelete()}
    >
      L'article <strong>{article.name}</strong> sera définitivement supprimé de la liste. Cette
      action est irréversible.
    </ConfirmModal>
  );
}
