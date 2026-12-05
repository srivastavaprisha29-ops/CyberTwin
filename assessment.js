import {STORAGE_KEY,decodeWorkspace,encodeWorkspace} from './twin-workspace.mjs';
import {combinedPriorities} from './twin-priorities.mjs';
import {inspectURL,inspectMessage} from './phishing-inspection.mjs';
import {assessExposure} from './twin-exposure.mjs';
import {simulateLoss,simulateProtection} from './twin-simulation.mjs';
import {encodeProfile,decodeProfile} from './twin-profile.mjs';
import { buildActionPlan, describeAction, formatActionPlan } from './assessment-model.mjs?v=4';

const section = document.querySelector('#my-cybertwin');
const form = section.querySelector('form');
const rows = section.querySelector('#assessment-accounts');
const links = section.querySelector('#assessment-links');
const plan = section.querySelector('#assessment-plan');
const status = section.querySelector('#assessment-status');
const exportButton = section.querySelector('#assessment-export');
const template = section.querySelector('template');
const accounts = [];
let evidence=[], inspection=null, restoreGeneration=0;
const remember=section.querySelector('#workspace-remember'),storageStatus=section.querySelector('#workspace-status');
let lastStored=null;
function persist(){if(!remember.checked)return;try{if(localStorage.getItem(STORAGE_KEY)!==lastStored){remember.checked=false;storageStatus.textContent='Workspace changed in another tab. Saving stopped; reload before editing stored data.';return;}const next=encodeWorkspace(accounts,evidence,today());localStorage.setItem(STORAGE_KEY,next);lastStored=next;storageStatus.textContent='Saved on this browser (unencrypted).';}catch{storageStatus.textContent='Saving failed; previous stored data may remain.';}}
function forget(){try{localStorage.removeItem(STORAGE_KEY);lastStored=null;storageStatus.textContent='Browser workspace storage removed.';return true;}catch{storageStatus.textContent='Could not remove browser storage. Clear site data in browser settings.';return false;}}
function allocateEvidenceId(){let n=1;while(evidence.some(e=>e.id==='e'+n))n++;return 'e'+n;}
const today=()=>new Date().toISOString().slice(0,10);
function renderPriorities(){renderList(section.querySelector('#twin-priorities'),combinedPriorities({schemaVersion:1,accounts},evidence,today(),inspection).map(x=>x.priority+' — '+x.source+': '+x.detail),'No current recommendations.');}
function renderEvidence(){
 const select=section.querySelector('#exposure-account'),old=select.value;
 select.replaceChildren(...accounts.map(a=>new Option(a.label,a.id)));if(accounts.some(a=>a.id===old))select.value=old;
 evidence=evidence.filter(e=>accounts.some(a=>a.id===e.accountId));
 section.querySelector('#exposure-add').disabled=!accounts.length||evidence.length>=100;
 const labels=new Map(accounts.map(a=>[a.id,a.label]));
 renderList(section.querySelector('#exposure-results'),assessExposure({schemaVersion:1,accounts},evidence,today()).map(e=>labels.get(e.accountId)+' — '+e.priority+'; '+e.kind+'; '+e.ageDays+' days old. '+e.recommendation+' '+e.limitation),'No findings recorded.');
 const edit=section.querySelector('#exposure-edit'),previous=edit.value;
 edit.replaceChildren(...evidence.map(e=>new Option(labels.get(e.accountId)+' — '+e.kind+' — '+e.observedOn,e.id)));if(evidence.some(e=>e.id===previous))edit.value=previous;
 for(const id of ['exposure-update','exposure-remove'])section.querySelector('#'+id).disabled=!evidence.length;
 renderPriorities();persist();
}
function allocateId(){let id=1;while(accounts.some(a=>a.id===String(id)))id++;return String(id);}
let actions = [];

function renderList(list, entries, emptyMessage) {
  list.replaceChildren(...(entries.length ? entries : [emptyMessage]).map(entry => {
    const item = document.createElement('li');
    item.textContent = entry;
    return item;
  }));
}

function renderPlan() {
  const labels = new Map(accounts.map(account => [account.id, account.label]));
  const connections = accounts.filter(account => labels.has(account.recovery)).map(account =>
    account.label + ' uses ' + labels.get(account.recovery) + ' for recovery.'
  );
  const byId = new Map(accounts.map(a=>[a.id,a]));
  for(const a of accounts){
    const seen=new Set([a.id]);let current=a.recovery;
    while(current && byId.has(current)){
      if(seen.has(current)){if(current===a.id)connections.push('Recovery cycle involving '+a.label+'. Review independent recovery options.');break;}
      seen.add(current);current=byId.get(current).recovery;
    }
  }
  renderList(links, connections, 'Choose a recovery account to add a connection.');
  actions = buildActionPlan(accounts);
  renderList(plan, actions.map(describeAction), accounts.length
    ? 'All listed protections are marked enabled.'
    : 'Add an account to see your action plan.');
  const selector=section.querySelector('#simulation-account'),previous=selector.value;
  selector.replaceChildren(...accounts.map(a=>new Option(a.label,a.id)));
  if(accounts.some(a=>a.id===previous))selector.value=previous;
  section.querySelector('#simulation-run').disabled=!accounts.length;
  section.querySelector('#simulation-result').textContent='';
  renderEvidence();
  exportButton.disabled = accounts.length === 0;
  section.querySelector('#profile-export').disabled = accounts.length === 0;
}

function renderAccounts() {
  rows.replaceChildren(...accounts.map(account => {
    const row = template.content.firstElementChild.cloneNode(true);
    row.querySelector('legend').textContent = account.label;
    const recovery = row.querySelector('[name="recovery"]');
    for (const option of accounts) {
      if (option.id !== account.id) recovery.add(new Option(option.label, option.id));
    }
    for (const select of row.querySelectorAll('select')) {
      select.value = account[select.name];
      select.addEventListener('change', () => {
        account[select.name] = select.value;
        renderPlan();
        status.textContent = 'Action plan updated.';
      });
    }
    const remove = row.querySelector('button');
    remove.setAttribute('aria-label', 'Remove ' + account.label);
    remove.addEventListener('click', () => {
      accounts.splice(accounts.indexOf(account), 1);
      for (const other of accounts) {
        if (other.recovery === account.id) other.recovery = '';
      }
      renderAccounts();
      form.elements.label.focus();
      status.textContent = account.label + ' removed.';
    });
    return row;
  }));
  renderPlan();
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const input = form.elements.label;
  const label = input.value.trim();
  if (!label || /[@\x00-\x1f\x7f]/.test(label) || label.length > 50) {
    status.textContent = 'Use a short label such as Primary email.';
  } else if (accounts.some(account => account.label.toLowerCase() === label.toLowerCase())) {
    status.textContent = 'Choose a different label for this account.';
  } else if (accounts.length >= 30) {
    status.textContent = 'This assessment supports up to 30 accounts.';
  } else {
    accounts.push({ id: allocateId(), label, recovery: '', importance: 'unrated', mfa: 'unknown', password: 'unknown' });
    form.reset();
    renderAccounts();
    status.textContent = label + ' added.';
  }
  input.focus();
});

exportButton.addEventListener('click', () => {
  const blob = new Blob([formatActionPlan(accounts, actions)], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'my-cybertwin-action-plan.txt';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

section.querySelector('#profile-export').onclick=()=>{
  const url=URL.createObjectURL(new Blob([encodeProfile(accounts)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='cybertwin-profile.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
section.querySelector('#profile-restore').onclick=async()=>{
  const input=section.querySelector('#profile-import'),file=input.files[0],token=++restoreGeneration;
  try{
    if(!file||file.size>65536)throw new Error('Select a profile under 64 KiB.');
    const profile=decodeProfile(await file.text());
    if(token!==restoreGeneration)return;
    evidence=[];inspection=null;section.querySelector('#twin-inspect-content').value='';section.querySelector('#twin-inspect-result').textContent='';
    accounts.splice(0,accounts.length,...profile.accounts);
    renderAccounts();status.textContent='Twin profile restored.';
  }catch{status.textContent='Profile could not be restored. Existing accounts retained for invalid input.';}
  if(token===restoreGeneration)input.value='';
};
section.querySelector('#simulation-run').onclick=()=>{
  const result=section.querySelector('#simulation-result'),id=section.querySelector('#simulation-account').value,kind=section.querySelector('#simulation-kind').value;
  try{
    const profile={schemaVersion:1,accounts};
    if(kind==='loss'){
      const x=simulateLoss(profile,id),labels=new Map(accounts.map(a=>[a.id,a.label]));
      const names=ids=>ids.map(i=>labels.get(i)).join(', ')||'None';
      result.textContent='Potentially affected dependent accounts: '+names(x.dependentIds)+'. Essential accounts including selected account: '+names(x.essentialIds)+'. Unrated accounts: '+names(x.unratedIds)+'. '+x.assumption;
    }else{
      const x=simulateProtection(profile,id,kind);
      result.textContent='Confirmed gaps: '+x.before.confirmedGaps+' → '+x.after.confirmedGaps+'. Unknown protections: '+x.before.unknowns+' → '+x.after.unknowns+'. Optional upgrades: '+x.before.optionalUpgrades+' → '+x.after.optionalUpgrades+'. '+x.assumption;
    }
  }catch{result.textContent='Unable to simulate this profile.';}
};
for(const id of ['simulation-account','simulation-kind'])section.querySelector('#'+id).onchange=()=>section.querySelector('#simulation-result').textContent='';
section.querySelector('#exposure-date').value=today();
section.querySelector('#exposure-add').onclick=()=>{
 const value=id=>section.querySelector('#exposure-'+id).value;
 const record={id:allocateEvidenceId(),accountId:value('account'),kind:value('kind'),source:value('source'),observedOn:value('date'),state:value('state')};
 try{assessExposure({schemaVersion:1,accounts},[...evidence,record],today());evidence.push(record);renderEvidence();section.querySelector('#exposure-status').textContent='Finding recorded.';}catch{section.querySelector('#exposure-status').textContent='Invalid finding or limit reached.';}
};
section.querySelector('#exposure-clear').onclick=()=>{evidence=[];renderEvidence();section.querySelector('#exposure-status').textContent='Findings cleared.';};
section.querySelector('#twin-inspect-run').onclick=()=>{
 const result=section.querySelector('#twin-inspect-result');
 try{inspection=(section.querySelector('#twin-inspect-kind').value==='url'?inspectURL:inspectMessage)(section.querySelector('#twin-inspect-content').value);result.textContent=JSON.stringify(inspection); }catch{inspection=null;result.textContent='Invalid input.';}renderPriorities();
};
section.querySelector('#twin-inspect-clear').onclick=()=>{inspection=null;section.querySelector('#twin-inspect-content').value='';section.querySelector('#twin-inspect-result').textContent='';renderPriorities();};
section.querySelector('#exposure-update').onclick=()=>{const id=section.querySelector('#exposure-edit').value;const next=evidence.map(e=>e.id===id?{...e,state:section.querySelector('#exposure-state').value}:e);assessExposure({schemaVersion:1,accounts},next,today());evidence=next;renderEvidence();};
section.querySelector('#exposure-remove').onclick=()=>{evidence=evidence.filter(e=>e.id!==section.querySelector('#exposure-edit').value);renderEvidence();};
remember.onchange=()=>{if(remember.checked)persist();else forget();};
window.addEventListener('storage',event=>{if(event.key!==STORAGE_KEY&&event.key!==null)return;if(event.newValue===lastStored&&event.key!==null)return;restoreGeneration++;remember.checked=false;accounts.splice(0);evidence=[];inspection=null;form.reset();section.querySelector('#profile-import').value='';section.querySelector('#twin-inspect-content').value='';section.querySelector('#twin-inspect-result').textContent='';renderAccounts();storageStatus.textContent='Workspace changed in another tab. This tab was cleared; reload to restore current saved data.';});
section.querySelector('#workspace-delete').onclick=()=>{if(!window.confirm('Delete all personal workspace accounts and findings from this tab and browser storage?'))return;restoreGeneration++;remember.checked=false;forget();accounts.splice(0);evidence=[];inspection=null;form.reset();section.querySelector('#profile-import').value='';section.querySelector('#twin-inspect-content').value='';section.querySelector('#twin-inspect-result').textContent='';renderAccounts();status.textContent='Personal workspace cleared from this tab.';};
try{const saved=localStorage.getItem(STORAGE_KEY);if(saved!==null){lastStored=saved;const x=decodeWorkspace(saved,today());accounts.push(...x.profile.accounts);evidence=x.evidence;remember.checked=true;}}catch{storageStatus.textContent='Stored workspace could not be restored. Delete workspace to clear it.';}
renderAccounts();
form.querySelector("button").disabled = false;
