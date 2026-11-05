-- The state constraint was introduced as custom SQL in0038; replace it explicitly.
ALTER TABLE "ad_campaigns" DROP CONSTRAINT "ad_campaign_state_check";--> statement-breakpoint
ALTER TABLE "ad_campaigns" ADD CONSTRAINT "ad_campaign_state_check" CHECK ("ad_campaigns"."state" in ('draft','active','paused','archived','deleted'));--> statement-breakpoint
ALTER TABLE "ad_campaigns" ADD CONSTRAINT "ad_campaign_lifecycle_check" CHECK (("ad_campaigns"."state"<>'deleted' and "ad_campaigns"."deleted_at" is null and "ad_campaigns"."deleted_from_state" is null and "ad_campaigns"."purged_at" is null) or ("ad_campaigns"."state"='deleted' and "ad_campaigns"."deleted_at" is not null and (("ad_campaigns"."purged_at" is null and "ad_campaigns"."deleted_from_state" is not null and "ad_campaigns"."deleted_from_state" in ('draft','active','paused','archived')) or ("ad_campaigns"."purged_at" is not null and "ad_campaigns"."deleted_from_state" is null))));
--> statement-breakpoint
-- Add the requested capability only to reserved administrator definitions.
UPDATE platform_roles SET permissions=ARRAY(SELECT DISTINCT p FROM unnest(permissions || ARRAY['ads.deactivate']) p ORDER BY p),version=version+1,updated_at=now() WHERE system=true AND key IN ('admin','super_admin') AND NOT permissions @> ARRAY['ads.deactivate'];
