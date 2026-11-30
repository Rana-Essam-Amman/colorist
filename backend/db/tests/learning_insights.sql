BEGIN;

INSERT INTO learning.contributions (
  id, jurisdiction_code, service_key, catalog_version, starting_level_band,
  starting_level_band_label, target_level_band, evenness, quality_band,
  contribution_version, observed_month, target_result
)
SELECT gen_random_uuid(), 'JO', 'fullColor', 'elgon-reader-test-v1', 4, '4-6',
  NULL, CASE WHEN value <= 20 THEN 'even' ELSE 'uneven' END, 'accepted', 1,
  '2026-11', CASE WHEN value <= 20 THEN 'metTarget' ELSE 'partiallyMetTarget' END
FROM generate_series(1, 40) AS value;

INSERT INTO learning.contributions (
  id, jurisdiction_code, service_key, catalog_version, starting_level_band,
  starting_level_band_label, target_level_band, evenness, quality_band,
  contribution_version, observed_month, target_result
)
SELECT gen_random_uuid(), 'SA', 'fullColor', 'elgon-reader-rare-v1', 4, '4-6',
  NULL, 'even', 'accepted', 1, '2026-11', 'metTarget'
FROM generate_series(1, 19);

INSERT INTO learning.contributions (
  id, jurisdiction_code, service_key, catalog_version, starting_level_band,
  starting_level_band_label, target_level_band, evenness, quality_band,
  contribution_version, observed_month, target_result
)
SELECT gen_random_uuid(), 'JO', 'rootRetouch', 'elgon-reader-suppressed-v1', 4, '4-6',
  NULL, 'even', 'accepted', 1, '2026-11',
  CASE WHEN value = 1 THEN 'missedTarget' ELSE 'metTarget' END
FROM generate_series(1, 20) AS value;

SET LOCAL ROLE colorist_api_runtime;
DO $test$
DECLARE
  cohort record;
  direct_read_denied boolean := false;
BEGIN
  BEGIN
    PERFORM 1 FROM learning.contributions;
  EXCEPTION WHEN insufficient_privilege THEN
    direct_read_denied := true;
  END;
  IF NOT direct_read_denied THEN
    RAISE EXCEPTION 'runtime unexpectedly has direct contribution access';
  END IF;

  SELECT * INTO cohort FROM app.read_global_learning_insights()
  WHERE jurisdiction_code = 'JO' AND service_key = 'fullColor';
  IF cohort.sample_size <> 40 OR cohort.target_result_suppressed
     OR cohort.evenness_suppressed OR cohort.target_result_distribution IS NULL
     OR cohort.evenness_distribution IS NULL THEN
    RAISE EXCEPTION 'valid cohort aggregate was not returned safely';
  END IF;

  IF EXISTS (
    SELECT 1 FROM app.read_global_learning_insights()
    WHERE jurisdiction_code = 'SA'
  ) THEN
    RAISE EXCEPTION 'sub-threshold cohort was exposed';
  END IF;

  SELECT * INTO cohort FROM app.read_global_learning_insights()
  WHERE jurisdiction_code = 'JO' AND service_key = 'rootRetouch';
  IF cohort.sample_size <> 20 OR NOT cohort.target_result_suppressed
     OR cohort.target_result_distribution IS NOT NULL THEN
    RAISE EXCEPTION 'rare outcome category was not suppressed';
  END IF;
END;
$test$;

ROLLBACK;
