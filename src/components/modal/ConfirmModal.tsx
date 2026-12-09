import type { ReactNode } from "react";
import { Modal } from "./Modal";
import Button from "../ui/Button";
import "../../styles/components/confirmModal.scss";

/* Modale de confirmation générique : un texte explicatif et deux boutons (annuler / confirmer).
   Évite les confirmations écrites à la main dans les vues, qui répéteraient toutes la même
   structure. Le bouton de confirmation porte l'état de chargement et de succès du Button. */

interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  // Texte explicatif (nœud pour autoriser les mises en forme : gras, nom d'une fiche…).
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  // Couleur du bouton de confirmation : « primary » par défaut, « danger » pour une action destructive.
  confirmVariant?: "primary" | "danger";
  // Libellé du bouton d'abandon (« Annuler » par défaut, « Retour » quand on revient en arrière).
  cancelLabel?: string;
  isLoading?: boolean;
  isSuccess?: boolean;
  // « success » : survol vert du bouton de confirmation (confirmation d'une validation).
  actionsVariant?: "success";
}

export function ConfirmModal({
  isOpen,
  onClose,
  title,
  children,
  confirmLabel,
  onConfirm,
  confirmVariant = "primary",
  cancelLabel = "Annuler",
  isLoading = false,
  isSuccess = false,
  actionsVariant,
}: ConfirmModalProps) {
  /* Aucune fermeture pendant le traitement : la croix, Échap, le fond et l'abandon passent tous
     par ici. Fermée en plein envoi, la fenêtre laisserait croire que rien ne s'est passé. */
  const handleClose = () => {
    if (!isLoading) onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={title}>
      {/* ⚠ UN <div>, PAS UN <p>. Un paragraphe interdirait d'y placer le moindre élément de bloc :
          un encart d'avertissement du design system est un <div>, et le navigateur refermerait
          alors le paragraphe AVANT lui, en silence, ce qui sortirait la suite du texte de sa
          propre mise en forme. Sans cela, une modale qui a besoin d'un encart devrait passer
          par <Modal> en dupliquant ces styles. La mise en forme n'y perd rien : elle tient à la
          classe, pas à la balise. */}
      <div className="confirm-modal__text">{children}</div>
      <div
        className={`confirm-modal__actions${
          actionsVariant ? ` confirm-modal__actions--${actionsVariant}` : ""
        }`}
      >
        <Button
          title={cancelLabel}
          variant="secondary"
          size="md"
          onClick={handleClose}
          disabled={isLoading}
        />
        <Button
          title={confirmLabel}
          variant={confirmVariant}
          size="md"
          onClick={onConfirm}
          isLoading={isLoading}
          isSuccess={isSuccess}
        />
      </div>
    </Modal>
  );
}
