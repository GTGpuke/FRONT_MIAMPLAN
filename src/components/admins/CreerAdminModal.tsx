import { useEffect, useRef, useState } from "react";
import { AdminsAPI } from "../../api/admins";
import { useAuth } from "../../contexts/AuthContext";
import { useOuverture } from "../../hooks/useOuverture";
import { useToast } from "../../hooks/useToast";
import { erreurPoste, erreursServeurAdmin, posteEnvoye, validerAdmin } from "../../lib/admin";
import type { ErreursAdmin } from "../../lib/admin";
import { isSessionExpired } from "../../lib/http";
import { Modal } from "../modal/Modal";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import Input from "../ui/Input";
import StepProgress from "../ui/StepProgress";
import type { StepStatus } from "../ui/StepProgress";
import { ChampMotDePasseGestion } from "./ChampMotDePasseGestion";
import "../../styles/components/adminModals.scss";

/* La fenêtre de création d'un administrateur, en deux temps : la saisie, puis les étapes de la
   création, chacune confirmée par la réponse du serveur et jamais en avance. Chaque erreur se dit
   sous son champ ; un refus du serveur qui vise un champ (adresse prise, mot de passe de gestion
   refusé) ramène au formulaire, l'erreur sous ce champ.
   Personne n'est prévenu : MiamPlan n'envoie aucun email. Le nouvel administrateur choisit son mot
   de passe par le lien « Bienvenue » que crée la commande du serveur. */

const CREATE_STEPS = [
  { key: "account", label: "Création du compte" },
  { key: "finalisation", label: "Finalisation" },
] as const;

type CreateStepKey = (typeof CREATE_STEPS)[number]["key"];

const INITIAL_CREATE_STEPS: Record<CreateStepKey, StepStatus> = {
  account: "pending",
  finalisation: "pending",
};

interface CreerAdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  // Le compte est créé : la vue recharge sa liste.
  onCreated: () => void;
}

export function CreerAdminModal({ isOpen, onClose, onCreated }: CreerAdminModalProps) {
  const { token } = useAuth();
  const { push } = useToast();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [motDePasseGestion, setMotDePasseGestion] = useState("");
  const [erreurs, setErreurs] = useState<ErreursAdmin>({});
  // « form » : la saisie ; « processing » : les étapes confirmées par le serveur.
  const [phase, setPhase] = useState<"form" | "processing">("form");
  // Vrai du clic sur « Créer » à la dernière étape : l'écran des étapes, lui, reste affiché après.
  const [creating, setCreating] = useState(false);
  const [steps, setSteps] = useState<Record<CreateStepKey, StepStatus>>({ ...INITIAL_CREATE_STEPS });
  // Ce que l'écran des étapes dit d'un échec.
  const [avis, setAvis] = useState<string | null>(null);

  /* La fenêtre se referme seule une seconde après un succès. Cette fermeture différée s'annule dès
     que la fenêtre est fermée à la main, et au démontage : sans cela, rouvrir la fenêtre dans la
     seconde la verrait se refermer toute seule. */
  const fermetureDifferee = useRef<ReturnType<typeof setTimeout> | null>(null);
  const annulerFermetureDifferee = () => {
    if (fermetureDifferee.current) clearTimeout(fermetureDifferee.current);
    fermetureDifferee.current = null;
  };

  // La fenêtre repart d'une saisie vide à chaque ouverture.
  useOuverture(isOpen, () => {
    setName("");
    setEmail("");
    setJobTitle("");
    setMotDePasseGestion("");
    setErreurs({});
    setPhase("form");
    setSteps({ ...INITIAL_CREATE_STEPS });
    setAvis(null);
  });

  useEffect(() => annulerFermetureDifferee, []);

  const setStep = (key: CreateStepKey, status: StepStatus) =>
    setSteps((prev) => ({ ...prev, [key]: status }));

  /* Aucune fermeture à la main pendant la création : la croix, Échap et le fond passent par ici.
     Rien ne se remet à zéro à la fermeture : la fenêtre s'efface encore un instant, et l'ouverture
     suivante repart d'elle-même d'une saisie vide (useOuverture). */
  const handleClose = () => {
    if (creating) return;
    annulerFermetureDifferee();
    onClose();
  };

  // Retour au formulaire en conservant la saisie (après un échec de création).
  const handleBackToForm = () => {
    setPhase("form");
    setSteps({ ...INITIAL_CREATE_STEPS });
    setAvis(null);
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

  const handleCreate = async () => {
    if (!token) return;
    const trouvees = validerAdmin({ name, email, jobTitle, motDePasseGestion });
    setErreurs(trouvees);
    if (Object.keys(trouvees).length > 0) return;

    setAvis(null);
    setCreating(true);
    setPhase("processing");
    setSteps({ account: "active", finalisation: "pending" });
    try {
      await AdminsAPI.create(
        token,
        { name: name.trim(), email: email.trim(), job_title: posteEnvoye(jobTitle) },
        motDePasseGestion
      );
      // Petits délais d'affichage pour que chaque étape soit visible : sans eux, les transitions
      // sont instantanées et les étapes passent en un éclair.
      await new Promise((r) => setTimeout(r, 250));
      setStep("account", "done");

      setStep("finalisation", "active");
      onCreated();
      await new Promise((r) => setTimeout(r, 300));
      setStep("finalisation", "done");

      push({ variant: "success", message: "Administrateur créé." });
      fermetureDifferee.current = setTimeout(() => {
        fermetureDifferee.current = null;
        onClose();
      }, 1000);
    } catch (e) {
      if (isSessionExpired(e)) return;
      const visees = erreursServeurAdmin(e);
      if (visees) {
        // Le refus vise un champ : retour au formulaire, l'erreur sous ce champ, la saisie gardée.
        setErreurs(visees);
        handleBackToForm();
      } else {
        setStep("account", "error");
        setAvis("Erreur lors de la création de l'administrateur.");
      }
    } finally {
      setCreating(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Ajouter un administrateur"
      size="md"
      closeOnBackdropClick={phase === "form"}
      footer={
        phase === "form" ? (
          <>
            <Button title="Annuler" variant="secondary" onClick={handleClose} />
            <Button title="Créer" onClick={() => void handleCreate()} />
          </>
        ) : steps.account === "error" ? (
          <Button title="Retour" variant="secondary" onClick={handleBackToForm} />
        ) : null
      }
    >
      {phase === "form" ? (
        <div className="adm-form">
          <Input label="Nom" value={name} onChange={handleNameChange} error={erreurs.name} autoFocus />
          <Input
            label="Poste"
            value={jobTitle}
            onChange={handleJobTitleChange}
            hint="Facultatif : comptabilité, direction…"
            error={erreurs.job_title ?? erreurPoste(jobTitle)}
          />
          <Input
            label="Email"
            type="email"
            value={email}
            onChange={handleEmailChange}
            error={erreurs.email}
          />
          <p className="adm-form__note">
            Il choisira son mot de passe par un lien « Bienvenue », valable 72 heures, que crée sur
            le serveur la commande « lien-mot-de-passe ».
          </p>
          <ChampMotDePasseGestion value={motDePasseGestion} onChange={handleMotDePasseGestionChange} error={erreurs.motDePasseGestion} />
        </div>
      ) : (
        <>
          <StepProgress steps={CREATE_STEPS} statuses={steps} />
          {avis && <Alert variant="error" message={avis} />}
        </>
      )}
    </Modal>
  );
}
