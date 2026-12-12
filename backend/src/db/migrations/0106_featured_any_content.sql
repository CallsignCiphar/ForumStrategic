ALTER TABLE "featured_placements" ALTER COLUMN "post_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "featured_placements" ADD COLUMN "item_kind" text;--> statement-breakpoint
ALTER TABLE "featured_placements" ADD COLUMN "item_id" uuid;--> statement-breakpoint
CREATE INDEX "featured_item_idx" ON "featured_placements" USING btree ("item_kind","item_id");--> statement-breakpoint
ALTER TABLE "featured_placements" ADD CONSTRAINT "featured_one_item_check" CHECK (("featured_placements"."post_id" is not null and "featured_placements"."item_kind" is null and "featured_placements"."item_id" is null) or ("featured_placements"."post_id" is null and "featured_placements"."item_kind" in ('gallery','fact_check') and "featured_placements"."item_id" is not null));