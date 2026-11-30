import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import App from "../../src/app/App.js";
import { createColoristApiClient } from "../../src/lib/api/client.js";
import "../../src/app/styles.css";

const memberships = [
  { tenantId: "11111111-1111-4111-8111-111111111111", tenantName: "E2E Salon", role: "owner" as const },
  { tenantId: "33333333-3333-4333-8333-333333333333", tenantName: "Second E2E Salon", role: "owner" as const }
];
const user = { subject: "e2e-subject", memberships };
const api = createColoristApiClient(window.location.origin, async () => "e2e-only-token");
const submissionEnabled = new URLSearchParams(window.location.search).get("submission") !== "off";

function WorkflowHarness() {
  const [tenantId, setTenantId] = useState(memberships[0]!.tenantId);
  const tenant = memberships.find((item) => item.tenantId === tenantId)!;
  return (
    <App
      key={tenant.tenantId}
      user={user}
      tenant={tenant}
      api={api}
      onTenantChange={setTenantId}
      onSignOut={() => undefined}
      submissionEnabled={submissionEnabled}
    />
  );
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode><WorkflowHarness /></React.StrictMode>
);
