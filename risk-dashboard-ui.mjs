
import {assessRecoveryGraph} from './recovery-graph.mjs';
const get=id=>document.getElementById(id);
function assess(){
 const results=get('results');results.replaceChildren();
 try{
 const rawAccounts=get('accounts').value,rawEdges=get('edges').value;
 if(rawAccounts.length>65536||rawEdges.length>262144)throw new Error('JSON text exceeds size limit.');
 const accounts=JSON.parse(rawAccounts),edges=JSON.parse(rawEdges);
 if(Array.isArray(accounts)&&accounts.some(a=>typeof a?.id!=='string'||a.id.length>60))throw new Error('Use account aliases of at most 60 characters.');
 if(!Array.isArray(accounts)||!Array.isArray(edges)||accounts.length>200||edges.length>2000)throw new Error('Use at most 200 accounts and 2000 links.');
 const rows=assessRecoveryGraph(accounts,edges);
 for(const r of rows){
 const card=document.createElement('article'),title=document.createElement('h2'),details=document.createElement('p'),actions=document.createElement('ul');
 title.textContent=r.id+' — '+r.urgency.toUpperCase();
 details.textContent=r.essentialDependents+' essential dependents; '+r.reachableAccounts+' reachable accounts'+(r.inRecoveryCycle?'; recovery cycle detected':'')+'. Essential accounts: '+(r.essentialAccountIds.join(', ')||'none');
 for(const a of r.actions){const li=document.createElement('li');li.textContent=a.action.replaceAll('-',' ')+' ('+a.priority+')';actions.append(li);}
 if(!r.actions.length){const li=document.createElement('li');li.textContent='No modeled remediation action';actions.append(li);}
 card.append(title,details,actions);results.append(card);
 }
 get('status').textContent='Assessed '+rows.length+' accounts locally.';
 }catch(e){get('status').textContent='Invalid input: '+e.message;}
}
get('run').addEventListener('click',assess);assess();
