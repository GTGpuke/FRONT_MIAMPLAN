import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { AuthAPI } from "../../api/auth";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Alert from "../../components/ui/Alert";
import LoadingDots from "../../components/ui/LoadingDots";
import PasswordStrength from "../../components/ui/PasswordStrength";
import { HttpError } from "../../lib/http";
import { erreurMotDePasse, MOTS_DE_PASSE_DIFFERENTS } from "../../lib/motDePasse";
import { BackToLogin } from "../../components/layout/BackToLogin";
import { LoginLayout } from "../../components/layout/LoginLayout";

/* La page ouverte par un lien « choisir mon mot de passe », que crée la commande du serveur (back :
   commands/lien-mot-de-passe) : « Bienvenue » pour le premier mot de passe d'un compte (/welcome),
   « Nouveau mot de passe » pour un mot de passe oublié (/reset-password). Le lien vaut 72 heures et
   ne sert qu'une fois. Il est vérifié dès l'ouverture : un lien expiré ou déjà servi se dit tout
   de suite, avant toute saisie. */
type Mode = "bienvenue" | "reinitialisation";
type Etat = "verification" | "saisie" | "termine" | "invalide" | "panne";

const TEXTES: Record<Mode, { titre: string; bouton: string; fin: string }> = {
  bienvenue: {
    titre: "Bienvenue",
    bouton: "Créer mon mot de passe",
    fin: "Ton mot de passe est enregistré : ton compte est prêt.",
  },
  reinitialisation: {
    titre: "Nouveau mot de passe",
    bouton: "Enregistrer le mot de passe",
    fin: "Ton mot de passe a été modifié.",
  },
};

const LIEN_INVALIDE = "Ce lien n'est plus valable : il a expiré ou a déjà servi.";
const LIEN_INCOMPLET = "Ce lien est incomplet : recopie-le en entier, tel qu'il t'a été transmis.";
// Une panne n'est pas un lien mort : le lien peut encore servir.
const LIEN_NON_VERIFIE = "Le lien n'a pas pu être vérifié pour le moment.";
const ENREGISTREMENT_IMPOSSIBLE = "L'enregistrement n'a pas abouti. Réessaie.";

export default function ChoisirMotDePasse({ mode }: { mode: Mode }) {
  const textes = TEXTES[mode];
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const jeton = params.get("token") ?? "";
  const [etat, setEtat] = useState<Etat>(jeton ? "verification" : "invalide");
  // L'adresse du compte, rendue par la vérification du lien : la page dit pour quel compte on choisit.
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [erreurs, setErreurs] = useState<{ password?: string; confirm?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  // Relance de la vérification après une panne (bouton « Réessayer »).
  const [essai, setEssai] = useState(0);

  useEffect(() => {
    if (!jeton) return;
    let annule = false;
    AuthAPI.checkResetToken(jeton).then(
      (reponse) => {
        if (annule) return;
        setEmail(reponse.email);
        setEtat("saisie");
      },
      (err) => {
        if (annule) return;
        // 400 : le serveur dit le lien expiré ou déjà servi ; tout autre échec est une panne.
        setEtat(err instanceof HttpError && err.status === 400 ? "invalide" : "panne");
      }
    );
    return () => {
      annule = true;
    };
  }, [jeton, essai]);

  // Une saisie reprend son champ : son erreur s'efface, l'autre reste.
  const handleChange =
    (champ: "password" | "confirm", setter: (valeur: string) => void) => (valeur: string) => {
      setter(valeur);
      setErreurs((avant) => ({ ...avant, [champ]: undefined }));
    };

  // Après une panne, la vérification du lien repart.
  const handleRetry = () => {
    setEtat("verification");
    setEssai((n) => n + 1);
  };

  // Mêmes critères de robustesse qu'au profil.
  const handleSubmit = async (e: React.BaseSyntheticEvent) => {
    e.preventDefault();
    setError(null);
    const trouvees = {
      password: erreurMotDePasse(password),
      confirm: password === confirm ? undefined : MOTS_DE_PASSE_DIFFERENTS,
    };
    setErreurs(trouvees);
    if (trouvees.password || trouvees.confirm) return;
    setLoading(true);
    try {
      await AuthAPI.resetPassword(jeton, password);
      setEtat("termine");
    } catch (err) {
      // 400 : le lien a expiré pendant la saisie, ou a servi dans un autre onglet.
      if (err instanceof HttpError && err.status === 400) setEtat("invalide");
      else setError(ENREGISTREMENT_IMPOSSIBLE);
    } finally {
      setLoading(false);
    }
  };

  return (
    <LoginLayout>
      {etat === "verification" && (
        <div className="login-form">
          <h1 className="login-title">{textes.titre}</h1>
          <div className="login-checking">
            <LoadingDots />
            <p className="login-instruction">Vérification du lien…</p>
          </div>
        </div>
      )}

      {etat === "saisie" && (
        <form className="login-form" onSubmit={handleSubmit} noValidate>
          <h1 className="login-title">{textes.titre}</h1>
          {error && <Alert variant="error" message={error} />}
          <p className="login-instruction">
            {mode === "bienvenue" ? (
              <>
                Ton compte <strong>{email}</strong> est créé : choisis son mot de passe pour te
                connecter.
              </>
            ) : (
              <>
                Choisis le nouveau mot de passe du compte <strong>{email}</strong>.
              </>
            )}
          </p>
          <Input
            label={mode === "bienvenue" ? "Mot de passe" : "Nouveau mot de passe"}
            value={password}
            onChange={handleChange("password", setPassword)}
            error={erreurs.password}
            type="password"
            autoComplete="new-password"
            revealable
            autoFocus
          />
          {password.length > 0 && <PasswordStrength password={password} />}
          <Input
            label="Confirme le mot de passe"
            value={confirm}
            onChange={handleChange("confirm", setConfirm)}
            error={erreurs.confirm}
            type="password"
            autoComplete="new-password"
            revealable
          />
          <Button title={textes.bouton} type="submit" isLoading={loading} size="lg" />
          <BackToLogin />
        </form>
      )}

      {etat === "termine" && (
        <div className="login-form">
          <h1 className="login-title">{textes.titre}</h1>
          <Alert variant="success" message={`${textes.fin} Tu peux maintenant te connecter.`} />
          {/* L'adresse du compte suit jusqu'à l'écran de connexion, déjà saisie. */}
          <Button
            title="Se connecter"
            size="lg"
            onClick={() => navigate("/", { state: { email } })}
          />
        </div>
      )}

      {etat === "invalide" && (
        <div className="login-form">
          <h1 className="login-title">{textes.titre}</h1>
          <Alert variant="error" message={jeton ? LIEN_INVALIDE : LIEN_INCOMPLET} />
          <p className="login-instruction">
            Demande un nouveau lien à qui gère le serveur de MiamPlan.
          </p>
          <BackToLogin />
        </div>
      )}

      {etat === "panne" && (
        <div className="login-form">
          <h1 className="login-title">{textes.titre}</h1>
          <Alert variant="error" message={LIEN_NON_VERIFIE} />
          <Button title="Réessayer" size="lg" onClick={handleRetry} />
          <BackToLogin />
        </div>
      )}
    </LoginLayout>
  );
}
