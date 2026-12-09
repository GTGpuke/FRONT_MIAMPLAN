import TruncatedText from "../ui/TruncatedText";

/* Cellule de tableau tronquée : le texte est coupé avec « … » à la largeur de la colonne, et une
   infobulle donne le texte entier, uniquement s'il déborde réellement. C'est le travail de
   TruncatedText, réutilisé tel quel : son infobulle s'ouvre au focus comme au survol, quand
   l'ancienne cellule ne l'ouvrait qu'au survol, hors de portée du clavier et du toucher. */
export default function TruncatedCell({ text }: { text: string }) {
  return <TruncatedText text={text} />;
}
