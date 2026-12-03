// Real loopback HTTP transport to synthetic Registry/RPC servers. NOT live Compellio.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp,rm,writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { Store } from '../dist/store.js';
import { LiveBackend,DocumentService } from '../dist/service.js';
import { manifestChecksum } from '../dist/core.js';
import { GET_CHECKSUM_SELECTOR,TOTAL_VERSIONS_SELECTOR } from '../dist/rpc.js';
const exec=promisify(execFile);
async function setup(t){
 const dir=await mkdtemp(join(tmpdir(),'chainlogic-http-stub-')),state={versions:[],writes:0,network:'0x7a69',proofFailure:false};
 const tarId='urn:tar:eip155.31337:0x'+'a'.repeat(40);
 const send=(res,data,status=200)=>{res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify(data));};
 const server=createServer(async(req,res)=>{
  try{
   const chunks=[];for await(const c of req)chunks.push(c);const text=Buffer.concat(chunks).toString();
   if(req.url==='/rpc'){
    const call=JSON.parse(text);let result;
    if(state.proofFailure&&call.method==='eth_getCode'){send(res,{jsonrpc:'2.0',id:call.id,error:{code:-32000,message:'synthetic outage'}});return;}
    switch(call.method){
     case 'eth_chainId':result=state.network;break;
     case 'eth_blockNumber':result='0x2';break;
     case 'eth_getBlockByNumber':result={number:'0x2',hash:'0x'+'1'.repeat(64)};break;
     case 'eth_getCode':state.contractRead?.resolve();result='0x60006000';break;
     case 'eth_call':{const data=call.params[0].data;result=data===TOTAL_VERSIONS_SELECTOR?'0x'+state.versions.length.toString(16).padStart(64,'0'):state.versions[Number(BigInt('0x'+data.slice(GET_CHECKSUM_SELECTOR.length)))]?.checksum;break;}
     default:throw new Error('unexpected RPC');
    }
    send(res,{jsonrpc:'2.0',id:call.id,result});return;
   }
   if (state.registryOffline) {
    if (req.method === 'POST' || req.method === 'PUT') state.writes++;
    send(res, {}, 503);
    return;
   }
   if(req.method==='POST'||req.method==='PUT'){
    state.writes++;const data=JSON.parse(text);const record={id:tarId,version:data.revision,data,checksum:manifestChecksum(data)};
    state.versions.push(record);
    if(state.loseReply)res.destroy();else send(res,record,201);
    return;
   }
   if(req.url.startsWith('/api/v1/TAR/version/')){
    if (decodeURIComponent(req.url).endsWith('0x' + '0'.repeat(40) + ':1')) {
     send(res, {}, 404);
     return;
    }
    if(state.registryFailure==='unavailable'){send(res,{},503);return;}
    if(state.registryFailure==='incomplete'){send(res,{id:tarId,version:1});return;}
    if(state.contractRead)await state.contractRead.promise;
    const v=Number(decodeURIComponent(req.url.split('/').at(-1)).split(':').at(-1));
    send(res,state.versions[v-1]);return;
   }
   send(res,state.versions.at(-1));
  }catch{send(res,{error:'synthetic_test_failure'},500);}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin=`http://127.0.0.1:${server.address().port}`;
 const store=new Store(dir,'live'),backend=new LiveBackend(origin,origin+'/rpc','31337'),service=new DocumentService(store,backend);
 const user=store.addUser('test@example.test','Synthetic user','test-only-password-000000000000000'),project=randomUUID();store.db.prepare('INSERT INTO projects VALUES (?,?)').run(project,'HTTP test');store.db.prepare('INSERT INTO members VALUES (?,?,?)').run(project,user,'operator');
 const bytes=Buffer.from('Synthetic integration transport test.');
 t.after(async()=>{await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});store.close();await rm(dir,{recursive:true,force:true});});
 return {state,origin,dir,store,backend,service,user,project,bytes,upload:(overrides={})=>service.submit({userId:user,projectId:project,title:'Test',filename:'test.txt',bytes,key:randomUUID(),...overrides})};
}
test('HTTP adapter stub: create, pin, update and verify old version',async t=>{
 const f=await setup(t),one=await f.upload();assert.equal(one.status,'confirmed');
 const two=await f.upload({documentId:one.documentId,expectedRevision:1,bytes:Buffer.from('different')});assert.equal(two.revision,2);
 assert.equal((await f.service.verify(f.user,one.export,f.bytes)).status,'verified');assert.equal((await f.service.verify(f.user,one.export,Buffer.from('different'))).status,'mismatch');assert.equal(f.state.writes,2);
});
test('pinned Registry and EVM reads overlap while both remain required', {timeout:8000},async t=>{
 const f=await setup(t),saved=await f.upload();
 f.state.contractRead=Promise.withResolvers();
 assert.equal((await f.service.verify(f.user,saved.export,f.bytes)).status,'verified');
 f.state.proofFailure=true;
 assert.equal((await f.service.verify(f.user,saved.export,f.bytes)).status,'unavailable');
 assert.equal(f.state.writes,1);
});
test('Operator rechecks a retained reference read-only, with exact project and revision',async t=>{
 const f=await setup(t),key=randomUUID();
 f.state.proofFailure=true;
 const uncertain=await f.upload({key});
 assert.equal(uncertain.status,'uncertain');
 assert.equal(f.service.registrationStatus(f.user,f.project,key).export,undefined);
 const auditor=f.store.addUser('auditor@example.test','Auditor','test-only-password-000000000000000');
 f.store.db.prepare('INSERT INTO members VALUES (?,?,?)').run(f.project,auditor,'auditor');
 await assert.rejects(f.service.recheckRegistration(auditor,uncertain.documentId,1),e=>e.code==='forbidden');
 await assert.rejects(f.service.recheckRegistration(f.user,uncertain.documentId,1),e=>e.code==='rpc_failure');
 assert.equal(f.store.version(uncertain.documentId,1).receipt_digest,null);
 f.state.proofFailure=false;
 const recovered=await Promise.all([f.service.recheckRegistration(f.user,uncertain.documentId,1),
  f.service.recheckRegistration(f.user,uncertain.documentId,1)]);
 assert.equal(recovered[0].status,'confirmed');
 assert.deepEqual(recovered[0],recovered[1]);
 assert.equal(f.state.writes,1);
 assert.equal(f.store.db.prepare("SELECT count(*) AS n FROM events WHERE action='submission_reconciled'").get().n,1);
});
test('A lost Registry reply leaves v1 unresolved without a TAR, while v2 can reuse the v1 TAR',async t=>{
 const first=await setup(t);
 first.state.loseReply=true;
 const key=randomUUID(),v1=await first.upload({key});
 assert.equal((await first.service.recheckRegistration(first.user,v1.documentId,1)).code,'no_retained_reference');
 assert.equal(first.service.registrationStatus(first.user,first.project,key).export,undefined);
 assert.equal(first.state.writes,1);
 const diagnostic=first.store.db.prepare("SELECT detail FROM events WHERE action='submission_uncertain'").get();
 assert.equal(diagnostic.detail,'manual_reconciliation_required:network_unavailable');

 const next=await setup(t),saved=await next.upload();
 next.state.loseReply=true;
 const v2=await next.upload({documentId:saved.documentId,expectedRevision:1,bytes:Buffer.from('Revised synthetic file')});
 assert.equal(v2.revision,2);
 assert.equal(v2.export,undefined);
 next.state.proofFailure=true;
 await assert.rejects(next.service.recheckRegistration(next.user,saved.documentId,2),e=>e.code==='rpc_failure');
 await assert.rejects(next.upload(),e=>e.code==='reconciliation_required');
 assert.equal(next.state.writes,2);
 next.state.proofFailure=false;
 const recovered=await next.service.recheckRegistration(next.user,saved.documentId,2);
 assert.equal(recovered.export.receipt.tarId,saved.export.receipt.tarId);
 assert.equal(recovered.export.receipt.version,2);
 assert.equal(next.state.writes,2);
 next.state.loseReply=false;
 const v3=await next.upload({documentId:saved.documentId,expectedRevision:2,bytes:Buffer.from('Third synthetic revision')});
 assert.equal(v3.status,'confirmed');
 assert.equal(v3.export.receipt.version,3);
 assert.equal(next.state.writes,3);
});
test('HTTP adapter stub: preflight rejects wrong network before reserving; same key can retry on correct network',async t=>{
 const f=await setup(t), key=randomUUID();
 f.state.network='0x1';
 await assert.rejects(f.upload({key}),e=>e.code==='wrong_network');
 assert.equal(f.state.writes,0);
 assert.equal(f.store.db.prepare('SELECT count(*) AS n FROM versions').get().n,0);
 f.state.network='0x7a69';
 const result=await f.upload({key});
 assert.equal(result.status,'confirmed');
 assert.equal(f.state.writes,1);
});
test('Registry outage before the first write leaves no reservation and the same request can retry', async t => {
 const f = await setup(t), key = randomUUID();
 f.state.registryOffline = true;
 await assert.rejects(f.upload({key}), error => error.code === 'registry_unavailable');
 assert.equal(f.state.writes, 0);
 assert.equal(f.store.db.prepare('SELECT count(*) AS n FROM versions').get().n, 0);
 assert.equal(f.store.uncertain, false);
 f.state.registryOffline = false;
 assert.equal((await f.upload({key})).status, 'confirmed');
 assert.equal(f.state.writes, 1);
});
for(const failure of ['unavailable','incomplete']){
 test(`HTTP adapter stub: healthy RPC cannot hide a pinned Registry response that is ${failure}`,async t=>{
  const f=await setup(t), r=await f.upload();
  assert.equal(r.status,'confirmed');
  f.state.registryFailure=failure;
  const result=await f.service.verify(f.user,r.export,f.bytes);
  assert.equal(result.status,'unavailable');
  assert.equal(f.state.writes,1);
 });
}
test('HTTP adapter stub: uncertain proof retains candidate internally, exports nothing',async t=>{
 const f=await setup(t);f.state.proofFailure=true;const r=await f.upload();assert.equal(r.status,'uncertain');assert.equal(r.export,undefined);assert.ok(f.store.version(r.documentId,1).receipt);assert.equal(f.store.version(r.documentId,1).receipt_digest,null);
 await assert.rejects(f.upload(),e=>e.code==='reconciliation_required');assert.equal(f.state.writes,1);
});
test('CLI consumes exported live envelope independently of application server',async t=>{
 const f=await setup(t),r=await f.upload();await writeFile(join(f.dir,'receipt.json'),JSON.stringify(r.export));await writeFile(join(f.dir,'file.txt'),f.bytes);
 const args=['dist/cli.js','verify',join(f.dir,'file.txt'),join(f.dir,'receipt.json'),'--rpc',f.origin+'/rpc'];
 const first=await exec(process.execPath,args);assert.equal(JSON.parse(first.stdout).status,'verified');
 await writeFile(join(f.dir,'file.txt'),'changed');
 await assert.rejects(exec(process.execPath,args),e=>e.code===1&&JSON.parse(e.stdout).status==='mismatch');
 f.state.proofFailure=true;await assert.rejects(exec(process.execPath,args),e=>e.code===2&&JSON.parse(e.stdout).status==='unavailable');
});
test('CLI rejects a simulator envelope before attempting any RPC request',async t=>{
 const f=await setup(t),r=await f.upload();r.export.environment='demo';await writeFile(join(f.dir,'demo.json'),JSON.stringify(r.export));await writeFile(join(f.dir,'file.txt'),f.bytes);
 await assert.rejects(exec(process.execPath,['dist/cli.js','verify',join(f.dir,'file.txt'),join(f.dir,'demo.json'),'--rpc','http://127.0.0.1:1']),e=>e.code===2&&e.stderr.includes('demo_receipt_is_not_on_chain_evidence'));
});
test('Live backend rejects unsupported chain at configuration time',()=>assert.throws(()=>new LiveBackend('http://127.0.0.1:1','http://127.0.0.1:2','1'),e=>e.code==='only_local_test_chain_supported'));
test('Read-only reconciliation confirms a known candidate without another write',async t=>{
 const f=await setup(t);f.state.proofFailure=true;const r=await f.upload();assert.equal(r.status,'uncertain');
 const candidate=JSON.parse(f.store.version(r.documentId,1).receipt);f.store.close();f.state.proofFailure=false;
 const done=await exec(process.execPath,['dist/reconcile.js',r.documentId,'1',candidate.tarId],{env:{...process.env,CHAINLOGIC_DATA_DIR:f.dir,CHAINLOGIC_REGISTRY:f.origin,CHAINLOGIC_RPC:f.origin+'/rpc',CHAINLOGIC_EXPECTED_CHAIN_ID:'31337'}});
 assert.equal(JSON.parse(done.stdout).status,'confirmed');assert.equal(f.state.writes,1);
 const reopened=new Store(f.dir,'live');assert.equal(reopened.version(r.documentId,1).status,'confirmed');assert.equal(reopened.uncertain,false);reopened.close();
});
