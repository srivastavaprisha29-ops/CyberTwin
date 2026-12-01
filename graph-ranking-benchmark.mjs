import {assessRecoveryGraph} from './recovery-graph.mjs';
import {assessAccount} from './context-risk.mjs';
export function rankingMetrics(ids, relevance, k=3){
 if(!Number.isSafeInteger(k)||k<1||new Set(ids).size!==ids.length||ids.some(id=>!Object.hasOwn(relevance,id))||Object.values(relevance).some(v=>!Number.isInteger(v)||v<0||v>3)) throw new RangeError('Invalid ranking');
 const gains=ids.slice(0,k).map(id=>relevance[id]);
 const dcg=xs=>xs.reduce((s,v,i)=>s+(2**v-1)/Math.log2(i+2),0);
 const ideal=dcg(Object.values(relevance).sort((a,b)=>b-a).slice(0,k));
 return {precisionAtK:gains.filter(v=>v>0).length/k,ndcgAtK:ideal?dcg(gains)/ideal:null};
}
export function compareRankings(accounts,edges,relevance,k=3){
 const graph=assessRecoveryGraph(accounts,edges);
 const rank={urgent:0,review:1,routine:2};
 const direct=accounts.map(a=>{
 const targets=new Set(edges.filter(e=>e.from===a.id).map(e=>e.to));
 const dependents=accounts.filter(x=>targets.has(x.id)&&x.criticality==='essential').length;
 return {id:a.id,...assessAccount({...a,dependents}),reachableAccounts:targets.size};
 }).sort((a,b)=>rank[a.urgency]-rank[b.urgency]||b.essentialDependents-a.essentialDependents||b.reachableAccounts-a.reachableAccounts||(a.id<b.id?-1:a.id>b.id?1:0));
 const evaluate=rows=>({ids:rows.map(r=>r.id),...rankingMetrics(rows.map(r=>r.id),relevance,k)});
 return {direct:evaluate(direct),transitive:evaluate(graph)};
}
