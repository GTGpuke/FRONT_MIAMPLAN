import { useState } from "react";
import { AdminsAPI } from "../../api/admins";
import { useAuth } from "../../contexts/AuthContext";
import { useOuverture } from "../../hooks/useOuverture";
import { useToast } from "../../hooks/useToast";
import { managementError, MOT_DE_PASSE_GESTION_REQUIS } from "../../lib/admin";
import { HttpError, isSessionExpired } from "../../lib/http";
import type { Admin } from "../../types/AdminType";
import { Modal } from "../modal/Modal";
import Button from "../ui/Button";
import { ChampMotDePasseGestion } from "./ChampMotDePasseGestion";
import "../../styles/components/adminModals.scss";

/* La fenêtre de suppression d'un administrateur, gardée par le mot de passe de gestion. Un mot de
   passe absent ou refusé se dit sous son champ. */

interface SupprimerAdminModalProps {
  // L'administrateur à supprimer ; null quand la fenêtre est fermée.
  admin: Admin | null;
  onClose: () => void;
  // Le compte est supprimé : la vue recharge sa liste.
  onDeleted: () => void;
}

export function SupprimerAdminModal({ admin, onClose, onDeleted }: SupprimerAdminModalProps) {
  const { token } = useAuth();
  const { push } = useToast();

  const [motDePasseGestion, setMotDePasseGestion] = useState("");
  const [erreurMotDePasseGestion, setErreurMotDePasseGestion] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);

  /* Le compte visé, retenu à l'ouverture : pendant que la fenêtre s'efface, `admin` vaut déjà
     null, et le texte dirait « Le compte  () ». Le mot de passe de gestion se ressaisit à chaque
     ouverture. */
  const [cible, setCible] = useState<Admin | null>(null);
  useOuverture(admin, (compte) => {
    setCible(compte);
    setMotDePasseGestion("");
    setErreurMotDePasseGestion(undefined);
  });

  // Aucune fermeture à la main pendant la suppression : tous les chemins passent par ici.
  const handleClose = () => {
    if (!submitting) onClose();
  };

  const handleMotDePasseGestionChange = (valeur: string) => {
    setMotDePasseGestion(valeur);
    setErreurMotDePasseGestion(undefined);
  };

  const handleDelete = async () => {
    if (!token || !admin) return;
    if (!motDePasseGestion) {
      setErreurMotDePasseGestion(MOT_DE_PASSE_GESTION_REQUIS);
      return;
    }
    setSubmitting(true);
    try {
      await AdminsAPI.remove(token, admin.id, motDePasseGestion);
      push({ variant: "success", message: "Administrateur supprimé." });
      onClose();
      onDeleted();
    } catch (e) {
      if (isSessionExpired(e)) return;
      const gestion = managementError(e);
      if (gestion) {
        setErreurMotDePasseGestion(gestion);
      } else {
        const message =
          e instanceof HttpError && e.status === 409
            ? "Impossible de supprimer ton propre compte."
            : "Erreur lors de la suppression de l'administrateur.";
        push({ variant: "error", message });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={admin !== null}
      onClose={handleClose}
      title="Supprimer l'administrateur"
      size="md"
      closeOnBackdropClick={!submitting}
      footer={
        <>
          <Button title="Annuler" variant="secondary" onClick={handleClose} disabled={submitting} />
          <Button
            title="Supprimer définitivement"
            variant="danger"
            isLoading={submitting}
            onClick={() => void handleDelete()}
          />
        </>
      }
    >
      <div className="adm-form">
        <p className="adm-delete-text">
          Le compte <strong>{cible?.name}</strong> ({cible?.email}) sera définitivement supprimé et
          perdra immédiatement l'accès à l'administration. Cette action est irréversible.
        </p>
        <ChampMotDePasseGestion
          value={motDePasseGestion}
          onChange={handleMotDePasseGestionChange}
          error={erreurMotDePasseGestion}
          disabled={submitting}
        />
      </div>
    </Modal>
  );
}
