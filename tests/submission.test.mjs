import test from 'node:test';
import assert from 'node:assert/strict';
import { RegistryClient } from '../dist/registry.js';
import { SubmissionCoordinator } from '../dist/submission.js';
import { ORIGINAL, ALTERED, manifest, receipt, proof, proofReader, response, jsonResponse, errorCode } from './helpers.mjs';
function coordinator(){
  let writes=0;let current=manifest();
  const registry=new RegistryClient('http://127.0.0.1:8080',{fetcher:async(url,options)=>{
    if(options.method==='POST'||options.method==='PUT'){writes++;current=JSON.parse(options.body);return jsonResponse(response(current),201);}
    return jsonResponse(response(current));
  }});
  const reader={read:async(ref)=>proof(receipt(current))};
  return {app:new SubmissionCoordinator(registry,reader),writeCount:()=>writes,setCurrent:m=>{current=m;}};
}
test('T9: double click with the same key resolves to one write and one receipt (fixtures)',async()=>{
  const c=coordinator();const a=c.app.submit('request_000000001',manifest());const b=c.app.submit('request_000000001',manifest());
  assert.strictEqual(a,b);const [ra,rb]=await Promise.all([a,b]);
  assert.equal(ra.status,'confirmed');assert.strictEqual(ra,rb);assert.equal(c.writeCount(),1);
});
test('T9: same idempotency key with changed content is refused before another write',async()=>{
  const c=coordinator();await c.app.submit('request_000000001',manifest());
  assert.throws(()=>c.app.submit('request_000000001',manifest(ALTERED)),errorCode('idempotency_conflict'));
  assert.equal(c.writeCount(),1);
});
test('T9: changing the request key cannot register the same document again as v1',async()=>{
  const c=coordinator();await c.app.submit('request_000000001',manifest());
  await assert.rejects(c.app.submit('request_000000002',manifest()),errorCode('revision_conflict'));
  assert.equal(c.writeCount(),1);
});
test('T5: v2 requires the correct previous receipt, while v1 remains unchanged',async()=>{
  const c=coordinator();const a=await c.app.submit('request_000000001',manifest());
  const b=await c.app.submit('request_000000002',manifest(ALTERED,2),a.receipt);
  assert.equal(b.status,'confirmed');assert.equal(b.receipt.version,2);
  assert.equal(a.receipt.version,1);assert.notEqual(a.receiptDigest,b.receiptDigest);
});
test('Known stale update is stopped before PUT; no blind latest substitution',async()=>{
  const c=coordinator();const a=await c.app.submit('request_000000001',manifest());
  c.setCurrent(manifest(ALTERED,2));
  await assert.rejects(c.app.submit('request_000000002',manifest(ALTERED,2),a.receipt),errorCode('revision_conflict'));
  assert.equal(c.writeCount(),1);
});
test('A lost API response cannot be marked confirmed or automatically resubmitted',async()=>{
  let count=0;
  const registry=new RegistryClient('http://127.0.0.1:8080',{fetcher:async()=>{count++;throw new Error('offline');}});
  const app=new SubmissionCoordinator(registry,proofReader());
  const a=await app.submit('request_000000001',manifest());
  assert.equal(a.status,'needs_reconciliation');assert.equal('receipt' in a,false);
  const again=await app.submit('request_000000001',manifest());assert.strictEqual(again,a);
  await assert.rejects(app.submit('request_000000002',manifest()),errorCode('reconciliation_required'));
  assert.equal(count,1);
});
test('API success followed by RPC failure stops writes without fabricating success',async()=>{
  let count=0;
  const registry=new RegistryClient('http://127.0.0.1:8080',{fetcher:async()=>{count++;return jsonResponse(response(),201);}});
  const app=new SubmissionCoordinator(registry,{read:async()=>{throw new Error('RPC down');}});
  assert.equal((await app.submit('request_000000001',manifest())).status,'needs_reconciliation');
  assert.equal(app.requiresReconciliation,true);
  await assert.rejects(app.submit('request_000000002',manifest()),errorCode('reconciliation_required'));
  assert.equal(count,1);
});
test('Revision skips and updates without a prior receipt are refused synchronously',()=>{
  const c=coordinator();
  assert.throws(()=>c.app.submit('request_000000001',manifest(ALTERED,2)),errorCode('previous_receipt_required'));
  assert.throws(()=>c.app.submit('request_000000001',manifest(ALTERED,3),receipt()),errorCode('revision_conflict'));
  assert.equal(c.writeCount(),0);
});
