import { describe, expect, it } from "vitest";
import { suggestionSub } from "@/lib/check-summary";
import { isShownName, storedName } from "@/lib/local-name";
import { nameRelation } from "@/lib/relations";

describe("isShownName (D82)", () => {
  it("is the shown name, its local part or its bracketed name, case and outer spaces aside", () => {
    expect(isShownName("Paracetamol", "Paracetamol (acetaminophen)")).toBe(true);
    expect(isShownName(" paracetamol ", "Paracetamol (acetaminophen)")).toBe(true);
    expect(isShownName("Acetaminophen", "Acetaminophen")).toBe(true);
    expect(isShownName("Acetaminophen", "Paracetamol (acetaminophen)")).toBe(true);   // already on screen, in brackets
    expect(isShownName("Para", "Paracetamol (acetaminophen)")).toBe(false);
    expect(isShownName("Paracetamol", "Acetaminophen")).toBe(false);
    expect(isShownName("Thiamine", "Vitamin B1 (thiamine)")).toBe(true);   // the bracketed stored name
    expect(isShownName("Thiamin", "Vitamin B1 (thiamine)")).toBe(false);
  });

  it("finds the stored name behind a shown name only among the substance's own names", () => {
    const names = [{ name: "Thiamine" }, { name: "Vitamin B1" }];
    expect(storedName("Vitamin B1 (thiamine)", names)).toBe("Thiamine");
    expect(storedName("Thiamine", names)).toBe("Thiamine");
    expect(storedName("Sodium (as chloride)", names)).toBe("Sodium (as chloride)");   // brackets of its own
  });

  it("the desk's salt check compares DGDA's text with the stored name, not the local name", () => {
    const g = { name: "Vitamin B1 (thiamine)", names: [{ name: "Thiamine", type: "icd11", source: "ICD-11" }] };
    expect(nameRelation({ ...g, raw: "Thiamine Hydrochloride 100 mg" })).toEqual({ kind: "salt", sub: "Removed: Hydrochloride" });
    expect(nameRelation({ ...g, raw: "Thiamine 100 mg" })).toEqual({ kind: "same" });
    expect(nameRelation({ ...g, raw: "Pyridoxine 100 mg" })).toEqual({ kind: "differs" });
  });

  it("the checker's match line does not repeat a local name", () => {
    const row = { status: "approved" as const, clinicalDisplayName: "Acetaminophen 500 mg tablet", review: "approved" as const };
    expect(suggestionSub({ ...row, matched: { name: "Paracetamol", substance: "Paracetamol (acetaminophen)" } }))
      .toBe("Acetaminophen 500 mg tablet. Matches Paracetamol (acetaminophen)");
    expect(suggestionSub({ ...row, matched: { name: "Paracetamol", substance: "Acetaminophen" } }))
      .toBe("Acetaminophen 500 mg tablet. Matches Paracetamol, a name for Acetaminophen");
  });
});
