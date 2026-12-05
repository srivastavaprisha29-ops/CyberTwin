export function parseMediaReport(text){
 if(typeof text!=='string'||text.length>65536)throw new Error('Report too large');
 const r=JSON.parse(text),hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
 if(!r||r.schemaVersion!==1||r.scope!=='experimental-local-inference'||r.verdict!=='inconclusive'||!hash(r.mediaSha256)||!hash(r.modelSha256)||!Number.isFinite(r.modelScore)||r.modelScore<0||r.modelScore>1)throw new Error('Unsupported report');
 return {mediaSha256:r.mediaSha256,modelSha256:r.modelSha256,modelScore:r.modelScore,verdict:'inconclusive',notice:'Imported, unverified report. The score is not an authenticity verdict or calibrated probability.'};
}
