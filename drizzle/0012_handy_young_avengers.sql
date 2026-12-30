CREATE TABLE "lead_rescue_campaigns" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"steps" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"max_emails" integer DEFAULT 3 NOT NULL,
	"daily_limit" integer DEFAULT 25 NOT NULL,
	"tone" text DEFAULT '' NOT NULL,
	"timezone" text DEFAULT 'UTC' NOT NULL,
	"workday_start_hour" integer DEFAULT 9 NOT NULL,
	"workday_end_hour" integer DEFAULT 17 NOT NULL,
	"from_name" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lead_rescue_enrollments" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"campaign_id" integer NOT NULL,
	"lead_id" integer NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"stop_reason" text DEFAULT '' NOT NULL,
	"step_index" integer DEFAULT 0 NOT NULL,
	"next_send_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lead_rescue_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"lead_id" integer,
	"enrollment_id" integer,
	"type" text NOT NULL,
	"detail" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lead_rescue_messages" (
	"id" serial PRIMARY KEY NOT NULL,
	"enrollment_id" integer NOT NULL,
	"project_id" integer NOT NULL,
	"lead_id" integer NOT NULL,
	"step" integer NOT NULL,
	"to_email" text NOT NULL,
	"subject" text DEFAULT '' NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"provider" text DEFAULT '' NOT NULL,
	"provider_message_id" text DEFAULT '' NOT NULL,
	"error" text DEFAULT '' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"scheduled_for" timestamp with time zone,
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lead_suppressions" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"email" text NOT NULL,
	"reason" text DEFAULT 'unsubscribe' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "pricing_packages" ADD COLUMN "feature_lead_rescue" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pricing_packages" ADD COLUMN "lead_rescue_max_leads" integer;--> statement-breakpoint
ALTER TABLE "lead_rescue_campaigns" ADD CONSTRAINT "lead_rescue_campaigns_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lead_rescue_enrollments" ADD CONSTRAINT "lead_rescue_enrollments_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lead_rescue_enrollments" ADD CONSTRAINT "lead_rescue_enrollments_campaign_id_lead_rescue_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."lead_rescue_campaigns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lead_rescue_enrollments" ADD CONSTRAINT "lead_rescue_enrollments_lead_id_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."leads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lead_rescue_events" ADD CONSTRAINT "lead_rescue_events_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lead_rescue_events" ADD CONSTRAINT "lead_rescue_events_lead_id_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."leads"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lead_rescue_events" ADD CONSTRAINT "lead_rescue_events_enrollment_id_lead_rescue_enrollments_id_fk" FOREIGN KEY ("enrollment_id") REFERENCES "public"."lead_rescue_enrollments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lead_rescue_messages" ADD CONSTRAINT "lead_rescue_messages_enrollment_id_lead_rescue_enrollments_id_fk" FOREIGN KEY ("enrollment_id") REFERENCES "public"."lead_rescue_enrollments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lead_rescue_messages" ADD CONSTRAINT "lead_rescue_messages_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lead_rescue_messages" ADD CONSTRAINT "lead_rescue_messages_lead_id_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."leads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lead_suppressions" ADD CONSTRAINT "lead_suppressions_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "lead_rescue_campaigns_project_idx" ON "lead_rescue_campaigns" USING btree ("project_id");--> statement-breakpoint
CREATE UNIQUE INDEX "lead_rescue_enrollments_lead_idx" ON "lead_rescue_enrollments" USING btree ("lead_id");--> statement-breakpoint
CREATE INDEX "lead_rescue_enrollments_project_idx" ON "lead_rescue_enrollments" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "lead_rescue_enrollments_due_idx" ON "lead_rescue_enrollments" USING btree ("status","next_send_at");--> statement-breakpoint
CREATE INDEX "lead_rescue_events_project_idx" ON "lead_rescue_events" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "lead_rescue_events_created_idx" ON "lead_rescue_events" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "lead_rescue_messages_step_idx" ON "lead_rescue_messages" USING btree ("enrollment_id","step");--> statement-breakpoint
CREATE INDEX "lead_rescue_messages_project_idx" ON "lead_rescue_messages" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "lead_rescue_messages_created_idx" ON "lead_rescue_messages" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "lead_suppressions_project_email_idx" ON "lead_suppressions" USING btree ("project_id","email");