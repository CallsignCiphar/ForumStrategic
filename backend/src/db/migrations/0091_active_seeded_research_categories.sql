-- The research module gate still controls visibility. Make the untouched built-in
-- categories selectable once the module is enabled. Keep deliberate category edits.
UPDATE public.taxonomy_categories
SET active = true, version = version + 1, updated_at = now()
WHERE kind = 'research_category'
  AND id IN (
    '7f4c77c7-a6a6-5f91-891e-257d06d80a01',
    '7f4c77c7-a6a6-5f91-891e-257d06d80a02',
    '7f4c77c7-a6a6-5f91-891e-257d06d80a03'
  )
  AND version = 1 AND NOT active AND deleted_at IS NULL AND merged_into_id IS NULL;
