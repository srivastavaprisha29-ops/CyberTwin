import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {evaluateVerifiedEvidence} from './risk-evidence.mjs';
export function buildReport(input){
 const {rows,predictions,options={}}=input;
 const result=evaluateVerifiedEvidence(rows,predictions,options);
 const report={schemaVersion:1,...result};
 return {...report,reportFingerprint:createHash('sha256').update(JSON.stringify(report)).digest('hex')};
}
export function runBenchmark(args){
 if(args.length!==2)throw new Error('Usage: node risk-benchmark-cli.mjs input.json report.json');
 const input=JSON.parse(readFileSync(args[0],'utf8'));
 const report=buildReport(input);
 writeFileSync(args[1],JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 return report;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{const report=runBenchmark(process.argv.slice(2));console.log(report.reportFingerprint);}
 catch(error){console.error(error.message);process.exitCode=1;}
}
