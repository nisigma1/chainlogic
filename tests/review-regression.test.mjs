import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../dist/store.js';
import { createApp } from '../dist/server.js';
import { DemoBackend, LiveBackend } from '../dist/service.js';
import { EvmProofReader } from '../dist/rpc.js';

test('successful operator and auditor role switches do not exhaust the failed-login budget', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'chainlogic-review-login-'));
  const store = new Store(dir, 'demo');
  const accounts = store.provisionTestAccounts('Synthetic rehearsal');
  const app = createApp(store, new DemoBackend(store));
  const origin = await app.listen();
  t.after(async () => {
    await app.close();
    store.close();
    await rm(dir, { recursive: true, force: true });
  });
  let cookie = '';
  for (let i = 0; i < 14; i++) {
    const response = await fetch(origin + '/api/login', {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json', cookie },
      body: JSON.stringify(accounts[i % accounts.length]),
    });
    assert.equal(response.status, 200, `valid login ${i+1}`);
    cookie = response.headers.get('set-cookie').split(';')[0];
    assert.equal((await response.json()).ok, true);
  }
});

test('write-enabled application configuration rejects a remote Registry or RPC before network I/O', () => {
  const registry = 'http://127.0.0.1:16060';
  const rpc = 'http://127.0.0.1:18545';
  const remote = 'https://example.invalid';
  assert.throws(() => new LiveBackend(remote, rpc, '31337'));
  assert.throws(() => new LiveBackend(registry, remote, '31337'));
  assert.doesNotThrow(() => new LiveBackend(registry, rpc, '31337'));
  assert.doesNotThrow(() => new EvmProofReader(remote));
});
