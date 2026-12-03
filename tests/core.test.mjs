import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import canonicalize from '../vendor/canonicalize.js';
import { digestBytes, digestFile, manifestFromDigest, parseManifest, parseReceipt, parseStrictJson, manifestChecksum, receiptDigest, parseTarId, MAX_FILE_BYTES } from '../dist/core.js';
import { ORIGINAL, DOCUMENT, manifest, receipt, errorCode } from './helpers.mjs';

test('SHA-256 matches the published abc known-answer vector', () => {
  assert.equal(digestBytes(Buffer.from('abc')).sha256, 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});
test('T1: manifest binds bytes and exact size, and contains no name/path/identity', () => {
  const m = manifest();
  assert.deepEqual(Object.keys(m).sort(), ['documentId','fileSha256','fileSize','revision','schemaVersion']);
  assert.equal(m.fileSize, ORIGINAL.length);
  assert.equal(m.fileSha256, createHash('sha256').update(ORIGINAL).digest('hex'));
  assert.ok(Object.isFrozen(m));
});
test('JCS: key order does not change the manifest checksum', () => {
  const m = manifest();
  const reversed = Object.fromEntries(Object.entries(m).reverse());
  assert.equal(manifestChecksum(m), manifestChecksum(reversed));
  assert.equal(canonicalize(m), `{"documentId":"${DOCUMENT}","fileSha256":"${m.fileSha256}","fileSize":${m.fileSize},"revision":1,"schemaVersion":1}`);
});
test('JCS RFC 8785 numeric and escaping example', () => {
  const input = JSON.parse('{"numbers":[333333333.33333329,1E30,4.50,2e-3,0.000000000000000000000000001],"string":"€$\\u000f\\nA\'B\\\"\\\\\\\\\\\"/","literals":[null,true,false]}');
  assert.equal(canonicalize(input), '{"literals":[null,true,false],"numbers":[333333333.3333333,1e+30,4.5,0.002,1e-27],"string":"€$\\u000f\\nA\'B\\\"\\\\\\\\\\\"/"}');
});
test('JCS rejects non-finite numbers and lone surrogates', () => {
  for (const value of [NaN, Infinity, -Infinity]) assert.throws(() => canonicalize({ value }));
  assert.throws(() => canonicalize({ value: '\uD800' }));
  assert.throws(() => canonicalize({ '\uDC00': 'x' }));
});
test('Manifest validation rejects extra fields and unsupported schema', () => {
  assert.throws(() => parseManifest({ ...manifest(), privateUrl: 'https://secret.example' }), errorCode('unexpected_fields'));
  assert.throws(() => parseManifest({ ...manifest(), schemaVersion: 2 }), errorCode('invalid_manifest'));
});
test('Manifest validation rejects empty, oversized and unsafe file sizes', () => {
  for (const fileSize of [0,-1,1.5,NaN,Infinity,MAX_FILE_BYTES+1,Number.MAX_SAFE_INTEGER+1]) {
    assert.throws(() => parseManifest({ ...manifest(), fileSize }));
  }
  assert.throws(() => digestBytes(Buffer.alloc(0)), errorCode('invalid_file_size'));
});
test('Manifest validation rejects wrong hashes and non-opaque document IDs', () => {
  assert.throws(() => parseManifest({ ...manifest(), fileSha256: 'abc' }));
  assert.throws(() => parseManifest({ ...manifest(), documentId: 'client@example.com' }));
  for (const revision of [0,-1,1.5,2147483648,'1']) assert.throws(() => parseManifest({ ...manifest(), revision }));
});
test('Manifest rejects accessors, inherited classes and symbols', () => {
  const m = { ...manifest() };
  Object.defineProperty(m, 'fileSize', { get() { throw new Error('must not execute'); } });
  assert.throws(() => parseManifest(m), errorCode('invalid_manifest'));
  assert.throws(() => parseManifest(Object.create(manifest())));
  assert.throws(() => parseManifest({ ...manifest(), [Symbol('secret')]: 1 }));
});
test('Receipt is immutable and round-trips through strict JSON', () => {
  const r = receipt();
  assert.deepEqual(parseReceipt(parseStrictJson(JSON.stringify(r))), r);
  assert.ok(Object.isFrozen(r)); assert.ok(Object.isFrozen(r.manifest));
  assert.equal(receiptDigest(r), receiptDigest(parseReceipt(JSON.parse(JSON.stringify(r)))));
});
test('T4: altered manifest cannot use the original receipt checksum', () => {
  const r = receipt();
  assert.throws(() => parseReceipt({ ...r, manifest: { ...r.manifest, fileSize: r.manifest.fileSize+1 } }), errorCode('manifest_mismatch'));
});
test('T6: receipt cannot mix network, address and version', () => {
  const r = receipt();
  assert.throws(() => parseReceipt({ ...r, chainId: '1' }), errorCode('reference_mismatch'));
  assert.throws(() => parseReceipt({ ...r, contract: '0x'+'2'.repeat(40) }), errorCode('reference_mismatch'));
  assert.throws(() => parseReceipt({ ...r, version: 2, contractVersion: 1 }), errorCode('revision_mismatch'));
  assert.throws(() => parseReceipt({ ...r, rpcUrl: 'http://169.254.169.254' }), errorCode('unexpected_fields'));
});
test('TAR parser rejects zero, overflow, injected path and noncanonical chain', () => {
  for (const tar of [null,'urn:tar:eip155.01:'+'1'.repeat(40),'urn:tar:eip155.1:'+'0'.repeat(40),'urn:tar:eip155.1:'+'1'.repeat(40)+'/secret','urn:tar:eip155.'+(2n**256n)+':'+'1'.repeat(40)]) assert.throws(() => parseTarId(tar));
});
test('Strict JSON rejects duplicate and escaped-duplicate keys at any depth', () => {
  for (const text of ['{"a":1,"a":2}','{"a":1,"\\u0061":2}','{"x":{"a":1,"a":2}}','[{"a":1,"a":2}]']) assert.throws(() => parseStrictJson(text), errorCode('duplicate_json_key'));
});
test('Strict JSON permits repeated names in distinct objects and escapes in strings', () => {
  const v = { a: [{ x: '"{a}:x"' }, { x: '\\' }], b: 'A😀' };
  assert.deepEqual(parseStrictJson(JSON.stringify(v)), v);
});
test('Strict JSON rejects bad Unicode, depth, size and invalid syntax', () => {
  assert.throws(() => parseStrictJson('{"a":"\\uD800"}'), errorCode('invalid_unicode'));
  assert.throws(() => parseStrictJson('{"\\uDC00":1}'), errorCode('invalid_unicode'));
  assert.throws(() => parseStrictJson('['.repeat(17)+'0'+']'.repeat(17)), errorCode('json_too_deep'));
  assert.throws(() => parseStrictJson('"'+'a'.repeat(20)+'"', 10), errorCode('json_too_large'));
  assert.throws(() => parseStrictJson('{broken'), errorCode('invalid_json'));
});
test('T3: replacement at the same path is detected by hashing actual file bytes', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'chainlogic-file-'));
  try {
    const path = join(dir,'same-name.txt');
    await writeFile(path, ORIGINAL); const first = await digestFile(path);
    await writeFile(path, Buffer.from(ORIGINAL.toString().replace('1200','9200')));
    const second = await digestFile(path);
    assert.equal(first.size,second.size); assert.notEqual(first.sha256,second.sha256);
  } finally { await rm(dir,{recursive:true,force:true}); }
});
test('File digest rejects directories, missing files and empty files', async () => {
  const dir=await mkdtemp(join(tmpdir(),'chainlogic-path-'));
  try {
    await writeFile(join(dir,'empty'),'');
    for (const path of [dir,join(dir,'missing'),join(dir,'empty')]) await assert.rejects(digestFile(path));
    if (process.platform === 'win32') {
      await symlink(dir,join(dir,'junction'),'junction');
      await assert.rejects(digestFile(join(dir,'junction')),errorCode('file_unavailable'));
    }
  } finally { await rm(dir,{recursive:true,force:true}); }
});
test('File digest rejects a final symlink to a regular file', async t => {
  const dir=await mkdtemp(join(tmpdir(),'chainlogic-link-'));
  try {
    await writeFile(join(dir,'real'),ORIGINAL);
    try { await symlink(join(dir,'real'),join(dir,'link'),'file'); }
    catch (error) {
      if (process.platform !== 'win32' || error.code !== 'EPERM') throw error;
      t.skip('Windows account cannot create a file symlink. Run this case on Linux.');
      return;
    }
    await assert.rejects(digestFile(join(dir,'link')),errorCode('file_unavailable'));
  } finally { await rm(dir,{recursive:true,force:true}); }
});
test('Regression: Registry version 1 explicitly maps to contract version 0',()=>{
  const r=receipt();assert.equal(r.version,1);assert.equal(r.contractVersion,0);
  assert.throws(()=>parseReceipt({...r,contractVersion:1}),errorCode('contract_version_mismatch'));
  assert.throws(()=>parseReceipt({...r,contractVersion:undefined}),errorCode('contract_version_mismatch'));
});
test('Regression: preserve exact Registry wire ID, with or without 0x prefix',()=>{
  for(const address of ['ab'.repeat(20),'0x'+'Ab'.repeat(20)]){
    const id='urn:tar:eip155.31337:'+address;
    const r=parseTarId(id);assert.equal(r.tarId,id);assert.equal(r.contract,'0x'+'ab'.repeat(20));
  }
});
