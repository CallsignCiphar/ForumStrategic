CREATE TABLE "provider_integrations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"secret_cipher" text,
	"connected" boolean DEFAULT false NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"verification" text DEFAULT 'not_tested' NOT NULL,
	"last_tested_at" timestamp with time zone,
	"last_error" text,
	"updated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "provider_integrations_kind_unique" UNIQUE("kind"),
	CONSTRAINT "provider_integration_kind" CHECK ("provider_integrations"."kind" in ('YOUTUBE','GOOGLE_ANALYTICS','CLOUDFLARE','NEWSLETTER')),
	CONSTRAINT "provider_integration_version" CHECK ("provider_integrations"."version">0),
	CONSTRAINT "provider_integration_verification" CHECK ("provider_integrations"."verification" in ('not_tested','configuration_valid','credentials_verified','failed'))
);
--> statement-breakpoint
ALTER TABLE "provider_integrations" ADD CONSTRAINT "provider_integrations_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;