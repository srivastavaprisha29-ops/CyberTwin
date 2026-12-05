export function inspectURL(input){
 if(typeof input!=='string'||input.length>4096)throw new Error('Invalid URL length');
 const raw=input.trim(),findings=[];
 const add=(code,detail)=>findings.push({code,detail});
 if(/[\u0000-\u0020\u007f]/.test(raw))add('whitespace','URL contains whitespace or control characters.');
 if(raw.includes('\\'))add('backslash','Backslashes can change how a browser interprets a URL.');
 let url;try{url=new URL(raw);}catch{return {status:'invalid',findings:[...findings,{code:'parse',detail:'Not a valid absolute URL.'}]};}
 if(!['http:','https:'].includes(url.protocol))return {status:'unsupported',findings:[...findings,{code:'scheme',detail:'Only HTTP and HTTPS links are inspected.'}]};
 const host=url.hostname;
 if(url.protocol==='http:')add('http','Connection is not HTTPS.');
 if(url.username||url.password)add('userinfo','Embedded user information may obscure the actual destination.');
 if(host.split('.').some(x=>x.startsWith('xn--')))add('idn','Internationalized domain: inspect spelling carefully; legitimate domains also use this encoding.');
 if(/^\d+\.\d+\.\d+\.\d+$/.test(host)||host.startsWith('['))add('ip','Destination uses an IP address instead of a domain.');
 if(host.split('.').length>5)add('subdomains','Many domain labels may obscure the destination.');
 if(url.port)add('port','Non-default network port.');
 return {status:findings.length?'indicators-found':'no-indicators-found',hostname:host,findings,limitation:'Heuristic inspection only. No reputation, ownership or destination verification; absence of indicators does not establish safety.'};
}
export function inspectMessage(input){
 if(typeof input!=='string'||input.length>20000)throw new Error('Message exceeds limit');
 const findings=[];
 for(const [code,pattern,detail] of [
 ['urgency',/\b(urgent|immediately|act now|within 24 hours)\b/i,'Pressure to act quickly.'],
 ['credentials',/\b(password|one.time code|otp|verification code|seed phrase)\b/i,'References sensitive authentication information.'],
 ['payment',/\b(gift cards?|wire transfer|cryptocurrency|bitcoin)\b/i,'References payment methods that warrant independent verification.']
 ])if(pattern.test(input))findings.push({code,detail});
 const matches=[...input.matchAll(/https?:\/\/[^\s<>"']+/gi)];
 const links=matches.slice(0,20).map(m=>{try{return inspectURL(m[0]);}catch{return {status:'invalid',findings:[]};}});
 return {findings,links,truncated:matches.length>20,limitation:'Text patterns are not proof of phishing. Verify requests using a known independent channel.'};
}
