ALTER TABLE "pricing_packages" ADD COLUMN "max_assistants" integer;--> statement-breakpoint
ALTER TABLE "pricing_packages" ADD COLUMN "monthly_conversations" integer;--> statement-breakpoint
ALTER TABLE "pricing_packages" ADD COLUMN "max_webhooks" integer;--> statement-breakpoint
ALTER TABLE "pricing_packages" ADD COLUMN "feature_lead_export" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pricing_packages" ADD COLUMN "feature_calendar_booking" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pricing_packages" ADD COLUMN "feature_gmail_sheets" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pricing_packages" ADD COLUMN "feature_webhooks" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pricing_packages" ADD COLUMN "feature_white_label" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pricing_packages" ADD COLUMN "feature_custom_domain" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pricing_packages" ADD COLUMN "feature_advanced_analytics" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN "access_ends_at" date;