// Writes synthetic data to an explicitly selected local test Registry. Never retries a write.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { RegistryClient } from '../dist/registry.js';
import { EvmProofReader } from '../dist/rpc.js';
import { SubmissionCoordinator } from '../dist/submission.js';
import { digestBytes, manifestFromDigest } from '../dist/core.js';
import { verifyDigest } from '../dist/verify.js';

const exec = promisify(execFile);
const { CHAINLOGIC_REGISTRY: registryUrl, CHAINLOGIC_RPC: rpcUrl,
  CHAINLOGIC_ALLOW_TEST_WRITE: allow, CHAINLOGIC_EXPECTED_CHAIN_ID: chainId } = process.env;

function loopback(url) {
  if (!url) return false;
  const parsed = new URL(url);
  return parsed.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
}

async function run() {
  if (allow !== 'yes' || !['1337', '31337'].includes(chainId) || !loopback(registryUrl) || !loopback(rpcUrl)) {
    throw new Error('Configure explicit loopback Registry and RPC endpoints, local test chain ID and write opt-in.');
  }
  const rpc = new EvmProofReader(rpcUrl);
  assert.equal(await rpc.networkId(), chainId, 'Configured RPC chain must match before the first write.');
  const registry = new RegistryClient(registryUrl);
  const coordinator = new SubmissionCoordinator(registry, rpc);
  const fixtures = new URL('../fixtures/', import.meta.url);
  const path = name => fileURLToPath(new URL(name, fixtures));
  const original = await readFile(path('raporti-v1.txt'));
  const next = await readFile(path('raporti-v2.txt'));
  const changed = Buffer.from(original);
  changed[0] ^= 1;
  const manifest = manifestFromDigest(digestBytes(original));

  const submit = async (m, prior) => {
    const result = await coordinator.submit(randomUUID(), m, prior);
    if (result.status !== 'confirmed') {
      throw new Error('Unconfirmed write for document ' + m.documentId + ' revision ' + m.revision +
        '. Inspect the Registry before any retry.');
    }
    return result;
  };
  const one = await submit(manifest);
  const pinnedBefore = await registry.read(one.receipt.tarId, 1);
  assert.equal(pinnedBefore.checksum, one.receipt.manifestChecksum);
  const two = await submit(manifestFromDigest(digestBytes(next), manifest.documentId, 2), one.receipt);
  const pinnedAfter = await registry.read(one.receipt.tarId, 1);
  const pinnedTwo = await registry.read(two.receipt.tarId, 2);
  assert.deepEqual(pinnedAfter, pinnedBefore);
  assert.equal(two.receipt.tarId, one.receipt.tarId);
  assert.equal(pinnedTwo.checksum, two.receipt.manifestChecksum);
  assert.deepEqual(await registry.readLatest(two.receipt.tarId), pinnedTwo);

  const results = {
    v1AfterV2: await verifyDigest(one.receipt, digestBytes(original), rpc, one.receiptDigest),
    oneByteChange: await verifyDigest(one.receipt, digestBytes(changed), rpc, one.receiptDigest),
    v2AgainstV1: await verifyDigest(one.receipt, digestBytes(next), rpc, one.receiptDigest),
    v2: await verifyDigest(two.receipt, digestBytes(next), rpc, two.receiptDigest),
  };
  assert.deepEqual(Object.values(results).map(r => r.status), ['verified','mismatch','mismatch','verified']);

  const dir = await mkdtemp(join(tmpdir(), 'chainlogic-cli-live-'));
  let cli;
  try {
    const receiptFile = join(dir, 'receipt.json');
    await writeFile(receiptFile, JSON.stringify(one.receipt));
    const verifyCli = async (file, url) => {
      const args = [fileURLToPath(new URL('../dist/cli.js', import.meta.url)), 'verify', file,
        receiptFile, '--rpc', url, '--receipt-digest', one.receiptDigest];
      try {
        const {stdout} = await exec(process.execPath, args);
        return {exitCode: 0, status: JSON.parse(stdout).status};
      } catch (error) {
        return {exitCode: error.code, status: JSON.parse(error.stdout || error.stderr).status};
      }
    };
    cli = [await verifyCli(path('raporti-v1.txt'), rpcUrl), await verifyCli(path('raporti-ndryshuar.txt'), rpcUrl),
      await verifyCli(path('raporti-v1.txt'), 'http://127.0.0.1:1')];
    assert.deepEqual(cli.map(r => [r.exitCode, r.status]), [[0,'verified'],[1,'mismatch'],[2,'unavailable']]);
  } finally {
    await rm(dir, {recursive:true, force:true});
  }
  console.log(JSON.stringify({environment:'local Compellio Registry and local EVM', chainId, node:process.version,
    registryProcedure:['create','read version 1','update','read version 1 again','read version 2','read latest'],
    first:one, second:two, results, cli}, null, 2));
}
run().catch(error => {console.error(error.message); process.exitCode=2;});
