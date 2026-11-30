import React from "react";
import { createRoot } from "react-dom/client";
import App from "../../src/app/App.js";
import { createColoristApiClient } from "../../src/lib/api/client.js";
import "../../src/app/styles.css";

const tenant = {
  tenantId: "11111111-1111-4111-8111-111111111111",
  tenantName: "E2E Salon",
  role: "owner" as const
};
const user = {
  subject: "e2e-subject",
  memberships: [tenant]
};
const api = createColoristApiClient(window.location.origin, async () => "e2e-only-token");
const submissionEnabled = new URLSearchParams(window.location.search).get("submission") !== "off";

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App
      user={user}
      tenant={tenant}
      api={api}
      onTenantChange={() => undefined}
      onSignOut={() => undefined}
      submissionEnabled={submissionEnabled}
    />
  </React.StrictMode>
);
