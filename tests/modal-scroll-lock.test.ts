import test from 'node:test';
import assert from 'node:assert/strict';
import {lockModalScroll} from '../frontend/src/lib/modal-focus';
const body=(overflow='')=>({style:{overflow}} as HTMLElement);
for(const order of ['child-first','parent-first'] as const){
 test('Nested modal scroll restoration: '+order,()=>{
  const target=body(),parent=lockModalScroll(target),child=lockModalScroll(target);
  assert.equal(target.style.overflow,'hidden');
  const [first,last]=order==='child-first'?[child,parent]:[parent,child];
  first();assert.equal(target.style.overflow,'hidden');first();assert.equal(target.style.overflow,'hidden');
  last();assert.equal(target.style.overflow,'');last();assert.equal(target.style.overflow,'');
 });
}
test('Pre-existing overflow and independent documents survive nested dialogs',()=>{
 const first=body('clip'),second=body('scroll'),a=lockModalScroll(first),b=lockModalScroll(second),c=lockModalScroll(first);
 b();assert.equal(second.style.overflow,'scroll');assert.equal(first.style.overflow,'hidden');
 a();assert.equal(first.style.overflow,'hidden');c();assert.equal(first.style.overflow,'clip');
 const reopened=lockModalScroll(first);assert.equal(first.style.overflow,'hidden');reopened();assert.equal(first.style.overflow,'clip');
});
