import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup as r } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ComparisonTable from "@/components/review/detail/ComparisonTable";
import EvidenceContent from "@/components/review/detail/EvidenceContent";
import Interactions from "@/components/review/detail/Interactions";
import type { ReviewItem, Source } from "@/lib/review-types";
import { pilotItem } from "./fixtures/pilot";

/*
 * The API builds every URL (SourceLinks.java, pinned by SourceLinksTest with the same pilot codes). This fixture carries the
 * §5.6.6 links for Napa's codes as the API sends them; the web must render exactly these hrefs and never build one.
 */
const FETCHED = "2026-10-11T19:00:00Z";   // 12/10/2026 in Dhaka
const SRC: Record<string, (c: string) => Source> = {
  RXCUI: (c) => ({ url: `https://mor.nlm.nih.gov/RxNav/search?searchBy=RXCUI&searchTerm=${c}`, label: "RxNav", fetchedAt: FETCHED }),
  ATC: (c) => ({ url: `https://atcddd.fhi.no/atc_ddd_index/?code=${c}&showdescription=no`, label: "WHO ATC/DDD Index", fetchedAt: FETCHED }),
  DRUGBANK: (c) => ({ url: `https://go.drugbank.com/drugs/${c}`, label: "DrugBank", fetchedAt: FETCHED }),
  SNOMEDCT: (c) => ({ url: `https://termbrowser.nhs.uk/?perspective=full&conceptId1=${c}`, label: "SNOMED CT Browser (NHS England)", fetchedAt: FETCHED }),
  ICD11_XM: (c) => ({ url: `https://tr.ocl.dghs.gov.bd/#/orgs/MoHFW/sources/ICD-11-MMS/concepts/${c}/`, label: "ICD-11 code list (OCL)", fetchedAt: FETCHED }),
  DDINTER: (c) => ({ url: `https://ddinter2.scbdd.com/server/drug-detail/${c}/`, label: "DDInter 2.0", fetchedAt: FETCHED }),
};
function napaWithSources(): ReviewItem {
  const item = pilotItem("napa");
  return { ...item, brand: { ...item.brand!, source: { url: item.sourceUrl, label: "DGDA register (OCL)", fetchedAt: FETCHED } },
    ingredients: item.ingredients.map((g) => ({ ...g, codes: g.codes.map((c) => ({ ...c, source: SRC[c.system](c.code) })),
      ddinter: { ...g.ddinter, entries: g.ddinter.entries.map((e) => ({ ...e, source: SRC.DDINTER(e.ddinterId) })) } })) };
}
const link = (href: string, label: string) =>
  `<a class="src-link" href="${href}" target="_blank" rel="noopener noreferrer">${label}<span class="sr-only"> (opens in a new tab)</span></a>`;

describe("source links on the desk (§5.6.6, §11.2)", () => {
  const item = napaWithSources();

  it("the comparison table: the DGDA register in the header, the XM code's concept in the OCL ICD-11 list, every code chip", () => {
    const html = r(<ComparisonTable item={item} />);
    expect(html).toContain(`DGDA source ${link("https://tr.ocl.dghs.gov.bd/#/orgs/MoHFW/sources/DGDA-Drugs/concepts/186-0030-006--napa/", "DGDA register (OCL)")} fetched on 12/10/2026`);
    expect(html).toContain(`<span class="mono">XM5DJ7</span> ${link("https://tr.ocl.dghs.gov.bd/#/orgs/MoHFW/sources/ICD-11-MMS/concepts/XM5DJ7/", "ICD-11 code list (OCL)")}`);
    expect(html).toContain('href="https://mor.nlm.nih.gov/RxNav/search?searchBy=RXCUI&amp;searchTerm=161"');
    expect(html).toContain('href="https://atcddd.fhi.no/atc_ddd_index/?code=N02BE01&amp;showdescription=no"');
    expect(html).toContain('href="https://go.drugbank.com/drugs/DB00316"');
    expect(html).toContain('href="https://termbrowser.nhs.uk/?perspective=full&amp;conceptId1=387517004"');
    expect(html).not.toContain("searchBy=SNOMEDCT");
    expect(html).toContain(`DDInter14<span class="code-meta">drugbank, 1.0, systemic</span></span> ${link("https://ddinter2.scbdd.com/server/drug-detail/DDInter14/", "DDInter 2.0")} fetched on 12/10/2026`);
  });

  it("the ingredient block: the chosen entry carries its DDInter link", () => {
    expect(r(<Interactions item={item} />)).toContain(
      `<span class="mono">DDInter14 (systemic)</span> ${link("https://ddinter2.scbdd.com/server/drug-detail/DDInter14/", "DDInter 2.0")}`);
  });

  it("the evidence drawer's Sources: one row per source the record uses, with codes and dates", () => {
    const html = r(<EvidenceContent item={item} />);
    expect(html).toContain("<h5>Sources</h5><p class=\"dr-note\">Where each value came from. Links open the source&#x27;s own page.</p>");
    for (const label of ["DGDA register (OCL)", "RxNav", "WHO ATC/DDD Index", "DrugBank", "SNOMED CT", "ICD-11", "DDInter 2.0"])
      expect(html).toContain(`<dt>${label}</dt>`);
    // The dd stacks its children (.dr-dl dd is a column flex), so each code is one wrapper element holding its code, its
    // link and its date; a bare <br /> or loose text would stack as separate fragments.
    const rxnav = `<span class="mono">161</span> ${link("https://mor.nlm.nih.gov/RxNav/search?searchBy=RXCUI&amp;searchTerm=161", "RxNav")} fetched on 12/10/2026`;
    const snomed = `<span class="mono">387517004</span> ${link("https://termbrowser.nhs.uk/?perspective=full&amp;conceptId1=387517004", "SNOMED CT Browser (NHS England)")} fetched on 12/10/2026`;
    const snomed2 = `<span class="mono">90332006</span> ${link("https://termbrowser.nhs.uk/?perspective=full&amp;conceptId1=90332006", "SNOMED CT Browser (NHS England)")} fetched on 12/10/2026`;
    // D79: RxCUI alone under RxNav; SNOMED CT gets its own row, after DrugBank and before ICD-11
    expect(html).toContain(`<dt>RxNav</dt><dd><span>${rxnav}</span></dd>`);
    expect(html).toContain(`<dt>SNOMED CT</dt><dd><span>${snomed}</span><span>${snomed2}</span></dd>`);
    expect(html.indexOf("<dt>DrugBank</dt>")).toBeLessThan(html.indexOf("<dt>SNOMED CT</dt>"));
    expect(html.indexOf("<dt>SNOMED CT</dt>")).toBeLessThan(html.indexOf("<dt>ICD-11</dt>"));
    expect(html).toContain(`<dt>DGDA register (OCL)</dt><dd><span><span class="mono">${item.conceptId}</span> `);
    expect(html).not.toContain("<br/>");
  });

  it("the comparison table's scroll region contains its links' sr-only text, so the record never scrolls sideways at 320 px (§10.4)", () => {
    // .sr-only is position:absolute; without a positioned .cmp-wrap the spans escape its overflow-x and widen the page.
    expect(r(<ComparisonTable item={item} />)).toContain('<div class="cmp-wrap cmpWrap" tabindex="0" role="region" aria-labelledby="sec-cmp">');
    const css = readFileSync(join(__dirname, "..", "components", "review", "detail", "detail.module.css"), "utf8");
    expect(css).toMatch(/\.cmpWrap \{ position: relative; \}/);
  });

  it("without sources from the API nothing links and no Sources section shows (a code that failed its pattern)", () => {
    const plain = pilotItem("napa");
    expect(r(<ComparisonTable item={plain} />)).not.toContain("src-link");
    expect(r(<EvidenceContent item={plain} />)).not.toContain("<h5>Sources</h5>");
  });
});
