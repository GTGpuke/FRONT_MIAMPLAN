import { useState } from "react";
import { AdminsAPI } from "../../api/admins";
import { useAuth } from "../../contexts/AuthContext";
import { useOuverture } from "../../hooks/useOuverture";
import { useToast } from "../../hooks/useToast";
import { erreurPoste, erreursServeurAdmin, posteEnvoye, validerAdmin } from "../../lib/admin";
import type { ErreursAdmin } from "../../lib/admin";
import { isSessionExpired } from "../../lib/http";
import type { Admin } from "../../types/AdminType";
import { Modal } from "../modal/Modal";
import Button from "../ui/Button";
import Input from "../ui/Input";
import { ReadOnlyField } from "../ui/ReadOnlyField";
import { ChampMotDePasseGestion } from "./ChampMotDePasseGestion";
import "../../styles/components/adminModals.scss";

/* La fenêtre de modification d'un administrateur : son nom, son poste et son adresse. Chaque
   erreur se dit sous son champ, refus du serveur compris (adresse prise, mot de passe de gestion
   refusé). Son mot de passe ne se choisit pas ici : il le choisit lui-même, par un lien que crée la
   commande du serveur. */

interface ModifierAdminModalProps {
  // L'administrateur à modifier ; null quand la fenêtre est fermée.
  admin: Admin | null;
  onClose: () => void;
  // La modification est enregistrée : la vue reçoit la fiche rendue par le serveur.
  onUpdated: (admin: Admin) => void;
}

export function ModifierAdminModal({ admin, onClose, onUpdated }: ModifierAdminModalProps) {
  const { token } = useAuth();
  const { push } = useToast();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [motDePasseGestion, setMotDePasseGestion] = useState("");
  const [erreurs, setErreurs] = useState<ErreursAdmin>({});
  const [submitting, setSubmitting] = useState(false);

  // À chaque ouverture, les champs reprennent la fiche visée.
  useOuverture(admin, (cible) => {
    setName(cible.name);
    setEmail(cible.email);
    setJobTitle(cible.job_title ?? "");
    setMotDePasseGestion("");
    setErreurs({});
  });

  /* Aucune fermeture à la main pendant l'enregistrement : la croix, Échap, le fond et « Annuler »
     passent par ici. Le mot de passe de gestion repart vide à chaque ouverture (useOuverture). */
  const handleClose = () => {
    if (!submitting) onClose();
  };

  // Reprendre un champ efface son erreur, et seulement la sienne, comme au profil.
  const effacerErreur = (champ: keyof ErreursAdmin) =>
    setErreurs((avant) => (avant[champ] ? { ...avant, [champ]: undefined } : avant));
  const handleNameChange = (valeur: string) => {
    setName(valeur);
    effacerErreur("name");
  };
  const handleJobTitleChange = (valeur: string) => {
    setJobTitle(valeur);
    effacerErreur("job_title");
  };
  const handleEmailChange = (valeur: string) => {
    setEmail(valeur);
    effacerErreur("email");
  };
  const handleMotDePasseGestionChange = (valeur: string) => {
    setMotDePasseGestion(valeur);
    effacerErreur("motDePasseGestion");
  };

  const handleSave = async () => {
    if (!token || !admin) return;
    const trouvees = validerAdmin({ name, email, jobTitle, motDePasseGestion });
    setErreurs(trouvees);
    if (Object.keys(trouvees).length > 0) return;

    setSubmitting(true);
    try {
      const updated = await AdminsAPI.update(
        token,
        admin.id,
        { name: name.trim(), email: email.trim(), job_title: posteEnvoye(jobTitle) },
        motDePasseGestion
      );
      onUpdated(updated);
      push({ variant: "success", message: "Administrateur mis à jour." });
      onClose();
    } catch (e) {
      if (isSessionExpired(e)) return;
      const visees = erreursServeurAdmin(e);
      if (visees) setErreurs(visees);
      else push({ variant: "error", message: "Erreur lors de la mise à jour de l'administrateur." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={admin !== null}
      onClose={handleClose}
      title="Modifier l'administrateur"
      size="md"
      closeOnBackdropClick={!submitting}
      footer={
        <>
          <Button title="Annuler" variant="secondary" onClick={handleClose} disabled={submitting} />
          <Button title="Enregistrer" isLoading={submitting} onClick={() => void handleSave()} />
        </>
      }
    >
      <div className="adm-form">
        <Input
          label="Nom"
          value={name}
          onChange={handleNameChange}
          error={erreurs.name}
          disabled={submitting}
        />
        <Input
          label="Poste"
          value={jobTitle}
          onChange={handleJobTitleChange}
          hint="Facultatif : comptabilité, direction…"
          error={erreurs.job_title ?? erreurPoste(jobTitle)}
          disabled={submitting}
        />
        <Input
          label="Email"
          type="email"
          value={email}
          onChange={handleEmailChange}
          error={erreurs.email}
          disabled={submitting}
        />
        <ReadOnlyField
          label="Mot de passe"
          hint="Il en choisit un nouveau par un lien que crée sur le serveur la commande « lien-mot-de-passe »."
        >
          ••••••••
        </ReadOnlyField>
        <ChampMotDePasseGestion
          value={motDePasseGestion}
          onChange={handleMotDePasseGestionChange}
          error={erreurs.motDePasseGestion}
          disabled={submitting}
        />
      </div>
    </Modal>
  );
}
