/* Formatages d'affichage partagés des montants. Une seule définition garantit qu'un montant
   s'affiche partout de la même façon, au centime près : redéfinie dans chaque vue, la règle
   finit par diverger (un écran arrondit à l'euro, l'autre non). */

// Montant en euros à deux décimales (« 1 234,50 € »). Aucun arrondi : les centimes sont toujours
// affichés, y compris sur les totaux et les indicateurs.
export function formatPrice(n: number): string {
  return `${n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
}

// Montant en euros à deux décimales, « — » quand la valeur n'est pas renseignée.
export function formatPriceOrDash(value: number | null | undefined): string {
  return value === null || value === undefined ? "—" : formatPrice(value);
}
