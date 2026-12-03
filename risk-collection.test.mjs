import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareCollection} from './risk-collection.mjs';
const fixture=()=>({consent:true,adult:true,authorized:true,accounts:[{criticality:'ordinary',mfa:'none',password:'unknown'},{criticality:'essential',mfa:'passkey',password:'unique'}],edges:[{from:0,to:1}]});
test('exports only generated aliases and allowed attributes',()=>{const r=prepareCollection(fixture());assert.equal(r.accounts[0].id,'account-1');assert.deepEqual(r.edges,[{from:'account-1',to:'account-2'}]);assert.equal(r.releaseEligible,false);});
test('requires consent and rejects extra identifying fields',()=>{assert.throws(()=>prepareCollection({...fixture(),consent:false}));const f=fixture();f.accounts[0].email='example@example.com';assert.throws(()=>prepareCollection(f));});
test('rejects invalid and duplicate links',()=>{for(const edges of [[{from:0,to:0}],[{from:0,to:2}],[{from:0,to:1},{from:0,to:1}]])assert.throws(()=>prepareCollection({...fixture(),edges}));});
