ALTER TABLE "pricing_packages" ADD COLUMN "max_workflows" integer;--> statement-breakpoint
ALTER TABLE "pricing_packages" ADD COLUMN "max_workflow_nodes" integer;--> statement-breakpoint
ALTER TABLE "pricing_packages" ADD COLUMN "monthly_workflow_runs" integer;--> statement-breakpoint
ALTER TABLE "pricing_packages" ADD COLUMN "analytics_window_days" integer;--> statement-breakpoint
ALTER TABLE "pricing_packages" ADD COLUMN "monthly_report_emails" integer;--> statement-breakpoint
ALTER TABLE "pricing_packages" ADD COLUMN "max_custom_domains" integer;