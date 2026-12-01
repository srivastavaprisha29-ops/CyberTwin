const labels=['urgent','routine','uncertain'];
export function reviewLabels(rows){
 if(!Array.isArray(rows)||!rows.length)throw new RangeError('Empty reviews');
 const ids=new Set(),matrix=labels.map(()=>[0,0,0]),resolved=[];
 for(const r of rows){
 const {id,first,second,adjudication}=r;
 if(typeof id!=='string'||!id.trim()||ids.has(id)||!first||!second||![first,second].every(x=>typeof x.reviewer==='string'&&x.reviewer.trim()&&labels.includes(x.label))||first.reviewer===second.reviewer)throw new RangeError('Invalid independent review');
 ids.add(id);matrix[labels.indexOf(first.label)][labels.indexOf(second.label)]++;
 let label=first.label===second.label?first.label:'uncertain';
 if(adjudication!==undefined){
 if(first.label===second.label||!adjudication||typeof adjudication.reviewer!=='string'||!adjudication.reviewer.trim()||[first.reviewer,second.reviewer].includes(adjudication.reviewer)||!labels.includes(adjudication.label)||typeof adjudication.reason!=='string'||!adjudication.reason.trim())throw new RangeError('Invalid adjudication');
 label=adjudication.label;
 }
 resolved.push({id,label,outcome:label==='uncertain'?null:Number(label==='urgent')});
 }
 const n=rows.length,observed=matrix.reduce((s,r,i)=>s+r[i],0)/n;
 const expected=matrix.reduce((s,r,i)=>s+r.reduce((a,b)=>a+b,0)*matrix.reduce((a,b)=>a+b[i],0),0)/(n*n);
 const excluded=resolved.filter(r=>r.outcome===null).length;
 return {labels:[...labels],matrix,count:n,observedAgreement:observed,expectedAgreement:expected,kappa:expected===1?null:(observed-expected)/(1-expected),excluded,coverage:(n-excluded)/n,resolved,limitations:['Distinct reviewer IDs do not prove independence or blinding.']};
}
