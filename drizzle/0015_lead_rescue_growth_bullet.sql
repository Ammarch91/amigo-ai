-- The live Growth plan bullets differ from the seed copy, so insert the Lead
-- Rescue inclusion explicitly (idempotent).
UPDATE "pricing_packages"
SET
  "features" = (
    SELECT jsonb_agg(value ORDER BY ord)
    FROM (
      SELECT value, ord FROM jsonb_array_elements("features") WITH ORDINALITY AS t(value, ord)
      UNION ALL
      SELECT to_jsonb('Lead Rescue email follow-ups (up to 100 leads/month)'::text), 4.5
    ) AS merged
  ),
  "updated_at" = now()
WHERE "slug" = 'growth'
  AND "service_id" IS NULL
  AND NOT ("features" @> '["Lead Rescue email follow-ups (up to 100 leads/month)"]'::jsonb);
