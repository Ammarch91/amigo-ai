ALTER TABLE "agents" ADD COLUMN "widget_enabled" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "agents" ADD COLUMN "widget_domains" text DEFAULT '' NOT NULL;