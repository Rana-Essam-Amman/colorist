import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import ClientDirectoryView from "../../src/app/ClientDirectoryView.js";

describe("pseudonymous client directory screen", () => {
  it("renders a tenant-scoped loading state and privacy boundary", () => {
    const api = {
      getClientDirectory: vi.fn(async () => ({ clients: [], nextCursor: null })),
      getClientServiceCaseHistory: vi.fn(async () => ({ cases: [], nextCursor: null })),
      getClientServiceCase: vi.fn(async () => { throw new Error("not requested"); })
    };
    const html = renderToStaticMarkup(createElement(ClientDirectoryView, {
      api,
      tenant: {
        tenantId: "11111111-1111-4111-8111-111111111111",
        tenantName: "Test Salon",
        role: "owner"
      }
    }));
    expect(html).toContain("جارٍ تحميل ملفات الزبائن");
    expect(html).toContain("Test Salon");
    expect(html).toContain("دون أسماء أو أرقام أو صور أو ملاحظات شخصية");
    expect(api.getClientDirectory).not.toHaveBeenCalled();
  });
});
