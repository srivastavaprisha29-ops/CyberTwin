const featureGroups={criticality:[1],mfa:[2,3,4,5],password:[6,7],dependents:[8]};
const features=r=>{
 if(!['essential','ordinary'].includes(r.criticality)||!['none','sms','totp','passkey','unknown'].includes(r.mfa)||!['unique','reused','unknown'].includes(r.password)||!Number.isSafeInteger(r.dependents)||r.dependents<0)throw new RangeError('Invalid features');
 return [1,Number(r.criticality==='essential'),...['none','sms','totp','unknown'].map(x=>Number(r.mfa===x)),...['reused','unknown'].map(x=>Number(r.password===x)),Math.log1p(r.dependents)];
};
const sigmoid=x=>1/(1+Math.exp(-x));
export function fitRiskBaselines(rows,{iterations=3000,lambda=.01,omit=[]}={}){
 if(!Array.isArray(rows)||!rows.length||!Number.isInteger(iterations)||iterations<1||iterations>10000||!Number.isFinite(lambda)||lambda<=0)throw new RangeError('Invalid fit configuration');
 if(!Array.isArray(omit)||omit.some(k=>!Object.hasOwn(featureGroups,k))||new Set(omit).size!==omit.length)throw new RangeError('Invalid omitted features');
 const excluded=new Set(omit.flatMap(k=>featureGroups[k]));
 const encode=r=>features(r).map((v,j)=>excluded.has(j)?0:v);
 const ids=new Set();
 const data=rows.map(r=>{if(r.split!=='train'||typeof r.id!=='string'||!r.id||ids.has(r.id)||![0,1].includes(r.label))throw new RangeError('Invalid training row');ids.add(r.id);return {x:encode(r),y:r.label};});
 const prevalence=data.reduce((s,r)=>s+r.y,0)/data.length;
 if(prevalence===0||prevalence===1)throw new RangeError('Both training classes required');
 const w=Array(data[0].x.length).fill(0);
 const rate=1/(.25*data.reduce((m,r)=>Math.max(m,r.x.reduce((s,x)=>s+x*x,0)),0)+lambda);
 const gradient=()=>{
 const g=w.map((v,j)=>j?lambda*v:0);
 for(const {x,y} of data){const e=sigmoid(x.reduce((s,v,j)=>s+v*w[j],0))-y;for(let j=0;j<w.length;j++)g[j]+=e*x[j]/data.length;}
 return g;
 };
 for(let i=0;i<iterations;i++){const g=gradient();for(let j=0;j<w.length;j++)w[j]-=rate*g[j];}
 const gradientNorm=Math.hypot(...gradient());
 const objective=data.reduce((s,{x,y})=>{const z=x.reduce((a,v,j)=>a+v*w[j],0);return s+Math.max(z,0)-y*z+Math.log1p(Math.exp(-Math.abs(z)));},0)/data.length+lambda*w.slice(1).reduce((s,v)=>s+v*v,0)/2;
 return {diagnostics:{gradientNorm,objective,converged:gradientNorm<=1e-5,tolerance:1e-5},prevalence,coefficients:[...w],predictPrevalence:()=>prevalence,predictLogistic:r=>sigmoid(encode(r).reduce((s,v,j)=>s+v*w[j],0)),configuration:{iterations,lambda,omit:[...omit]},limitations:['Training labels must be independently reviewed; fixed regularization is not empirically optimized.']};
}
