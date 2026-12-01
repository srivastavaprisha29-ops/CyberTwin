import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewLabels} from './risk-label-review.mjs';
const row=(id,a,b)=>({id,first:{reviewer:'A',label:a},second:{reviewer:'B',label:b}});
test('perfect agreement across classes',()=>assert.equal(reviewLabels([row('1','urgent','urgent'),row('2','routine','routine')]).kappa,1));
test('chance agreement and unresolved disagreements',()=>{const r=reviewLabels([row('1','urgent','urgent'),row('2','urgent','routine'),row('3','routine','urgent'),row('4','routine','routine')]);assert.equal(r.kappa,0);assert.equal(r.coverage,.5);});
test('adjudication does not alter original agreement',()=>{const r=reviewLabels([{...row('1','urgent','routine'),adjudication:{reviewer:'C',label:'urgent',reason:'documented impact'}}]);assert.equal(r.observedAgreement,0);assert.equal(r.resolved[0].outcome,1);});
test('degenerate agreement is undefined',()=>assert.equal(reviewLabels([row('1','urgent','urgent')]).kappa,null));
test('reject duplicate IDs and nonindependent reviewers',()=>{const r=row('1','urgent','routine');assert.throws(()=>reviewLabels([r,r]));assert.throws(()=>reviewLabels([{...r,second:{reviewer:'A',label:'routine'}}]));assert.throws(()=>reviewLabels([{...r,adjudication:{reviewer:'A',label:'urgent',reason:'x'}}]));});
