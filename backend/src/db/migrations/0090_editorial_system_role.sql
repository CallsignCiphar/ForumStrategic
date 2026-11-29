-- Preserve the existing legacy editor assignments and their effective permissions.
INSERT INTO platform_roles(key,name,description,permissions,rank,system)
VALUES ('editor','Editor','Manage editorial work and prepare content for publication.',ARRAY[
    'dashboard.view','analytics.view','articles.submit','reports.submit','research.submit',
    'articles.view_all','articles.edit_any','articles.decide','articles.publish','reports.view_all',
    'reports.edit_any','reports.decide','reports.publish','research.view_all','research.screen',
    'research.assign','research.see_identities','gallery.view_all','gallery.edit_any','gallery.decide',
    'gallery.publish','gallery.delete','newsroom.manage','featured.manage','taxonomy.manage',
    'globe.manage','cms.edit','cms.publish','media.manage','users.view'
  ],2,true)
ON CONFLICT(key) DO NOTHING;
