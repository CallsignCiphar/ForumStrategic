import test from 'node:test';import assert from 'node:assert/strict';
import {recoveryReview,recoveryOutcome} from '../frontend/src/lib/mfa-recovery-review';
const ready={token:'a'.repeat(64),enabled:true,resetRequired:false,canReset:true,sessions:2,mailConfigured:true};
test('A current staff recovery review preserves server eligibility and session count',()=>{assert.deepEqual(recoveryReview(ready),ready);assert.equal(recoveryReview({...ready,canReset:false,resetRequired:true,sessions:0}).canReset,false);});
test('An invalid review cannot enable another credential reset',()=>{for(const value of [null,{}, {...ready,token:'not-a-review'}, {...ready,canReset:'true'}, {...ready,sessions:-1}, {...ready,sessions:1.5}, {...ready,mailConfigured:null}])assert.throws(()=>recoveryReview(value));});
test('A missing or ambiguous reset response cannot be rendered as a successful reset',()=>{assert.doesNotThrow(()=>recoveryOutcome({ok:true,resetRequired:true,noticeQueued:true}));for(const value of [null,{}, {ok:true}, {ok:false,resetRequired:true,noticeQueued:true}, {ok:true,resetRequired:false,noticeQueued:true}])assert.throws(()=>recoveryOutcome(value));});
