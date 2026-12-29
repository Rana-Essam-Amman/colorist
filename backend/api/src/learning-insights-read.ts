import type { Pool } from "pg";
import type { GlobalLearningInsight } from "./learning-insights-contracts.js";

export async function readGlobalLearningInsights(pool: Pool): Promise<GlobalLearningInsight[]> {
  const result = await pool.query<GlobalLearningInsight>(
    "SELECT * FROM app.read_global_learning_insights()"
  );
  return result.rows;
}
