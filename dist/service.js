import { randomBytes, randomUUID } from 'node:crypto';
import { ChainLogicError, canonicalManifest, digestBytes, fail, manifestChecksum, manifestFromDigest, parseManifest, parseReceipt, parseStrictJson, parseTarId, receiptDigest, sha256 } from './core.js';
import { RegistryClient } from './registry.js';
import { EvmProofReader } from './rpc.js';
import { confirmReceipt, verifyDigest } from './verify.js';
export class LiveBackend {
    expectedChainId;
    mode = 'live';
    registry;
    reader;
    constructor(registry, rpc, expectedChainId) {
        this.expectedChainId = expectedChainId;
        if (!['1337', '31337'].includes(expectedChainId))
            fail('only_local_test_chain_supported');
        this.registry = new RegistryClient(registry);
        this.reader = new EvmProofReader(rpc);
        for (const endpoint of [this.registry.base, this.reader.endpoint]) {
            if (!['127.0.0.1', '[::1]', 'localhost'].includes(endpoint.hostname))
                fail('local_endpoints_required');
        }
    }
    async read(ref) {
        if (ref.chainId !== this.expectedChainId)
            fail('wrong_network');
        const [record, proof] = await Promise.all([
            this.registry.read(ref.tarId, ref.version),
            this.reader.read(ref),
        ]);
        if (record.checksum !== proof.checksum)
            fail('registry_chain_disagreement');
        return proof;
    }
    async prepareRegistration(manifest, prior) {
        if (await this.reader.networkId() !== this.expectedChainId)
            fail('wrong_network');
        if (prior) {
            const latest = await this.registry.readLatest(prior.tarId);
            if (latest.version !== prior.version || latest.checksum !== prior.manifestChecksum)
                fail('revision_conflict');
        }
        else
            await this.registry.checkCreateReadiness(this.expectedChainId);
        return async () => {
            const r = prior ? await this.registry.update(prior.tarId, manifest) : await this.registry.create(manifest);
            return parseReceipt({ kind: 'chainlogic-receipt/v1', ...parseTarId(r.tarId), version: r.version, contractVersion: r.version - 1, manifest: r.manifest, manifestChecksum: r.checksum });
        };
    }
    async register(manifest, prior) {
        const write = await this.prepareRegistration(manifest, prior);
        return write();
    }
    acceptReconciledProof(proof) {
        this.registry.acceptReconciledProof(proof);
    }
}
/** Explicit simulator. It NEVER claims to be Compellio or an actual blockchain. */
export class DemoBackend {
    store;
    mode = 'demo';
    available = true; // Used only by tests; there is no public toggle endpoint.
    constructor(store) {
        this.store = store;
        if (store.mode !== 'demo')
            fail('environment_mismatch');
    }
    async register(manifest, prior) {
        if (!this.available)
            fail('demo_proof_unavailable');
        const tarId = prior?.tarId ?? `urn:tar:eip155.31337:0x${randomBytes(20).toString('hex')}`;
        const sum = manifestChecksum(manifest);
        this.store.db.prepare('INSERT INTO demo_proofs VALUES (?,?,?)').run(tarId, manifest.revision, sum);
        return parseReceipt({ kind: 'chainlogic-receipt/v1', ...parseTarId(tarId), version: manifest.revision, contractVersion: manifest.revision - 1, manifest, manifestChecksum: sum });
    }
    async read(ref) {
        if (!this.available)
            fail('demo_proof_unavailable');
        const p = this.store.db.prepare('SELECT checksum FROM demo_proofs WHERE tar_id=? AND version=?').get(ref.tarId, ref.version);
        if (!p)
            fail('demo_proof_unavailable');
        return { ...ref, checksum: String(p.checksum), blockNumber: '0', blockHash: `0x${'0'.repeat(64)}` };
    }
}
export function envelope(mode, receipt) { return { format: 'chainlogic-export/v1', environment: mode, receipt, receiptDigest: receiptDigest(receipt) }; }
export function parseEnvelope(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input))
        fail('invalid_export');
    const e = input;
    if (e.format !== 'chainlogic-export/v1' || !['demo', 'live'].includes(String(e.environment)) || Object.keys(e).sort().join(',') !== 'environment,format,receipt,receiptDigest')
        fail('invalid_export');
    const receipt = parseReceipt(e.receipt);
    if (e.receiptDigest !== receiptDigest(receipt))
        fail('receipt_changed');
    return { format: 'chainlogic-export/v1', environment: e.environment, receipt, receiptDigest: e.receiptDigest };
}
export function validateFile(filename, bytes) {
    digestBytes(bytes);
    if (filename.length < 1 || filename.length > 180 || /[\x00-\x1f\x7f<>:"/\\|?*\u202a-\u202e\u2066-\u2069]/.test(filename) ||
        /[. ]$/.test(filename) || /^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:[ .]|$)/i.test(filename))
        fail('invalid_filename');
    const ext = filename.toLowerCase().split('.').at(-1), b = Buffer.from(bytes);
    if (ext === 'pdf') {
        if (!b.subarray(0, 5).equals(Buffer.from('%PDF-')))
            fail('file_format_mismatch');
    }
    else if (ext === 'png') {
        if (!b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])))
            fail('file_format_mismatch');
    }
    else if (ext === 'jpg' || ext === 'jpeg') {
        if (b[0] !== 255 || b[1] !== 216 || b[2] !== 255)
            fail('file_format_mismatch');
    }
    else if (['txt', 'csv', 'json'].includes(ext ?? '')) {
        try {
            new TextDecoder('utf-8', { fatal: true }).decode(b);
        }
        catch {
            fail('file_format_mismatch');
        }
        if (b.includes(0))
            fail('file_format_mismatch');
    }
    else
        fail('unsupported_file_type');
}
export class DocumentService {
    store;
    backend;
    tail = Promise.resolve();
    constructor(store, backend) {
        this.store = store;
        this.backend = backend;
        if (store.mode !== backend.mode)
            fail('environment_mismatch');
    }
    submit(input) {
        const snapshot = { ...input, bytes: Uint8Array.from(input.bytes) };
        const promise = this.tail.then(() => this.execute(snapshot));
        this.tail = promise.catch(() => undefined);
        return promise;
    }
    outcome(v) { return { documentId: v.document_id, revision: v.revision, filename: v.filename, status: v.status, environment: this.backend.mode, ...(v.status === 'confirmed' && v.receipt ? { export: envelope(this.backend.mode, parseReceipt(JSON.parse(v.receipt))) } : { code: 'submission_outcome_unconfirmed' }) }; }
    registrationStatus(userId, projectId, key) {
        this.store.access(userId, projectId, true);
        if (!/^[A-Za-z0-9_-]{12,128}$/.test(key))
            fail('invalid_idempotency_key');
        const v = this.store.priorJob(userId, key);
        if (!v || this.store.document(v.document_id).project_id !== projectId)
            fail('not_found');
        return this.outcome(v);
    }
    async recheckRegistration(userId, id, revision) {
        const d = this.store.document(id);
        this.store.access(userId, d.project_id, true);
        const v = this.store.versionMetadata(id, revision);
        if (v.status !== 'uncertain')
            return this.outcome(v);
        const previous = revision > 1 ? this.store.versionMetadata(id, revision - 1) : undefined;
        const prior = previous?.status === 'confirmed' && previous.receipt ? parseReceipt(parseStrictJson(previous.receipt)) : undefined;
        const candidate = v.receipt ? parseReceipt(parseStrictJson(v.receipt)) : undefined;
        const reference = candidate ?? prior;
        if (!reference)
            return { ...this.outcome(v), code: 'no_retained_reference' };
        const manifest = parseManifest(parseStrictJson(v.manifest));
        if (manifest.documentId !== id || manifest.revision !== revision ||
            (candidate && manifestChecksum(candidate.manifest) !== manifestChecksum(manifest)) ||
            (revision > 1 && (!prior || prior.tarId !== reference.tarId)))
            fail('reference_mismatch');
        const { receipt, proof } = await confirmReceipt({
            kind: 'chainlogic-receipt/v1', ...parseTarId(reference.tarId), version: revision, contractVersion: revision - 1,
            manifest, manifestChecksum: manifestChecksum(manifest),
        }, this.backend);
        const reconciled = this.store.transaction(() => {
            if (this.store.versionMetadata(id, revision).status !== 'uncertain')
                return false;
            this.store.confirm(id, revision, receipt);
            this.store.event(d.project_id, userId, 'submission_reconciled', id, revision, 'read_only_operator_reconciliation');
            return true;
        });
        if (reconciled)
            this.backend.acceptReconciledProof?.(proof);
        return this.outcome(this.store.versionMetadata(id, revision));
    }
    async execute(u) {
        this.store.access(u.userId, u.projectId, true);
        if (!/^[A-Za-z0-9_-]{12,128}$/.test(u.key))
            fail('invalid_idempotency_key');
        if (u.title.trim().length < 1 || u.title.length > 160 || /[\x00-\x1f\x7f]/.test(u.title))
            fail('invalid_title');
        validateFile(u.filename, u.bytes);
        const digest = digestBytes(u.bytes);
        const fingerprint = sha256(JSON.stringify([u.projectId, u.documentId ?? '', u.expectedRevision ?? 0, u.title, u.filename, digest]));
        const job = this.store.priorJob(u.userId, u.key);
        if (job) {
            if (job.fingerprint !== fingerprint)
                fail('idempotency_conflict');
            return this.outcome(job);
        }
        if (this.store.uncertain)
            fail('reconciliation_required');
        const used = this.store.db.prepare('SELECT COALESCE(SUM(length(v.file)),0) AS size FROM versions v JOIN documents d ON d.id=v.document_id WHERE d.project_id=?').get(u.projectId);
        if (Number(used?.size) + u.bytes.byteLength > 500 * 1024 * 1024)
            fail('storage_quota_reached');
        if (!u.documentId && Number(this.store.db.prepare('SELECT COUNT(*) AS n FROM documents WHERE project_id=?').get(u.projectId)?.n) >= 200)
            fail('document_limit_reached');
        let prior;
        let revision = 1;
        const id = u.documentId ?? randomUUID();
        if (u.documentId) {
            const d = this.store.document(id);
            if (d.project_id !== u.projectId)
                fail('not_found');
            const latest = this.store.db.prepare('SELECT MAX(revision) AS revision FROM versions WHERE document_id=?').get(id);
            const current = Number(latest?.revision);
            if (current >= 50)
                fail('version_limit_reached');
            if (u.expectedRevision !== current)
                fail('revision_conflict');
            const old = this.store.versionMetadata(id, current);
            if (!old.receipt || old.status !== 'confirmed')
                fail('reconciliation_required');
            prior = parseReceipt(JSON.parse(old.receipt));
            revision = current + 1;
        }
        const manifest = manifestFromDigest(digest, id, revision), now = new Date().toISOString();
        // Read-only preconditions can fail before any transaction is possible. Only
        // reserve and enter the uncertainty window when the write can actually start.
        const write = this.backend.prepareRegistration
            ? await this.backend.prepareRegistration(manifest, prior)
            : () => this.backend.register(manifest, prior);
        this.store.transaction(() => {
            if (!u.documentId)
                this.store.db.prepare('INSERT INTO documents VALUES (?,?,?,?)').run(id, u.projectId, u.title.trim(), now);
            this.store.db.prepare('INSERT INTO versions VALUES (?,?,?,?,?,?,NULL,NULL,?,?,?,?)').run(id, revision, u.filename, u.bytes, canonicalManifest(manifest), 'pending', u.userId, u.key, fingerprint, now);
            this.store.event(u.projectId, u.userId, 'submission_started', id, revision);
        });
        try {
            const receipt = await write();
            // Check again at the boundary: backend output cannot issue a receipt for different bytes.
            if (manifestChecksum(receipt.manifest) !== manifestChecksum(manifest))
                fail('write_payload_mismatch');
            // Retain the candidate reference BEFORE the RPC check, without exposing an export.
            this.store.db.prepare("UPDATE versions SET receipt=? WHERE document_id=? AND revision=? AND status='pending'").run(JSON.stringify(parseReceipt(receipt)), id, revision);
            await confirmReceipt(receipt, this.backend);
            this.store.transaction(() => { this.store.confirm(id, revision, receipt); this.store.event(u.projectId, u.userId, 'submission_confirmed', id, revision, this.backend.mode); });
        }
        catch (error) {
            const failure = error instanceof ChainLogicError
                ? (error.cause instanceof ChainLogicError ? error.cause.code : error.code)
                : 'internal_error';
            this.store.transaction(() => {
                this.store.db.prepare("UPDATE versions SET status='uncertain' WHERE document_id=? AND revision=?").run(id, revision);
                this.store.event(u.projectId, u.userId, 'submission_uncertain', id, revision, 'manual_reconciliation_required:' + failure);
            });
        }
        return this.outcome(this.store.versionMetadata(id, revision));
    }
    issuedReference(userId, exported, linked) {
        const e = parseEnvelope(exported);
        if (e.environment !== this.backend.mode)
            fail('environment_mismatch');
        const d = this.store.document(e.receipt.manifest.documentId);
        this.store.access(userId, d.project_id);
        // A digest carried in an import is self-asserted. Bind it to the actual
        // version issued to this project. The offline CLI uses the auditor's own pin.
        const submitted = this.store.db.prepare('SELECT status,receipt_digest,filename FROM versions WHERE document_id=? AND revision=?').get(d.id, e.receipt.version);
        if (submitted?.status !== 'confirmed' || typeof submitted.receipt_digest !== 'string')
            fail('version_unconfirmed');
        if (linked && (d.id !== linked.documentId || e.receipt.version !== linked.revision))
            fail('linked_version_mismatch');
        return { e, d, digest: submitted.receipt_digest, filename: String(submitted.filename) };
    }
    verificationReference(userId, exported, pin, linked) {
        const { e, d, digest, filename } = this.issuedReference(userId, exported, linked);
        if (pin !== digest || e.receiptDigest !== digest)
            fail('receipt_changed');
        return { documentId: d.id, title: d.title, revision: e.receipt.version, filename };
    }
    async verify(userId, exported, bytes, pin, linked) {
        const { e, d, digest } = this.issuedReference(userId, exported, linked);
        if (pin !== undefined && (pin !== digest || e.receiptDigest !== digest))
            fail('receipt_changed');
        const file = typeof bytes === 'function' ? await bytes() : bytes;
        const result = await verifyDigest(e.receipt, digestBytes(file), this.backend, digest);
        this.store.event(d.project_id, userId, 'verification', d.id, e.receipt.version, `${result.status}:${result.code}`);
        return { ...result, environment: this.backend.mode };
    }
}
//# sourceMappingURL=service.js.map