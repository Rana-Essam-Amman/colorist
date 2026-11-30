-- Fixed-shape aggregate-only reader. No contribution-level API access is granted.
CREATE ROLE colorist_learning_insight_reader NOLOGIN NOINHERIT BYPASSRLS;
GRANT USAGE ON SCHEMA app, learning TO colorist_learning_insight_reader;
GRANT SELECT ON learning.contributions TO colorist_learning_insight_reader;
GRANT CREATE ON SCHEMA app TO colorist_learning_insight_reader;

SET ROLE colorist_learning_insight_reader;
CREATE FUNCTION app.read_global_learning_insights()
RETURNS TABLE (
  jurisdiction_code text, service_key text, catalog_version text,
  starting_level_band text, first_observed_month text, last_observed_month text,
  sample_size integer, target_result_distribution jsonb, target_result_suppressed boolean,
  evenness_distribution jsonb, evenness_suppressed boolean
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog
AS $function$
  WITH cohorts AS (
    SELECT jurisdiction_code, service_key, catalog_version, starting_level_band_label,
      min(observed_month) AS first_month, max(observed_month) AS last_month,
      count(*)::integer AS sample_size
    FROM learning.contributions
    WHERE quality_band = 'accepted' AND starting_level_band_label IS NOT NULL
      AND observed_month IS NOT NULL
    GROUP BY jurisdiction_code, service_key, catalog_version, starting_level_band_label
    HAVING count(*) >= 20
  ),
  target_counts AS (
    SELECT jurisdiction_code, service_key, catalog_version, starting_level_band_label,
      target_result AS category, count(*)::integer AS category_count
    FROM learning.contributions
    WHERE quality_band = 'accepted' AND starting_level_band_label IS NOT NULL
      AND observed_month IS NOT NULL AND target_result IS NOT NULL
    GROUP BY jurisdiction_code, service_key, catalog_version, starting_level_band_label, target_result
  ),
  target_summary AS (
    SELECT jurisdiction_code, service_key, catalog_version, starting_level_band_label,
      bool_or(category_count < 20) AS suppressed,
      sum(category_count)::integer AS represented_count,
      jsonb_object_agg(category, category_count ORDER BY category) AS distribution
    FROM target_counts
    GROUP BY jurisdiction_code, service_key, catalog_version, starting_level_band_label
  ),
  evenness_counts AS (
    SELECT jurisdiction_code, service_key, catalog_version, starting_level_band_label,
      evenness AS category, count(*)::integer AS category_count
    FROM learning.contributions
    WHERE quality_band = 'accepted' AND starting_level_band_label IS NOT NULL
      AND observed_month IS NOT NULL AND evenness IS NOT NULL
    GROUP BY jurisdiction_code, service_key, catalog_version, starting_level_band_label, evenness
  ),
  evenness_summary AS (
    SELECT jurisdiction_code, service_key, catalog_version, starting_level_band_label,
      bool_or(category_count < 20) AS suppressed,
      sum(category_count)::integer AS represented_count,
      jsonb_object_agg(category, category_count ORDER BY category) AS distribution
    FROM evenness_counts
    GROUP BY jurisdiction_code, service_key, catalog_version, starting_level_band_label
  )
  SELECT cohort.jurisdiction_code, cohort.service_key, cohort.catalog_version,
    cohort.starting_level_band_label, cohort.first_month, cohort.last_month,
    cohort.sample_size,
    CASE WHEN COALESCE(target.suppressed, true)
      OR target.represented_count <> cohort.sample_size THEN NULL ELSE target.distribution END,
    COALESCE(target.suppressed, true) OR target.represented_count <> cohort.sample_size,
    CASE WHEN COALESCE(evenness.suppressed, true)
      OR evenness.represented_count <> cohort.sample_size THEN NULL ELSE evenness.distribution END,
    COALESCE(evenness.suppressed, true) OR evenness.represented_count <> cohort.sample_size
  FROM cohorts AS cohort
  LEFT JOIN target_summary AS target USING (jurisdiction_code, service_key, catalog_version, starting_level_band_label)
  LEFT JOIN evenness_summary AS evenness USING (jurisdiction_code, service_key, catalog_version, starting_level_band_label)
  ORDER BY cohort.last_month DESC, cohort.jurisdiction_code,
    cohort.service_key, cohort.catalog_version, cohort.starting_level_band_label
$function$;
RESET ROLE;

REVOKE CREATE ON SCHEMA app FROM colorist_learning_insight_reader;
REVOKE ALL ON FUNCTION app.read_global_learning_insights() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.read_global_learning_insights() TO colorist_api_runtime;

COMMENT ON FUNCTION app.read_global_learning_insights() IS
  'Fixed-shape descriptive cohorts only. Cohorts and every displayed category require at least 20 accepted contributions; incomplete category coverage is suppressed. No filters or contribution-level rows are exposed.';
