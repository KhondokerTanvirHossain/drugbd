/**
 * D82: the API shows a substance with a local name as "{local} ({stored name})", e.g. "Paracetamol (acetaminophen)".
 * A name is already shown when it equals the shown name, its local part or its bracketed stored name, so a line that
 * adds "also listed as {name}" or "Matches {name}, a name for {substance}" leaves it out instead of repeating it.
 */
export function isShownName(name: string, shown: string): boolean {
  const n = name.trim().toLowerCase(), s = shown.trim().toLowerCase();
  return n === s || s.startsWith(`${n} (`) || s.endsWith(` (${n})`);
}

/**
 * The stored name behind a shown name: for "Vitamin B1 (thiamine)" the `names[]` entry "Thiamine", when one of the
 * substance's own names is the bracketed part; otherwise the shown name itself. Comparisons with DGDA's text (the
 * desk's salt check) run on this, as they did before D82.
 */
export function storedName(shown: string, names: { name: string }[]): string {
  const m = /^.+ \((.+)\)$/.exec(shown);
  if (!m) return shown;
  const inner = m[1].toLowerCase();
  return names.find((n) => n.name.toLowerCase() === inner)?.name ?? shown;
}
