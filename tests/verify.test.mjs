import test from 'node:test';
import assert from 'node:assert/strict';
import { digestBytes, receiptDigest, manifestChecksum } from '../dist/core.js';
import { verifyDigest, verifyFile, confirmReceipt } from '../dist/verify.js';
import { ORIGINAL, ALTERED, OTHER_TAR, manifest, receipt, proof, proofReader, errorCode } from './helpers.mjs';

test('T1: original bytes verify against pinned receipt and matching proof (fixture)', async()=>{
  const r=receipt(); const v=await verifyDigest(r,digestBytes(ORIGINAL),proofReader(r),receiptDigest(r));
  assert.equal(v.status,'verified'); assert.equal(v.scope,'registered-byte-integrity-only');
});
test('T2: one-byte change with same size is a mismatch (fixture)',async()=>{
  const r=receipt(); const v=await verifyDigest(r,digestBytes(ALTERED),proofReader(r));
  assert.equal(v.status,'mismatch'); assert.equal(v.code,'file_changed');
});
test('T4: an internally consistent modified receipt still fails its on-chain anchor (fixture)',async()=>{
  const old=receipt(); const modified=receipt(manifest(ALTERED));
  const v=await verifyDigest(modified,digestBytes(ALTERED),proofReader(old));
  assert.equal(v.status,'mismatch'); assert.equal(v.code,'manifest_not_anchored');
});
test('T5: v2 does not pass as v1; original v1 still verifies (fixture)',async()=>{
  const r1=receipt(); const r2=receipt(manifest(ALTERED,2));
  assert.equal((await verifyDigest(r1,digestBytes(ALTERED),proofReader(r1))).status,'mismatch');
  assert.equal((await verifyDigest(r1,digestBytes(ORIGINAL),proofReader(r1))).status,'verified');
  assert.equal((await verifyDigest(r2,digestBytes(ALTERED),proofReader(r2))).status,'verified');
});
test('T6: changed complete receipt is caught by previously pinned fingerprint',async()=>{
  const r1=receipt(); const r2=receipt(manifest(),OTHER_TAR);
  const v=await verifyDigest(r2,digestBytes(ORIGINAL),proofReader(r2),receiptDigest(r1));
  assert.equal(v.status,'mismatch'); assert.equal(v.code,'receipt_changed');
});
test('T6: proof for a different TAR, chain, or version is never accepted',async()=>{
  const r=receipt();
  for(const patch of [{tarId:OTHER_TAR,contract:'0x'+'2'.repeat(40)},{chainId:'1'},{version:2,contractVersion:1}]){
    const v=await verifyDigest(r,digestBytes(ORIGINAL),{read:async()=>({...proof(r),...patch})});
    assert.equal(v.status,'unavailable'); assert.equal(v.code,'reference_mismatch');
  }
});
test('T8: matching bytes without reachable chain proof are unavailable, not verified',async()=>{
  const v=await verifyDigest(receipt(),digestBytes(ORIGINAL),{read:async()=>{throw new Error('secret token: NEVER_SHOW');}});
  assert.equal(v.status,'unavailable'); assert.equal(v.code,'proof_unavailable');
  assert.ok(!JSON.stringify(v).includes('NEVER_SHOW'));
});
test('T8: missing file is unavailable, not a fraud accusation',async()=>{
  assert.equal((await verifyFile(receipt(),'/definitely-not-a-chainlogic-file',proofReader())).status,'unavailable');
});
test('Receipt cannot be issued on API success alone',async()=>{
  await assert.rejects(confirmReceipt(receipt(),{read:async()=>{throw new Error('offline');}}));
  await assert.rejects(confirmReceipt(receipt(),{read:async()=>({...proof(),checksum:'0x'+'0'.repeat(64)})}),errorCode('manifest_not_anchored'));
});
test('Snapshot protects file digest from mutation while awaiting RPC',async()=>{
  const r=receipt(); const digest={...digestBytes(ALTERED)};
  const v=await verifyDigest(r,digest,{read:async()=>{
    digest.sha256=r.manifest.fileSha256;digest.size=r.manifest.fileSize;return proof(r);
  }});
  assert.equal(v.status,'mismatch');
});
test('Snapshot protects receipt from mutation while awaiting RPC',async()=>{
  const r=JSON.parse(JSON.stringify(receipt()));
  const reader={read:async()=>{r.manifest.fileSha256=digestBytes(ALTERED).sha256;return proof();}};
  assert.equal((await verifyDigest(r,digestBytes(ALTERED),reader)).status,'mismatch');
});
test('Malformed proof or invalid receipt never yields a positive result',async()=>{
  const r=receipt();
  for(const p of [{},null,{...proof(),checksum:'bad'},{...proof(),blockNumber:'-1'}]){
    assert.equal((await verifyDigest(r,digestBytes(ORIGINAL),{read:async()=>p})).status,'unavailable');
  }
  assert.equal((await verifyDigest({...r,kind:'wrong'},digestBytes(ORIGINAL),proofReader())).status,'unavailable');
});
test('a malformed block height cannot yield an integrity verdict',async()=>{
 const r=receipt(), recorded=proof(r);
 const verified=await verifyDigest(r,digestBytes(ORIGINAL),{read:async()=>({...recorded,blockNumber:0})});
 assert.equal(verified.status,'unavailable');assert.equal(verified.code,'invalid_proof');
});
