import copy
import datetime
import hashlib
import importlib.util
import json
from pathlib import Path
import unittest

MODULE=Path(__file__).resolve().parents[1]/'deploy/coolify/release_evidence.py'
NOW=1794139200000
def iso(ms):return datetime.datetime.fromtimestamp(ms/1000,datetime.timezone.utc).isoformat()
def digest(v):return hashlib.sha256(json.dumps(v,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()).hexdigest()

class EvidenceTests(unittest.TestCase):
    def setUp(self):
        self.assertTrue(MODULE.exists(),'Independent host authorization validator exists')
        s=importlib.util.spec_from_file_location('operation_proof',MODULE);self.h=importlib.util.module_from_spec(s);s.loader.exec_module(self.h)

    def context(self,operation='deploy'):
        plan={'environment':'production','serviceUuid':'ladkkcaxy1sopnxczr7fl9yv','sha':'a'*40};manifest={'applicationDigest':'1'*64,'migrationDigest':json.loads((MODULE.parent/'migration-contract.json').read_text())['baselineMigrationDigest']};state={'schemaDigest':'2'*64,'dataDigest':'3'*64,'filesDigest':'8'*64,'migrationCount':66,'launchMode':'coming_soon'}
        targets=[{'kind':k,'commit':'b'*40,'imageId':'sha256:'+str(i+4)*64} for i,k in enumerate(['api','portal','cms','website'])]
        base={'schemaVersion':1,'environment':'production','serviceUuid':plan['serviceUuid'],'observedAt':iso(NOW-10000)}
        records={'checkpoint':dict(base,kind='checkpoint',schemaDigest=state['schemaDigest'],dataDigest=state['dataDigest'],backupSha256='7'*64,filesDigest='8'*64,completeAuthentication=True,restored=True),'staging':dict(base,kind='staging-acceptance',environment='staging',serviceUuid='yvfjwt6ulrbgp22zzae3z2jg',applicationDigest=manifest['applicationDigest'],passed=True,lighthousePassed=True,ciRunId=1234),'compatibility':dict(base,kind='rollback-compatibility',schemaDigest=state['schemaDigest'],method='identical-application-tree',sourceApplicationDigest='1'*64,targetApplicationDigest='1'*64,targets=copy.deepcopy(targets),passed=True)}
        permit=dict(base,operation=operation,commit=plan['sha'],manifestDigest=digest(manifest),issuedAt=iso(NOW-1000),expiresAt=iso(NOW+3600000),authorizer='owner',schemaBeforeDigest=state['schemaDigest'],schemaAfterDigest=state['schemaDigest'],proofs={k:digest(records[k]) for k in ['checkpoint', 'staging' if operation=='deploy' else 'compatibility']})
        return [plan,manifest,state,permit,records],targets

    def test_host_denies_stale_or_context_swapped_authorization(self):
        args,targets=self.context();self.h.validate_operation_authorization(*args,now=NOW)
        for key,value in [('authorizer','staging-rehearsal'),('environment','staging'),('operation','rollback'),('manifestDigest','0'*64),('issuedAt',iso(NOW+1000)),('expiresAt',iso(NOW+5*3600000)),('schemaBeforeDigest','0'*64)]:
            changed=copy.deepcopy(args);changed[3][key]=value
            with self.assertRaises(self.h.EvidenceError):self.h.validate_operation_authorization(*changed,now=NOW)
        for record,key,value in [('checkpoint','restored',False),('checkpoint','filesDigest','9'*64),('checkpoint','observedAt',iso(NOW-3600001)),('staging','applicationDigest','0'*64),('staging','lighthousePassed',False),('staging','ciRunId',True)]:
            changed=copy.deepcopy(args);changed[4][record][key]=value;changed[3]['proofs'][record]=digest(changed[4][record])
            with self.assertRaises(self.h.EvidenceError):self.h.validate_operation_authorization(*changed,now=NOW)

    def test_rollback_uses_current_data_and_exact_prior_images(self):
        args,targets=self.context('rollback');args[2]['dataDigest']='9'*64;args[4]['checkpoint']['dataDigest']='9'*64;args[3]['proofs']['checkpoint']=digest(args[4]['checkpoint']);self.h.validate_operation_authorization(*args,operation='rollback',targets=targets,now=NOW)
        changed=copy.deepcopy(args);changed[4]['compatibility']['targets'][0]['imageId']='sha256:'+'0'*64;changed[3]['proofs']['compatibility']=digest(changed[4]['compatibility'])
        with self.assertRaises(self.h.EvidenceError):self.h.validate_operation_authorization(*changed,operation='rollback',targets=targets,now=NOW)

    def test_strict_version_and_source_application_binding(self):
        for target,key,value in [('permit','schemaVersion',True),('checkpoint','schemaVersion',True),('compatibility','sourceApplicationDigest','9'*64)]:
            args,targets=self.context('rollback')
            (args[3] if target=='permit' else args[4][target])[key]=value
            for name in args[3]['proofs']:args[3]['proofs'][name]=digest(args[4][name])
            with self.assertRaises(self.h.EvidenceError):self.h.validate_operation_authorization(*args,operation='rollback',targets=targets,now=NOW)

    def test_production_schema_change_without_data_contract_is_rejected(self):
        args,_=self.context();args[3]['schemaAfterDigest']='9'*64
        with self.assertRaises(self.h.EvidenceError):self.h.validate_operation_authorization(*args,now=NOW)

    def test_reviewed_transition_has_fixed_table_schema_source_and_preservation_bounds(self):
        profile=json.loads((MODULE.parent/'migration-contract.json').read_text())
        args,_=self.context();manifest,state,permit,records=args[1:];manifest['migrationDigest']=profile['migrationDigest'];permit['manifestDigest']=digest(manifest);permit['schemaAfterDigest']='9'*64
        state.update(migrationCount=66,migrationPreservationDigest='4'*64,migrationProjectionDigest='5'*64,migrationProtectedTableCount=75,migrationCatalogDigest='7'*64,migrationIdentitiesDigest='8'*64)
        records['migration']=dict(schemaVersion=1,kind='production-data-transition',environment='production',serviceUuid=args[0]['serviceUuid'],observedAt=iso(NOW-1000),contractId=profile['id'],normalizationVersion=profile['normalizationVersion'],migrationDigest=profile['migrationDigest'],applicationDigest=manifest['applicationDigest'],fromMigrationCount=66,toMigrationCount=90,beforeSchemaDigest=state['schemaDigest'],afterSchemaDigest=permit['schemaAfterDigest'],beforeDataDigest=state['dataDigest'],preservationDigest=state['migrationPreservationDigest'],projectionDigest=state['migrationProjectionDigest'],protectedTableCount=75,beforeCatalogDigest=state['migrationCatalogDigest'],afterCatalogDigest='8'*64,identitiesDigest=state['migrationIdentitiesDigest'],transformedTables=profile['transformedTables'],verificationDigest='6'*64,checks={k:True for k in profile['checks']},passed=True)
        permit['proofs']['migration']=digest(records['migration']);self.h.validate_operation_authorization(*args,now=NOW)
        for key,value in [('transformedTables',['users']),('normalizationVersion',True),('migrationDigest','0'*64),('applicationDigest','0'*64),('beforeDataDigest','0'*64),('preservationDigest','0'*64),('projectionDigest','0'*64),('beforeCatalogDigest','0'*64),('afterCatalogDigest',''),('identitiesDigest','0'*64),('fromMigrationCount',True),('protectedTableCount',True),('toMigrationCount',91),('observedAt',iso(NOW-3600001))]:
            changed=copy.deepcopy(args);changed[4]['migration'][key]=value;changed[3]['proofs']['migration']=digest(changed[4]['migration'])
            with self.assertRaises(self.h.EvidenceError):self.h.validate_operation_authorization(*changed,now=NOW)
        for key in profile['checks']:
            changed=copy.deepcopy(args);changed[4]['migration']['checks'][key]=False;changed[3]['proofs']['migration']=digest(changed[4]['migration'])
            with self.assertRaises(self.h.EvidenceError):self.h.validate_operation_authorization(*changed,now=NOW)

    def test_pending_inventory_cannot_be_hidden_by_unchanged_schema_permit(self):
        profile=json.loads((MODULE.parent/'migration-contract.json').read_text());args,_=self.context();args[1]['migrationDigest']=profile['migrationDigest'];args[2]['migrationCount']=66;args[3]['manifestDigest']=digest(args[1])
        with self.assertRaises(self.h.EvidenceError):self.h.validate_operation_authorization(*args,now=NOW)

    def test_staging_catalogue_rehearsal_is_bound_to_the_exact_forward_inventory(self):
        args,_=self.context()
        plan,manifest,state,permit,records=args
        for obj in (plan,permit,records['checkpoint']):
            obj.update(environment='staging',serviceUuid='yvfjwt6ulrbgp22zzae3z2jg')
        manifest['migrationDigest']='2f0d87749c3970e84420cad3642d71f5f94d10349d096b2580a4d12d7cb4c09b'
        state.update(migrationCount=90,migrationPreservationDigest='4'*64,migrationProjectionDigest='5'*64,migrationProtectedTableCount=110,migrationCatalogDigest='7'*64,migrationIdentitiesDigest='8'*64,migrationExpectedCatalogDigest='9'*64)
        permit.update(manifestDigest=digest(manifest),authorizer='staging-rehearsal',schemaAfterDigest='a'*64,proofs={'checkpoint':digest(records['checkpoint'])})
        with self.assertRaises(self.h.EvidenceError):
            self.h.validate_operation_authorization(*args,now=NOW)
        records['migration']=dict(records['checkpoint'],kind='staging-data-transition',contractId='psf-staging-90-96',normalizationVersion=1,migrationDigest=manifest['migrationDigest'],applicationDigest=manifest['applicationDigest'],fromMigrationCount=90,toMigrationCount=96,beforeSchemaDigest=state['schemaDigest'],afterSchemaDigest=permit['schemaAfterDigest'],beforeDataDigest=state['dataDigest'],preservationDigest=state['migrationPreservationDigest'],projectionDigest=state['migrationProjectionDigest'],protectedTableCount=110,beforeCatalogDigest=state['migrationCatalogDigest'],afterCatalogDigest=state['migrationExpectedCatalogDigest'],identitiesDigest=state['migrationIdentitiesDigest'],transformedTables=['platform_roles','taxonomy_categories'],verificationDigest='6'*64,checks={k:True for k in ['accountAssignmentsUnchanged','cardsUnchanged','articlesUnchanged','allOtherOriginalTablesUnchanged','idempotentRerun','isolatedCopyOnly','exactCatalogueOutcome','sameRestoredCheckpoint']},passed=True)
        records['migration']['checkpointDigest']=digest(records['checkpoint'])
        permit['proofs']['migration']=digest(records['migration'])
        self.h.validate_operation_authorization(*args,now=NOW)
        for key,value in [('afterCatalogDigest','0'*64),('checkpointDigest','0'*64),('observedAt',iso(NOW-3600001)),('toMigrationCount',97)]:
            changed=copy.deepcopy(args)
            changed[4]['migration'][key]=value
            changed[3]['proofs']['migration']=digest(changed[4]['migration'])
            with self.assertRaises(self.h.EvidenceError):
                self.h.validate_operation_authorization(*changed,now=NOW)
        changed=copy.deepcopy(args);changed[3]['schemaAfterDigest']=state['schemaDigest']
        with self.assertRaises(self.h.EvidenceError):
            self.h.validate_operation_authorization(*changed,now=NOW)

if __name__=='__main__':unittest.main()
