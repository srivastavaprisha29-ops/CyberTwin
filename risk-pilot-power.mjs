// Pilot clusters contain paired Brier loss differences, not raw participant records.
// Center the empirical cluster distribution at an assumed alternative, preserving sizes.
export function simulatePilotPower(clusters,{sizes=[30,50,100],effect=-.02,margin=.005,simulations=500,bootstrap=4000,seed=42}={}){
 if(!Array.isArray(clusters)||clusters.length<10||!Array.isArray(sizes)||!sizes.length||sizes.length>20||sizes.some(n=>!Number.isInteger(n)||n<30||n>1000)||new Set(sizes).size!==sizes.length||!Number.isFinite(effect)||effect>=-margin||effect< -1||!Number.isFinite(margin)||margin<=0||margin>=1||!Number.isInteger(simulations)||simulations<100||simulations>10000||!Number.isInteger(bootstrap)||bootstrap<100||bootstrap>10000||!Number.isInteger(seed)||seed<0||seed>4294967295)throw new RangeError('Invalid pilot configuration');
 if(sizes.reduce((s,n)=>s+n,0)*simulations*bootstrap>2e9)throw new RangeError('Simulation budget exceeded');
 const ids=new Set();
 for(const g of clusters){if(typeof g.id!=='string'||!g.id||ids.has(g.id)||!Number.isSafeInteger(g.count)||g.count<1||!Number.isFinite(g.sum)||Math.abs(g.sum)>g.count)throw new RangeError('Invalid pilot cluster');ids.add(g.id);}
 const ordered=[...clusters].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 const mean=ordered.reduce((s,g)=>s+g.sum,0)/ordered.reduce((s,g)=>s+g.count,0);
 const pool=ordered.map(g=>({count:g.count,sum:g.sum+(effect-mean)*g.count}));
 if(pool.some(g=>Math.abs(g.sum)>g.count))throw new RangeError('Assumed effect exceeds feasible cluster loss bounds');
 let state=seed>>>0;const rand=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};
 const sample=(p,n)=>Array.from({length:n},()=>p[Math.floor(rand()*p.length)]);
 const average=p=>{let s=0,n=0;for(const g of p){s+=g.sum;n+=g.count;}return s/n;};
 const results=[...sizes].sort((a,b)=>a-b).map(n=>{let successes=0;for(let j=0;j<simulations;j++){const draw=sample(pool,n),values=[];for(let k=0;k<bootstrap;k++)values.push(average(sample(draw,n)));values.sort((a,b)=>a-b);const pos=.975*(values.length-1),lo=Math.floor(pos),upper=values[lo]+(values[Math.ceil(pos)]-values[lo])*(pos-lo);if(upper< -margin&&average(draw)< -margin)successes++;}
 const power=successes/simulations,z=1.96,den=1+z*z/simulations,center=(power+z*z/(2*simulations))/den,half=z*Math.sqrt(power*(1-power)/simulations+z*z/(4*simulations**2))/den;
 return {testGroups:n,power,monteCarloLower:Math.max(0,center-half),monteCarloUpper:Math.min(1,center+half)};});
 return {pilotGroups:pool.length,pilotMean:mean,effect,margin,simulations,bootstrap,seed,results,provisionalTestGroups:results.find(r=>r.monteCarloLower>=.8)?.testGroups??null,releaseEligible:false,limitations:['Conditional on pilot cluster distribution and additive effect shift; does not simulate model refitting or recruitment bias.','Test group target only; total recruitment must account for splits and exclusions.','Monte Carlo intervals quantify simulation error, not pilot sampling uncertainty.']};
}
