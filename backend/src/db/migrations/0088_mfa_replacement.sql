CREATE TABLE "mfa_replacements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"session_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"secret_ciphertext" text NOT NULL,
	"security_revision" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "mfa_replacements_user_id_unique" UNIQUE("user_id"),
	CONSTRAINT "mfa_replacements_token_hash_unique" UNIQUE("token_hash"),
	CONSTRAINT "mfa_replacements_attempts" CHECK ("mfa_replacements"."attempts" between 0 and 4),
	CONSTRAINT "mfa_replacements_expiry" CHECK ("mfa_replacements"."expires_at">"mfa_replacements"."created_at" and "mfa_replacements"."expires_at"<="mfa_replacements"."created_at"+interval '10 minutes')
);
--> statement-breakpoint
ALTER TABLE "mfa_replacements" ADD CONSTRAINT "mfa_replacements_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mfa_replacements" ADD CONSTRAINT "mfa_replacements_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mfa_replacements_expiry_idx" ON "mfa_replacements" USING btree ("expires_at");