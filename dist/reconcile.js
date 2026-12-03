/** Offline operator action: confirm a known outcome. Never creates/retries a TAR. */
import { Store } from './store.js';
import { RegistryClient } from './registry.js';
import { EvmProofReader } from './rpc.js';
import { ChainLogicError, fail, manifestChecksum, parseManifest, parseReceipt, parseStrictJson, parseTarId } from './core.js';
import { confirmReceipt } from './verify.js';
let store;
try {
    const [id, revisionText, tar] = process.argv.slice(2), revision = Number(revisionText);
    const network = process.env.CHAINLOGIC_EXPECTED_CHAIN_ID;
    if (!id || !tar || !Number.isSafeInteger(revision) || revision < 1 || !network || !['31337', '1337'].includes(network) || !process.env.CHAINLOGIC_REGISTRY || !process.env.CHAINLOGIC_RPC || !process.env.CHAINLOGIC_DATA_DIR)
        fail('usage_reconcile_document_revision_tar_with_explicit_live_config');
    if (parseTarId(tar).chainId !== network)
        fail('wrong_network');
    store = new Store(process.env.CHAINLOGIC_DATA_DIR, 'live'); // Refuses while server holds the data lock.
    const v = store.version(id, revision);
    if (v.status !== 'uncertain')
        fail('only_uncertain_version_can_be_reconciled');
    const manifest = parseManifest(parseStrictJson(v.manifest));
    if (v.receipt && parseReceipt(parseStrictJson(v.receipt)).tarId !== tar)
        fail('reference_mismatch');
    if (revision > 1) {
        const previous = store.version(id, revision - 1);
        if (previous.status !== 'confirmed' || !previous.receipt || parseReceipt(parseStrictJson(previous.receipt)).tarId !== tar)
            fail('reference_mismatch');
    }
    const registry = new RegistryClient(process.env.CHAINLOGIC_REGISTRY), reader = new EvmProofReader(process.env.CHAINLOGIC_RPC);
    const record = await registry.read(tar, revision);
    if (record.checksum !== manifestChecksum(manifest))
        fail('reconciliation_manifest_mismatch');
    const { receipt } = await confirmReceipt({ kind: 'chainlogic-receipt/v1', ...parseTarId(record.tarId), version: revision, contractVersion: revision - 1, manifest, manifestChecksum: record.checksum }, reader);
    const d = store.document(id);
    store.transaction(() => { store.confirm(id, revision, receipt); store.event(d.project_id, v.user_id, 'submission_reconciled', id, revision, 'read_only_operator_reconciliation'); });
    console.log(JSON.stringify({ status: 'confirmed', documentId: id, revision, warning: 'No retry transaction was sent.' }));
}
catch (error) {
    console.error(JSON.stringify({ status: 'unavailable', code: error instanceof ChainLogicError ? error.code : 'reconciliation_failed' }));
    process.exitCode = 2;
}
finally {
    store?.close();
}
//# sourceMappingURL=reconcile.js.map