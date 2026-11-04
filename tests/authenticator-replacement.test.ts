import test from 'node:test';
import assert from 'node:assert/strict';
import {replacementSetup,replacementRecovery} from '../frontend/src/lib/authenticator-replacement';
const valid={token:'t'.repeat(43),secret:'JBSWY3DPEHPK3PXP',uri:'otpauth://totp/PSF:test?secret=JBSWY3DPEHPK3PXP&issuer=PSF',createdAt:'2026-11-04T12:00:00.000Z',expiresAt:'2026-11-04T12:10:00.000Z'};
test('A setup keeps only its remaining server TTL after network and QR preparation',()=>{
 const result=replacementSetup(valid,1450);assert.equal(result.remainingMs,598550);assert.equal(result.secret,valid.secret);assert.equal(replacementSetup(valid,600001).remainingMs,0);
});
test('Malformed, unbounded or mismatched setup credentials cannot reach the QR renderer',()=>{
 for(const value of [null,{}, {...valid,token:'short'}, {...valid,secret:'not-base32'}, {...valid,uri:'https://external.example/?secret='+valid.secret}, {...valid,uri:'otpauth://totp/PSF:test?secret=OTHER'}, {...valid,createdAt:'invalid'}, {...valid,expiresAt:'2026-11-04T12:10:01Z'}, {...valid,expiresAt:valid.createdAt}])assert.throws(()=>replacementSetup(value,0));
});
test('Lost or malformed successful confirmation cannot masquerade as saved recovery credentials',()=>{
 const codes=Array.from({length:10},(_,i)=>String(i).padStart(20,'a').match(/.{5}/g)!.join('-')),receipt='r'.repeat(43);
 assert.deepEqual(replacementRecovery({codes,receipt}),{codes,receipt});for(const value of [null,{}, {codes,receipt:'short'}, {codes:codes.slice(1),receipt}, {codes:codes.map(()=>codes[0]),receipt}, {codes:codes.map(()=>'<script>'),receipt}])assert.throws(()=>replacementRecovery(value));
});
