import { useState } from "react";
import { FoodsAPI } from "../../api/foods";
import { useAuth } from "../../contexts/AuthContext";
import { useOuverture } from "../../hooks/useOuverture";
import { useToast } from "../../hooks/useToast";
import { corpsDepuis, REGIME_VIDE, SAISIE_VIDE, validerSaisie } from "../../lib/food";
import type { ErreursAliment, SaisieAliment } from "../../lib/food";
import { HttpError, isSessionExpired } from "../../lib/http";
import type { FoodDetail, Regime } from "../../types/FoodType";
import { Modal } from "../modal/Modal";
import Button from "../ui/Button";
import { ChampsAliment } from "./ChampsAliment";
import { ChampsRegime } from "./ChampsRegime";
import "../../styles/components/creerAliment.scss";

/* La création d'un aliment personnel : son nom, ses valeurs pour 100 g, ses allergènes et son
   régime. Celui qui le crée les saisit lui-même : ils sont confirmés dès la création. La fenêtre
   suit le patron des fenêtres qui écrivent (components/admins) ; elle annonce l'aliment créé, et
   la vue ouvre sa fiche. */

interface CreerAlimentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (aliment: FoodDetail) => void;
}

export function CreerAlimentModal({ isOpen, onClose, onCreated }: CreerAlimentModalProps) {
  const { token } = useAuth();
  const { push } = useToast();

  const [saisie, setSaisie] = useState<SaisieAliment>(SAISIE_VIDE);
  const [regime, setRegime] = useState<Regime>(REGIME_VIDE);
  const [erreurs, setErreurs] = useState<ErreursAliment>({});
  const [creating, setCreating] = useState(false);

  // La fenêtre repart d'une saisie vide à chaque ouverture.
  useOuverture(isOpen, () => {
    setSaisie(SAISIE_VIDE);
    setRegime(REGIME_VIDE);
    setErreurs({});
  });

  // Pendant l'envoi, la fenêtre ne se ferme par aucun chemin : ni croix, ni Échap, ni fond.
  const handleClose = () => {
    if (!creating) onClose();
  };

  const handleChange = (suivante: SaisieAliment) => {
    setSaisie(suivante);
    setErreurs({});
  };

  const handleCreate = async () => {
    if (!token) return;
    const trouvees = validerSaisie(saisie);
    setErreurs(trouvees);
    if (Object.keys(trouvees).length > 0) return;

    setCreating(true);
    try {
      const cree = await FoodsAPI.create(token, corpsDepuis(saisie, regime));
      // Annoncé APRÈS la réponse du serveur, jamais avant.
      push({ variant: "success", message: "Aliment créé." });
      onClose();
      onCreated(cree);
    } catch (e) {
      if (isSessionExpired(e)) return;
      const detail = e instanceof HttpError && e.status === 400 ? e.detail : null;
      push({ variant: "error", message: detail ?? "Erreur lors de la création de l'aliment." });
    } finally {
      setCreating(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Ajouter un aliment"
      size="lg"
      footer={
        <>
          <Button title="Annuler" variant="secondary" onClick={handleClose} disabled={creating} />
          <Button title="Créer" isLoading={creating} onClick={() => void handleCreate()} />
        </>
      }
    >
      <div className="creer-aliment">
        <ChampsAliment
          saisie={saisie}
          erreurs={erreurs}
          onChange={handleChange}
          disabled={creating}
          autoFocus
        />
        <ChampsRegime regime={regime} onChange={setRegime} disabled={creating} />
      </div>
    </Modal>
  );
}
