CREATE TABLE "workspace_assets" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"kind" text DEFAULT 'logo' NOT NULL,
	"mime_type" text NOT NULL,
	"size_bytes" integer DEFAULT 0 NOT NULL,
	"data_base64" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "workspace_settings" ADD COLUMN "logo_asset_id" integer;--> statement-breakpoint
CREATE UNIQUE INDEX "workspace_assets_user_kind_idx" ON "workspace_assets" USING btree ("user_id","kind");--> statement-breakpoint
ALTER TABLE "workspace_settings" ADD CONSTRAINT "workspace_settings_logo_asset_id_workspace_assets_id_fk" FOREIGN KEY ("logo_asset_id") REFERENCES "public"."workspace_assets"("id") ON DELETE set null ON UPDATE no action;