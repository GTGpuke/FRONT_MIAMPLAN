import type { DataTableSort } from "../components/table/DataTable";

/* Une page de tableau lue dans l'adresse. Une page nulle, négative ou fractionnaire viderait le
   tableau en silence (la tranche affichée se calcule à partir d'elle, et slice(-32, -24) ne rend
   rien), et « ?page=abc » donnerait NaN : on la ramène toujours à un entier positif, quoi que porte
   l'adresse. Revenir à une liste par la frise des pages précédentes la relit ici. */
export function lirePage(valeur: string | null): number {
  const n = Math.trunc(Number(valeur));
  return Number.isFinite(n) && n > 0 ? n : 1;
}

/* Un tri de tableau lu dans l'adresse. Une colonne inconnue, ou un sens autre que « asc » et
   « desc » (adresse recopiée, retouchée à la main), laisse la liste dans l'ordre du serveur. */
export function lireTri<K extends string>(
  colonne: string | null,
  sens: string | null,
  colonnes: readonly K[]
): DataTableSort<K> | null {
  const connue = colonnes.find((c) => c === colonne);
  if (connue === undefined || (sens !== "asc" && sens !== "desc")) return null;
  return { column: connue, direction: sens };
}
