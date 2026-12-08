import { useState } from "react";
import { FoodsAPI } from "../../api/foods";
import { useToast } from "../../hooks/useToast";
import { formatGrammes, libelleConversion } from "../../lib/food";
import { isSessionExpired } from "../../lib/http";
import type { FoodConversion } from "../../types/FoodType";
import { ConfirmModal } from "../modal/ConfirmModal";

/* La confirmation de suppression d'une conversion. Rien n'est annoncé avant la réponse du
   serveur ; une fois la conversion supprimée, `onDeleted` la retire de la fiche. */

interface SupprimerConversionModalProps {
  isOpen: boolean;
  onClose: () => void;
  // Le jeton vient de la fiche, qui ne s'affiche pas sans lui.
  token: string;
  alimentId: string;
  conversion: FoodConversion;
  onDeleted: (conversionId: string) => void;
}

export function SupprimerConversionModal({
  isOpen,
  onClose,
  token,
  alimentId,
  conversion,
  onDeleted,
}: SupprimerConversionModalProps) {
  const { push } = useToast();

  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await FoodsAPI.removeConversion(token, alimentId, conversion.id);
      push({ variant: "success", message: "Conversion supprimée." });
      onDeleted(conversion.id);
    } catch (e) {
      if (!isSessionExpired(e)) {
        push({ variant: "error", message: "Erreur lors de la suppression de la conversion." });
      }
    } finally {
      setDeleting(false);
      onClose();
    }
  };

  return (
    <ConfirmModal
      isOpen={isOpen}
      onClose={onClose}
      title="Supprimer la conversion"
      confirmLabel="Supprimer"
      confirmVariant="danger"
      isLoading={deleting}
      onConfirm={() => void handleDelete()}
    >
      La conversion <strong>{formatGrammes(conversion.grams)} pour {libelleConversion(conversion)}</strong>{" "}
      sera supprimée de cet aliment.
    </ConfirmModal>
  );
}
