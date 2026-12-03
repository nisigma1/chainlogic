import { createHash, randomUUID } from 'node:crypto';
import { lstat, open } from 'node:fs/promises';
import { constants } from 'node:fs';
import canonicalize from '../vendor/canonicalize.js';

export class ChainLogicError extends Error {
  constructor(public readonly code: string, options?: ErrorOptions) { super(code, options); this.name = 'ChainLogicError'; }
}
export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_JSON_BYTES = 128 * 1024;
const MAX_VERSION = 2_147_483_647; // DCAP.Web currently accepts Int32 versions.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const DIGEST = /^[0-9a-f]{64}$/;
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
  readonly version: number; // Registry version (1-based).
  readonly contractVersion: number; // TAR smart-contract index (0-based).
}
export interface Receipt extends TarReference {
  readonly kind: 'chainlogic-receipt/v1';
  readonly manifest: Manifest;
  readonly manifestChecksum: string;
}
export interface FileDigest { readonly sha256: string; readonly size: number; }
export interface ChainProof extends TarReference {
  readonly checksum: string;
  readonly blockNumber: string;
  readonly blockHash: string;
}
export interface ProofReader { read(ref: TarReference): Promise<ChainProof>; }

export function fail(code: string): never { throw new ChainLogicError(code); }
export function record(input: unknown, code = 'invalid_object'): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail(code);
  const proto = Object.getPrototypeOf(input);
  if (proto !== Object.prototype && proto !== null) fail(code);
  const descriptors = Object.getOwnPropertyDescriptors(input);
  if (Object.values(descriptors).some(d => d.get || d.set) || Object.getOwnPropertySymbols(input).length) fail(code);
  return input as Record<string, unknown>;
}
export function exactKeys(value: Record<string, unknown>, expected: readonly string[]): void {
  const actual = Object.getOwnPropertyNames(value).sort();
  if (actual.length !== expected.length || actual.join('\0') !== [...expected].sort().join('\0')) fail('unexpected_fields');
}
export function version(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1 || value > MAX_VERSION) fail('invalid_version');
  return value;
}
export function checksum(value: unknown): string {
  if (typeof value !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(value)) fail('invalid_checksum');
  return value.toLowerCase();
}
export function chainId(value: unknown): string {
  if (typeof value !== 'string' || !/^[1-9][0-9]{0,77}$/.test(value) || BigInt(value) >= (1n << 256n)) fail('invalid_chain_id');
  return value;
}
export function parseTarId(value: unknown): Omit<TarReference, 'version' | 'contractVersion'> {
  if (typeof value !== 'string') fail('invalid_tar_id');
  const m = /^urn:tar:eip155\.([1-9][0-9]{0,77}):(?:0x)?([0-9a-fA-F]{40})$/.exec(value);
  if (!m || /^0{40}$/.test(m[2]!)) fail('invalid_tar_id');
  const id = chainId(m[1]);
  const address = m[2]!.toLowerCase();
  return Object.freeze({ tarId: value, chainId: id, contract: `0x${address}` });
}
export function parseReference(input: unknown): TarReference {
  const r = record(input);
  const parsed = parseTarId(r.tarId);
  if (r.chainId !== parsed.chainId || r.contract !== parsed.contract) fail('reference_mismatch');
  const v = version(r.version);
  if (r.contractVersion !== v - 1) fail('contract_version_mismatch');
  return Object.freeze({ ...parsed, version: v, contractVersion: v - 1 });
}
export function parseManifest(input: unknown): Manifest {
  const m = record(input, 'invalid_manifest');
  exactKeys(m, ['schemaVersion', 'documentId', 'revision', 'fileSha256', 'fileSize']);
  if (m.schemaVersion !== 1 || typeof m.documentId !== 'string' || !UUID.test(m.documentId)) fail('invalid_manifest');
  if (typeof m.fileSha256 !== 'string' || !DIGEST.test(m.fileSha256)) fail('invalid_file_digest');
  if (typeof m.fileSize !== 'number' || !Number.isSafeInteger(m.fileSize) || m.fileSize < 1 || m.fileSize > MAX_FILE_BYTES) fail('invalid_file_size');
  return Object.freeze({ schemaVersion: 1, documentId: m.documentId, revision: version(m.revision), fileSha256: m.fileSha256, fileSize: m.fileSize });
}
export function sha256(bytes: Uint8Array | string): string { return createHash('sha256').update(bytes).digest('hex'); }
export function digestBytes(bytes: Uint8Array): FileDigest {
  if (!(bytes instanceof Uint8Array) || !bytes.byteLength || bytes.byteLength > MAX_FILE_BYTES) fail('invalid_file_size');
  return Object.freeze({ sha256: sha256(bytes), size: bytes.byteLength });
}
export function manifestFromDigest(digest: FileDigest, documentId: string = randomUUID(), revision = 1): Manifest {
  return parseManifest({ schemaVersion: 1, documentId, revision, fileSha256: digest.sha256, fileSize: digest.size });
}
export function canonicalManifest(manifest: Manifest): string { return canonicalize(parseManifest(manifest))!; }
export function manifestChecksum(manifest: Manifest): string {
  return `0x${sha256(canonicalManifest(manifest))}`;
}
export function parseReceipt(input: unknown): Receipt {
  const r = record(input, 'invalid_receipt');
  exactKeys(r, ['kind', 'tarId', 'chainId', 'contract', 'version', 'contractVersion', 'manifest', 'manifestChecksum']);
  if (r.kind !== 'chainlogic-receipt/v1') fail('invalid_receipt');
  const ref = parseReference(r);
  const manifest = parseManifest(r.manifest);
  const digest = checksum(r.manifestChecksum);
  // For this product one TAR version corresponds to one document revision.
  if (ref.version !== manifest.revision) fail('revision_mismatch');
  if (digest !== manifestChecksum(manifest)) fail('manifest_mismatch');
  return Object.freeze({ kind: 'chainlogic-receipt/v1', ...ref, manifest, manifestChecksum: digest });
}
export function receiptDigest(receipt: Receipt): string { return sha256(canonicalize(parseReceipt(receipt))!); }

/** Reject ambiguous duplicate keys before external JSON reaches the model.
 * JSON.parse validates syntax; this scanner checks names, depth and Unicode.
 * This is input validation, not a replacement for JCS canonicalization.
 */
export function parseStrictJson(text: string, maxBytes = MAX_JSON_BYTES): unknown {
  if (Buffer.byteLength(text, 'utf8') > maxBytes) fail('json_too_large');
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { fail('invalid_json'); }
  const stack: (Set<string> | null)[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '{' || c === '[') {
      stack.push(c === '{' ? new Set() : null);
      if (stack.length > 16) fail('json_too_deep');
    } else if (c === '}' || c === ']') { stack.pop(); }
    else if (c === '"') {
      const start = i++;
      while (i < text.length) {
        if (text[i] === '\\') i += 2;
        else if (text[i] === '"') break;
        else i++;
      }
      const token: string = JSON.parse(text.slice(start, i + 1));
      // UTF-16 surrogate validation without normalizing Unicode.
      for (let j = 0; j < token.length; j++) {
        const u = token.charCodeAt(j);
        if (u >= 0xD800 && u <= 0xDBFF) {
          const v = token.charCodeAt(++j);
          if (!(v >= 0xDC00 && v <= 0xDFFF)) fail('invalid_unicode');
        } else if (u >= 0xDC00 && u <= 0xDFFF) fail('invalid_unicode');
      }
      let next = i + 1;
      while (/\s/.test(text[next] ?? '') && next < text.length) next++;
      if (text[next] === ':') {
        const keys = stack.at(-1);
        if (!keys) fail('invalid_json');
        if (keys.has(token)) fail('duplicate_json_key');
        keys.add(token);
      }
    }
  }
  return parsed;
}

/** Read one open file descriptor so a path swap cannot change what is hashed. */
export async function digestFile(path: string): Promise<FileDigest> {
  let handle;
  let named;
  try {
    named = await lstat(path, { bigint: true });
    if (!named.isFile()) fail('file_unavailable');
    handle = await open(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
  }
  catch { fail('file_unavailable'); }
  try {
    const before = await handle.stat({ bigint: true });
    if (before.dev !== named.dev || before.ino !== named.ino) fail('file_changed_during_read');
    if (!before.isFile() || before.size < 1n || before.size > BigInt(MAX_FILE_BYTES)) fail('invalid_file_size');
    const hash = createHash('sha256');
    let size = 0;
    for await (const chunk of handle.createReadStream({ autoClose: false })) {
      size += chunk.length;
      if (size > MAX_FILE_BYTES) fail('invalid_file_size');
      hash.update(chunk);
    }
    const after = await handle.stat({ bigint: true });
    const finalName = await lstat(path, { bigint: true });
    if (!finalName.isFile() || finalName.dev !== after.dev || finalName.ino !== after.ino || BigInt(size) !== before.size || before.size !== after.size || before.mtimeNs !== after.mtimeNs || before.ctimeNs !== after.ctimeNs) fail('file_changed_during_read');
    return Object.freeze({ sha256: hash.digest('hex'), size });
  } catch (error) {
    if (error instanceof ChainLogicError) throw error;
    fail('file_unavailable');
  } finally { await handle.close(); }
}
