import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import ClientServiceHistoryView from "../../src/app/ClientServiceHistoryView.js";

describe("client service history screen", () => {
  it("shows the selected opaque client reference without loading detail records eagerly", () => {
    const api = {
      getClientServiceCaseHistory: vi.fn(async () => ({ cases: [], nextCursor: null })),
      getClientServiceCase: vi.fn(async () => { throw new Error("detail should be on demand"); })
    };
    const html = renderToStaticMarkup(createElement(ClientServiceHistoryView, {
      api,
      tenant: {
        tenantId: "11111111-1111-4111-8111-111111111111",
        tenantName: "Test Salon",
        role: "owner"
      },
      clientRef: "client-ref-000001",
      onBack: vi.fn()
    }));
    expect(html).toContain("سجل هذا الملف");
    expect(html).toContain("client-ref-000001");
    expect(html).toContain("جارٍ تحميل سجل هذا الملف");
    expect(api.getClientServiceCaseHistory).not.toHaveBeenCalled();
    expect(api.getClientServiceCase).not.toHaveBeenCalled();
  });
});
