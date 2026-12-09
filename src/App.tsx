import { useRef } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router";
import { AuthProvider } from "./contexts/AuthContext";
import { FilArianeProvider } from "./contexts/FilArianeContext";
import { UserProvider } from "./contexts/UserContext";
import { ToastProvider } from "./contexts/ToastContext";

import BarreDeNavigation from "./components/navigation/BarreDeNavigation";
import Accueil from "./views/Accueil";
import Aliments from "./views/Aliments";
import AlimentDetail from "./views/aliments/AlimentDetail";
import Recettes from "./views/Recettes";
import ModifierRecette from "./views/recettes/ModifierRecette";
import NouvelleRecette from "./views/recettes/NouvelleRecette";
import RecetteDetail from "./views/recettes/RecetteDetail";
import GestionAdmin from "./views/GestionAdmin";
import ForgotPassword from "./views/login/ForgotPassword";
import ChoisirMotDePasse from "./views/login/ChoisirMotDePasse";
import Profile from "./views/profile/Profile";
import NotFound from "./views/status/NotFound";

import "./assets/config/polices.scss";
import "./styles/layout.scss";

/* L'ARBRE DE L'APPLICATION.
 *
 * Deux étages de routes :
 *   • les pages PUBLIQUES (mot de passe oublié, lien « choisir mon mot de passe »), servies sans
 *     session ;
 *   • tout le reste, sous UserProvider : sans session il affiche l'écran de connexion, avec une
 *     session il charge le profil puis monte la coquille (barre de navigation + page).
 *
 * Pour ajouter un écran : sa route ici, son onglet dans navigation/BarreDeNavigation.tsx s'il
 * se rejoint depuis la barre, son titre dans lib/filAriane.ts.
 */

/* La coquille : la barre de navigation en tête (ses onglets descendent en bas de l'écran sur
   téléphone), puis la page, dans une même zone qui défile. */
const AppLayout: React.FC = () => {
  // La zone qui défile : la frise y retient la hauteur de chaque page parcourue.
  const contenuRef = useRef<HTMLDivElement>(null);

  return (
    <div className="app-content" ref={contenuRef}>
      <BarreDeNavigation />

      <main className="app-main">
        <FilArianeProvider zone={contenuRef}>
          <Routes>
            <Route path="/" element={<Accueil />} />
            <Route path="/recettes" element={<Recettes />} />
            <Route path="/recettes/nouvelle" element={<NouvelleRecette />} />
            <Route path="/recettes/:id" element={<RecetteDetail />} />
            <Route path="/recettes/:id/modifier" element={<ModifierRecette />} />
            <Route path="/aliments" element={<Aliments />} />
            <Route path="/aliments/:id" element={<AlimentDetail />} />
            <Route path="/gestion-admin" element={<GestionAdmin />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </FilArianeProvider>
      </main>
    </div>
  );
};

const App: React.FC = () => (
  <AuthProvider>
    <ToastProvider>
      {/* ⚠ SANS TRANSITIONS. Le routeur applique sinon chaque changement d'adresse dans une
          transition React, que React peut différer ou fusionner avec la suivante. La frise des
          pages précédentes doit, elle, voir CHAQUE navigation, dans l'ordre et au moment où elle
          a lieu, pour savoir où chaque page se trouve dans l'historique du navigateur. */}
      <Router useTransitions={false}>
        <Routes>
          <Route path="/forgot-password" element={<ForgotPassword />} />
          {/* Pages ouvertes par un lien « choisir mon mot de passe », créé sur le serveur. */}
          <Route path="/welcome" element={<ChoisirMotDePasse mode="bienvenue" />} />
          <Route path="/reset-password" element={<ChoisirMotDePasse mode="reinitialisation" />} />
          <Route
            path="*"
            element={
              <UserProvider>
                <AppLayout />
              </UserProvider>
            }
          />
        </Routes>
      </Router>
    </ToastProvider>
  </AuthProvider>
);

export default App;

/*
 * ╔═══════════════════════════════════════════════════════╗
 * ║                                                       ║
 * ║   PIERRE WAS HERE                                     ║
 * ║                                                       ║
 * ║              (╯°□°)╯︵ ┻━┻                            ║
 * ║                                                       ║
 * ╚═══════════════════════════════════════════════════════╝
 */
