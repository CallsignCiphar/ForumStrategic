CREATE TABLE "media_versions" (
	"media_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"file_key" text NOT NULL,
	"is_public" boolean NOT NULL,
	"original_name" text NOT NULL,
	"mime" text NOT NULL,
	"bytes" integer NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"sha256" text NOT NULL,
	"alt" text NOT NULL,
	"caption" text NOT NULL,
	"credit" text NOT NULL,
	"processing" jsonb NOT NULL,
	"changed_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "media_versions_media_id_version_pk" PRIMARY KEY("media_id","version")
);
--> statement-breakpoint
ALTER TABLE "media" ADD COLUMN "file_key" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "media" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "media" ADD COLUMN "processing" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "media" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "media" ADD COLUMN "updated_by" uuid;--> statement-breakpoint
ALTER TABLE "media_versions" ADD CONSTRAINT "media_versions_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_versions" ADD CONSTRAINT "media_versions_changed_by_users_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "media_versions_at_idx" ON "media_versions" USING btree ("media_id","created_at");--> statement-breakpoint
ALTER TABLE "media" ADD CONSTRAINT "media_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
UPDATE public.media SET file_key=storage_key,updated_at=created_at;
--> statement-breakpoint
INSERT INTO public.media_versions(media_id,version,file_key,is_public,original_name,mime,bytes,width,height,sha256,alt,caption,credit,processing,changed_by,created_at)
SELECT id,version,file_key,is_public,original_name,mime,bytes,width,height,sha256,alt,caption,credit,processing,uploaded_by,created_at FROM public.media;
--> statement-breakpoint
CREATE FUNCTION public.psf_media_version_before() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
 IF TG_OP='INSERT' THEN
  NEW.file_key:=coalesce(nullif(NEW.file_key,''),NEW.storage_key); NEW.version:=1;
  NEW.updated_at:=NEW.created_at;
 ELSIF ROW(NEW.file_key,NEW.is_public,NEW.original_name,NEW.mime,NEW.bytes,NEW.width,NEW.height,NEW.sha256,NEW.alt,NEW.caption,NEW.credit,NEW.processing)
  IS DISTINCT FROM ROW(OLD.file_key,OLD.is_public,OLD.original_name,OLD.mime,OLD.bytes,OLD.width,OLD.height,OLD.sha256,OLD.alt,OLD.caption,OLD.credit,OLD.processing) THEN
  NEW.version:=OLD.version+1; NEW.updated_at:=clock_timestamp();
 ELSE NEW.version:=OLD.version; NEW.updated_at:=OLD.updated_at;
 END IF;
 RETURN NEW;
END;$$;
--> statement-breakpoint
CREATE FUNCTION public.psf_media_version_after() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 IF TG_OP='INSERT' OR NEW.version<>OLD.version THEN
  INSERT INTO public.media_versions(media_id,version,file_key,is_public,original_name,mime,bytes,width,height,sha256,alt,caption,credit,processing,changed_by,created_at)
  VALUES(NEW.id,NEW.version,NEW.file_key,NEW.is_public,NEW.original_name,NEW.mime,NEW.bytes,NEW.width,NEW.height,NEW.sha256,NEW.alt,NEW.caption,NEW.credit,NEW.processing,coalesce(NEW.updated_by,NEW.uploaded_by),NEW.updated_at);
 END IF;
 RETURN NULL;
END;$$;
--> statement-breakpoint
CREATE TRIGGER media_version_before BEFORE INSERT OR UPDATE ON public.media FOR EACH ROW EXECUTE FUNCTION public.psf_media_version_before();
--> statement-breakpoint
CREATE TRIGGER media_version_after AFTER INSERT OR UPDATE ON public.media FOR EACH ROW EXECUTE FUNCTION public.psf_media_version_after();
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.psf_media_version_before(),public.psf_media_version_after() FROM PUBLIC;
--> statement-breakpoint
REVOKE INSERT,UPDATE,DELETE,TRUNCATE ON public.media_versions FROM psf_app;
--> statement-breakpoint
GRANT SELECT ON public.media_versions TO psf_app;
