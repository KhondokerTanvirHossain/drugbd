/**
 * D82: the API shows a substance with a local name as "{local} ({stored name})", e.g. "Paracetamol (acetaminophen)".
 * A name is already shown when it equals the shown name, or is its local part, so a line that adds "also listed as
 * {name}" or "Matches {name}, a name for {substance}" leaves it out instead of repeating it.
 */
export function isShownName(name: string, shown: string): boolean {
  const n = name.trim().toLowerCase(), s = shown.trim().toLowerCase();
  return n === s || s.startsWith(`${n} (`);
}
