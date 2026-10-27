CREATE TABLE "id_card_scan_days" (
	"card_id" uuid NOT NULL,
	"day" date NOT NULL,
	"count" bigint DEFAULT 0 NOT NULL,
	"countries" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"audited_at" timestamp with time zone,
	CONSTRAINT "id_card_scan_days_card_id_day_pk" PRIMARY KEY("card_id","day")
);
--> statement-breakpoint
CREATE TABLE "id_card_scans" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"card_id" uuid NOT NULL,
	"country" text,
	"scanned_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "id_cards" (
	"id" uuid PRIMARY KEY NOT NULL,
	"card_id" "citext" NOT NULL,
	"designation" text NOT NULL,
	"token" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"scan_count" bigint DEFAULT 0 NOT NULL,
	"first_scanned_at" timestamp with time zone,
	"last_scanned_at" timestamp with time zone,
	"created_by" uuid,
	"updated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "id_cards_card_id_unique" UNIQUE("card_id"),
	CONSTRAINT "id_cards_token_unique" UNIQUE("token")
);
--> statement-breakpoint
ALTER TABLE "id_card_scan_days" ADD CONSTRAINT "id_card_scan_days_card_id_id_cards_id_fk" FOREIGN KEY ("card_id") REFERENCES "public"."id_cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "id_card_scans" ADD CONSTRAINT "id_card_scans_card_id_id_cards_id_fk" FOREIGN KEY ("card_id") REFERENCES "public"."id_cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "id_cards" ADD CONSTRAINT "id_cards_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "id_cards" ADD CONSTRAINT "id_cards_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "id_card_scan_days_pending_idx" ON "id_card_scan_days" USING btree ("audited_at","day");--> statement-breakpoint
CREATE INDEX "id_card_scans_card_date_idx" ON "id_card_scans" USING btree ("card_id","scanned_at");--> statement-breakpoint
CREATE INDEX "id_card_scans_retention_idx" ON "id_card_scans" USING btree ("scanned_at");--> statement-breakpoint
CREATE INDEX "id_cards_created_idx" ON "id_cards" USING btree ("created_at","id");--> statement-breakpoint
CREATE INDEX "id_cards_status_idx" ON "id_cards" USING btree ("active","created_at");
--> statement-breakpoint
ALTER TABLE id_cards ADD CONSTRAINT id_cards_values CHECK (
 length(btrim(card_id::text)) BETWEEN 1 AND 40 AND length(btrim(designation)) BETWEEN 1 AND 80
 AND token ~ '^[A-Za-z0-9_-]{24}$' AND version > 0 AND scan_count BETWEEN 0 AND 9007199254740991
 AND ((scan_count=0 AND first_scanned_at IS NULL AND last_scanned_at IS NULL)
 OR (scan_count>0 AND first_scanned_at IS NOT NULL AND last_scanned_at>=first_scanned_at))
);
--> statement-breakpoint
ALTER TABLE id_card_scans ADD CONSTRAINT id_card_scan_country CHECK (country IS NULL OR country ~ '^[A-Z]{2}$');
--> statement-breakpoint
ALTER TABLE id_card_scan_days ADD CONSTRAINT id_card_daily_count CHECK (count>=0 AND jsonb_typeof(countries)='object');
--> statement-breakpoint
CREATE FUNCTION protect_id_card_identity() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.token IS DISTINCT FROM OLD.token OR NEW.id IS DISTINCT FROM OLD.id OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
  RAISE EXCEPTION 'Card identity and verification token are permanent';
 END IF;
 IF OLD.first_scanned_at IS NOT NULL AND (NEW.card_id::text IS DISTINCT FROM OLD.card_id::text OR NEW.designation IS DISTINCT FROM OLD.designation OR NEW.first_scanned_at IS DISTINCT FROM OLD.first_scanned_at) THEN
  RAISE EXCEPTION 'Scanned card fields are locked';
 END IF;
 IF NEW.scan_count<OLD.scan_count OR (OLD.last_scanned_at IS NOT NULL AND (NEW.last_scanned_at IS NULL OR NEW.last_scanned_at<OLD.last_scanned_at)) OR NEW.version<OLD.version THEN
  RAISE EXCEPTION 'Card counters and versions cannot regress';
 END IF;
 RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER id_cards_identity_guard BEFORE UPDATE ON id_cards FOR EACH ROW EXECUTE FUNCTION protect_id_card_identity();
--> statement-breakpoint
CREATE FUNCTION protect_card_daily_audit() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.audited_at IS NOT NULL AND NEW IS DISTINCT FROM OLD THEN RAISE EXCEPTION 'Audited card scan totals are immutable'; END IF;
 RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER id_card_daily_guard BEFORE UPDATE ON id_card_scan_days FOR EACH ROW EXECUTE FUNCTION protect_card_daily_audit();
