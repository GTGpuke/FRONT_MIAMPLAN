import { BackToLogin } from "../../components/layout/BackToLogin";
import { LoginLayout } from "../../components/layout/LoginLayout";

/* « Mot de passe oublié » : MiamPlan n'envoie aucun email, la page dit donc comment obtenir un
   lien. Qui gère le serveur le crée par une commande (back : commands/lien-mot-de-passe) et le
   transmet ; le lien ouvre sa propre page (ChoisirMotDePasse). */
export default function ForgotPassword() {
  return (
    <LoginLayout>
      <div className="login-form">
        <h1 className="login-title">Mot de passe oublié</h1>
        <p className="login-instruction">
          MiamPlan n'envoie aucun email. Pour choisir un nouveau mot de passe, demande un lien à
          qui gère le serveur de MiamPlan : il le crée par la commande « lien-mot-de-passe ».
        </p>
        <p className="login-instruction">
          Ce lien est valable 72 heures et ne sert qu'une fois.
        </p>
        <BackToLogin />
      </div>
    </LoginLayout>
  );
}
