import { useState } from "react";
import { Link, useLocation } from "react-router";
import { useAuth } from "../../contexts/AuthContext";
import { useAdmin } from "../../hooks/useAdmin";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Checkbox from "../../components/ui/Checkbox";
import Alert from "../../components/ui/Alert";
import { HttpError } from "../../lib/http";
import { LoginLayout } from "../../components/layout/LoginLayout";

/* ⚠ UN REFUS D'IDENTIFIANTS RESTE VAGUE (voulu, anti-énumération), que l'adresse soit inconnue ou
   le mot de passe faux. Les autres refus sont dits pour ce qu'ils sont : au-delà de 5 échecs en
   15 minutes l'adresse est bloquée (429), et une panne n'est pas un mot de passe faux. */
const REFUS_IDENTIFIANTS = "Email ou mot de passe incorrect.";
const TROP_DE_TENTATIVES = "Trop de tentatives de connexion. Réessaie dans quelques minutes.";
const CONNEXION_IMPOSSIBLE =
  "Connexion impossible pour le moment. Réessaie dans quelques instants.";

export default function Login() {
  const { sessionExpired } = useAuth();
  const { login } = useAdmin();
  /* L'adresse arrive déjà saisie quand on vient de choisir son mot de passe depuis un lien
     (ChoisirMotDePasse) : il ne reste que le mot de passe à taper. */
  const location = useLocation();
  const adresseRecue = (location.state as { email?: string } | null)?.email ?? "";
  const [email, setEmail] = useState(adresseRecue);
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Champ laissé vide, dit sous lui : rien ne part au serveur, qui l'aurait refusé comme des
  // identifiants faux.
  const [erreurs, setErreurs] = useState<{ email?: string; password?: string }>({});

  // Une saisie reprend son champ : son erreur s'efface, l'autre reste.
  const handleChange =
    (champ: "email" | "password", setter: (valeur: string) => void) => (valeur: string) => {
      setter(valeur);
      setErreurs((avant) => ({ ...avant, [champ]: undefined }));
    };

  const handleSubmit = async (e: React.BaseSyntheticEvent) => {
    e.preventDefault();
    setError(null);
    const trouvees = {
      email: email.trim() ? undefined : "Saisis ton adresse email.",
      password: password ? undefined : "Saisis ton mot de passe.",
    };
    setErreurs(trouvees);
    if (trouvees.email || trouvees.password) return;
    setLoading(true);
    try {
      /* L'adresse part SANS ses espaces de bord, comme sur l'écran « mot de passe oublié ».
         Un clavier mobile, un gestionnaire de mots de passe ou un copier-coller en ajoute une
         sans qu'elle se voie, et le serveur refuserait alors la requête sans laisser de trace.
         Le mot de passe, lui, n'est jamais touché : une espace peut en faire partie. */
      await login(email.trim(), password, remember);
    } catch (err) {
      const statut = err instanceof HttpError ? err.status : null;
      setError(
        statut === 429
          ? TROP_DE_TENTATIVES
          : statut === 401 || statut === 400
            ? REFUS_IDENTIFIANTS
            : CONNEXION_IMPOSSIBLE
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <LoginLayout>
      {/* Validation du navigateur coupée (noValidate) : la vue dit elle-même un champ vide,
          sous lui. */}
      <form className="login-form" onSubmit={handleSubmit} noValidate>
        <h1 className="login-title">Connexion</h1>

        {sessionExpired && !error && (
          <Alert
            variant="warning"
            message="Ta session a expiré, reconnecte-toi."
          />
        )}

        {error && (
          <Alert
            variant="error"
            message={error}
            onClose={() => setError(null)}
          />
        )}

        <Input
          label="Email"
          value={email}
          onChange={handleChange("email", setEmail)}
          error={erreurs.email}
          type="email"
          autoComplete="email"
          autoFocus={!adresseRecue}
        />

        <Input
          label="Mot de passe"
          value={password}
          onChange={handleChange("password", setPassword)}
          error={erreurs.password}
          type="password"
          autoComplete="current-password"
          revealable
          autoFocus={!!adresseRecue}
        />

        <div className="login-options">
          <Checkbox
            checked={remember}
            onChange={setRemember}
            label="Se souvenir de moi"
          />
          <Link className="login-forgot" to="/forgot-password">
            Mot de passe oublié ?
          </Link>
        </div>

        <Button title="Connexion" type="submit" isLoading={loading} size="lg" />
      </form>
    </LoginLayout>
  );
}
