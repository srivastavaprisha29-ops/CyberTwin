import test from 'node:test';
import assert from 'node:assert/strict';
import {splitRiskGroups} from './risk-group-split.mjs';
const rows=Array.from({length:12},(_,i)=>({id:String(i),subjectGroup:'g'+i,sourceId:'s'+i,label:i%2}));
test('deterministic split with all observations retained',()=>{const a=splitRiskGroups(rows);assert.deepEqual(a,splitRiskGroups([...rows].reverse()));assert.equal(a.rows.length,12);assert.equal(a.allSplitsHaveBothClasses,true);});
test('transitive subject and source links stay together',()=>{const x=rows.map(r=>({...r}));x[1].subjectGroup=x[0].subjectGroup;x[2].sourceId=x[1].sourceId;const a=splitRiskGroups(x);assert.equal(new Set(a.rows.filter(r=>['0','1','2'].includes(r.id)).map(r=>r.split)).size,1);});
test('reject insufficient independent groups and duplicate IDs',()=>{assert.throws(()=>splitRiskGroups(rows.map(r=>({...r,subjectGroup:'one'}))));assert.throws(()=>splitRiskGroups([...rows,rows[0]]));});
test('report missing class instead of inventing labels',()=>assert.equal(splitRiskGroups(rows.map(r=>({...r,label:0}))).allSplitsHaveBothClasses,false));
