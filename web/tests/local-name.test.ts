import { describe, expect, it } from "vitest";
import { suggestionSub } from "@/lib/check-summary";
import { isShownName } from "@/lib/local-name";

describe("isShownName (D82)", () => {
  it("is the shown name or its local part, case and outer spaces aside", () => {
    expect(isShownName("Paracetamol", "Paracetamol (acetaminophen)")).toBe(true);
    expect(isShownName(" paracetamol ", "Paracetamol (acetaminophen)")).toBe(true);
    expect(isShownName("Acetaminophen", "Acetaminophen")).toBe(true);
    expect(isShownName("Acetaminophen", "Paracetamol (acetaminophen)")).toBe(false);
    expect(isShownName("Para", "Paracetamol (acetaminophen)")).toBe(false);
    expect(isShownName("Paracetamol", "Acetaminophen")).toBe(false);
  });

  it("the checker's match line does not repeat a local name", () => {
    const row = { status: "approved" as const, clinicalDisplayName: "Acetaminophen 500 mg tablet", review: "approved" as const };
    expect(suggestionSub({ ...row, matched: { name: "Paracetamol", substance: "Paracetamol (acetaminophen)" } }))
      .toBe("Acetaminophen 500 mg tablet. Matches Paracetamol (acetaminophen)");
    expect(suggestionSub({ ...row, matched: { name: "Paracetamol", substance: "Acetaminophen" } }))
      .toBe("Acetaminophen 500 mg tablet. Matches Paracetamol, a name for Acetaminophen");
  });
});
