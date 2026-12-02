import test from 'node:test';import assert from 'node:assert/strict';
import {prepareCollection} from './risk-collection.mjs';
import {makeReviewPacket,reviewerExport} from './risk-review-packets.mjs';
import {benchmarkReviewedCases} from './risk-acquisition-benchmark.mjs';
function fixture(i){const caseId='c'+i,collection=prepareCollection({consent:true,adult:true,authorized:true,accounts:[{criticality:'essential',mfa:'none',password:'unique'},{criticality:'ordinary',mfa:'passkey',password:'unique'}],edges:[{from:0,to:1}]});const p=makeReviewPacket(collection,caseId),d=p.accounts.map((a,j)=>({id:a.id,label:j?'routine':'urgent'}));return {caseId,collection,subjectGroup:'g'+i,sourceId:'s'+i,kind:'synthetic',license:'fixture',first:reviewerExport(p,'r1',d),second:reviewerExport(p,'r2',d)};}
test('complete synthetic acquisition pipeline',()=>{const r=benchmarkReviewedCases(Array.from({length:30},(_,i)=>fixture(i)));assert.equal(r.audit.total,60);assert.equal(r.audit.syntheticCount,60);assert.equal(r.releaseEligible,false);assert.ok(r.benchmark.calibration.directLogistic);assert.ok(r.benchmark.robustness.transitiveLogistic);assert.equal(r.benchmark.audit.fingerprint,r.audit.fingerprint);});
test('insufficient independent cases rejected',()=>assert.throws(()=>benchmarkReviewedCases([fixture(0),fixture(1)])));
