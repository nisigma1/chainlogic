import { type ChainProof, type FileDigest, type ProofReader, type Receipt } from './core.js';
export interface Verification {
    readonly status: 'verified' | 'mismatch' | 'unavailable';
    readonly code: string;
    readonly scope: 'registered-byte-integrity-only';
    readonly proof?: ChainProof;
}
export declare function verifyDigest(input: unknown, file: FileDigest, reader: ProofReader, expectedReceiptDigest?: string): Promise<Verification>;
export declare function verifyFile(input: unknown, path: string, reader: ProofReader, expectedReceiptDigest?: string): Promise<Verification>;
/** Only issue a usable receipt AFTER the chain has independently matched the API payload. */
export declare function confirmReceipt(input: unknown, reader: ProofReader): Promise<{
    receipt: Receipt;
    proof: ChainProof;
}>;
