import test from 'node:test';
import assert from 'node:assert/strict';
import { ChainLogicError, MAX_JSON_BYTES } from '../dist/core.js';
import { RegistryClient } from '../dist/registry.js';
import { EvmProofReader, GET_CHECKSUM_SELECTOR, TOTAL_VERSIONS_SELECTOR } from '../dist/rpc.js';
import { requestJson, trustedEndpoint } from '../dist/http.js';
import { TAR, OTHER_TAR, BLOCK, manifest, receipt, response, jsonResponse, errorCode } from './helpers.mjs';
const endpoint = new URL('http://127.0.0.1:9999');

function rpcFixture(overrides={}) {
  const calls=[]; let blockReads=0;
  const fetcher=async(url,init)=>{
    const req=JSON.parse(init.body);calls.push(req);
    let result;
    switch(req.method){
      case 'eth_chainId':result='0x7a69';break;
      case 'eth_blockNumber':result='0xa';break;
      case 'eth_getBlockByNumber':result={number:'0xa',hash:BLOCK};blockReads++;break;
      case 'eth_getCode':result='0x60016000';break;
      case 'eth_call':result=req.params[0].data===TOTAL_VERSIONS_SELECTOR?'0x'+(2n).toString(16).padStart(64,'0'):receipt().manifestChecksum;break;
      default:throw new Error('unexpected method');
    }
    if(overrides[req.method])result=overrides[req.method](req,result,blockReads);
    return jsonResponse({jsonrpc:'2.0',id:req.id,result});
  };
  return {fetcher,calls};
}

test('Configured endpoints reject credentials, redirects in query and non-loopback cleartext',()=>{
  for(const url of ['file:///etc/passwd','http://example.com','https://user:secret@example.com','https://example.com?token=secret','https://example.com/#secret'])assert.throws(()=>trustedEndpoint(url));
  assert.equal(trustedEndpoint('http://127.0.0.1:8545').hostname,'127.0.0.1');
  assert.equal(trustedEndpoint('https://rpc.example.test').protocol,'https:');
});
test('HTTP helper sets redirect:error and hides error bodies',async()=>{
  await assert.rejects(requestJson(async(url,options)=>{
    assert.equal(options.redirect,'error');return new Response('PRIVATE_API_KEY=secret',{status:500});
  },endpoint),errorCode('http_500'));
});
test('HTTP helper bounds declared and streamed response sizes',async()=>{
  await assert.rejects(requestJson(async()=>new Response('{}',{headers:{'content-length':String(MAX_JSON_BYTES+1)}}),endpoint),errorCode('response_too_large'));
  await assert.rejects(requestJson(async()=>new Response('x'.repeat(MAX_JSON_BYTES+1)),endpoint),errorCode('response_too_large'));
});
test('HTTP helper rejects duplicate keys, invalid UTF-8 and malformed JSON',async()=>{
  await assert.rejects(requestJson(async()=>new Response('{"x":1,"x":2}'),endpoint),errorCode('duplicate_json_key'));
  await assert.rejects(requestJson(async()=>new Response(new Uint8Array([0xff,0xfe])),endpoint),errorCode('invalid_unicode'));
  await assert.rejects(requestJson(async()=>new Response('<html>error</html>'),endpoint),errorCode('invalid_json'));
});
test('T8: deadline covers stalled fetch',async()=>{
  await assert.rejects(requestJson(async()=>new Promise(()=>{}),endpoint,{},10),errorCode('request_timeout'));
});
test('T8: deadline covers stalled response body, not only headers',async()=>{
  await assert.rejects(requestJson(async()=>new Response(new ReadableStream({start(){}})),endpoint,{},10),errorCode('request_timeout'));
});
test('Registry GET pins :version and rejects a latest-version response (HTTP fixture)',async()=>{
  const client=new RegistryClient('http://127.0.0.1:8080',{fetcher:async(url)=>{
    assert.equal(decodeURIComponent(url.pathname),`/api/v1/TAR/version/${TAR}:1`);
    return jsonResponse(response());
  }});
  assert.equal((await client.read(TAR,1)).version,1);
  const wrong=new RegistryClient('http://127.0.0.1:8080',{fetcher:async()=>jsonResponse(response(manifest(undefined,2)))});
  await assert.rejects(wrong.read(TAR,1),errorCode('reference_mismatch'));
});
test('Registry rejects a valid-shaped response for another TAR (HTTP fixture)',async()=>{
  const c=new RegistryClient('http://127.0.0.1:8080',{fetcher:async()=>jsonResponse(response(manifest(),OTHER_TAR))});
  await assert.rejects(c.read(TAR,1),errorCode('reference_mismatch'));
});
test('Registry create serializes operations and sends only the manifest (HTTP fixture)',async()=>{
  let active=0,maxActive=0,count=0;
  const c=new RegistryClient('http://127.0.0.1:8080',{fetcher:async(url,options)=>{
    assert.equal(url.pathname,'/api/v1/TAR');assert.equal(options.method,'POST');
    const data=JSON.parse(options.body);assert.deepEqual(data,manifest());
    active++;maxActive=Math.max(maxActive,active);count++;
    await new Promise(r=>setTimeout(r,5));active--;return jsonResponse(response(data),201);
  }});
  await Promise.all([c.create(manifest()),c.create(manifest()),c.create(manifest())]);
  assert.equal(count,3);assert.equal(maxActive,1);
});
test('Registry takes a manifest snapshot before asynchronous execution (HTTP fixture)',async()=>{
  const input={...manifest()};
  const c=new RegistryClient('http://127.0.0.1:8080',{fetcher:async(url,options)=>jsonResponse(response(JSON.parse(options.body)),201)});
  const job=c.create(input);input.fileSha256='0'.repeat(64);
  assert.equal((await job).manifest.fileSha256,manifest().fileSha256);
});
test('A Registry write can complete after the ordinary read deadline without being retried',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const responseReady=Promise.withResolvers(), started=Promise.withResolvers();
  let writes=0;
  const client=new RegistryClient('http://127.0.0.1:8080',{fetcher:async()=>{
    writes++;
    started.resolve();
    return responseReady.promise;
  }});
  const write=client.create(manifest());
  await started.promise;
  t.mock.timers.tick(11_000);
  responseReady.resolve(jsonResponse(response(),201));
  assert.equal((await write).version,1);
  assert.equal(writes,1);
  assert.equal(client.requiresReconciliation,false);
});
test('T9: lost write response blocks later writes and is never retried (HTTP fixture)',async()=>{
  let writes=0;
  const c=new RegistryClient('http://127.0.0.1:8080',{fetcher:async()=>{writes++;throw new Error('request may have reached server');}});
  const first=c.create(manifest());const second=c.create(manifest());
  await assert.rejects(first,errorCode('write_outcome_unknown'));
  await assert.rejects(second,errorCode('reconciliation_required'));
  assert.equal(writes,1);assert.equal(c.requiresReconciliation,true);
});
test('Pending TAR (empty id) is not success and blocks new writes (HTTP fixture)',async()=>{
  const c=new RegistryClient('http://127.0.0.1:8080',{fetcher:async()=>jsonResponse({...response(),id:''},201)});
  await assert.rejects(c.create(manifest()),errorCode('registration_pending'));
  assert.equal(c.requiresReconciliation,true);
});
test('Corrupt create response cannot become a usable receipt (HTTP fixture)',async()=>{
  const c=new RegistryClient('http://127.0.0.1:8080',{fetcher:async()=>jsonResponse({...response(),checksum:'0x'+'0'.repeat(64)},201)});
  await assert.rejects(c.create(manifest()),errorCode('write_outcome_unknown'));
});
test('RPC adapter fixes chain, version and block rather than following latest (RPC fixture)',async()=>{
  const fixture=rpcFixture();const p=await new EvmProofReader('http://127.0.0.1:8545',{fetcher:fixture.fetcher}).read(receipt());
  assert.equal(p.version,1);assert.equal(p.blockNumber,'10');assert.equal(p.checksum,receipt().manifestChecksum);
  const call=fixture.calls.find(x=>x.method==='eth_call'&&x.params[0].data.startsWith(GET_CHECKSUM_SELECTOR));
  assert.equal(p.contractVersion,0);assert.equal(call.params[0].data,GET_CHECKSUM_SELECTOR+'0'.repeat(64));assert.equal(call.params[1],'0xa');
  assert.ok(fixture.calls.filter(x=>x.method==='eth_getCode'||x.method==='eth_call').every(x=>x.params.at(-1)==='0xa'));
});
test('T6: RPC wrong network refuses proof before contract reads',async()=>{
  const fixture=rpcFixture({eth_chainId:()=> '0x1'});
  await assert.rejects(new EvmProofReader('http://127.0.0.1:8545',{fetcher:fixture.fetcher}).read(receipt()),errorCode('wrong_network'));
  assert.equal(fixture.calls.length,1);
});
test('RPC refuses empty contract or unavailable version',async()=>{
  let f=rpcFixture({eth_getCode:()=> '0x'});
  await assert.rejects(new EvmProofReader('http://127.0.0.1:8545',{fetcher:f.fetcher}).read(receipt()),errorCode('contract_unavailable'));
  f=rpcFixture({eth_call:()=> '0x'+'0'.repeat(64)});
  await assert.rejects(new EvmProofReader('http://127.0.0.1:8545',{fetcher:f.fetcher}).read(receipt()),errorCode('version_unavailable'));
});
test('RPC catches a block reorganization during verification (RPC fixture)',async()=>{
  const f=rpcFixture({eth_getBlockByNumber:(r,value,n)=>({...value,hash:n===1?BLOCK:'0x'+'a'.repeat(64)})});
  await assert.rejects(new EvmProofReader('http://127.0.0.1:8545',{fetcher:f.fetcher}).read(receipt()),errorCode('chain_changed_during_read'));
});
test('RPC rejects mismatched response IDs and explicit JSON-RPC errors',async()=>{
  for(const data of [{jsonrpc:'2.0',id:999,result:'0x7a69'},{jsonrpc:'2.0',id:1,error:{message:'SECRET',code:-32000}}]){
    const r=new EvmProofReader('http://127.0.0.1:8545',{fetcher:async()=>jsonResponse(data)});
    await assert.rejects(r.read(receipt()),errorCode('rpc_failure'));
  }
});
test('RPC rejects malformed checksum data and incorrect block height',async()=>{
  let f=rpcFixture({eth_call:(r,value)=>r.params[0].data===TOTAL_VERSIONS_SELECTOR?value:'0x1234'});
  await assert.rejects(new EvmProofReader('http://127.0.0.1:8545',{fetcher:f.fetcher}).read(receipt()),errorCode('invalid_checksum'));
  f=rpcFixture({eth_getBlockByNumber:(r,value)=>({...value,number:'0xb'})});
  await assert.rejects(new EvmProofReader('http://127.0.0.1:8545',{fetcher:f.fetcher}).read(receipt()),errorCode('inconsistent_rpc_block'));
});
test('Regression: Registry must receive canonical bytes, not arbitrary JSON.stringify order',async()=>{
  const m=manifest();let sent;
  const c=new RegistryClient('http://127.0.0.1:8080',{fetcher:async(url,init)=>{
    sent=init.body;
    // Mirrors the observed raw-text hashing of DCAP.Web, rather than computing
    // a checksum from the parsed object and thereby hiding the compatibility bug.
    const {createHash}=await import('node:crypto');
    return jsonResponse({...response(m),checksum:'0x'+createHash('sha256').update(sent).digest('hex')},201);
  }});
  const r=await c.create(m);
  assert.ok(sent.startsWith('{"documentId":'));
  assert.equal(r.checksum,receipt().manifestChecksum);
});
test('Regression: exact TAR wire identifier is used when it contains 0x',async()=>{
  const id='urn:tar:eip155.31337:0x'+'ab'.repeat(20);
  const c=new RegistryClient('http://127.0.0.1:8080',{fetcher:async(url)=>{
    assert.equal(decodeURIComponent(url.pathname),`/api/v1/TAR/version/${id}:1`);
    return jsonResponse(response(manifest(),id));
  }});
  assert.equal((await c.read(id,1)).tarId,id);
});
test('Regression: contract index equal to totalVersions does not exist (zero-based)',async()=>{
  const f=rpcFixture({eth_call:(req,value)=>req.params[0].data===TOTAL_VERSIONS_SELECTOR?'0x'+'1'.padStart(64,'0'):value});
  await assert.rejects(new EvmProofReader('http://127.0.0.1:8545',{fetcher:f.fetcher}).read(receipt(manifest(undefined,2))),errorCode('version_unavailable'));
});
