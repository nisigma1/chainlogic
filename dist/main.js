import { Store } from './store.js';
import { DemoBackend, LiveBackend } from './service.js';
import { createApp } from './server.js';
import { resolve } from 'node:path';
import { ChainLogicError, fail } from './core.js';
process.umask(0o077);
let store;
try {
    const mode = process.env.CHAINLOGIC_MODE;
    if (mode !== 'demo' && mode !== 'live')
        fail('set_CHAINLOGIC_MODE_demo_or_live');
    if (mode === 'live' && (!process.env.CHAINLOGIC_REGISTRY || !process.env.CHAINLOGIC_RPC || !['1337', '31337'].includes(process.env.CHAINLOGIC_EXPECTED_CHAIN_ID ?? '') || process.env.CHAINLOGIC_ALLOW_TEST_WRITE !== 'yes'))
        fail('live_endpoints_and_test_write_opt_in_required');
    const publicOrigin = process.env.CHAINLOGIC_PUBLIC_ORIGIN;
    if (publicOrigin !== undefined && (mode !== 'live' || !process.env.CHAINLOGIC_DATA_DIR))
        fail('public_trial_requires_live_and_explicit_storage');
    const port = Number(process.env.PORT ?? 4173);
    if (!Number.isInteger(port) || port < 1024 || port > 65535)
        fail('invalid_port');
    store = new Store(resolve(process.env.CHAINLOGIC_DATA_DIR ?? `.local/${mode}`), mode);
    const empty = !store.db.prepare('SELECT 1 FROM users LIMIT 1').get();
    if (empty && mode === 'live')
        fail('live_accounts_must_be_provisioned_offline');
    if (empty) {
        const accounts = store.provisionTestAccounts('Projekti demonstrues · Dokumentacion OJQ');
        console.log('DEMO VETËM LOKALE. Llogari sintetike; fjalëkalimet shfaqen vetëm në krijimin e parë.');
        for (const { email, password } of accounts)
            console.log(`${email}  ${password}`);
    }
    const backend = mode === 'demo' ? new DemoBackend(store) : new LiveBackend(process.env.CHAINLOGIC_REGISTRY, process.env.CHAINLOGIC_RPC, process.env.CHAINLOGIC_EXPECTED_CHAIN_ID);
    const app = createApp(store, backend, process.env.CHAINLOGIC_LOCAL_ANVIL === 'yes', publicOrigin);
    const origin = await app.listen(port);
    console.log(`ChainLogic 0.3.1-local.1 | ${mode === 'demo' ? 'SIMULATOR — jo Compellio/blockchain' : 'LIVE — endpoint-e të konfiguruara; jo garanci finaliteti'} | ${origin}`);
    console.log(publicOrigin ? 'Provë me skedarë sintetikë. Qasja web përmes një proxy HTTPS. Ctrl+C ndal serverin.' : 'Mos ekspozo në internet. Skedarë sintetikë vetëm. Ctrl+C ndal serverin.');
    let stopping = false;
    const stop = async () => { if (stopping)
        return; stopping = true; await app.close(); store.close(); process.exit(0); };
    process.once('SIGINT', () => void stop());
    process.once('SIGTERM', () => void stop());
}
catch (e) {
    try {
        store?.close();
    }
    finally {
        console.error(e instanceof ChainLogicError ? e.code : 'startup_failed');
        process.exitCode = 1;
    }
}
//# sourceMappingURL=main.js.map