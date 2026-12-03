export declare class ChainLogicError extends Error {
    readonly code: string;
    constructor(code: string, options?: ErrorOptions);
}
export declare const MAX_FILE_BYTES: number;
export declare const MAX_JSON_BYTES: number;
export interface Manifest {
    readonly schemaVersion: 1;
    readonly documentId: string;
    readonly revision: number;
    readonly fileSha256: string;
    readonly fileSize: number;
}
export interface TarReference {
    readonly tarId: string;
    readonly chainId: string;
    readonly contract: string;
    readonly version: number;
    readonly contractVersion: number;
}
export interface Receipt extends TarReference {
    readonly kind: 'chainlogic-receipt/v1';
    readonly manifest: Manifest;
    readonly manifestChecksum: string;
}
export interface FileDigest {
    readonly sha256: string;
    readonly size: number;
}
export interface ChainProof extends TarReference {
    readonly checksum: string;
    readonly blockNumber: string;
    readonly blockHash: string;
}
export interface ProofReader {
    read(ref: TarReference): Promise<ChainProof>;
}
export declare function fail(code: string): never;
export declare function record(input: unknown, code?: string): Record<string, unknown>;
export declare function exactKeys(value: Record<string, unknown>, expected: readonly string[]): void;
export declare function version(value: unknown): number;
export declare function checksum(value: unknown): string;
export declare function chainId(value: unknown): string;
export declare function parseTarId(value: unknown): Omit<TarReference, 'version' | 'contractVersion'>;
export declare function parseReference(input: unknown): TarReference;
export declare function parseManifest(input: unknown): Manifest;
export declare function sha256(bytes: Uint8Array | string): string;
export declare function digestBytes(bytes: Uint8Array): FileDigest;
export declare function manifestFromDigest(digest: FileDigest, documentId?: string, revision?: number): Manifest;
export declare function canonicalManifest(manifest: Manifest): string;
export declare function manifestChecksum(manifest: Manifest): string;
export declare function parseReceipt(input: unknown): Receipt;
export declare function receiptDigest(receipt: Receipt): string;
/** Reject ambiguous duplicate keys before external JSON reaches the model.
 * JSON.parse validates syntax; this scanner checks names, depth and Unicode.
 * This is input validation, not a replacement for JCS canonicalization.
 */
export declare function parseStrictJson(text: string, maxBytes?: number): unknown;
/** Read one open file descriptor so a path swap cannot change what is hashed. */
export declare function digestFile(path: string): Promise<FileDigest>;
