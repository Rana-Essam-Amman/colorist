import type { Pool } from "pg";
import { beginTenantTransaction } from "./tenant-transaction.js";
import { mapTenantLearningGovernance, type GovernanceRow, type TenantLearningGovernance } from "./learning-governance-contracts.js";

export async function readTenantLearningGovernance(
  pool: Pool,
  subject: string,
  tenantId: string
): Promise<TenantLearningGovernance | null> {
  const client = await beginTenantTransaction(pool, subject, tenantId);
  try {
    const result = await client.query<GovernanceRow>(
      "SELECT * FROM app.read_tenant_learning_governance($1::uuid)",
      [tenantId]
    );
    await client.query("COMMIT");
    const row = result.rows[0];
    return row ? mapTenantLearningGovernance(row) : null;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Preserve the original failure.
    }
    throw error;
  } finally {
    client.release();
  }
}
