-- Make the Lead Rescue inclusion explicit on the public plan bullets so the
-- pricing page and plan cards state which plans include it and the lead cap.
UPDATE "pricing_packages"
SET
  "features" = (
    SELECT jsonb_agg(
      CASE
        WHEN value = to_jsonb('Lead Rescue email follow-ups'::text)
          THEN to_jsonb('Lead Rescue email follow-ups (up to 100 leads/month)'::text)
        ELSE value
      END
    )
    FROM jsonb_array_elements("features") AS value
  ),
  "updated_at" = now()
WHERE "slug" = 'growth'
  AND "service_id" IS NULL
  AND "features" @> '["Lead Rescue email follow-ups"]'::jsonb;

UPDATE "pricing_packages"
SET
  "features" = (
    SELECT jsonb_agg(value ORDER BY ord)
    FROM (
      SELECT value, ord FROM jsonb_array_elements("features") WITH ORDINALITY AS t(value, ord)
      UNION ALL
      SELECT to_jsonb('Lead Rescue email follow-ups (up to 1,000 leads/month)'::text), 2.5
    ) AS merged
  ),
  "updated_at" = now()
WHERE "slug" = 'scale'
  AND "service_id" IS NULL
  AND NOT ("features" @> '["Lead Rescue email follow-ups (up to 1,000 leads/month)"]'::jsonb);
