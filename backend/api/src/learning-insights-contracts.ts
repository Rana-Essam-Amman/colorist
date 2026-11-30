export interface GlobalLearningInsight {
  jurisdiction_code: string;
  service_key: string;
  catalog_version: string;
  starting_level_band: string;
  first_observed_month: string;
  last_observed_month: string;
  sample_size: number;
  target_result_distribution: Record<string, number> | null;
  target_result_suppressed: boolean;
  evenness_distribution: Record<string, number> | null;
  evenness_suppressed: boolean;
}
