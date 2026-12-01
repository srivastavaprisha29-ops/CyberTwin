import { assessAccount } from './context-risk.mjs';

// Directed edge: recovery account -> account relying on it.
// Reachability represents potential dependency impact, not compromise probability.
export function assessRecoveryGraph(accounts, edges) {
 if(!Array.isArray(accounts)||!Array.isArray(edges)) throw new TypeError('Expected arrays');
 const nodes=new Map(), adjacency=new Map();
 for(const a of accounts){
  if(typeof a.id!=='string'||!a.id.trim()||nodes.has(a.id)) throw new RangeError('Invalid or duplicate account ID');
  assessAccount({...a,dependents:0});
  nodes.set(a.id,a); adjacency.set(a.id,new Set());
 }
 for(const {from,to} of edges){
  if(!nodes.has(from)||!nodes.has(to)||from===to) throw new RangeError('Invalid recovery edge');
  adjacency.get(from).add(to);
 }
 const results=[];
 for(const [id,a] of nodes){
  const seen=new Set([id]), queue=[id], essential=[];
  let cycle=false;
  for(let i=0;i<queue.length;i++){
   for(const next of adjacency.get(queue[i])){
    if(next===id) cycle=true;
    if(seen.has(next)) continue;
    seen.add(next);queue.push(next);
    if(nodes.get(next).criticality==='essential') essential.push(next);
   }
  }
  const assessment=assessAccount({...a,dependents:essential.length});
  results.push({id,...assessment,reachableAccounts:seen.size-1,essentialAccountIds:essential.sort(),inRecoveryCycle:cycle});
 }
 const rank={urgent:0,review:1,routine:2};
 return results.sort((a,b)=>rank[a.urgency]-rank[b.urgency]||b.essentialDependents-a.essentialDependents||b.reachableAccounts-a.reachableAccounts||(a.id<b.id?-1:a.id>b.id?1:0));
}
