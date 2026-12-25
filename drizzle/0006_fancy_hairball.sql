CREATE TABLE "workspace_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"brand_name" text DEFAULT '' NOT NULL,
	"logo_url" text DEFAULT '' NOT NULL,
	"primary_color" text DEFAULT '#7c3aed' NOT NULL,
	"accent_color" text DEFAULT '#d946ef' NOT NULL,
	"support_email" text DEFAULT '' NOT NULL,
	"chat_footer_note" text DEFAULT '' NOT NULL,
	"hide_branding" boolean DEFAULT false NOT NULL,
	"custom_domain" text DEFAULT '' NOT NULL,
	"domain_token" text DEFAULT '' NOT NULL,
	"domain_verified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "workspace_settings_user_idx" ON "workspace_settings" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "workspace_settings_domain_idx" ON "workspace_settings" USING btree ("custom_domain");