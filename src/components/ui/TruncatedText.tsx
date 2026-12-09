import { useEffect, useRef, useState } from "react";
import Tooltip from "./Tooltip";
import "../../styles/components/truncatedText.scss";

/* Texte sur UNE SEULE ligne, coupé par ellipsis quand la place manque RÉELLEMENT (mesure du
   débordement, jamais de longueur arbitraire) : tant que la largeur suffit, le texte est
   entier ; sinon il est tronqué et l'infobulle du texte complet apparaît au survol — jamais
   d'infobulle sur un texte déjà lisible. Le parent borne la largeur (cellule de grille ou de
   flex avec min-width: 0). */
interface TruncatedTextProps {
  text: string;
}

function TruncatedText({ text }: TruncatedTextProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const [tronque, setTronque] = useState(false);

  /* L'observateur de redimensionnement se déclenche aussi à la pose : l'état suit la largeur
     réelle, l'infobulle apparaît et disparaît avec le débordement. `tronque` fait partie des
     dépendances : le passage avec ou sans infobulle REMONTE le span, il faut observer le
     nouvel élément. */
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observateur = new ResizeObserver(() => {
      setTronque(el.scrollWidth > el.clientWidth + 1);
    });
    observateur.observe(el);
    return () => observateur.disconnect();
  }, [text, tronque]);

  const contenu = (
    <span ref={ref} className="texte-tronque">
      {text}
    </span>
  );
  return tronque ? <Tooltip content={text}>{contenu}</Tooltip> : contenu;
}

export default TruncatedText;
