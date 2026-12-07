import { describe, expect, it } from "vitest";
import { notFoundText, rowHint } from "@/components/review/desk/row-hint";

const h = (over = {}) => ({ failed: 0, warnings: 0, pairsWithoutText: 0, noData: false, notRun: false, noDataNames: [] as string[], ...over });
const clean = { netErr: null, stale: false };

describe("row hints, the first rule wins (§5.4)", () => {
  it("in rule order", () => {
    expect(rowHint(h({ noData: true }), { netErr: "no", stale: true })).toEqual({ text: "Decision not saved", tone: "warn" });
    expect(rowHint(h(), { netErr: "unknown", stale: true })).toEqual({ text: "Decision not confirmed", tone: "warn" });
    expect(rowHint(h({ noData: true }), { netErr: null, stale: true })).toEqual({ text: "Changed since you opened it", tone: "warn" });
    expect(rowHint(h({ noData: true, failed: 2, noDataNames: ["Thiamine"] }), clean))
      .toEqual({ text: "Thiamine not found in the interaction data source", tone: "nodata" });
    expect(rowHint(h({ notRun: true, failed: 2 }), clean)).toEqual({ text: "DDInter not run yet", tone: "warn" });
    expect(rowHint(h({ failed: 1, warnings: 3 }), clean)).toEqual({ text: "1 check failed", tone: "warn" });
    expect(rowHint(h({ failed: 2 }), clean)).toEqual({ text: "2 checks failed", tone: "warn" });
    expect(rowHint(h({ warnings: 1 }), clean)).toEqual({ text: "1 check warning", tone: "warn" });
    expect(rowHint(h({ warnings: 2, pairsWithoutText: 1 }), clean)).toEqual({ text: "2 check warnings, 1 pair without text", tone: "warn" });
    expect(rowHint(h({ warnings: 1, pairsWithoutText: 6 }), clean)).toEqual({ text: "1 check warning, 6 pairs without text", tone: "warn" });
    expect(rowHint(h(), clean)).toEqual({ text: "All checks OK", tone: null });
  });

  it("gives the pilot triage of §1.6 item 7", async () => {
    const { pilotRows } = await import("./fixtures/pilot");
    expect(pilotRows().map((r) => `${r.tradeName}: ${rowHint(r.hint, clean).text}`)).toEqual([
      "Amlodipine-5: 1 check warning, 4 pairs without text", "Aspirin: 1 check warning, 5 pairs without text",
      "Simvastatin: 1 check warning, 4 pairs without text", "Chloramphenicol: All checks OK",
      "Domperidone: Domperidone not found in the interaction data source",
      "G Warfarin: 1 check warning, 1 pair without text", "G-Metformin: 1 check warning, 5 pairs without text",
      "Napa: 1 check warning, 6 pairs without text", "Clarith: 1 check warning, 2 pairs without text",
      "Amoxycillin Clavulanic Acid: 1 check warning, 5 pairs without text",
    ]);
  });
});

describe("the no-data hint names the substances (D80)", () => {
  it("one or two by name, three or more by count, never the source's name", () => {
    expect(notFoundText(["Thiamine"])).toBe("Thiamine not found in the interaction data source");
    expect(notFoundText(["Thiamine", "Riboflavin"])).toBe("Thiamine and Riboflavin not found in the interaction data source");
    expect(notFoundText(["Thiamine", "Riboflavin", "Zinc"])).toBe("3 substances not found in the interaction data source");
    for (const names of [["Thiamine"], ["A", "B"], ["A", "B", "C", "D"], []]) expect(notFoundText(names)).not.toMatch(/DDInter/i);
  });

  it("drops blanks and repeats; no name keeps a plain sentence", () => {
    expect(notFoundText(["Zinc", " Zinc ", ""])).toBe("Zinc not found in the interaction data source");
    expect(notFoundText([])).toBe("Substance not found in the interaction data source");
    expect(notFoundText(["  "])).toBe("Substance not found in the interaction data source");
  });

  it("a name with template braces or $ is printed as it is", () => {
    expect(notFoundText(["{n} $& x"])).toBe("{n} $& x not found in the interaction data source");
  });

  it("the row hint falls back when an older API sends no names", () => {
    const old = { failed: 0, warnings: 1, pairsWithoutText: 0, noData: true, notRun: false } as unknown as Parameters<typeof rowHint>[0];
    expect(rowHint(old, clean)).toEqual({ text: "Substance not found in the interaction data source", tone: "nodata" });
  });
});
