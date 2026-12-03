import { type ChainProof, type Manifest } from './core.js';
import { type Fetch } from './http.js';
export interface TarRecord {
    readonly tarId: string;
    readonly version: number;
    readonly manifest: Manifest;
    readonly checksum: string;
}
export interface RegistryOptions {
    fetcher?: Fetch;
    timeoutMs?: number;
}
export declare function parseTarRecord(input: unknown): TarRecord;
/** Versioned adapter for Compellio DCAP.Web. The tested image and update fix are
 * recorded in evidence/live-local.
 * One shared instance serializes writes. This is NOT a distributed lock.
 * After an ambiguous write ALL later writes stop until operator reconciliation.
 */
export declare class RegistryClient {
    #private;
    readonly base: URL;
    readonly fetcher: Fetch;
    readonly timeoutMs: number;
    constructor(endpoint: string, options?: RegistryOptions);
    get requiresReconciliation(): boolean;
    /** Call after the exact write has been confirmed through Registry and RPC. */
    acceptReconciledProof(proof: ChainProof): void;
    checkCreateReadiness(chainId: string): Promise<void>;
    read(tarId: string, requestedVersion: number): Promise<TarRecord>;
    /** Only for optimistic WRITE preconditions; verification never uses latest. */
    readLatest(tarId: string): Promise<TarRecord>;
    create(input: Manifest): Promise<TarRecord>;
    update(tarId: string, input: Manifest): Promise<TarRecord>;
}
