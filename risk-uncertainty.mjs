// Negative delta means candidate improves Brier loss. Resample independent groups, not individual correlated rows.
export function pairedBrierInterval(rows,{iterations=2000,seed=42,confidence=.95}={}){
 if(!Array.isArray(rows)||!Number.isInteger(iterations)||iterations<100||iterations>100000||!Number.isInteger(seed)||seed<0||seed>4294967295||!(confidence>0&&confidence<1))throw new RangeError('Invalid bootstrap configuration');
 const groups=new Map(),ids=new Set();
 for(const r of rows){
 if(typeof r.id!=='string'||!r.id||ids.has(r.id)||typeof r.group!=='string'||!r.group||![0,1].includes(r.outcome)||![r.baseline,r.candidate].every(p=>Number.isFinite(p)&&p>=0&&p<=1))throw new RangeError('Invalid paired row');
 ids.add(r.id);
 const g=groups.get(r.group)??{sum:0,n:0};
 g.sum+=(r.candidate-r.outcome)**2-(r.baseline-r.outcome)**2;g.n++;groups.set(r.group,g);
 }
 const gs=[...groups.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([,g])=>g);
 if(gs.length<2)throw new RangeError('At least two independent groups required');
 let state=seed>>>0;
 const random=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};
 const samples=[];
 for(let i=0;i<iterations;i++){let sum=0,n=0;for(let j=0;j<gs.length;j++){const g=gs[Math.floor(random()*gs.length)];sum+=g.sum;n+=g.n;}samples.push(sum/n);}
 samples.sort((a,b)=>a-b);
 const q=p=>{const i=p*(samples.length-1),lo=Math.floor(i);return samples[lo]+(samples[Math.ceil(i)]-samples[lo])*(i-lo);};
 return {delta:gs.reduce((s,g)=>s+g.sum,0)/rows.length,lower:q((1-confidence)/2),upper:q((1+confidence)/2),confidence,iterations,seed,groups:gs.length,count:rows.length,method:'paired cluster percentile bootstrap'};
}
