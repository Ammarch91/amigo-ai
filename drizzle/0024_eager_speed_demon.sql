ALTER TABLE "project_workflows" ADD COLUMN "draft_graph" jsonb;--> statement-breakpoint
ALTER TABLE "project_workflows" ADD COLUMN "published_graph" jsonb;--> statement-breakpoint
ALTER TABLE "project_workflows" ADD COLUMN "published_at" timestamp with time zone;