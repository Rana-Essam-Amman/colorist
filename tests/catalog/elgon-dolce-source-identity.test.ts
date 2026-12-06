import { describe, expect, it } from "vitest";
import registry from "../../data/elgon/evidence/initial-registry.json" with { type: "json" };
import closure from "../../data/elgon/evidence/closure-register.json" with { type: "json" };

describe("GET THE COLOR DOLCE source identity", () => {
  it("distinguishes official sales tools from the separate chart artifact", () => {
    const italianSalesTool = registry.sources.find(
      (source) => source.sourceId === "SRC-ELGON-GET-THE-COLOR-DOLCE-IT-SALES-TOOL"
    );
    expect(italianSalesTool).toMatchObject({
      publisher: "Pidielle SpA / Elgon",
      productLine: "GET THE COLOR DOLCE",
      authorityClass: "manufacturer_primary",
      verificationStatus: "content_verified",
      revisionStatus: "unknown",
      artifactSha256: null
    });
    expect(italianSalesTool?.url).toContain("/Dischi_Vendita/ITA/DV-GET_DOLCE_ITA.pdf");

    const italianClaim = registry.claims.find(
      (claim) => claim.claimId === "CLM-DOLCE-IT-SALES-TOOL-54-NUANCES"
    );
    expect(italianClaim).toMatchObject({
      reportedValue: { nuances: 54 },
      supportingSourceIds: ["SRC-ELGON-GET-THE-COLOR-DOLCE-IT-SALES-TOOL"],
      executionStatus: "not_executable"
    });

    const chartGap = closure.items.find((item) => item.id === "BLK-DOLCE-CHART-IDENTITY");
    expect(chartGap).toMatchObject({
      disposition: "bounded_unknown",
      requiredEvidence: expect.arrayContaining([
        expect.stringContaining("exact Italian product-page linked Dolce chart PDF bytes")
      ])
    });
    expect(chartGap?.observedEvidence).toEqual(expect.arrayContaining([
      expect.stringContaining("English product page's COLOR CHART download link resolves to the 12-page Moda&Styling PDF"),
      expect.stringContaining("Separate official English and Italian Dolce sales-tool PDFs are accessible")
    ]));
  });
});
