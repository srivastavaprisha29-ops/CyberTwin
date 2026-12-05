import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectURL,inspectMessage} from './phishing-inspection.mjs';
test('reports actual destination behind userinfo',()=>{const x=inspectURL('https://trusted.example@other.example/');assert.equal(x.hostname,'other.example');assert.ok(x.findings.some(f=>f.code==='userinfo'));});
test('flags internationalized names without declaring maliciousness',()=>assert.ok(inspectURL('https://éxample.test').findings.some(f=>f.code==='idn')));
test('rejects non-web schemes and malformed URLs',()=>{assert.equal(inspectURL('javascript:alert(1)').status,'unsupported');assert.equal(inspectURL('not a URL').status,'invalid');});
test('ordinary HTTPS is not certified safe',()=>{const x=inspectURL('https://example.test');assert.equal(x.status,'no-indicators-found');assert.match(x.limitation,/does not establish safety/);});
test('message analysis bounds links and detects urgency',()=>{const x=inspectMessage('Act now '+ 'https://example.test '.repeat(21));assert.equal(x.links.length,20);assert.equal(x.truncated,true);assert.ok(x.findings.some(f=>f.code==='urgency'));assert.throws(()=>inspectMessage('a'.repeat(20001)));});
