import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import registry from "../../data/elgon/evidence/initial-registry.json" with { type: "json" };
import closure from "../../data/elgon/evidence/closure-register.json" with { type: "json" };
import modaDecisions from "../../data/elgon/italy/moda-styling-closure-decisions.json" with { type: "json" };

describe("Elgon bounded evidence closure", () => {
  it("assigns every unresolved source conflict exactly one bounded disposition", () => {
    const entries = closure.items.filter((item) => item.conflictId);
    const entryIds = entries.map((item) => item.conflictId);
    expect(new Set(entryIds).size).toBe(entryIds.length);
    for (const conflict of registry.conflicts) {
      const entry = entries.find((item) => item.conflictId === conflict.conflictId);
      expect(entry, `missing closure disposition for ${conflict.conflictId}`).toBeDefined();
      expect(entry).toMatchObject({
        disposition: "bounded_unknown",
        blockingEffect: expect.any(String),
        requiredEvidence: expect.arrayContaining([expect.any(String)]),
        reopenWhen: expect.any(String)
      });
      expect(conflict.status).toBe("unresolved");
      expect(conflict.decisionRecord).toBeNull();
    }
    expect(entryIds.sort()).toEqual(registry.conflicts.map((item) => item.conflictId).sort());
  });

  it("keeps every evidence item fail-closed and every affected claim reference valid", () => {
    expect(closure.policy.executionInvariant).toEqual({
      approvedForFormulaExecution: false,
      formulaGenerationAllowed: false,
      chemicalExecutionAllowed: false,
      aiChemicalPredictionAllowed: false,
      manufacturerRuleMutationAllowed: false
    });
    expect(registry.claims.every((item) => item.executionStatus === "not_executable")).toBe(true);
    for (const item of closure.items) {
      expect(item.id).toBeTruthy();
      expect(item.disposition).toBe("bounded_unknown");
      expect(item.blockingEffect.length).toBeGreaterThan(0);
      expect(item.requiredEvidence.length).toBeGreaterThan(0);
      expect(item.reopenWhen.length).toBeGreaterThan(0);
      expect(new Set(item.affectedClaimIds).size).toBe(item.affectedClaimIds.length);
      for (const claimId of item.affectedClaimIds) {
        expect(registry.claims.some((claim) => claim.claimId === claimId), `unknown claim ${claimId}`).toBe(true);
      }
    }
    expect(new Set(closure.items.map((item) => item.id)).size).toBe(closure.items.length);
  });

  it("retains owner-adopted grey and Intensify decisions without falsely authenticating their source", () => {
    const grey = modaDecisions.closures.find((item) => item.id === "GREY_TABLE");
    const intensify = modaDecisions.closures.find((item) => item.id === "INTENSIFY");
    expect(grey).toMatchObject({
      status: "SOLVED_BY_SECOND_ELGON_SOURCE",
      source: {
        provenance: "USER_SUPPLIED_SOURCE_EXCERPT",
        artifactStatus: "NOT_ATTACHED_IN_REPOSITORY",
        authenticationStatus: "USER_SUPPLIED_EXCERPT_NOT_INDEPENDENTLY_AUTHENTICATED"
      },
      unit: "ml"
    });
    expect(intensify).toMatchObject({
      status: "ADOPTED_INTERNAL_RULE",
      source: { manufacturerQuote: false }
    });
    expect(closure.items.find((item) => item.id === "CNF-MODA-GREY-BASE-001")
      ?.blockingEffect).toContain("not as an independently authenticated artifact");
    expect(closure.items.find((item) => item.id === "CNF-MODA-INTENSIFIER-DEPTH-005")
      ?.blockingEffect).toContain("ADOPTED_INTERNAL_RULE");
    expect(modaDecisions.executionAuthorization).toEqual({
      APPROVED_FOR_FORMULA_EXECUTION: false,
      formulaGenerationAllowed: false,
      chemicalExecutionAllowed: false
    });
  });

  it("records the official technical-products snapshot without claiming catalog completeness", () => {
    const source = registry.sources.find((item) =>
      item.sourceId === "SRC-ELGON-TECHNICAL-PRODUCTS-COLLECTION-EN"
    );
    expect(source).toMatchObject({
      sourceType: "manufacturer_product_page",
      publisher: "Pidielle SpA / Elgon",
      productLine: null,
      marketApplicability: [],
      revisionStatus: "unknown",
      verificationStatus: "content_verified"
    });

    const claim = registry.claims.find((item) =>
      item.claimId === "CLM-ELGON-TECHNICAL-PRODUCTS-COLLECTION-SNAPSHOT-2026-12-06"
    );
    expect(claim).toMatchObject({
      reportedValue: {
        displayedCollectionCount: 22,
        firstPageVisibleProductCards: 16,
        secondPagePaginationPresent: true,
        inventoryCompleteness: "NOT_ESTABLISHED"
      },
      supportingSourceIds: ["SRC-ELGON-TECHNICAL-PRODUCTS-COLLECTION-EN"],
      executionStatus: "not_executable",
      verification: {
        marketStatus: "not_established",
        freshnessStatus: "unknown",
        professionalStatus: "not_reviewed"
      }
    });

    const gap = closure.items.find((item) =>
      item.id === "BLK-PRODUCT-PORTAL-COMPLETENESS"
    );
    expect(gap?.disposition).toBe("bounded_unknown");
    expect(gap?.affectedClaimIds).toContain(
      "CLM-ELGON-TECHNICAL-PRODUCTS-COLLECTION-SNAPSHOT-2026-12-06"
    );
    expect(gap?.observedEvidence).toEqual(expect.arrayContaining([
      expect.stringContaining("16 visible product cards"),
      expect.stringContaining("Italy storefront")
    ]));
    expect(gap?.blockingEffect).toContain("do not prove a complete global Elgon technical-product inventory");
  });

  it("records the 2026-12-07 two-page Elgon collection inventory without claiming global completeness", () => {
      const sourceId = "SRC-ELGON-TECHNICAL-PRODUCTS-COLLECTION-EN-2026-12-07";
      const claimId = "CLM-ELGON-TECHNICAL-PRODUCTS-COLLECTION-INVENTORY-2026-12-07";
      const source = registry.sources.find((item) => item.sourceId === sourceId);
      expect(source).toMatchObject({
        sourceType: "manufacturer_product_page",
        publisher: "Pidielle SpA / Elgon",
        retrievedAt: "2026-12-07",
        pageCount: 2,
        marketApplicability: [],
        revisionStatus: "unknown",
        verificationStatus: "content_verified"
      });
  
      const claim = registry.claims.find((item) => item.claimId === claimId);
      expect(claim).toMatchObject({
        reportedValue: {
          displayedCollectionCount: 19,
          firstPageVisibleProductCards: 16,
          secondPageVisibleProductCards: 3,
          pagesEnumerated: 2,
          inventoryCompleteness: "COLLECTION_PAGES_ENUMERATED"
        },
        supportingSourceIds: expect.arrayContaining([sourceId]),
        executionStatus: "not_executable",
        verification: {
          marketStatus: "not_established",
          freshnessStatus: "unknown",
          professionalStatus: "not_reviewed"
        }
      });
      const cards = (claim?.reportedValue as {
        productCards?: Array<{
          displayTitle: string;
          productPageUrl: string;
          collectionPage: number;
        }>;
      } | undefined)?.productCards;
      expect(cards).toHaveLength(19);
      expect(cards?.map((card) => card.displayTitle)).toEqual([
        "LUMINUANCE", "MODA&STYLING", "TONALIGHT", "GET THE COLOR",
        "GET THE COLOR DOLCE", "10 MIN - NEW!", "OXI-CREAM", "TONACTIVATOR",
        "SCALP CLEANSER", "ULTRA SILVER SHAMPOO", "SKIN GUARD", "LENITIVE CREAM",
        "STAIN REMOVER", "I | LIGHT", "WHITE PLUS -NEW!", "ULTRAVIOLET - NEW!",
        "SUPER 9 - NEW!", "EXTRA BLUE -NEW!", "CREAM BLEACH -NEW!"
      ]);
      expect(cards?.every((card) =>
        card.productPageUrl.startsWith("https://elgoncosmetic.com/en/products/")
      )).toBe(true);
      expect(claim?.supportingSourceIds).toHaveLength(20);
      expect(new Set(claim?.sourceLocators.map((locator) => locator.sourceId)).size).toBe(20);
      for (const card of cards ?? []) {
        const pageSource = registry.sources.find((source) =>
          source.url === card.productPageUrl
        );
        expect(pageSource, `missing registered product page source for ${card.displayTitle}`)
          .toMatchObject({
            sourceType: "manufacturer_product_page",
            authorityClass: "manufacturer_primary"
          });
        expect(pageSource?.publisher).toMatch(/(?:Elgon.*Pidielle|Pidielle.*Elgon)/);
      }
      expect(cards?.filter((card) => card.collectionPage === 1)).toHaveLength(16);
      expect(cards?.filter((card) => card.collectionPage === 2)).toHaveLength(3);
  
      const gap = closure.items.find((item) =>
        item.id === "BLK-PRODUCT-PORTAL-COMPLETENESS"
      );
      expect(gap?.disposition).toBe("bounded_unknown");
      expect(gap?.affectedClaimIds).toContain(claimId);
      expect(gap?.observedEvidence).toContain(
        "On 2026-12-07, 19 products were enumerated across two official collection pages (16 on page one and 3 on page two)."
      );
      expect(gap?.observedEvidence).toContain(
        "This 2026-12-07 two-page observation differs from the 2026-12-06 observation of 22 displayed products; the discrepancy remains unresolved."
      );
    });
  
    it("keeps the numbered source conflicts on separate Markdown lines", () => {
      const document = readFileSync(
        new URL("../../docs/ELGON_KNOWLEDGE_CLOSURE_STATUS.md", import.meta.url),
        "utf8"
      );
      expect(document).not.toContain("\\n3. **Grey coverage:**");
      expect(document).toMatch(/\n2\. \*\*10 MIN chart label:?\*\*[^\n]*\n3\. \*\*Grey coverage:?\*\*/);
    });
  
    it("preserves the current TONALIGHT 44-count and nine-page chart as unresolved dated evidence", () => {
      const oldCount = registry.claims.find((item) =>
        item.claimId === "CLM-TONALIGHT-SHADE-COUNT"
      );
      expect(oldCount).toMatchObject({ reportedValue: { shades: 35 } });
  
      const currentCount = registry.claims.find((item) =>
        item.claimId === "CLM-TONALIGHT-SHADE-COUNT-2026-12-07"
      );
      expect(currentCount).toMatchObject({
        reportedValue: { shades: 44, englishLabel: "44 shades", italianLabel: "44 nuances" },
        executionStatus: "not_executable",
        verification: { marketStatus: "not_established", professionalStatus: "not_reviewed" }
      });
  
      const currentChart = registry.sources.find((item) =>
        item.sourceId === "SRC-ELGON-TONALIGHT-COLOR-CHART-PDF-2026"
      );
      expect(currentChart).toMatchObject({
        sourceType: "manufacturer_document",
        pageCount: 9,
        artifactSha256: null,
        revisionLabel: "2026 (filename label only)",
        revisionStatus: "unknown",
        retrievedAt: "2026-12-07"
      });
  
      const oldChart = registry.sources.find((item) =>
        item.sourceId === "SRC-ELGON-TONALIGHT-COLOR-CHART-PDF"
      );
      expect(oldChart).toMatchObject({ pageCount: 1 });
  
      const chartLinkClaim = registry.claims.find((item) =>
        item.claimId === "CLM-TONALIGHT-CURRENT-CHART-LINK-2026-12-07"
      );
      expect(chartLinkClaim).toMatchObject({
        reportedValue: {
          currentLinkedChartPageCount: 9,
          previousRegisteredChartPageCount: 1,
          revisionLineage: "UNKNOWN",
          chartTranscriptionStatus: "NOT_PERFORMED",
          artifactSha256: null
        },
        executionStatus: "not_executable"
      });
  
      const conflict = registry.conflicts.find((item) =>
        item.conflictId === "CNF-TONALIGHT-COUNT-001"
      );
      expect(conflict).toMatchObject({
        status: "unresolved",
        claimIds: expect.arrayContaining([
          "CLM-TONALIGHT-SHADE-COUNT",
          "CLM-TONALIGHT-SHADE-COUNT-2026-12-07",
          "CLM-TONALIGHT-CURRENT-CHART-LINK-2026-12-07"
        ])
      });
  
      const gap = closure.items.find((item) =>
        item.id === "CNF-TONALIGHT-COUNT-001"
      );
      expect(gap).toMatchObject({
        kind: "source_conflict",
        disposition: "bounded_unknown",
        conflictId: "CNF-TONALIGHT-COUNT-001"
      });
      expect(gap?.affectedClaimIds).toEqual(expect.arrayContaining(conflict?.claimIds ?? []));
    });
});