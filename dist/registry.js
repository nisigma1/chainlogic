import { ChainLogicError, canonicalManifest, checksum, fail, manifestChecksum, parseManifest, parseTarId, record, version } from './core.js';
import { requestJson, trustedEndpoint } from './http.js';
export function parseTarRecord(input) {
    const r = record(input);
    if (r.id === '')
        fail('registration_pending');
    const ref = parseTarId(r.id);
    const m = parseManifest(r.data);
    const v = version(r.version);
    const sum = checksum(r.checksum);
    if (m.revision !== v)
        fail('revision_mismatch');
    if (manifestChecksum(m) !== sum)
        fail('manifest_mismatch');
    return Object.freeze({ tarId: ref.tarId, version: v, manifest: m, checksum: sum });
}
/** Versioned adapter for Compellio DCAP.Web. The tested image and update fix are
 * recorded in evidence/live-local.
 * One shared instance serializes writes. This is NOT a distributed lock.
 * After an ambiguous write ALL later writes stop until operator reconciliation.
 */
export class RegistryClient {
    base;
    fetcher;
    timeoutMs;
    #writeTimeoutMs;
    #tail = Promise.resolve();
    #uncertainWrite;
    constructor(endpoint, options = {}) {
        this.base = trustedEndpoint(endpoint);
        if (this.base.pathname !== '/')
            fail('registry_base_must_be_origin');
        this.fetcher = options.fetcher ?? globalThis.fetch;
        this.timeoutMs = options.timeoutMs ?? 10_000;
        this.#writeTimeoutMs = options.timeoutMs ?? 25_000;
    }
    get requiresReconciliation() { return this.#uncertainWrite !== undefined; }
    /** Call after the exact write has been confirmed through Registry and RPC. */
    acceptReconciledProof(proof) {
        const write = this.#uncertainWrite;
        if (write && write.tarId === proof.tarId && write.revision === proof.version && write.checksum === proof.checksum) {
            this.#uncertainWrite = undefined;
        }
    }
    async checkCreateReadiness(chainId) {
        // Use the same read-only, empty TAR probe as the local launcher.
        const emptyVersion = `urn:tar:eip155.${chainId}:0x${'0'.repeat(40)}:1`;
        const url = new URL(`api/v1/TAR/version/${encodeURIComponent(emptyVersion)}`, this.base);
        try {
            await requestJson(this.fetcher, url, {}, this.timeoutMs);
        }
        catch (error) {
            if (error instanceof ChainLogicError && error.code === 'http_404')
                return;
        }
        fail('registry_unavailable');
    }
    async read(tarId, requestedVersion) {
        const ref = parseTarId(tarId);
        const v = version(requestedVersion);
        // The actual controller splits on ':', despite its XML comment saying semicolon.
        const url = new URL(`api/v1/TAR/version/${encodeURIComponent(`${ref.tarId}:${v}`)}`, this.base);
        const r = parseTarRecord((await requestJson(this.fetcher, url, {}, this.timeoutMs)).data);
        if (r.tarId !== ref.tarId || r.version !== v)
            fail('reference_mismatch');
        return r;
    }
    /** Only for optimistic WRITE preconditions; verification never uses latest. */
    async readLatest(tarId) {
        const ref = parseTarId(tarId);
        const url = new URL(`api/v1/TAR/${encodeURIComponent(ref.tarId)}`, this.base);
        const r = parseTarRecord((await requestJson(this.fetcher, url, {}, this.timeoutMs)).data);
        if (r.tarId !== ref.tarId)
            fail('reference_mismatch');
        return r;
    }
    create(input) {
        const manifest = parseManifest(input); // Immutable copy BEFORE it enters the queue.
        if (manifest.revision !== 1)
            fail('new_document_must_start_at_one');
        return this.#write('POST', 'api/v1/TAR', manifest);
    }
    update(tarId, input) {
        const ref = parseTarId(tarId);
        const manifest = parseManifest(input);
        if (manifest.revision < 2)
            fail('invalid_update_revision');
        return this.#write('PUT', `api/v1/TAR/${encodeURIComponent(ref.tarId)}`, manifest, ref.tarId);
    }
    #write(method, path, manifest, expectedTar) {
        const run = async () => {
            if (this.requiresReconciliation)
                fail('reconciliation_required');
            try {
                const response = await requestJson(this.fetcher, new URL(path, this.base), {
                    method, headers: { 'content-type': 'application/json', accept: 'application/json' }, body: canonicalManifest(manifest),
                }, this.#writeTimeoutMs);
                if (response.status !== 201)
                    fail('unexpected_write_response');
                const result = parseTarRecord(response.data);
                if (expectedTar && result.tarId !== expectedTar)
                    fail('reference_mismatch');
                if (result.version !== manifest.revision || manifestChecksum(result.manifest) !== manifestChecksum(manifest))
                    fail('write_payload_mismatch');
                return result;
            }
            catch (error) {
                // A lost response may follow a successful transaction. NEVER retry blindly.
                this.#uncertainWrite = { tarId: expectedTar, revision: manifest.revision, checksum: manifestChecksum(manifest) };
                if (error instanceof ChainLogicError && error.code === 'registration_pending')
                    throw error;
                throw new ChainLogicError('write_outcome_unknown', { cause: error });
            }
        };
        const queued = this.#tail.then(run);
        this.#tail = queued.catch(() => undefined);
        return queued;
    }
}
//# sourceMappingURL=registry.js.map