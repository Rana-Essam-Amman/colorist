-- Support bounded per-client history scans and deterministic newest-first keyset pagination.
CREATE INDEX service_cases_tenant_client_created_idx
  ON app.service_cases (tenant_id, client_ref, created_at DESC, id DESC);
