CREATE TABLE "analytics_daily_totals" (
	"day" date PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "analytics_read_locks" (
	"key" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "analytics_sessions" (
	"key" text PRIMARY KEY NOT NULL,
	"id" uuid NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "analytics_views" (
	"id" uuid PRIMARY KEY NOT NULL,
	"binding" text NOT NULL,
	"path" text NOT NULL,
	"session_id" uuid NOT NULL,
	"context" jsonb NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"duration" integer DEFAULT 0 NOT NULL,
	"scroll_depth" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "daily_geo_stats" (
	"day" date NOT NULL,
	"country" text NOT NULL,
	"region" text NOT NULL,
	"city" text NOT NULL,
	"views" bigint NOT NULL,
	"reads" bigint NOT NULL,
	"visitors" bigint NOT NULL,
	CONSTRAINT "daily_geo_stats_day_country_region_city_pk" PRIMARY KEY("day","country","region","city")
);
--> statement-breakpoint
CREATE TABLE "daily_item_stats" (
	"day" date NOT NULL,
	"item_id" uuid NOT NULL,
	"item_kind" text NOT NULL,
	"reads" bigint NOT NULL,
	"views" bigint NOT NULL,
	"shares" bigint NOT NULL,
	"downloads" bigint NOT NULL,
	"duration" bigint NOT NULL,
	CONSTRAINT "daily_item_stats_day_item_id_item_kind_pk" PRIMARY KEY("day","item_id","item_kind")
);
--> statement-breakpoint
CREATE TABLE "daily_page_stats" (
	"day" date NOT NULL,
	"path" text NOT NULL,
	"views" bigint NOT NULL,
	"visitors" bigint NOT NULL,
	"sessions" bigint NOT NULL,
	"duration" bigint NOT NULL,
	CONSTRAINT "daily_page_stats_day_path_pk" PRIMARY KEY("day","path")
);
--> statement-breakpoint
CREATE TABLE "hourly_traffic" (
	"day" date NOT NULL,
	"hour" integer NOT NULL,
	"views" bigint NOT NULL,
	"reads" bigint NOT NULL,
	"visitors" bigint NOT NULL,
	"sessions" bigint NOT NULL,
	CONSTRAINT "hourly_traffic_day_hour_pk" PRIMARY KEY("day","hour")
);
--> statement-breakpoint
CREATE TABLE "item_read_counts" (
	"item_id" uuid NOT NULL,
	"item_kind" text NOT NULL,
	"reads" bigint DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "item_read_counts_item_id_item_kind_pk" PRIMARY KEY("item_id","item_kind")
);
--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "page_view_id" uuid;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "session_id" uuid;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "path" text;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "item_id" uuid;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "item_kind" text;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "topic" text;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "subtopic" text;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "content_label" text;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "region" text;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "city" text;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "browser" text;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "os" text;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "screen" text;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "referrer" text;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "acquisition" text;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "utm_source" text;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "utm_medium" text;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "utm_campaign" text;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "returning" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "duration" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "scroll_depth" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "value" text;--> statement-breakpoint
ALTER TABLE "analytics_events" ADD COLUMN "result_count" integer;--> statement-breakpoint
CREATE INDEX "analytics_read_expiry_idx" ON "analytics_read_locks" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "analytics_session_expiry_idx" ON "analytics_sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "analytics_view_expiry_idx" ON "analytics_views" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "daily_item_stats_item_idx" ON "daily_item_stats" USING btree ("item_id","day");--> statement-breakpoint
CREATE INDEX "analytics_event_item_at_idx" ON "analytics_events" USING btree ("item_id","at");--> statement-breakpoint
CREATE INDEX "analytics_event_view_idx" ON "analytics_events" USING btree ("page_view_id");--> statement-breakpoint
CREATE INDEX "analytics_event_session_at_idx" ON "analytics_events" USING btree ("session_id","at");
--> statement-breakpoint
ALTER TABLE analytics_events ADD CONSTRAINT analytics_engagement_bounds CHECK(duration BETWEEN 0 AND 7200 AND scroll_depth IN(0,25,50,75,100));
--> statement-breakpoint
ALTER TABLE analytics_views ADD CONSTRAINT analytics_view_bounds CHECK(duration BETWEEN 0 AND 7200 AND scroll_depth IN(0,25,50,75,100));
--> statement-breakpoint
ALTER TABLE item_read_counts ADD CONSTRAINT item_read_nonnegative CHECK(reads>=0);
