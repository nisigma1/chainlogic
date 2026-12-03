import { ChainLogicError, canonicalManifest, checksum, fail, manifestChecksum, parseManifest, parseTarId, record, version, type ChainProof, type Manifest } from './core.js';
import { requestJson, trustedEndpoint, type Fetch } from './http.js';

export interface TarRecord {
  readonly tarId: string;
  readonly version: number;
  readonly manifest: Manifest;
  readonly checksum: string;
}
export interface RegistryOptions { fetcher?: Fetch; timeoutMs?: number; }
export function parseTarRecord(input: unknown): TarRecord {
  const r = record(input);
  if (r.id === '') fail('registration_pending');
  const ref = parseTarId(r.id);
  const m = parseManifest(r.data);
  const v = version(r.version);
  const sum = checksum(r.checksum);
  if (m.revision !== v) fail('revision_mismatch');
  if (manifestChecksum(m) !== sum) fail('manifest_mismatch');
  return Object.freeze({ tarId: ref.tarId, version: v, manifest: m, checksum: sum });
}

/** Versioned adapter for Compellio DCAP.Web. The tested image and update fix are
 * recorded in evidence/live-local.
 * One shared instance serializes writes. This is NOT a distributed lock.
 * After an ambiguous write ALL later writes stop until operator reconciliation.
 */
export class RegistryClient {
  readonly base: URL;
  readonly fetcher: Fetch;
  readonly timeoutMs: number;
  #writeTimeoutMs: number;
  #tail: Promise<unknown> = Promise.resolve();
  #uncertainWrite: { tarId: string | undefined; revision: number; checksum: string } | undefined;
  constructor(endpoint: string, options: RegistryOptions = {}) {
    this.base = trustedEndpoint(endpoint);
    if (this.base.pathname !== '/') fail('registry_base_must_be_origin');
    this.fetcher = options.fetcher ?? globalThis.fetch;
    this.timeoutMs = options.timeoutMs ?? 10_000;
    this.#writeTimeoutMs = options.timeoutMs ?? 25_000;
  }
  get requiresReconciliation(): boolean { return this.#uncertainWrite !== undefined; }
  /** Call after the exact write has been confirmed through Registry and RPC. */
  acceptReconciledProof(proof: ChainProof): void {
    const write = this.#uncertainWrite;
    if (write && write.tarId === proof.tarId && write.revision === proof.version && write.checksum === proof.checksum) {
      this.#uncertainWrite = undefined;
    }
  }
  async checkCreateReadiness(chainId: string): Promise<void> {
    // Use the same read-only, empty TAR probe as the local launcher.
    const emptyVersion = `urn:tar:eip155.${chainId}:0x${'0'.repeat(40)}:1`;
    const url = new URL(`api/v1/TAR/version/${encodeURIComponent(emptyVersion)}`, this.base);
    try {
      await requestJson(this.fetcher, url, {}, this.timeoutMs);
    } catch (error) {
      if (error instanceof ChainLogicError && error.code === 'http_404') return;
    }
    fail('registry_unavailable');
  }
  async read(tarId: string, requestedVersion: number): Promise<TarRecord> {
    const ref = parseTarId(tarId);
    const v = version(requestedVersion);
    // The actual controller splits on ':', despite its XML comment saying semicolon.
    const url = new URL(`api/v1/TAR/version/${encodeURIComponent(`${ref.tarId}:${v}`)}`, this.base);
    const r = parseTarRecord((await requestJson(this.fetcher, url, {}, this.timeoutMs)).data);
    if (r.tarId !== ref.tarId || r.version !== v) fail('reference_mismatch');
    return r;
  }
  /** Only for optimistic WRITE preconditions; verification never uses latest. */
  async readLatest(tarId: string): Promise<TarRecord> {
    const ref = parseTarId(tarId);
    const url = new URL(`api/v1/TAR/${encodeURIComponent(ref.tarId)}`, this.base);
    const r = parseTarRecord((await requestJson(this.fetcher, url, {}, this.timeoutMs)).data);
    if (r.tarId !== ref.tarId) fail('reference_mismatch');
    return r;
  }
  create(input: Manifest): Promise<TarRecord> {
    const manifest = parseManifest(input); // Immutable copy BEFORE it enters the queue.
    if (manifest.revision !== 1) fail('new_document_must_start_at_one');
    return this.#write('POST', 'api/v1/TAR', manifest);
  }
  update(tarId: string, input: Manifest): Promise<TarRecord> {
    const ref = parseTarId(tarId);
    const manifest = parseManifest(input);
    if (manifest.revision < 2) fail('invalid_update_revision');
    return this.#write('PUT', `api/v1/TAR/${encodeURIComponent(ref.tarId)}`, manifest, ref.tarId);
  }
  #write(method: 'POST' | 'PUT', path: string, manifest: Manifest, expectedTar?: string): Promise<TarRecord> {
    const run = async (): Promise<TarRecord> => {
      if (this.requiresReconciliation) fail('reconciliation_required');
      try {
        const response = await requestJson(this.fetcher, new URL(path, this.base), {
          method, headers: { 'content-type': 'application/json', accept: 'application/json' }, body: canonicalManifest(manifest),
        }, this.#writeTimeoutMs);
        if (response.status !== 201) fail('unexpected_write_response');
        const result = parseTarRecord(response.data);
        if (expectedTar && result.tarId !== expectedTar) fail('reference_mismatch');
        if (result.version !== manifest.revision || manifestChecksum(result.manifest) !== manifestChecksum(manifest)) fail('write_payload_mismatch');
        return result;
      } catch (error) {
        // A lost response may follow a successful transaction. NEVER retry blindly.
        this.#uncertainWrite = {tarId: expectedTar, revision: manifest.revision, checksum: manifestChecksum(manifest)};
        if (error instanceof ChainLogicError && error.code === 'registration_pending') throw error;
        throw new ChainLogicError('write_outcome_unknown', { cause: error });
      }
    };
    const queued = this.#tail.then(run);
    this.#tail = queued.catch(() => undefined);
    return queued;
  }
}
