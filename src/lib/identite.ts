/* L'IDENTITÉ DE L'APPLICATION, écrite une seule fois.
   Tout ce qui nomme l'application ou la marque la lit ici : les écrans de connexion, l'écran de
   chargement, la barre de navigation. Elle va de pair avec public/logo.svg, public/favicon.png et le
   <title> de index.html. */

// Le nom de l'application, tel qu'il s'affiche sur l'écran de connexion.
export const NOM_APPLICATION = "MiamPlan";

// La marque : texte alternatif du logo, panneau de l'écran de connexion.
export const NOM_MARQUE = "MiamPlan";

// La clé sous laquelle le navigateur garde le jeton de session. Propre à l'application : deux
// applications servies sur la même origine ne doivent pas partager leur session.
export const CLE_JETON = "miamplan_token";

/* La clé de la frise des pages précédentes, propre à l'application pour la même raison : en
   développement, plusieurs projets tournent sur la même origine (localhost:5173), et l'un
   relirait la frise de l'autre. */
export const CLE_FRISE = "miamplan_filAriane";
