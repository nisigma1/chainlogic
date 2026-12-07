import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { request as httpRequest } from 'node:http';
import { Store } from '../dist/store.js';
import { DemoBackend, DocumentService, envelope, parseEnvelope, validateFile } from '../dist/service.js';
import { createApp } from '../dist/server.js';
import { digestBytes, manifestFromDigest, canonicalManifest, MAX_FILE_BYTES, sha256 } from '../dist/core.js';

const password='test-only-password-00000000000000';
const file=Buffer.from('Dokument demonstrues. Shuma: 100 EUR.\n');
async function fixture(t,http=false){
 const dir=await mkdtemp(join(tmpdir(),'chainlogic-test-'));let store=new Store(dir,'demo');
 const op=store.addUser('op@example.test','Operatori',password), auditor=store.addUser('audit@example.test','Auditori',password), outsider=store.addUser('other@example.test','Pa caktim',password);
 const project=randomUUID();store.db.prepare('INSERT INTO projects VALUES (?,?)').run(project,'Test project');
 for(const [id,role] of [[op,'operator'],[auditor,'auditor']])store.db.prepare('INSERT INTO members VALUES (?,?,?)').run(project,id,role);
 let backend=new DemoBackend(store);let service=new DocumentService(store,backend);let app;let origin;
 if(http){app=createApp(store,backend);origin=await app.listen();}
 const f={dir,store,backend,service,op,auditor,outsider,project,app,origin,
  upload:(overrides={})=>service.submit({userId:op,projectId:project,title:'Raporti test',filename:'report.txt',bytes:file,key:randomUUID(),...overrides}),
  restart(){store.close();store=new Store(dir,'demo');backend=new DemoBackend(store);service=new DocumentService(store,backend);Object.assign(f,{store,backend,service});},
  async login(email='op@example.test'){
   const r=await fetch(origin+'/api/login',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({email,password})});assert.equal(r.status,200);
   const cookie=r.headers.get('set-cookie').split(';')[0];const s=await fetch(origin+'/api/session',{headers:{cookie}}).then(r=>r.json());
   return {cookie,csrf:s.csrf,headers:{cookie,origin,'x-csrf-token':s.csrf}};
  }};
 t.after(async()=>{await app?.close();store.close();await rm(dir,{recursive:true,force:true});});return f;
}
const code=(s)=>e=>e.code===s;

test('the HTTPS trial uses its configured origin and secure session cookies',async t=>{
 const f=await fixture(t);
 const publicOrigin='https://trial.example.test';
 const publicHost=new URL(publicOrigin).host;
 const app=createApp(f.store,f.backend,false,publicOrigin);
 const loopback=await app.listen();
 t.after(()=>app.close());
 const send=(path,method,headers,body)=>new Promise((resolve,reject)=>{
  const req=httpRequest(loopback+path,{method,headers},res=>{
   let text='';res.setEncoding('utf8');res.on('data',chunk=>{text+=chunk;});
   res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:JSON.parse(text)}));
  });
  req.on('error',reject);req.end(body);
 });
 const login=await send('/api/login','POST',{host:publicHost,origin:publicOrigin,'content-type':'application/json'},JSON.stringify({email:'op@example.test',password}));
 assert.equal(login.status,200);
 assert.match(login.headers['set-cookie'][0],/; Secure$/);
 const cookie=login.headers['set-cookie'][0].split(';')[0];
 const session=await send('/api/session','GET',{host:publicHost,cookie});
 assert.equal(session.body.authenticated,true);
 const logout=await send('/api/logout','POST',{host:publicHost,origin:publicOrigin,cookie,'x-csrf-token':session.body.csrf});
 assert.equal(logout.status,200);
 assert.match(logout.headers['set-cookie'][0],/Max-Age=0; Secure$/);
 assert.equal((await send('/api/health','GET',{})).body.error,'host_rejected');
 assert.throws(()=>createApp(f.store,f.backend,false,'http://trial.example.test'),code('invalid_public_origin'));
});

test('service: original verified, mutation mismatch, proof failure unavailable',async t=>{
 const f=await fixture(t);const r=await f.upload();assert.equal(r.status,'confirmed');
 assert.equal((await f.service.verify(f.auditor,r.export,file)).status,'verified');
 assert.equal((await f.service.verify(f.auditor,r.export,Buffer.from('changed'))).status,'mismatch');
 f.backend.available=false;assert.equal((await f.service.verify(f.auditor,r.export,file)).status,'unavailable');
});
test('service: pin v1, add v2, v2 cannot verify with v1 receipt',async t=>{
 const f=await fixture(t),one=await f.upload(), changed=Buffer.from('Revision 2');
 const two=await f.upload({documentId:one.documentId,expectedRevision:1,bytes:changed});
 assert.equal(two.revision,2);assert.equal(two.export.receipt.tarId,one.export.receipt.tarId);
 assert.equal((await f.service.verify(f.auditor,one.export,file)).status,'verified');
 assert.equal((await f.service.verify(f.auditor,one.export,changed)).status,'mismatch');
 assert.equal((await f.service.verify(f.auditor,two.export,changed)).status,'verified');
});
test('service: durable receipts, proofs and idempotency survive restart',async t=>{
 const f=await fixture(t),key=randomUUID(),r=await f.upload({key});f.restart();
 assert.deepEqual(await f.upload({key}),r);
 assert.equal((await f.service.verify(f.auditor,r.export,file)).status,'verified');
 assert.equal(f.store.db.prepare('SELECT COUNT(*) AS n FROM versions').get().n,1);
});
test('application checks an imported receipt against the issued version even when another TAR has the same anchored manifest',async t=>{
 const f=await fixture(t), first=await f.upload();
 const alternative=await f.backend.register(first.export.receipt.manifest);
 assert.notEqual(alternative.tarId,first.export.receipt.tarId);
 const result=await f.service.verify(f.auditor,envelope('demo',alternative),file);
 assert.equal(result.status,'mismatch');assert.equal(result.code,'receipt_changed');
});
test('an abrupt exit releases ownership while preserving an unresolved write and the previous receipt',async t=>{
 const f=await fixture(t), saved=await f.upload();
 f.store.close();
 const script=`
   import {Store} from './dist/store.js';
   const db=new Store(process.argv[1],'demo');
   const old=db.version(process.argv[2],1);
   db.db.prepare("INSERT INTO versions VALUES (?,?,?,?,?,?,NULL,NULL,?,?,?,?)").run(old.document_id,2,old.filename,old.file,old.manifest,'pending',old.user_id,'synthetic-crash-key','synthetic',old.created_at);
   process.exit(81);
 `;
 const child=spawnSync(process.execPath,['--input-type=module','-e',script,f.dir,saved.documentId],{encoding:'utf8'});
 assert.equal(child.status,81,child.stderr);
 f.restart();
 assert.equal(f.store.version(saved.documentId,2).status,'uncertain');
 assert.equal((await f.service.verify(f.auditor,saved.export,file)).status,'verified');
 await assert.rejects(f.upload(),code('reconciliation_required'));
});
test('an existing legacy process marker is preserved',async t=>{
 const f=await fixture(t);f.store.close();
 const marker=join(f.dir,'app.lock'), contents='{"pid":123,"started":"legacy"}';
 await writeFile(marker,contents);
 assert.throws(()=>new Store(f.dir,'demo'),code('data_directory_locked'));
 assert.equal(await readFile(marker,'utf8'),contents);
});
test('service: concurrent same-key request registers once',async t=>{
 const f=await fixture(t), key=randomUUID();const [a,b]=await Promise.all([f.upload({key}),f.upload({key})]);assert.deepEqual(a,b);
 assert.equal(f.store.db.prepare('SELECT COUNT(*) AS n FROM demo_proofs').get().n,1);
});
test('service: same idempotency key with changed bytes rejected',async t=>{
 const f=await fixture(t),key=randomUUID();await f.upload({key});await assert.rejects(f.upload({key,bytes:Buffer.from('other')}),code('idempotency_conflict'));
});
test('service: stale concurrent version update rejected',async t=>{
 const f=await fixture(t),r=await f.upload();const results=await Promise.allSettled([f.upload({documentId:r.documentId,expectedRevision:1}),f.upload({documentId:r.documentId,expectedRevision:1})]);
 assert.deepEqual(results.map(r=>r.status),['fulfilled','rejected']);assert.equal(results[1].reason.code,'revision_conflict');
});
test('service: auditor cannot write; outsider cannot inspect or verify',async t=>{
 const f=await fixture(t),r=await f.upload();await assert.rejects(f.upload({userId:f.auditor}),code('forbidden'));
 await assert.rejects(f.upload({userId:f.outsider}),code('not_found'));
 await assert.rejects(f.service.verify(f.outsider,r.export,file),code('not_found'));
});
test('service: uncertain result blocks further writes across restart',async t=>{
 const f=await fixture(t);f.backend.available=false;const key=randomUUID(),r=await f.upload({key});assert.equal(r.status,'uncertain');f.restart();
 assert.deepEqual(await f.upload({key}),r);await assert.rejects(f.upload(),code('reconciliation_required'));
});
test('service: pending reservation recovered as uncertain, not replayed',async t=>{
 const f=await fixture(t),id=randomUUID(),m=manifestFromDigest(digestBytes(file),id);
 f.store.db.prepare('INSERT INTO documents VALUES (?,?,?,?)').run(id,f.project,'Pending',new Date().toISOString());
 f.store.db.prepare('INSERT INTO versions VALUES (?,?,?,?,?,?,NULL,NULL,?,?,?,?)').run(id,1,'report.txt',file,canonicalManifest(m),'pending',f.op,randomUUID(),'fingerprint',new Date().toISOString());
 f.restart();assert.equal(f.store.version(id,1).status,'uncertain');await assert.rejects(f.upload(),code('reconciliation_required'));
});
test('store: simultaneous process and environment mixing are rejected',async t=>{
 const f=await fixture(t);assert.throws(()=>new Store(f.dir,'demo'),code('data_directory_locked'));
 f.store.close();assert.throws(()=>new Store(f.dir,'live'),code('environment_mismatch'));f.restart();
});
test('store: confirmed versions cannot be edited or deleted through SQL',async t=>{
 const f=await fixture(t),r=await f.upload();assert.throws(()=>f.store.db.prepare('UPDATE versions SET filename=? WHERE document_id=?').run('replaced.txt',r.documentId),/immutable/);
 assert.throws(()=>f.store.db.prepare('DELETE FROM versions WHERE document_id=?').run(r.documentId),/forbidden/);
});
test('a damaged stored file is refused without discarding the retained receipt',async t=>{
 const key=randomUUID();
 const f=await fixture(t,true),r=await f.upload({key}),auditor=await f.login('audit@example.test');
 // Inject a storage fault into the disposable fixture after the receipt was issued.
 const damaged=Buffer.from(file);
 damaged[0]^=1;
 f.store.db.exec('DROP TRIGGER immutable_version');
 f.store.db.prepare('UPDATE versions SET file=? WHERE document_id=?').run(damaged,r.documentId);
 const url=f.origin+`/api/documents/${r.documentId}/versions/1`;
 const fileResponse=await fetch(url+'/file',{headers:auditor.headers});
 assert.equal(fileResponse.status,409);
 assert.deepEqual(await fileResponse.json(),{error:'stored_file_mismatch'});
 assert.equal(fileResponse.headers.get('content-disposition'),null);
 const fullVersion=t.mock.method(f.store,'version',()=>assert.fail('Receipt operations should only read metadata'));
 const receiptResponse=await fetch(url+'/receipt',{headers:auditor.headers});
 assert.equal(receiptResponse.status,200);
 assert.deepEqual(await receiptResponse.json(),r.export);
 assert.deepEqual(f.service.registrationStatus(f.op,f.project,key),r);
 assert.deepEqual(await f.service.recheckRegistration(f.op,r.documentId,1),r);
 assert.equal(fullVersion.mock.callCount(),0);
 assert.equal((await f.service.verify(f.auditor,r.export,damaged)).status,'mismatch');
});
test('exports: missing mode, corrupt fingerprint, demo/live confusion rejected',async t=>{
 const f=await fixture(t),r=await f.upload();const bad={...r.export};delete bad.environment;assert.throws(()=>parseEnvelope(bad),code('invalid_export'));
 assert.throws(()=>parseEnvelope({...r.export,receiptDigest:'0'.repeat(64)}),code('receipt_changed'));
 await assert.rejects(f.service.verify(f.auditor,{...r.export,environment:'live'},file),code('environment_mismatch'));
});
for(const [name,bytes,expected]of [['x.exe',file,'unsupported_file_type'],['../x.txt',file,'invalid_filename'],['x.pdf',file,'file_format_mismatch'],['x.png',file,'file_format_mismatch'],['x.txt',Buffer.from([0xff]),'file_format_mismatch'],['x.txt',Buffer.alloc(0),'invalid_file_size']]){
 test(`file validation rejects ${name}: ${expected}`,()=>assert.throws(()=>validateFile(name,bytes),code(expected)));
}

test('HTTP: authentication, session cookie, logout, CSRF and origin protections',async t=>{
 const f=await fixture(t,true);
 let r=await fetch(f.origin+`/api/projects/${f.project}/documents`);assert.equal(r.status,401);
 r=await fetch(f.origin+'/api/login',{method:'POST',headers:{origin:'http://evil.test','content-type':'application/json'},body:JSON.stringify({email:'op@example.test',password})});assert.equal(r.status,403);
 const s=await f.login();assert.match(s.cookie,/^chainlogic_session=[0-9a-f]{64}$/);
 assert.equal(f.store.db.prepare('SELECT id FROM sessions').get().id,sha256(s.cookie.split('=')[1]));
 r=await fetch(f.origin+'/api/logout',{method:'POST',headers:{cookie:s.cookie,origin:f.origin}});assert.equal(r.status,403);
 r=await fetch(f.origin+'/api/logout',{method:'POST',headers:s.headers});assert.equal(r.status,200);
 r=await fetch(f.origin+`/api/projects/${f.project}/documents`,{headers:{cookie:s.cookie}});assert.equal(r.status,401);
});
test('HTTP: complete registration/export/verify flow with role enforcement',async t=>{
 const f=await fixture(t,true),op=await f.login();
 let r=await fetch(f.origin+`/api/projects/${f.project}/documents?title=Raporti&filename=report.txt`,{method:'POST',headers:{...op.headers,'content-type':'application/octet-stream','idempotency-key':randomUUID()},body:file});assert.equal(r.status,201);const upload=await r.json();
 const audit=await f.login('audit@example.test');
 r=await fetch(f.origin+`/api/documents/${upload.documentId}`,{headers:audit.headers});assert.equal(r.status,200);const detail=await r.json();assert.equal(detail.role,'auditor');assert.equal(detail.versions[0].revision,1);
 r=await fetch(f.origin+`/api/documents/${upload.documentId}/versions/1/receipt`,{headers:audit.headers});assert.equal(r.status,200);assert.match(r.headers.get('content-disposition'),/attachment/);const exp=await r.json();
 r=await fetch(f.origin+'/api/verify',{method:'POST',headers:{...audit.headers,'content-type':'application/octet-stream','x-chainlogic-receipt':Buffer.from(JSON.stringify(exp)).toString('base64'),'x-chainlogic-receipt-digest':exp.receiptDigest},body:file});assert.equal(r.status,200);assert.equal((await r.json()).status,'verified');
 r=await fetch(f.origin+`/api/documents/${upload.documentId}/versions?filename=report.txt&expectedRevision=1`,{method:'POST',headers:{...audit.headers,'content-type':'application/octet-stream','idempotency-key':randomUUID()},body:file});assert.equal(r.status,403);
 r=await fetch(f.origin+`/api/documents/${upload.documentId}/versions/1/file`,{headers:audit.headers});assert.deepEqual(Buffer.from(await r.arrayBuffer()),file);
});
test('HTTP: direct file and receipt downloads do not bypass project access',async t=>{
 const f=await fixture(t,true),r=await f.upload(),outsider=await f.login('other@example.test');
 for(const suffix of ['', '/versions/1/file','/versions/1/receipt']){const response=await fetch(f.origin+`/api/documents/${r.documentId}${suffix}`,{headers:outsider.headers});assert.equal(response.status,404);}
});
test('HTTP: one version link binds preview and comparison to the exact authorized revision',async t=>{
 const f=await fixture(t,true), first=await f.upload();
 const later=await f.upload({documentId:first.documentId,expectedRevision:1,bytes:Buffer.from('Raporti i përditësuar.')});
 const other=await f.upload({title:'Raport tjetër'});
 const audit=await f.login('audit@example.test'), outsider=await f.login('other@example.test');
 const link=`/r/${first.documentId}/1`;
 const params='?'+new URLSearchParams({ref:link});
 const publicPage=await fetch(f.origin+link);
 assert.equal(publicPage.status,200);
 const html=await publicPage.text();
 assert.ok(html.includes('loginForm'));
 assert.ok(!html.includes(first.export.receiptDigest));
 const preview=(actor,exp,query=params)=>fetch(f.origin+'/api/verify/receipt'+query,{
  method:'POST',headers:{...actor.headers,'content-type':'application/json','x-chainlogic-receipt-digest':exp.receiptDigest},
  body:JSON.stringify(exp),
 });
 const compare=(exp,bytes)=>fetch(f.origin+'/api/verify'+params,{
  method:'POST',headers:{...audit.headers,'content-type':'application/octet-stream',
   'x-chainlogic-receipt-digest':exp.receiptDigest,'x-chainlogic-receipt':Buffer.from(JSON.stringify(exp)).toString('base64')},body:bytes,
 });
 const accepted=await preview(audit,first.export);
 assert.equal(accepted.status,200);
 assert.equal((await accepted.json()).revision,1);
 assert.equal((await compare(first.export,file)).status,200);
 for(const alternate of [later,other]){
  for(const response of [await preview(audit,alternate.export),await compare(alternate.export,file)]){
   assert.equal(response.status,409);
   assert.deepEqual(await response.json(),{error:'linked_version_mismatch'});
  }
 }
 assert.equal((await preview(outsider,first.export)).status,404);
 assert.equal((await preview({headers:{origin:f.origin}},first.export)).status,401);
 assert.equal((await preview(audit,first.export,params+'&ref=other')).status,400);
});
test('HTTP: two independently assigned organizations cannot read, verify or append to each other’s project',async t=>{
 const f=await fixture(t,true), otherProject=randomUUID();
 f.store.db.prepare('INSERT INTO projects VALUES (?,?)').run(otherProject,'Organization B synthetic');
 f.store.db.prepare('INSERT INTO members VALUES (?,?,?)').run(otherProject,f.outsider,'operator');
 const a=await f.upload(), b=await f.upload({userId:f.outsider,projectId:otherProject});
 const participants=[[await f.login(),otherProject,b],[await f.login('other@example.test'),f.project,a]];
 for (const [actor,foreignProject,doc] of participants){
  for (const path of [`/api/projects/${foreignProject}/documents`,`/api/projects/${foreignProject}/events`,`/api/documents/${doc.documentId}`,`/api/documents/${doc.documentId}/versions/1/file`,`/api/documents/${doc.documentId}/versions/1/receipt`]){
   assert.equal((await fetch(f.origin+path,{headers:actor.headers})).status,404);
  }
  const headers={...actor.headers,'content-type':'application/octet-stream','idempotency-key':randomUUID(),'x-chainlogic-receipt':Buffer.from(JSON.stringify(doc.export)).toString('base64'),'x-chainlogic-receipt-digest':doc.export.receiptDigest};
  for (const path of ['/api/verify',`/api/documents/${doc.documentId}/versions?filename=report.txt&expectedRevision=1`,`/api/projects/${foreignProject}/documents?title=Test&filename=report.txt`]){
   assert.equal((await fetch(f.origin+path,{method:'POST',headers,body:file})).status,404);
  }
 }
 assert.equal(f.store.db.prepare('SELECT COUNT(*) AS n FROM versions').get().n,2);
});
test('upload bounds and Windows filenames are enforced; text downloads remain attachments',async t=>{
 const f=await fixture(t,true), actor=await f.login(), path=f.origin+`/api/projects/${f.project}/documents?title=Limits&filename=`;
 const send=(name,bytes)=>fetch(path+encodeURIComponent(name),{method:'POST',headers:{...actor.headers,'content-type':'application/octet-stream','idempotency-key':randomUUID()},body:bytes});
 for(const name of ['C:note.txt','aux.txt','report\u202etxt.txt','nested\\file.txt']){
  const rejected=await send(name,file);assert.equal(rejected.status,400);assert.equal((await rejected.json()).error,'invalid_filename');
 }
 const data=Buffer.alloc(MAX_FILE_BYTES,65);assert.doesNotThrow(()=>validateFile('limit.txt',data));
 assert.equal((await send('too-large.txt',Buffer.alloc(MAX_FILE_BYTES+1,65))).status,413);
 const upload=await send('untrusted.txt',Buffer.from('<p>synthetic text</p>'));
 assert.equal(upload.status,201);const doc=await upload.json();
 const downloaded=await fetch(f.origin+`/api/documents/${doc.documentId}/versions/1/file`,{headers:actor.headers});
 assert.match(downloaded.headers.get('content-disposition'),/^attachment;/);
 assert.equal(downloaded.headers.get('content-type'),'application/octet-stream');assert.equal(downloaded.headers.get('x-content-type-options'),'nosniff');
});
test('HTTP: session expiry and duplicate cookies fail closed',async t=>{
 const f=await fixture(t,true),s=await f.login();const endpoint=f.origin+`/api/projects/${f.project}/documents`;
 assert.equal((await fetch(endpoint,{headers:{cookie:`${s.cookie}; ${s.cookie}`}})).status,401);
 f.store.db.prepare('UPDATE sessions SET expires_at=0').run();assert.equal((await fetch(endpoint,{headers:s.headers})).status,401);
});
test('HTTP: metadata/static leakage and host rebinding rejected',async t=>{
 const f=await fixture(t,true);
 for(const p of ['/.env','/.local/demo/chainlogic.sqlite','/src/store.ts','/docs/EXECUTION.md','/fixtures/raporti-v1.pdf','/examples/Invoice.pdf'])assert.equal((await fetch(f.origin+p)).status,404);
 const status=await new Promise((resolve,reject)=>{const req=httpRequest(f.origin+'/api/health',{headers:{host:'evil.test'}},res=>{res.resume();resolve(res.statusCode);});req.on('error',reject);req.end();});assert.equal(status,403);
});
test('HTTP: the sample serves only the synthetic PDFs with the same download name',async t=>{
 const f=await fixture(t,true);
 for(const filename of ['raporti-v1.pdf','raporti-ndryshuar.pdf','raporti-v2.pdf']){
  const response=await fetch(f.origin+'/examples/'+filename);
  assert.equal(response.status,200);
  assert.equal(response.headers.get('content-type'),'application/pdf');
  assert.equal(response.headers.get('content-disposition'),'attachment; filename="raporti.pdf"');
  const expected=await readFile(new URL('../fixtures/'+filename,import.meta.url));
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),expected);
 }
});
test('HTTP: security headers and safe attachment disposition present',async t=>{
 const f=await fixture(t,true);const r=await fetch(f.origin+'/api/health');
 assert.equal(r.headers.get('x-content-type-options'),'nosniff');assert.equal(r.headers.get('cache-control'),'no-store');assert.match(r.headers.get('content-security-policy'),/frame-ancestors 'none'/);
});
test('HTTP: incorrect password and login throttling do not create sessions',async t=>{
 const f=await fixture(t,true);
 for(let i=0;i<13;i++){const r=await fetch(f.origin+'/api/login',{method:'POST',headers:{origin:f.origin,'content-type':'application/json'},body:JSON.stringify({email:'nobody@example.test',password:'invalid'})});assert.equal(r.status,i<12?401:429);}
 assert.equal(f.store.db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n,0);
});

test('verification-only reference resolves the authorized original by retained pin',async t=>{
 const f=await fixture(t,true);
 const v1=await f.upload();
 await f.upload({documentId:v1.documentId,expectedRevision:1,bytes:Buffer.from('Corrected report')});
 const auditor=await f.login('audit@example.test');
 const outsider=await f.login('other@example.test');
 const pin=v1.export.receiptDigest;
 const lookup=(actor,receiptDigest=pin,bytes=file)=>fetch(f.origin+'/api/verify/reference',{
  method:'POST',headers:{...actor.headers,'content-type':'application/json'},
  body:JSON.stringify({receiptDigest,fileSha256:sha256(bytes),fileSize:bytes.length}),
 });
 const reference=await lookup(auditor);
 assert.equal(reference.status,200);
 assert.deepEqual(await reference.json(),v1.export);
 assert.equal((await lookup(outsider)).status,404);
 assert.equal((await lookup(auditor,'0'.repeat(64))).status,404);
 const different=await lookup(auditor,pin,Buffer.from('Different original'));
 assert.equal(different.status,400);
 assert.equal((await different.json()).error,'original_file_mismatch');
});

test('Receipt preview requires the separate pin and project membership before exposing version details',async t=>{
 const f=await fixture(t,true), v1=await f.upload();
 const v2=await f.upload({documentId:v1.documentId,expectedRevision:1,filename:'report-v2.txt',bytes:Buffer.from('Corrected report')});
 const auditor=await f.login('audit@example.test'), outsider=await f.login('other@example.test');
 const preview=(actor,pin,receipt=v1.export)=>fetch(f.origin+'/api/verify/receipt',{
  method:'POST',headers:{...actor.headers,'content-type':'application/json',...(pin?{'x-chainlogic-receipt-digest':pin}:{})},
  body:JSON.stringify(receipt),
 });
 const pin=v1.export.receiptDigest;
 assert.equal((await preview(auditor)).status,400);
 assert.equal((await preview(outsider,pin)).status,404);
 const replaced=await preview(auditor,pin,v2.export);
 assert.equal(replaced.status,400);
 assert.deepEqual(await replaced.json(),{error:'receipt_changed'});
 // An unavailable proof reader does not turn reference metadata into a verification result.
 f.backend.available=false;
 const accepted=await preview(auditor,pin);
 assert.equal(accepted.status,200);
 assert.deepEqual(await accepted.json(),{documentId:v1.documentId,title:'Raporti test',revision:1,filename:'report.txt'});
 const verify=await fetch(f.origin+'/api/verify',{
  method:'POST',headers:{...auditor.headers,'content-type':'application/octet-stream',
   'x-chainlogic-receipt':Buffer.from(JSON.stringify(v1.export)).toString('base64'),
   'x-chainlogic-receipt-digest':v2.export.receiptDigest},body:file,
 });
 assert.equal(verify.status,400);
 assert.deepEqual(await verify.json(),{error:'receipt_changed'});
});

test('Document verification requires the separate code before accepting the file',async t=>{
 const f=await fixture(t,true), saved=await f.upload(), auditor=await f.login('audit@example.test');
 const encoded=Buffer.from(JSON.stringify(saved.export)).toString('base64');
 const withoutCode=await fetch(f.origin+'/api/verify',{
  method:'POST',headers:{...auditor.headers,'content-type':'application/octet-stream','x-chainlogic-receipt':encoded},body:file,
 });
 assert.equal(withoutCode.status,400);
 assert.deepEqual(await withoutCode.json(),{error:'invalid_receipt_fingerprint'});
 let bytesRequested=false;
 const readBytes=async()=>{bytesRequested=true;return file;};
 await assert.rejects(f.service.verify(f.auditor,saved.export,readBytes,'0'.repeat(64)),code('receipt_changed'));
 assert.equal(bytesRequested,false);
 assert.equal((await f.service.verify(f.auditor,saved.export,readBytes,saved.export.receiptDigest)).status,'verified');
 assert.equal(bytesRequested,true);
});
