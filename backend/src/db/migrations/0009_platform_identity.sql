CREATE TABLE "blocked_emails" (
	"email_hash" text PRIMARY KEY NOT NULL,
	"reason" text NOT NULL,
	"blocked_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contributor_applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"track" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"profile" jsonb NOT NULL,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"attempt" integer DEFAULT 0 NOT NULL,
	"submitted_at" timestamp with time zone,
	"ip" text,
	"user_agent" text,
	"decision_note" text,
	"decided_by" uuid,
	"decided_at" timestamp with time zone,
	"terms_version" text NOT NULL,
	"agreement_version" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pending_signups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" "citext" NOT NULL,
	"password_hash" text NOT NULL,
	"profile" jsonb NOT NULL,
	"token_hash" text NOT NULL,
	"otp_hash" text NOT NULL,
	"otp_expires_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"last_sent_at" timestamp with time zone DEFAULT now() NOT NULL,
	"terms_accepted_at" timestamp with time zone NOT NULL,
	"terms_version" text NOT NULL,
	"agreement_version" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pending_signups_email_unique" UNIQUE("email"),
	CONSTRAINT "pending_signups_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "platform_role_grants" (
	"user_id" uuid NOT NULL,
	"role_id" uuid NOT NULL,
	"granted_by" uuid,
	"granted_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "platform_role_grants_user_id_role_id_pk" PRIMARY KEY("user_id","role_id")
);
--> statement-breakpoint
CREATE TABLE "platform_roles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"permissions" text[] DEFAULT '{}'::text[] NOT NULL,
	"rank" integer DEFAULT 1 NOT NULL,
	"system" boolean DEFAULT false NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "platform_roles_key_unique" UNIQUE("key")
);
--> statement-breakpoint
ALTER TABLE "blocked_emails" ADD CONSTRAINT "blocked_emails_blocked_by_users_id_fk" FOREIGN KEY ("blocked_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contributor_applications" ADD CONSTRAINT "contributor_applications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contributor_applications" ADD CONSTRAINT "contributor_applications_decided_by_users_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform_role_grants" ADD CONSTRAINT "platform_role_grants_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform_role_grants" ADD CONSTRAINT "platform_role_grants_role_id_platform_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."platform_roles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform_role_grants" ADD CONSTRAINT "platform_role_grants_granted_by_users_id_fk" FOREIGN KEY ("granted_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "contributor_applications_user_track" ON "contributor_applications" USING btree ("user_id","track");--> statement-breakpoint
CREATE INDEX "contributor_applications_status" ON "contributor_applications" USING btree ("status");
--> statement-breakpoint
INSERT INTO platform_roles (key, name, permissions, rank, system) VALUES ('super_admin','Super Admin',ARRAY['dashboard.view','analytics.view','analytics.export','users.view','users.create','users.edit','users.assign_roles','users.deactivate','users.ban','users.view_ip','applications.view','applications.decide','applications.reject_permanent','roles.view','roles.manage','articles.submit','articles.view_all','articles.edit_any','articles.decide','articles.publish','articles.delete','reports.submit','reports.view_all','reports.edit_any','reports.decide','reports.publish','reports.delete','research.submit','research.view_all','research.screen','research.assign','research.final_decide','research.publish','research.delete','research.see_identities','newsroom.manage','featured.manage','taxonomy.manage','globe.manage','ads.view','ads.manage','ads.export','inbox.view','inbox.manage','cards.view','cards.manage','cms.edit','cms.publish','navigation.manage','media.manage','logs.view','logs.export','settings.manage']::text[],5,true) ON CONFLICT (key) DO NOTHING;

--> statement-breakpoint
INSERT INTO platform_roles (key, name, permissions, rank, system) VALUES ('admin','Admin',ARRAY['dashboard.view','analytics.view','analytics.export','users.view','users.create','users.edit','users.assign_roles','users.deactivate','users.ban','users.view_ip','applications.view','applications.decide','applications.reject_permanent','roles.view','articles.submit','articles.view_all','articles.edit_any','articles.decide','articles.publish','articles.delete','reports.submit','reports.view_all','reports.edit_any','reports.decide','reports.publish','reports.delete','research.submit','research.view_all','research.screen','research.assign','research.final_decide','research.publish','research.delete','research.see_identities','newsroom.manage','featured.manage','taxonomy.manage','globe.manage','ads.view','ads.manage','ads.export','inbox.view','inbox.manage','cards.view','cards.manage','cms.edit','cms.publish','navigation.manage','media.manage']::text[],4,true) ON CONFLICT (key) DO NOTHING;

--> statement-breakpoint
INSERT INTO platform_roles (key, name, permissions, rank, system) VALUES ('article_writer','Article Writer',ARRAY['articles.submit','reports.submit']::text[],1,true) ON CONFLICT (key) DO NOTHING;

--> statement-breakpoint
INSERT INTO platform_roles (key, name, permissions, rank, system) VALUES ('research_writer','Research Writer',ARRAY['research.submit','reports.submit']::text[],1,true) ON CONFLICT (key) DO NOTHING;

--> statement-breakpoint
INSERT INTO platform_roles (key, name, permissions, rank, system) VALUES ('approver','Approver',ARRAY['research.review','articles.submit','reports.submit']::text[],1,true) ON CONFLICT (key) DO NOTHING;

--> statement-breakpoint
INSERT INTO platform_roles (key, name, permissions, rank, system) VALUES ('expert','Expert',ARRAY['articles.submit','reports.submit']::text[],1,true) ON CONFLICT (key) DO NOTHING;
