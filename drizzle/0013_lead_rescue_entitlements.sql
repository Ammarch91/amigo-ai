-- Enable Lead Rescue on the public plans. Growth and Scale include the autopilot;
-- Starter does not. Legacy service-linked plans keep their unlimited grandfathering.
UPDATE "pricing_packages"
SET
  "feature_lead_rescue" = true,
  "lead_rescue_max_leads" = 100,
  "updated_at" = now()
WHERE "slug" = 'growth' AND "service_id" IS NULL;

UPDATE "pricing_packages"
SET
  "feature_lead_rescue" = true,
  "lead_rescue_max_leads" = 1000,
  "updated_at" = now()
WHERE "slug" = 'scale' AND "service_id" IS NULL;

UPDATE "pricing_packages"
SET
  "feature_lead_rescue" = false,
  "lead_rescue_max_leads" = 0,
  "updated_at" = now()
WHERE "slug" = 'starter' AND "service_id" IS NULL;
