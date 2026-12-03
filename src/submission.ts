import { fail, manifestChecksum, parseManifest, parseReceipt, parseTarId, receiptDigest, type Manifest, type ProofReader, type Receipt } from './core.js';
import { RegistryClient } from './registry.js';
import { confirmReceipt } from './verify.js';

export type SubmissionState =
  | { readonly status: 'confirmed'; readonly receipt: Receipt; readonly receiptDigest: string }
  | { readonly status: 'needs_reconciliation'; readonly code: 'submission_outcome_unconfirmed' };
interface Job { fingerprint: string; promise: Promise<SubmissionState>; }

/** In-process coordinator only. Do not use across server workers or restarts yet.
 * Single-process deduplication is tested; durable idempotency is explicitly pending.
 * An unresolved operation stops all further writes, rather than guessing success.
 */
export class SubmissionCoordinator {
  #jobs = new Map<string, Job>();
  #tail: Promise<unknown> = Promise.resolve();
  #lastReceipts = new Map<string, string>();
  #uncertain = false;
  constructor(private readonly registry: RegistryClient, private readonly reader: ProofReader) {}
  get requiresReconciliation(): boolean { return this.#uncertain || this.registry.requiresReconciliation; }
  submit(key: string, input: Manifest, priorInput?: Receipt): Promise<SubmissionState> {
    if (!/^[A-Za-z0-9_-]{12,128}$/.test(key)) fail('invalid_idempotency_key');
    const manifest = parseManifest(input);
    const prior = priorInput ? parseReceipt(priorInput) : undefined;
    if (prior) {
      if (prior.manifest.documentId !== manifest.documentId || prior.version + 1 !== manifest.revision) fail('revision_conflict');
    } else if (manifest.revision !== 1) fail('previous_receipt_required');
    const fingerprint = `${manifestChecksum(manifest)}:${prior ? receiptDigest(prior) : 'new'}`;
    const existing = this.#jobs.get(key);
    if (existing) {
      if (existing.fingerprint !== fingerprint) fail('idempotency_conflict');
      return existing.promise;
    }
    if (this.#jobs.size >= 1000) fail('submission_capacity_reached');
    const run = async (): Promise<SubmissionState> => {
      if (this.requiresReconciliation) fail('reconciliation_required');
      const previousFingerprint = this.#lastReceipts.get(manifest.documentId);
      if (previousFingerprint && (!prior || receiptDigest(prior) !== previousFingerprint)) fail('revision_conflict');
      // Before updating, ensure the previously accepted version still resolves correctly.
      if (prior) {
        const old = await this.registry.readLatest(prior.tarId);
        if (old.version !== prior.version || old.checksum !== prior.manifestChecksum) fail('revision_conflict');
      }
      try {
        const r = prior ? await this.registry.update(prior.tarId, manifest) : await this.registry.create(manifest);
        const ref = parseTarId(r.tarId);
        const { receipt } = await confirmReceipt({ kind: 'chainlogic-receipt/v1', ...ref, version: r.version, contractVersion: r.version - 1, manifest: r.manifest, manifestChecksum: r.checksum }, this.reader);
        const digest = receiptDigest(receipt);
        this.#lastReceipts.set(manifest.documentId, digest);
        return Object.freeze({ status: 'confirmed', receipt, receiptDigest: digest });
      } catch {
        this.#uncertain = true;
        return Object.freeze({ status: 'needs_reconciliation', code: 'submission_outcome_unconfirmed' });
      }
    };
    const promise = this.#tail.then(run);
    this.#tail = promise.catch(() => undefined);
    this.#jobs.set(key, { fingerprint, promise });
    return promise;
  }
}
