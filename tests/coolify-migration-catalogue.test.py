"""Deterministic validation of the three explicitly transformed catalogues."""
import copy,importlib.util
from pathlib import Path
import unittest

class CatalogueTests(unittest.TestCase):
    def setUp(self):
        p=Path(__file__).resolve().parents[1]/'deploy/coolify/migration_catalogue.py';self.assertTrue(p.exists(),'Catalogue semantics are implemented')
        s=importlib.util.spec_from_file_location('catalogue',p);self.m=importlib.util.module_from_spec(s);s.loader.exec_module(self.m)
        self.before={'platform_roles':[{'id':'role-original','key':'super_admin','rank':100,'permissions':['*'],'created_at':'original-time','updated_at':'old'}],'taxonomy_categories':[{'id':'category-original','kind':'topic','slug':'defence','parent_id':None,'merged_into_id':None,'name':'Defence','created_at':'original-time','updated_at':'old'}],'taxonomy_aliases':[{'path':'/topics/defence','category_id':'category-original','created_at':'original-time'}]}
        self.ids=self.m.identities(self.before)
    def after(self,suffix):
        rows=copy.deepcopy(self.before);rows['platform_roles'][0]['permissions']=['*','new.permission'];rows['platform_roles'][0]['updated_at']='new-'+suffix
        rows['platform_roles'].append({'id':'role-'+suffix,'key':'academic_reviewer','rank':1,'permissions':['research.review'],'created_at':'new-'+suffix,'updated_at':'new-'+suffix})
        rows['taxonomy_categories'].append({'id':'category-'+suffix,'kind':'content_label','slug':'analysis','parent_id':None,'merged_into_id':None,'name':'Analysis','created_at':'new-'+suffix,'updated_at':'new-'+suffix})
        rows['taxonomy_aliases'].append({'path':'/content-labels/analysis','category_id':'category-'+suffix,'created_at':'new-'+suffix});return rows
    def test_fresh_uuid_and_clock_variation_is_normalized_but_original_identity_is_kept(self):
        self.assertEqual(self.m.catalogue_digest(self.after('a'),self.ids),self.m.catalogue_digest(self.after('b'),self.ids))
        self.assertNotEqual(self.m.catalogue_digest(self.before,self.ids),self.m.catalogue_digest(self.after('a'),self.ids))
    def test_unexpected_permissions_rank_alias_or_original_creation_change_is_detected(self):
        expected=self.m.catalogue_digest(self.after('a'),self.ids)
        for mutate in [lambda r:r['platform_roles'][0].update(rank=0),lambda r:r['platform_roles'][0].update(permissions=[]),lambda r:r['platform_roles'][0].update(created_at='rewritten'),lambda r:r['taxonomy_aliases'][0].update(category_id='category-a'),lambda r:r['taxonomy_categories'][0].update(name='Unexpected')]:
            rows=self.after('a');mutate(rows);self.assertNotEqual(self.m.catalogue_digest(rows,self.ids),expected)
        rows=self.after('a');rows['platform_roles'][0]['id']='replaced-original'
        with self.assertRaises(ValueError):self.m.catalogue_digest(rows,self.ids)
    def test_missing_original_alias_and_parent_or_merge_cycles_fail_closed(self):
        rows=self.after('a');rows['taxonomy_aliases'].pop(0)
        with self.assertRaises(ValueError):self.m.catalogue_digest(rows,self.ids)
        for field in ['parent_id','merged_into_id']:
            rows=self.after('a');rows['taxonomy_categories'][0][field]='category-a';rows['taxonomy_categories'][1][field]='category-original'
            with self.assertRaises(ValueError):self.m.catalogue_digest(rows,self.ids)

if __name__=='__main__':unittest.main()
