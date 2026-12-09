import { useState } from "react";
import { useUserContext } from "../../contexts/UserContext";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../hooks/useToast";
import { AuthAPI } from "../../api/auth";
import { ADRESSE_INVALIDE, adresseValide, memeAdresse } from "../../lib/email";
import { HttpError, isSessionExpired } from "../../lib/http";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import { ReadOnlyField } from "../../components/ui/ReadOnlyField";
import { ConfirmModal } from "../../components/modal/ConfirmModal";
import { AvecMotDePasseOublie } from "../../components/profile/AvecMotDePasseOublie";
import PasswordStrength from "../../components/ui/PasswordStrength";
import { initiales } from "../../lib/initiales";
import { erreurMotDePasse } from "../../lib/motDePasse";
import "../../styles/views/Profile.scss";

/* Le message du serveur au-delà de 5 essais faux du mot de passe actuel en 15 minutes (429). */
const TROP_D_ESSAIS_MOT_DE_PASSE_ACTUEL =
  "Trop de tentatives sur le mot de passe actuel. Réessaie dans quelques minutes, ou utilise « Mot de passe oublié ».";

type Champ = "nom" | "email" | "motDePasseAdresse" | "ancienMotDePasse" | "nouveauMotDePasse";
type Erreurs = Partial<Record<Champ, string>>;

const AIDE_EMAIL = "Adresse utilisée pour te connecter.";

export default function Profile() {
  const { user, setUser } = useUserContext();
  const { token } = useAuth();
  const { push } = useToast();

  const [enEdition, setEnEdition] = useState(false);
  const [enregistrementEnCours, setEnregistrementEnCours] = useState(false);
  const [confirmationOuverte, setConfirmationOuverte] = useState(false);
  /* ⚠ CHAQUE ERREUR SOUS SON CHAMP : un champ vide, une adresse invalide ou déjà prise par un
     autre administrateur, un mot de passe actuel incorrect. */
  const [erreurs, setErreurs] = useState<Erreurs>({});
  const [nom, setNom] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  /* Le mot de passe actuel, exigé pour changer d'adresse de connexion : une session laissée
     ouverte ne suffit pas pour s'approprier le compte. */
  const [motDePasseAdresse, setMotDePasseAdresse] = useState("");
  const [ancienMotDePasse, setAncienMotDePasse] = useState("");
  const [nouveauMotDePasse, setNouveauMotDePasse] = useState("");
  /* Champs de mot de passe repliés derrière un bouton : le changement de mot de passe est rare,
     ses deux champs n'ont pas à occuper l'écran en permanence. Replier vide les saisies : un
     dépliage recommence toujours à zéro. */
  const [mdpOuvert, setMdpOuvert] = useState(false);
  /* Un SEUL champ « Mot de passe actuel » à la fois : quand la section Sécurité est ouverte, le
     sien sert aussi au changement d'adresse ; deux champs de même libellé se confondraient
     (même identifiant, erreur annoncée au mauvais endroit). */
  const motDePasseActuel = mdpOuvert ? ancienMotDePasse : motDePasseAdresse;
  const champMotDePasseActuel: Champ = mdpOuvert ? "ancienMotDePasse" : "motDePasseAdresse";

  const profilModifie = nom.trim() !== user.name || email.trim() !== user.email;
  const motDePasseAChanger = nouveauMotDePasse.length > 0;
  const adresseChangee = !memeAdresse(email, user.email);

  // Initiales du bandeau : la règle partagée, la même que l'avatar de la barre de navigation.
  const monogramme = initiales(user.name);

  // Une saisie reprend son champ : son erreur s'efface, les autres restent.
  const handleChange = (champ: Champ, setter: (v: string) => void) => (valeur: string) => {
    setter(valeur);
    setErreurs((avant) => (avant[champ] ? { ...avant, [champ]: undefined } : avant));
  };

  // Le champ « Mot de passe actuel » déjà saisi pour l'adresse suit dans la section Sécurité.
  const handleOpenPassword = () => {
    setMdpOuvert(true);
    setAncienMotDePasse(motDePasseAdresse);
  };

  const handleClosePassword = () => {
    setMdpOuvert(false);
    setAncienMotDePasse("");
    setNouveauMotDePasse("");
    setErreurs((avant) => ({ ...avant, ancienMotDePasse: undefined, nouveauMotDePasse: undefined }));
  };

  const handleCancelEdit = () => {
    setNom(user.name);
    setEmail(user.email);
    setMotDePasseAdresse("");
    handleClosePassword();
    setErreurs({});
    setEnEdition(false);
  };

  // Clic sur « Confirmer » : chaque champ fautif reçoit son message, sinon la confirmation s'ouvre.
  const handleConfirmClick = () => {
    if (!profilModifie && !motDePasseAChanger) {
      setEnEdition(false);
      setMotDePasseAdresse("");
      handleClosePassword();
      return;
    }

    const trouvees: Erreurs = {};
    if (profilModifie) {
      if (!nom.trim()) trouvees.nom = "Indique ton nom.";
      if (!adresseValide(email)) trouvees.email = ADRESSE_INVALIDE;
      if (adresseChangee && !motDePasseActuel) {
        trouvees[champMotDePasseActuel] =
          "Saisis ton mot de passe actuel pour changer d'adresse.";
      }
    }
    if (motDePasseAChanger) {
      if (!ancienMotDePasse) trouvees.ancienMotDePasse = "Saisis ton mot de passe actuel.";
      const refus = erreurMotDePasse(nouveauMotDePasse);
      if (refus) trouvees.nouveauMotDePasse = refus;
    }
    setErreurs(trouvees);
    if (Object.keys(trouvees).length === 0) setConfirmationOuverte(true);
  };

  // Pendant l'envoi, la confirmation ne se ferme pas : ConfirmModal y veille.
  const handleCloseConfirm = () => setConfirmationOuverte(false);

  /* Envoi effectif au serveur : on attend chaque réponse avant de confirmer. Le profil part
     d'abord, le mot de passe ensuite : un mot de passe refusé laisse le profil enregistré, et
     l'écran le dit au lieu d'annoncer un échec complet. */
  const handleSave = async () => {
    if (!token || enregistrementEnCours) return;
    setEnregistrementEnCours(true);
    try {
      let profilEnregistre = false;
      if (profilModifie) {
        try {
          const misAJour = await AuthAPI.updateProfile(token, {
            name: nom.trim(),
            email: email.trim(),
            ...(adresseChangee ? { current_password: motDePasseActuel } : {}),
          });
          setUser(misAJour);
          profilEnregistre = true;
        } catch (erreur) {
          setConfirmationOuverte(false);
          if (isSessionExpired(erreur)) return;
          // Conflit (409) : l'adresse est déjà celle d'un autre administrateur, majuscules comprises.
          if (erreur instanceof HttpError && erreur.status === 409) {
            setErreurs({ email: "Un autre administrateur utilise déjà cette adresse." });
          } else if (erreur instanceof HttpError && erreur.status === 429) {
            setErreurs({ [champMotDePasseActuel]: TROP_D_ESSAIS_MOT_DE_PASSE_ACTUEL });
          } else if (
            erreur instanceof HttpError &&
            erreur.detail === "Le mot de passe actuel est incorrect."
          ) {
            // Seul ce refus vise le mot de passe : un autre 400 (adresse refusée par le serveur,
            // par exemple) garde le message général, au lieu d'accuser le mot de passe.
            setErreurs({ [champMotDePasseActuel]: "Le mot de passe actuel est incorrect." });
          } else {
            push({ variant: "error", message: "Impossible de mettre à jour ton profil." });
          }
          return;
        }
      }

      if (motDePasseAChanger) {
        try {
          await AuthAPI.changePassword(token, ancienMotDePasse, nouveauMotDePasse);
        } catch (erreur) {
          setConfirmationOuverte(false);
          if (isSessionExpired(erreur)) return;
          // Trop d'essais (429), ou refus (400) du mot de passe : l'ancien ne correspond pas.
          if (erreur instanceof HttpError && erreur.status === 429) {
            setErreurs({ ancienMotDePasse: TROP_D_ESSAIS_MOT_DE_PASSE_ACTUEL });
          } else if (erreur instanceof HttpError && erreur.status === 400) {
            setErreurs({ ancienMotDePasse: "Le mot de passe actuel est incorrect." });
          } else {
            push({ variant: "error", message: "Impossible de changer ton mot de passe." });
          }
          if (profilEnregistre) {
            push({
              variant: "info",
              message: "Ton profil est enregistré : seul le mot de passe n'a pas été changé.",
            });
          }
          return;
        }
      }

      push({ variant: "success", message: "Profil mis à jour." });
      setMotDePasseAdresse("");
      handleClosePassword();
      setErreurs({});
      setEnEdition(false);
      setConfirmationOuverte(false);
    } finally {
      setEnregistrementEnCours(false);
    }
  };

  return (
    <div className="profile">
      {/* Bandeau d'identité : avatar à initiales, nom et email en tête — les actions d'édition
          restent au même endroit dans les deux modes, rien ne saute au passage en édition. */}
      <div className="profile__bandeau">
        <div className="profile__avatar" aria-hidden="true">{monogramme}</div>
        <div className="profile__identite">
          <h1 className="profile__nom">{user.name}</h1>
          <span className="profile__sous-titre">{user.email}</span>
        </div>
        <div className="profile__actions">
          {enEdition ? (
            <>
              <Button title="Annuler" variant="secondary" size="md" disabled={enregistrementEnCours} onClick={handleCancelEdit} />
              <Button title="Confirmer" variant="primary" size="md" onClick={handleConfirmClick} />
            </>
          ) : (
            <Button title="Modifier mon profil" variant="primary" size="md" onClick={() => setEnEdition(true)} />
          )}
        </div>
      </div>

      {/* Une CARTE PAR SECTION, au patron des autres écrans du produit : titre en police de
          titre, action de la section à droite du titre. Un patron « page de réglages » —
          pastille d'icône et phrase de description sous chaque titre — ne ressemblerait à
          aucun autre écran. */}
      <section className="profile__section">
        <div className="profile__section-header">
          <h2 className="profile__section-titre">Identité</h2>
        </div>
        {/* Champs du DESIGN SYSTEM des deux côtés : la géométrie ne bouge pas d'un pixel entre
            lecture et édition. */}
        <div className="profile__grille">
          {enEdition ? (
            <Input
              label="Nom"
              value={nom}
              onChange={handleChange("nom", setNom)}
              error={erreurs.nom}
              autoComplete="name"
            />
          ) : (
            <ReadOnlyField label="Nom">{user.name}</ReadOnlyField>
          )}
          {/* L'aide sous l'adresse, en lecture comme en édition, à la place du message : la carte
              ne grandit pas au passage en édition. */}
          {enEdition ? (
            <Input
              label="Email"
              type="email"
              value={email}
              onChange={handleChange("email", setEmail)}
              error={erreurs.email}
              hint={AIDE_EMAIL}
              autoComplete="email"
            />
          ) : (
            <ReadOnlyField label="Email" hint={AIDE_EMAIL}>
              {user.email}
            </ReadOnlyField>
          )}
          {/* Le poste se lit ici, après l'adresse, en lecture comme en édition, sans se modifier : il
              se choisit dans « Gestion Admin », sous le mot de passe de gestion. Sa valeur grisée dit
              qu'il n'est pas modifiable ici. */}
          <ReadOnlyField label="Poste">
            <span className="profile__poste">{user.job_title || "Non renseigné"}</span>
          </ReadOnlyField>
          {enEdition && adresseChangee && !mdpOuvert && (
            <AvecMotDePasseOublie>
              <Input
                label="Mot de passe actuel"
                type="password"
                value={motDePasseAdresse}
                onChange={handleChange("motDePasseAdresse", setMotDePasseAdresse)}
                error={erreurs.motDePasseAdresse}
                hint="Exigé pour changer d'adresse."
                autoComplete="current-password"
                revealable
              />
            </AvecMotDePasseOublie>
          )}
        </div>
      </section>

      <section className="profile__section">
        <div className="profile__section-header">
          <h2 className="profile__section-titre">Sécurité</h2>
          {/* L'action vit dans l'en-tête de sa section, comme partout ailleurs dans le produit. */}
          {enEdition && !mdpOuvert && (
            <Button
              title="Changer mon mot de passe"
              variant="secondary"
              size="md"
              onClick={handleOpenPassword}
            />
          )}
        </div>
        {enEdition && mdpOuvert ? (
          <div className="profile__grille">
            <AvecMotDePasseOublie>
              <Input
                label="Mot de passe actuel"
                type="password"
                value={ancienMotDePasse}
                onChange={handleChange("ancienMotDePasse", setAncienMotDePasse)}
                error={erreurs.ancienMotDePasse}
                hint={adresseChangee ? "Exigé aussi pour changer d'adresse." : undefined}
                autoComplete="current-password"
                revealable
              />
            </AvecMotDePasseOublie>
            <div>
              <Input
                label="Nouveau mot de passe"
                type="password"
                value={nouveauMotDePasse}
                onChange={handleChange("nouveauMotDePasse", setNouveauMotDePasse)}
                error={erreurs.nouveauMotDePasse}
                autoComplete="new-password"
                revealable
              />
              {nouveauMotDePasse.length > 0 && <PasswordStrength password={nouveauMotDePasse} />}
            </div>
            <div className="profile__mdp-replier">
              <Button title="Ne pas changer le mot de passe" variant="text" size="md" onClick={handleClosePassword} />
            </div>
          </div>
        ) : (
          <div className="profile__grille">
            <ReadOnlyField label="Mot de passe">••••••••</ReadOnlyField>
          </div>
        )}
      </section>

      <ConfirmModal
        isOpen={confirmationOuverte}
        onClose={handleCloseConfirm}
        title="Confirmer les modifications ?"
        confirmLabel="Confirmer"
        isLoading={enregistrementEnCours}
        onConfirm={() => void handleSave()}
      >
        Tes modifications vont être enregistrées.
      </ConfirmModal>
    </div>
  );
}
