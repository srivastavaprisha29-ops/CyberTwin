import test from 'node:test';
import assert from 'node:assert/strict';
import {rankingMetrics,compareRankings} from './graph-ranking-benchmark.mjs';
test('ideal ranking',()=>assert.deepEqual(rankingMetrics(['a','b'],{a:3,b:0},2),{precisionAtK:.5,ndcgAtK:1}));
test('reversed ranking loses discounted gain',()=>assert.ok(rankingMetrics(['b','a'],{a:3,b:0},2).ndcgAtK<1));
test('no relevant items and invalid duplicate ranking',()=>{assert.equal(rankingMetrics(['a'],{a:0},1).ndcgAtK,null);assert.throws(()=>rankingMetrics(['a','a'],{a:1}),RangeError);});
test('synthetic chain prioritizes upstream recovery account',()=>{const a=(id,criticality='ordinary')=>({id,criticality,mfa:'none',password:'unique'});const r=compareRankings([a('root'),a('middle'),a('bank','essential')],[{from:'root',to:'middle'},{from:'middle',to:'bank'}],{root:3,middle:2,bank:1},1);assert.equal(r.direct.ids[0],'middle');assert.equal(r.transitive.ids[0],'root');assert.ok(r.transitive.ndcgAtK>r.direct.ndcgAtK);});
