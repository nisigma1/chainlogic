import { Store, type Mode } from './store.js';
import { type ChainProof, type Manifest, type ProofReader, type Receipt, type TarReference } from './core.js';
import { type Verification } from './verify.js';
type Registration = () => Promise<Receipt>;
export interface Backend extends ProofReader {
    readonly mode: Mode;
    register(manifest: Manifest, prior?: Receipt): Promise<Receipt>;
    prepareRegistration?(manifest: Manifest, prior?: Receipt): Promise<Registration>;
    acceptReconciledProof?(proof: ChainProof): void;
}
export declare class LiveBackend implements Backend {
    private expectedChainId;
    readonly mode: "live";
    private registry;
    private reader;
    constructor(registry: string, rpc: string, expectedChainId: string);
    read(ref: TarReference): Promise<ChainProof>;
    prepareRegistration(manifest: Manifest, prior?: Receipt): Promise<Registration>;
    register(manifest: Manifest, prior?: Receipt): Promise<Receipt>;
    acceptReconciledProof(proof: ChainProof): void;
}
/** Explicit simulator. It NEVER claims to be Compellio or an actual blockchain. */
export declare class DemoBackend implements Backend {
    private store;
    readonly mode: "demo";
    available: boolean;
    constructor(store: Store);
    register(manifest: Manifest, prior?: Receipt): Promise<Receipt>;
    read(ref: TarReference): Promise<ChainProof>;
}
export interface Envelope {
    format: 'chainlogic-export/v1';
    environment: Mode;
    receipt: Receipt;
    receiptDigest: string;
}
export declare function envelope(mode: Mode, receipt: Receipt): Envelope;
export declare function parseEnvelope(input: unknown): Envelope;
export declare function validateFile(filename: string, bytes: Uint8Array): void;
export interface Upload {
    userId: string;
    projectId: string;
    title: string;
    filename: string;
    bytes: Uint8Array;
    key: string;
    documentId?: string;
    expectedRevision?: number;
}
type LinkedVersion = {
    documentId: string;
    revision: number;
};
export declare class DocumentService {
    readonly store: Store;
    readonly backend: Backend;
    private tail;
    constructor(store: Store, backend: Backend);
    submit(input: Upload): Promise<object>;
    private outcome;
    registrationStatus(userId: string, projectId: string, key: string): {
        export: Envelope;
        documentId: string;
        revision: number;
        filename: string;
        status: "pending" | "confirmed" | "uncertain";
        environment: Mode;
    } | {
        code: string;
        documentId: string;
        revision: number;
        filename: string;
        status: "pending" | "confirmed" | "uncertain";
        environment: Mode;
    };
    recheckRegistration(userId: string, id: string, revision: number): Promise<{
        export: Envelope;
        documentId: string;
        revision: number;
        filename: string;
        status: "pending" | "confirmed" | "uncertain";
        environment: Mode;
    } | {
        code: string;
        documentId: string;
        revision: number;
        filename: string;
        status: "pending" | "confirmed" | "uncertain";
        environment: Mode;
    }>;
    private execute;
    private issuedReference;
    verificationReference(userId: string, exported: unknown, pin: string, linked?: LinkedVersion): {
        documentId: string;
        title: string;
        revision: number;
        filename: string;
    };
    verify(userId: string, exported: unknown, bytes: Uint8Array | (() => Promise<Uint8Array>), pin?: string, linked?: LinkedVersion): Promise<Verification & {
        environment: Mode;
    }>;
}
export {};
