export function splitRiskGroups(rows,{ratios=[.6,.2,.2]}={}){
 if(!Array.isArray(rows)||!rows.length||!Array.isArray(ratios)||ratios.length!==3||ratios.some(x=>!Number.isFinite(x)||x<=0)||Math.abs(ratios.reduce((a,b)=>a+b,0)-1)>1e-9)throw new RangeError('Invalid split configuration');
 const parent=new Map(),ids=new Set(),owners=new Map();
 const root=x=>{while(parent.get(x)!==x){parent.set(x,parent.get(parent.get(x)));x=parent.get(x);}return x;};
 for(const r of rows){
 if(![r.id,r.subjectGroup,r.sourceId].every(x=>typeof x==='string'&&x.trim()===x&&x.length)||ids.has(r.id)||![0,1].includes(r.label))throw new RangeError('Invalid observation');
 ids.add(r.id);parent.set(r.id,r.id);
 for(const key of ['subjectGroup','sourceId']){
 const k=JSON.stringify([key,r[key]]);
 if(owners.has(k))parent.set(root(r.id),root(owners.get(k)));else owners.set(k,r.id);
 }
 }
 const components=new Map();
 for(const r of rows){const k=root(r.id);if(!components.has(k))components.set(k,[]);components.get(k).push(r);}
 if(components.size<3)throw new RangeError('Insufficient independent components');
 const groups=[...components.values()].map(g=>g.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)).sort((a,b)=>b.length-a.length||(a[0].id<b[0].id?-1:1));
 const totals=[rows.filter(r=>r.label===0).length,rows.filter(r=>r.label===1).length];
 const names=['train','calibration','test'],counts=names.map(()=>[0,0]),assigned=[];
 for(let i=0;i<groups.length;i++){
 const g=groups[i],n=[g.filter(r=>r.label===0).length,g.filter(r=>r.label===1).length];
 const empty=counts.map((c,j)=>c[0]+c[1]===0?j:-1).filter(j=>j>=0);
 const choices=groups.length-i===empty.length?empty:[0,1,2];
 const cost=j=>n.reduce((s,v,k)=>{const target=totals[k]*ratios[j];return s+((counts[j][k]+v-target)**2-(counts[j][k]-target)**2)/Math.max(1,target);},0);
 const j=choices.sort((a,b)=>cost(a)-cost(b)||a-b)[0];
 counts[j]=counts[j].map((v,k)=>v+n[k]);for(const r of g)assigned.push({...r,split:names[j]});
 }
 return {rows:assigned.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0),counts:Object.fromEntries(names.map((s,i)=>[s,{routine:counts[i][0],urgent:counts[i][1]}])),components:groups.length,allSplitsHaveBothClasses:counts.every(c=>c.every(n=>n>0)),limitations:['Greedy stratification does not guarantee optimal balance.','Recovery graph membership must be encoded in subjectGroup or sourceId before splitting.']};
}
