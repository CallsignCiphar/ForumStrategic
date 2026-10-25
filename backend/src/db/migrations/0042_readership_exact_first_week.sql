ALTER TABLE "daily_item_stats" ADD COLUMN "first_week_reads" bigint DEFAULT 0 NOT NULL;
--> statement-breakpoint
-- This is a measured count only: existing first-week records are recovered from retained events.
UPDATE daily_item_stats d SET first_week_reads=(SELECT count(*) FROM analytics_events e JOIN posts p ON p.id=e.item_id WHERE e.kind='read' AND e.item_id=d.item_id AND (e.at AT TIME ZONE 'Asia/Karachi')::date=d.day AND e.at>=p.published_at AND e.at<p.published_at+interval '7 days');
