import { DESK_NEW, fill } from "@/lib/copy";
import { DESK, plural } from "@/lib/review-copy";
import type { ItemHint } from "@/lib/review-types";

/** §5.4 row hint: the first rule that applies wins. */
export function rowHint(h: ItemHint, s: { netErr: "no" | "unknown" | null; stale: boolean }):
    { text: string; tone: "warn" | "nodata" | null } {
  if (s.netErr === "no") return { text: DESK.hintNotSaved, tone: "warn" };
  if (s.netErr === "unknown") return { text: DESK_NEW.decisionUnconfirmed.rowHint, tone: "warn" };
  if (s.stale) return { text: DESK.hintChanged, tone: "warn" };
  if (h.noData) return { text: notFoundText(h.noDataNames ?? []), tone: "nodata" };
  if (h.notRun) return { text: DESK_NEW.notRun.rowHint, tone: "warn" };
  if (h.failed > 0) return { text: `${h.failed} ${plural(h.failed, "check failed", "checks failed")}`, tone: "warn" };
  if (h.warnings > 0) {
    const pairs = h.pairsWithoutText > 0 ? `, ${h.pairsWithoutText} ${plural(h.pairsWithoutText, "pair", "pairs")} without text` : "";
    return { text: `${h.warnings} ${plural(h.warnings, "check warning", "check warnings")}${pairs}`, tone: "warn" };
  }
  return { text: DESK.hintAllOk, tone: null };
}

/** D80: one or two substances by name, three or more by count; no name (never expected) keeps the plain sentence. */
export function notFoundText(names: readonly string[]): string {
  const n = [...new Set(names.map((x) => x.trim()).filter((x) => x !== ""))];
  if (n.length === 0) return DESK.hintNotFoundUnnamed;
  if (n.length === 1) return fill(DESK.hintNotFoundOne, { name: n[0] });
  if (n.length === 2) return fill(DESK.hintNotFoundTwo, { a: n[0], b: n[1] });
  return fill(DESK.hintNotFoundMany, { n: n.length });
}
