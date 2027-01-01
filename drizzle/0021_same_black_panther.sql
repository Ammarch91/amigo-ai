CREATE TABLE "widget_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"type" text NOT NULL,
	"host" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "widget_events" ADD CONSTRAINT "widget_events_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "widget_events_project_type_idx" ON "widget_events" USING btree ("project_id","type","created_at");--> statement-breakpoint
CREATE INDEX "widget_events_created_idx" ON "widget_events" USING btree ("created_at");