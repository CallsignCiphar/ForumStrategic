-- Managed content labels are independent of article/report/research permission families.
-- Never rewrite frozen manuscripts, archive files, publication dates or stored formats.
INSERT INTO taxonomy_categories(kind,name,slug,active,show_in_nav,sort_order)
SELECT 'content_label',name,slug,true,false,n FROM (VALUES
 (0,'Analysis','analysis'),(1,'Explainer','explainer'),(2,'Opinion','opinion'),
 (3,'Commentary','commentary'),(4,'Interview','interview'),(5,'Investigation','investigation'),
 (6,'Profile','profile'),(7,'Book review','book-review'),(8,'News analysis','news-analysis'),
 (9,'Case study','case-study'),(10,'Event report','event-report'),(11,'OSINT brief','osint-brief'),
 (12,'Fact check','fact-check'),(13,'Q&A','q-and-a')
) AS labels(n,name,slug) ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO taxonomy_aliases(path,category_id)
SELECT '/content-labels/'||slug,id FROM taxonomy_categories WHERE kind='content_label'
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO taxonomy_aliases(path,category_id)
SELECT '/content-labels/q-a',id FROM taxonomy_categories WHERE kind='content_label' AND name='Q&A'
ON CONFLICT DO NOTHING;
--> statement-breakpoint
-- Add only missing defaults. Deliberately inactive/retired category rows are never revived.
INSERT INTO taxonomy_categories(kind,name,slug,description,active,show_in_nav,sort_order)
SELECT 'report_category',name,slug,description,true,true,n FROM (VALUES
 (0,'Special Reports','special-reports','Focused reports and in-depth assessments from Pakistan Strategic Forum.'),
 (1,'Conference','conference','Reports and findings from conferences.'),
 (2,'Policy brief','policy-brief','Concise reports presenting evidence, findings and recommendations.'),
 (3,'Roundtable','roundtable','Reports from roundtable discussions.'),
 (4,'Seminar','seminar','Reports and findings from seminars.')
) AS categories(n,name,slug,description) ON CONFLICT DO NOTHING;
--> statement-breakpoint
-- Stable identities/aliases move historical Annual Outlook references without editing their snapshots.
DO $$
DECLARE source_row record; target_row record; child_row record; matching_child record;
BEGIN
 FOR source_row IN SELECT * FROM taxonomy_categories WHERE kind='report_category' AND parent_id IS NULL AND (lower(name)='annual outlook' OR slug='annual-outlook') AND deleted_at IS NULL AND merged_into_id IS NULL LOOP
  SELECT * INTO target_row FROM taxonomy_categories WHERE kind='report_category' AND parent_id IS NULL AND (lower(name)='special reports' OR slug='special-reports') ORDER BY (slug='special-reports') DESC LIMIT 1;
  IF target_row.id IS NULL OR NOT target_row.active OR target_row.deleted_at IS NOT NULL OR target_row.merged_into_id IS NOT NULL OR target_row.id=source_row.id THEN
   RAISE EXCEPTION 'Special Reports is retired or ambiguous. Review the report-category destination before applying November migration.';
  END IF;
  INSERT INTO taxonomy_aliases(path,category_id) VALUES('/reports/category/'||source_row.slug,source_row.id) ON CONFLICT DO NOTHING;
  FOR child_row IN SELECT * FROM taxonomy_categories WHERE parent_id=source_row.id AND deleted_at IS NULL AND merged_into_id IS NULL LOOP
   INSERT INTO taxonomy_aliases(path,category_id) VALUES('/reports/category/'||source_row.slug||'/'||child_row.slug,child_row.id) ON CONFLICT DO NOTHING;
   SELECT * INTO matching_child FROM taxonomy_categories WHERE kind='report_category' AND parent_id=target_row.id AND (slug=child_row.slug OR lower(name)=lower(child_row.name)) LIMIT 1;
   IF matching_child.id IS NOT NULL THEN
    IF NOT matching_child.active OR matching_child.deleted_at IS NOT NULL OR matching_child.merged_into_id IS NOT NULL THEN RAISE EXCEPTION 'A retired destination report subcategory reserves an Annual Outlook child; review before migration.'; END IF;
    UPDATE taxonomy_categories SET merged_into_id=matching_child.id,active=false,version=version+1,updated_at=now() WHERE id=child_row.id;
   ELSE
    UPDATE taxonomy_categories SET parent_id=target_row.id,version=version+1,updated_at=now() WHERE id=child_row.id;
   END IF;
  END LOOP;
  UPDATE taxonomy_categories SET merged_into_id=target_row.id,active=false,version=version+1,updated_at=now() WHERE id=source_row.id;
  -- End source-only placements rather than overwrite any independently booked destination slot.
  UPDATE featured_placements SET state='ended',ended_at=now(),end_reason='taxonomy_merged',version=version+1,updated_at=now()
   WHERE ended_at IS NULL AND (slot_key='report_category_featured:'||source_row.slug OR starts_with(slot_key,'report_category_featured:'||source_row.slug||'/'));
 END LOOP;
END $$;
--> statement-breakpoint
INSERT INTO taxonomy_aliases(path,category_id)
SELECT '/reports/category/'||CASE WHEN child.parent_id IS NULL THEN '' ELSE parent.slug||'/' END||child.slug,child.id
FROM taxonomy_categories child LEFT JOIN taxonomy_categories parent ON parent.id=child.parent_id
WHERE child.kind='report_category' AND child.deleted_at IS NULL AND child.merged_into_id IS NULL
ON CONFLICT DO NOTHING;
