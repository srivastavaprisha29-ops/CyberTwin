
import {assessRecoveryGraph} from './recovery-graph.mjs';
const $=id=>document.getElementById(id), accounts=new Map(),edges=[];
const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};
const button=(text,fn)=>{const n=el('button',text);n.type='button';n.onclick=fn;return n;};
function render(){
 const rows=assessRecoveryGraph([...accounts.values()],edges);
 for(const id of ['from','to']){const s=$(id),old=s.value;s.replaceChildren();for(const a of accounts.values()){const o=el('option',a.id);o.value=a.id;s.append(o);}if(accounts.has(old))s.value=old;}
 $('links').replaceChildren(el('h2','Connections'));edges.forEach((e,i)=>{const p=el('p',e.from+' → '+e.to+' ');p.append(button('Remove',()=>{edges.splice(i,1);render();}));$('links').append(p);});
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),nodes=[...accounts.keys()],h=Math.max(100,nodes.length*65);svg.setAttribute('viewBox','0 0 640 '+h);svg.setAttribute('role','img');svg.setAttribute('aria-label','Recovery connections; full text list follows');
 const shape=(tag,attrs,text)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(text)n.textContent=text;svg.append(n);};
 const pos=id=>35+nodes.indexOf(id)*65;
 edges.forEach((e,i)=>{const x=310+(i%12)*22;shape('path',{d:'M280 '+pos(e.from)+' H'+x+' V'+pos(e.to)+' H280',stroke:'#a78bfa',fill:'none'});shape('path',{d:'M288 '+(pos(e.to)-4)+' L280 '+pos(e.to)+' L288 '+(pos(e.to)+4),stroke:'#a78bfa',fill:'none'});});
 nodes.forEach(id=>{shape('rect',{x:10,y:pos(id)-20,width:270,height:40,rx:6,fill:'#333b48'});shape('text',{x:20,y:pos(id)+5,fill:'#fff','font-size':12},id.slice(0,32));});
 $('graph').replaceChildren(el('h2','Recovery graph'),svg);
 $('results').replaceChildren(el('h2','Prioritized recommendations'));for(const r of rows){const card=el('article','');card.append(el('h3',r.id+' — '+r.urgency),el('p',r.essentialDependents+' essential dependents; '+r.reachableAccounts+' reachable'+(r.inRecoveryCycle?'; cycle detected':'')));for(const a of r.actions)card.append(el('p',a.action+' ('+a.priority+')'));card.append(button('Edit',()=>{const f=$('account');for(const [k,v] of Object.entries(accounts.get(r.id)))f.elements[k==='id'?'alias':k].value=v;}),button('Delete',()=>{accounts.delete(r.id);for(let i=edges.length-1;i>=0;i--)if(edges[i].from===r.id||edges[i].to===r.id)edges.splice(i,1);render();}));$('results').append(card);}
 $('status').textContent=accounts.size+' accounts; '+edges.length+' connections.';
}
$('account').onsubmit=e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target)),id=d.alias.trim();if(!id||(!accounts.has(id)&&accounts.size>=50)){$('status').textContent='Use a nonempty alias and at most 50 accounts.';return;}accounts.set(id,{id,criticality:d.criticality,mfa:d.mfa,password:d.password});render();};
$('link').onsubmit=e=>{e.preventDefault();const from=$('from').value,to=$('to').value;if(!accounts.has(from)||!accounts.has(to)||from===to||edges.some(e=>e.from===from&&e.to===to)||edges.length>=200){$('status').textContent='Choose distinct accounts and a new connection (maximum 200).';return;}edges.push({from,to});render();};render();
