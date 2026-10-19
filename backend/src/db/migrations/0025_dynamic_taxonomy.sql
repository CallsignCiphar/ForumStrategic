CREATE TABLE "taxonomy_aliases" (
	"path" text PRIMARY KEY NOT NULL,
	"category_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "taxonomy_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"parent_id" uuid,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"hero_media_id" uuid,
	"icon_media_id" uuid,
	"seo_title" text DEFAULT '' NOT NULL,
	"seo_description" text DEFAULT '' NOT NULL,
	"active" boolean DEFAULT false NOT NULL,
	"show_in_nav" boolean DEFAULT true NOT NULL,
	"show_quick_access" boolean DEFAULT false NOT NULL,
	"show_home_desk" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"legacy" boolean DEFAULT false NOT NULL,
	"merged_into_id" uuid,
	"deleted_at" timestamp with time zone,
	"created_by" uuid,
	"updated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "taxonomy_aliases" ADD CONSTRAINT "taxonomy_aliases_category_id_taxonomy_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."taxonomy_categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "taxonomy_categories" ADD CONSTRAINT "taxonomy_categories_hero_media_id_media_id_fk" FOREIGN KEY ("hero_media_id") REFERENCES "public"."media"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "taxonomy_categories" ADD CONSTRAINT "taxonomy_categories_icon_media_id_media_id_fk" FOREIGN KEY ("icon_media_id") REFERENCES "public"."media"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "taxonomy_categories" ADD CONSTRAINT "taxonomy_categories_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "taxonomy_categories" ADD CONSTRAINT "taxonomy_categories_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "taxonomy_category_slug" ON "taxonomy_categories" USING btree ("kind",coalesce("parent_id"::text, ''),"slug");--> statement-breakpoint
CREATE UNIQUE INDEX "taxonomy_category_name" ON "taxonomy_categories" USING btree ("kind",coalesce("parent_id"::text, ''),lower("name"));--> statement-breakpoint
CREATE INDEX "taxonomy_parent_order" ON "taxonomy_categories" USING btree ("parent_id","sort_order");
--> statement-breakpoint
INSERT INTO taxonomy_categories(id,kind,name,slug,description,active,show_in_nav,show_quick_access,show_home_desk,sort_order,legacy) VALUES ('35986f02-2423-4e9c-b1cb-5af64656984c','topic','Defence','defence','Pakistan’s armed forces and capabilities across every domain — land, air, sea, cyber and information — and the strategic systems that underpin deterrence.',true,true,true,true,0,true);
INSERT INTO taxonomy_aliases(path,category_id) VALUES ('/topics/defence','35986f02-2423-4e9c-b1cb-5af64656984c');
INSERT INTO taxonomy_categories(id,kind,parent_id,name,slug,description,active,sort_order,legacy) VALUES ('9c884c95-1d10-49b1-8a91-b98fd5c34219','subtopic','35986f02-2423-4e9c-b1cb-5af64656984c','Land','land','Infantry, armour, artillery, army aviation, air defence, special forces, signals and engineering.',true,0,true);
INSERT INTO taxonomy_aliases(path,category_id) VALUES ('/topics/defence/land','9c884c95-1d10-49b1-8a91-b98fd5c34219');
INSERT INTO taxonomy_categories(id,kind,parent_id,name,slug,description,active,sort_order,legacy) VALUES ('812a7921-15e2-4a7e-82cd-5c38e6bb91bc','subtopic','35986f02-2423-4e9c-b1cb-5af64656984c','Air','air','Combat aircraft, air defence, armament, high-value airborne assets, research and procurement.',true,1,true);
INSERT INTO taxonomy_aliases(path,category_id) VALUES ('/topics/defence/air','812a7921-15e2-4a7e-82cd-5c38e6bb91bc');
INSERT INTO taxonomy_categories(id,kind,parent_id,name,slug,description,active,sort_order,legacy) VALUES ('87d833a1-6bfd-4999-aecf-1ea305a2cb5b','subtopic','35986f02-2423-4e9c-b1cb-5af64656984c','Sea','sea','Surface and submarine fleets, naval aviation, shipbuilding and maritime combat capabilities.',true,2,true);
INSERT INTO taxonomy_aliases(path,category_id) VALUES ('/topics/defence/sea','87d833a1-6bfd-4999-aecf-1ea305a2cb5b');
INSERT INTO taxonomy_categories(id,kind,parent_id,name,slug,description,active,sort_order,legacy) VALUES ('288768fa-7975-4189-bd07-f103a788caec','subtopic','35986f02-2423-4e9c-b1cb-5af64656984c','Strategic Systems','strategic-systems','Land, air and sea based missile systems, nuclear policy and strategic deterrence.',true,3,true);
INSERT INTO taxonomy_aliases(path,category_id) VALUES ('/topics/defence/strategic-systems','288768fa-7975-4189-bd07-f103a788caec');
INSERT INTO taxonomy_categories(id,kind,parent_id,name,slug,description,active,sort_order,legacy) VALUES ('ec7bcb29-4a33-4d74-b158-6db467b295b7','subtopic','35986f02-2423-4e9c-b1cb-5af64656984c','Cyber & Information','cyber','Cyber operations, electronic warfare, information and hybrid warfare, and space-based support.',true,4,true);
INSERT INTO taxonomy_aliases(path,category_id) VALUES ('/topics/defence/cyber','ec7bcb29-4a33-4d74-b158-6db467b295b7');
INSERT INTO taxonomy_categories(id,kind,name,slug,description,active,show_in_nav,show_quick_access,show_home_desk,sort_order,legacy) VALUES ('865a9e64-7245-4972-8f38-49be231ec514','topic','Geopolitics','geopolitics','Regional affairs, diplomacy and international security as they bear on Pakistan and its neighbourhood.',true,true,true,true,1,true);
INSERT INTO taxonomy_aliases(path,category_id) VALUES ('/topics/geopolitics','865a9e64-7245-4972-8f38-49be231ec514');
INSERT INTO taxonomy_categories(id,kind,parent_id,name,slug,description,active,sort_order,legacy) VALUES ('993f3730-37c9-473a-8ed5-f8e4e11866d2','subtopic','865a9e64-7245-4972-8f38-49be231ec514','South Asia','south-asia','India–Pakistan relations, Kashmir and the regional strategic balance.',true,0,true);
INSERT INTO taxonomy_aliases(path,category_id) VALUES ('/topics/geopolitics/south-asia','993f3730-37c9-473a-8ed5-f8e4e11866d2');
INSERT INTO taxonomy_categories(id,kind,parent_id,name,slug,description,active,sort_order,legacy) VALUES ('38f6c5ce-5911-4c21-a8cf-1738349308a8','subtopic','865a9e64-7245-4972-8f38-49be231ec514','Afghanistan','afghanistan','Afghanistan, the peace process and cross-border militancy.',true,1,true);
INSERT INTO taxonomy_aliases(path,category_id) VALUES ('/topics/geopolitics/afghanistan','38f6c5ce-5911-4c21-a8cf-1738349308a8');
INSERT INTO taxonomy_categories(id,kind,parent_id,name,slug,description,active,sort_order,legacy) VALUES ('34253813-601e-4559-9bad-aa6a7c49caa1','subtopic','865a9e64-7245-4972-8f38-49be231ec514','Americas','americas','Pakistan’s relations with the United States and the wider Americas.',true,2,true);
INSERT INTO taxonomy_aliases(path,category_id) VALUES ('/topics/geopolitics/americas','34253813-601e-4559-9bad-aa6a7c49caa1');
INSERT INTO taxonomy_categories(id,kind,parent_id,name,slug,description,active,sort_order,legacy) VALUES ('7d9961c0-3c0b-4327-b241-72638fbe9dfe','subtopic','865a9e64-7245-4972-8f38-49be231ec514','Middle East','middle-east','The Gulf, the Middle East and their links to Pakistan.',true,3,true);
INSERT INTO taxonomy_aliases(path,category_id) VALUES ('/topics/geopolitics/middle-east','7d9961c0-3c0b-4327-b241-72638fbe9dfe');
INSERT INTO taxonomy_categories(id,kind,name,slug,description,active,show_in_nav,show_quick_access,show_home_desk,sort_order,legacy) VALUES ('034e90b4-4923-4d64-9fab-135b90f994af','topic','National Affairs','national-affairs','Security, economy, policy and society inside Pakistan.',true,true,true,true,2,true);
INSERT INTO taxonomy_aliases(path,category_id) VALUES ('/topics/national-affairs','034e90b4-4923-4d64-9fab-135b90f994af');
INSERT INTO taxonomy_categories(id,kind,parent_id,name,slug,description,active,sort_order,legacy) VALUES ('2e9a822d-c8e9-411c-b750-0318982ead34','subtopic','034e90b4-4923-4d64-9fab-135b90f994af','Security','security','Internal security, terrorism and counterterrorism, and information operations.',true,0,true);
INSERT INTO taxonomy_aliases(path,category_id) VALUES ('/topics/national-affairs/security','2e9a822d-c8e9-411c-b750-0318982ead34');
INSERT INTO taxonomy_categories(id,kind,parent_id,name,slug,description,active,sort_order,legacy) VALUES ('b964ea0b-d96f-40c3-9523-fcf7bb309e62','subtopic','034e90b4-4923-4d64-9fab-135b90f994af','Economy','economy','Economic affairs, maritime resources and development.',true,1,true);
INSERT INTO taxonomy_aliases(path,category_id) VALUES ('/topics/national-affairs/economy','b964ea0b-d96f-40c3-9523-fcf7bb309e62');
INSERT INTO taxonomy_categories(id,kind,parent_id,name,slug,description,active,sort_order,legacy) VALUES ('41b80da1-64f3-4461-b09e-fe1f0f7a8320','subtopic','034e90b4-4923-4d64-9fab-135b90f994af','Policy','policy','National policy, education and institutions.',true,2,true);
INSERT INTO taxonomy_aliases(path,category_id) VALUES ('/topics/national-affairs/policy','41b80da1-64f3-4461-b09e-fe1f0f7a8320');
INSERT INTO taxonomy_categories(id,kind,name,slug,description,active,show_in_nav,show_quick_access,show_home_desk,sort_order,legacy) VALUES ('fbf61c99-08ad-4e82-9eaa-49ddb409d4e4','topic','History','history','Historic battles, military operations and profiles of those who served.',true,true,true,true,3,true);
INSERT INTO taxonomy_aliases(path,category_id) VALUES ('/topics/history','fbf61c99-08ad-4e82-9eaa-49ddb409d4e4');
INSERT INTO taxonomy_categories(id,kind,parent_id,name,slug,description,active,sort_order,legacy) VALUES ('143bea70-532b-46e9-b463-266bbaee38d0','subtopic','fbf61c99-08ad-4e82-9eaa-49ddb409d4e4','Battles & Operations','battles','Historic battles, exercises and military operations.',true,0,true);
INSERT INTO taxonomy_aliases(path,category_id) VALUES ('/topics/history/battles','143bea70-532b-46e9-b463-266bbaee38d0');
INSERT INTO taxonomy_categories(id,kind,parent_id,name,slug,description,active,sort_order,legacy) VALUES ('fc3d7cf3-3c9a-44be-a2c3-dfdc634bf382','subtopic','fbf61c99-08ad-4e82-9eaa-49ddb409d4e4','Profiles','profiles','Profiles of national heroes and those who gave their lives in service.',true,1,true);
INSERT INTO taxonomy_aliases(path,category_id) VALUES ('/topics/history/profiles','fc3d7cf3-3c9a-44be-a2c3-dfdc634bf382');
