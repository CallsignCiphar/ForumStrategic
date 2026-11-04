ALTER TABLE "gallery_photos" ADD COLUMN "featured_home" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
-- Current gallery controls. No existing account or role assignment is created.
INSERT INTO platform_roles(key,name,description,permissions,rank,system)
VALUES('photographer','Photographer','Approved gallery contributor',ARRAY['gallery.submit'],1,true)
ON CONFLICT(key) DO NOTHING;
--> statement-breakpoint
UPDATE platform_roles SET permissions=(SELECT array_agg(DISTINCT p ORDER BY p) FROM unnest(permissions||ARRAY['gallery.submit','gallery.view_all','gallery.edit_any','gallery.decide','gallery.publish','gallery.delete','gallery.hard_delete']) p)
WHERE key IN('super_admin','admin') AND system=true;
--> statement-breakpoint
UPDATE platform_settings SET locked=true WHERE key IN('general','email');
--> statement-breakpoint
INSERT INTO taxonomy_categories(kind,name,slug,description,active,sort_order,legacy)
VALUES('gallery_category','Air','air','Aircraft, helicopters and flying displays',true,1,true),
('gallery_category','Land','land','Armour, exercises and formations on the ground',true,2,true),
('gallery_category','Sea','sea','Ships, submarines and harbours',true,3,true),
('gallery_category','Others','others','Ceremonies, landmarks and other photographs',true,4,true)
ON CONFLICT DO NOTHING;
