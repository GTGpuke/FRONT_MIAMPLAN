/* Les INITIALES d'une personne, telles qu'elles s'affichent dans une pastille ronde.
 *
 * Une seule définition, pour l'avatar de la barre de navigation comme pour le bandeau du profil :
 * des copies de la même règle finissent toujours par diverger, et c'est alors la même personne qui porte deux
 * monogrammes différents selon l'écran.
 *
 * DEUX LETTRES au plus : au-delà, la pastille ne les contient plus. Un prénom seul en donne donc
 * une, un nom composé les deux premières.
 */
export function initiales(nom: string): string {
  return nom
    .split(" ")
    .map((mot) => mot[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}
