import { useState } from "react";
import { useNavigate } from "react-router";
import { ConfirmModal } from "../modal/ConfirmModal";
import ActionMenu, { type ActionMenuItem } from "../ui/ActionMenu";
import { AppleIcon, LogoutIcon, ShieldIcon, UserIcon } from "../ui/icons";
import { useAuth } from "../../contexts/AuthContext";
import { useUserContext } from "../../contexts/UserContext";
import { RACINE_DU_FIL } from "../../lib/filAriane";
import { initiales } from "../../lib/initiales";
import "../../styles/components/menuDuCompte.scss";

/* LE MENU DU COMPTE, derrière l'avatar de la barre de navigation : les aliments, le profil, la
   gestion des administrateurs et la déconnexion, qui ne se rejoignent pas chaque jour et restent
   hors des onglets. Comme un onglet, chaque destination commence un nouveau chemin : la frise des pages
   précédentes repart d'elle. */
export default function MenuDuCompte() {
  const { user } = useUserContext();
  const { logout } = useAuth();
  const navigate = useNavigate();

  // ── Confirmation de la déconnexion ──
  const [isLogoutOpen, setIsLogoutOpen] = useState(false);

  const handleAlimentsSelect = () => navigate("/aliments", { state: RACINE_DU_FIL });
  const handleProfileSelect = () => navigate("/profile", { state: RACINE_DU_FIL });
  const handleGestionAdminSelect = () => navigate("/gestion-admin", { state: RACINE_DU_FIL });
  const handleLogoutOpen = () => setIsLogoutOpen(true);
  const handleLogoutClose = () => setIsLogoutOpen(false);

  const entrees: ActionMenuItem[] = [
    /* Les aliments attendent leur place dans les onglets, avec les recettes qui s'en servent
       (chantier 5) : d'ici là, ils se rejoignent depuis ce menu. */
    { key: "aliments", label: "Aliments", icon: <AppleIcon />, onSelect: handleAlimentsSelect },
    {
      key: "profil",
      label: "Mon profil",
      icon: <UserIcon />,
      separatorBefore: true,
      onSelect: handleProfileSelect,
    },
    {
      key: "gestion-admin",
      label: "Gestion Admin",
      icon: <ShieldIcon />,
      onSelect: handleGestionAdminSelect,
    },
    {
      key: "deconnexion",
      label: "Déconnexion",
      icon: <LogoutIcon />,
      separatorBefore: true,
      onSelect: handleLogoutOpen,
    },
  ];

  return (
    <>
      <ActionMenu
        items={entrees}
        label={`Compte de ${user.name}`}
        trigger={
          <span className="menu-du-compte__avatar" aria-hidden="true">
            {initiales(user.name)}
          </span>
        }
      />

      <ConfirmModal
        isOpen={isLogoutOpen}
        onClose={handleLogoutClose}
        title="Déconnexion"
        confirmLabel="Se déconnecter"
        confirmVariant="danger"
        onConfirm={logout}
      >
        Ta session se ferme : il faudra te reconnecter pour revenir dans l'application.
      </ConfirmModal>
    </>
  );
}
