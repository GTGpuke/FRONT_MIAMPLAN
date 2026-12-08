import { useNavigate } from "react-router";
import { PageHeader } from "../components/layout/PageHeader";
import Button from "../components/ui/Button";
import { useUserContext } from "../contexts/UserContext";
import { NOM_APPLICATION } from "../lib/identite";
import "../styles/views/Accueil.scss";

/* L'accueil, « Aujourd'hui » : pour l'instant un point de départ, que remplacera l'écran du même
   nom de la maquette (le menu du jour). */
export default function Accueil() {
  const { user } = useUserContext();
  const navigate = useNavigate();

  return (
    <div className="accueil">
      <PageHeader title="Aujourd'hui" />

      <section className="accueil__carte">
        <h2 className="accueil__titre">Bonjour {user.name}</h2>
        <p className="accueil__texte">
          Bienvenue dans {NOM_APPLICATION}. Le menu du jour s'affichera bientôt ici.
        </p>
        <div className="accueil__actions">
          <Button title="Voir les articles" size="sm" onClick={() => navigate("/articles")} />
          <Button
            title="Gérer les administrateurs"
            variant="secondary"
            size="sm"
            onClick={() => navigate("/gestion-admin")}
          />
        </div>
      </section>
    </div>
  );
}
