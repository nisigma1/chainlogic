import { DatabaseSync } from 'node:sqlite';
import { type Receipt } from './core.js';
export type Mode = 'demo' | 'live';
export type Role = 'operator' | 'auditor';
export interface User {
    id: string;
    email: string;
    name: string;
    salt: string;
    password_hash: string;
}
export interface Session {
    id: string;
    user_id: string;
    csrf: string;
    expires_at: number;
    name: string;
    email: string;
}
export interface VersionRow {
    document_id: string;
    revision: number;
    filename: string;
    file: Uint8Array;
    manifest: string;
    status: 'pending' | 'confirmed' | 'uncertain';
    receipt: string | null;
    receipt_digest: string | null;
    user_id: string;
    idem_key: string;
    fingerprint: string;
    created_at: string;
}
export type VersionMetadata = Omit<VersionRow, 'file'>;
export interface DocumentRow {
    id: string;
    project_id: string;
    title: string;
    created_at: string;
}
/** One application process per private directory. Do not share across machines or workers. */
export declare class Store {
    readonly mode: Mode;
    readonly db: DatabaseSync;
    readonly directory: string;
    private readonly lockPath;
    private readonly lease;
    private closed;
    constructor(directory: string, mode: Mode);
    private releaseLease;
    close(): void;
    transaction<T>(fn: () => T): T;
    addUser(email: string, name: string, password: string): string;
    provisionTestAccounts(title: string): {
        email: string;
        password: string;
    }[];
    user(email: string): User | undefined;
    session(id: string): Session | undefined;
    projects(userId: string): object[];
    access(userId: string, projectId: string, write?: boolean): Role;
    document(id: string): DocumentRow;
    version(id: string, revision: number): VersionRow;
    versionMetadata(id: string, revision: number): VersionMetadata;
    priorJob(user: string, key: string): VersionMetadata | undefined;
    get uncertain(): boolean;
    event(project: string, user: string, action: string, document?: string | null, revision?: number | null, detail?: string): void;
    confirm(id: string, revision: number, input: Receipt): void;
}
