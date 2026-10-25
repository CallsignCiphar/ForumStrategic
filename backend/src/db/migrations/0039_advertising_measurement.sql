CREATE TABLE "ad_daily_stats" (
	"day" date NOT NULL,
	"campaign_id" uuid NOT NULL,
	"dimension" text NOT NULL,
	"key" text NOT NULL,
	"impressions" bigint DEFAULT 0 NOT NULL,
	"clicks" bigint DEFAULT 0 NOT NULL,
	"unique_viewers" bigint DEFAULT 0 NOT NULL,
	CONSTRAINT "ad_daily_stats_day_campaign_id_dimension_key_pk" PRIMARY KEY("day","campaign_id","dimension","key")
);
--> statement-breakpoint
CREATE TABLE "analytics_events" (
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"kind" text NOT NULL,
	"campaign_id" uuid,
	"placement_id" uuid,
	"slide_id" uuid,
	"visitor_hash" text NOT NULL,
	"ip" text,
	"country" text,
	"device" text NOT NULL,
	CONSTRAINT "analytics_events_id_at_pk" PRIMARY KEY("id","at")
) PARTITION BY RANGE ("at");
--> statement-breakpoint
CREATE TABLE "analytics_receipts" (
	"key" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX "ad_daily_campaign_idx" ON "ad_daily_stats" USING btree ("campaign_id","day");--> statement-breakpoint
CREATE INDEX "analytics_event_campaign_at_idx" ON "analytics_events" USING btree ("campaign_id","at");--> statement-breakpoint
CREATE INDEX "analytics_event_at_idx" ON "analytics_events" USING btree ("at");--> statement-breakpoint
CREATE INDEX "analytics_receipt_expiry_idx" ON "analytics_receipts" USING btree ("expires_at");
--> statement-breakpoint
CREATE TABLE public.analytics_events_default PARTITION OF public.analytics_events DEFAULT;
--> statement-breakpoint
-- Only fixed table names and the current month +/- bounded offsets are possible.
-- The app may maintain partitions, but receives no general DDL privileges.
CREATE FUNCTION public.psf_ensure_analytics_partitions() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE m date; n text; i integer; boundary date;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('psf-analytics-partitions'));
 FOR i IN -1..2 LOOP
  m := (date_trunc('month',timezone('Asia/Karachi',now())) + make_interval(months => i))::date;
  boundary := (m + interval '1 month')::date;
  n := 'analytics_events_' || to_char(m,'YYYYMM');
  IF to_regclass('public.' || n) IS NULL THEN
   LOCK TABLE public.analytics_events IN ACCESS EXCLUSIVE MODE;
   CREATE TEMP TABLE psf_partition_move (LIKE public.analytics_events INCLUDING DEFAULTS) ON COMMIT DROP;
   WITH moved AS (DELETE FROM public.analytics_events_default WHERE at >= m::timestamp AT TIME ZONE 'Asia/Karachi' AND at < boundary::timestamp AT TIME ZONE 'Asia/Karachi' RETURNING *) INSERT INTO psf_partition_move SELECT * FROM moved;
   EXECUTE format('CREATE TABLE public.%I PARTITION OF public.analytics_events FOR VALUES FROM (%L) TO (%L)',n,m::timestamp AT TIME ZONE 'Asia/Karachi',boundary::timestamp AT TIME ZONE 'Asia/Karachi');
   INSERT INTO public.analytics_events SELECT * FROM psf_partition_move;
   DROP TABLE psf_partition_move;
  END IF;
 END LOOP;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.psf_ensure_analytics_partitions() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.psf_ensure_analytics_partitions() TO psf_app;
--> statement-breakpoint
SELECT public.psf_ensure_analytics_partitions();
--> statement-breakpoint
ALTER TABLE public.ad_daily_stats ADD CONSTRAINT ad_daily_nonnegative CHECK (impressions >= 0 AND clicks >= 0 AND unique_viewers >= 0);
