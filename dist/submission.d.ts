import { type Manifest, type ProofReader, type Receipt } from './core.js';
import { RegistryClient } from './registry.js';
export type SubmissionState = {
    readonly status: 'confirmed';
    readonly receipt: Receipt;
    readonly receiptDigest: string;
} | {
    readonly status: 'needs_reconciliation';
    readonly code: 'submission_outcome_unconfirmed';
};
/** In-process coordinator only. Do not use across server workers or restarts yet.
 * Single-process deduplication is tested; durable idempotency is explicitly pending.
 * An unresolved operation stops all further writes, rather than guessing success.
 */
export declare class SubmissionCoordinator {
    #private;
    private readonly registry;
    private readonly reader;
    constructor(registry: RegistryClient, reader: ProofReader);
    get requiresReconciliation(): boolean;
    submit(key: string, input: Manifest, priorInput?: Receipt): Promise<SubmissionState>;
}
