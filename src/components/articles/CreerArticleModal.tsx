import { useState } from "react";
import { ArticlesAPI } from "../../api/articles";
import { useAuth } from "../../contexts/AuthContext";
import { useOuverture } from "../../hooks/useOuverture";
import { useToast } from "../../hooks/useToast";
import { corpsDepuis, SAISIE_VIDE, validerSaisie } from "../../lib/article";
import type { ErreursArticle, SaisieArticle } from "../../lib/article";
import { HttpError, isSessionExpired } from "../../lib/http";
import { Modal } from "../modal/Modal";
import Button from "../ui/Button";
import { ChampsArticle } from "./ChampsArticle";

/* LE PATRON D'UNE FENÊTRE QUI ÉCRIT, à suivre pour toute création, modification ou suppression :
 *   • la fenêtre porte SON état (saisie, erreurs, envoi en cours) et fait son envoi ;
 *   • elle annonce le résultat par une prop (`onCreated`) : la vue décide de la suite ;
 *   • rien n'est annoncé avant la réponse du serveur, et chaque erreur va sous son champ ;
 *   • pendant l'envoi, elle ne se ferme par aucun chemin.
 * La vue ne sait que deux choses : si la fenêtre est ouverte, et quoi faire une fois l'article créé.
 */

interface CreerArticleModalProps {
  isOpen: boolean;
  onClose: () => void;
  // L'article est créé : la vue recharge sa liste.
  onCreated: () => void;
}

export function CreerArticleModal({ isOpen, onClose, onCreated }: CreerArticleModalProps) {
  const { token } = useAuth();
  const { push } = useToast();

  const [saisie, setSaisie] = useState<SaisieArticle>(SAISIE_VIDE);
  const [erreurs, setErreurs] = useState<ErreursArticle>({});
  const [creating, setCreating] = useState(false);

  // La fenêtre repart d'une saisie vide à chaque ouverture.
  useOuverture(isOpen, () => {
    setSaisie(SAISIE_VIDE);
    setErreurs({});
  });

  // Pendant l'envoi, la fenêtre ne se ferme par aucun chemin : ni croix, ni Échap, ni fond.
  const handleClose = () => {
    if (!creating) onClose();
  };

  const handleChange = (suivante: SaisieArticle) => {
    setSaisie(suivante);
    setErreurs({});
  };

  const handleCreate = async () => {
    if (!token) return;
    // Chaque erreur s'affiche sous son champ ; rien ne part tant qu'il en reste une.
    const trouvees = validerSaisie(saisie);
    setErreurs(trouvees);
    if (Object.keys(trouvees).length > 0) return;

    setCreating(true);
    try {
      await ArticlesAPI.create(token, corpsDepuis(saisie));
      // Annoncé APRÈS la réponse du serveur, jamais avant.
      push({ variant: "success", message: "Article créé." });
      onClose();
      onCreated();
    } catch (e) {
      if (isSessionExpired(e)) return;
      // Une référence déjà prise (409) se dit sous le champ de la référence, avec le motif du serveur.
      if (e instanceof HttpError && e.status === 409) {
        setErreurs({ reference: e.detail ?? "Cette référence est déjà utilisée." });
      } else {
        const detail = e instanceof HttpError && e.status === 400 ? e.detail : null;
        push({ variant: "error", message: detail ?? "Erreur lors de la création de l'article." });
      }
    } finally {
      setCreating(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Ajouter un article"
      size="md"
      footer={
        <>
          <Button title="Annuler" variant="secondary" onClick={handleClose} disabled={creating} />
          <Button title="Créer" isLoading={creating} onClick={() => void handleCreate()} />
        </>
      }
    >
      <ChampsArticle
        saisie={saisie}
        erreurs={erreurs}
        onChange={handleChange}
        disabled={creating}
        autoFocus
      />
    </Modal>
  );
}
