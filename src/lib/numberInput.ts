// Conversion des saisies numériques des formulaires (champs NumberInput, valeur optionnelle).

// Convertit la saisie d'un champ numérique optionnel en nombre (virgule ou point), vide → null.
export function toNumberOrNull(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = Number(trimmed.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

// Formate une valeur optionnelle pour pré-remplir un champ NumberInput : deux décimales
// (« 4 » → « 4.00 »), chaîne vide si la valeur est absente.
export function toAmountString(value: number | null | undefined): string {
  return value != null ? Number(value).toFixed(2) : "";
}
