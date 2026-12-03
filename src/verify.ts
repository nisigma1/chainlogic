import { ChainLogicError, checksum, digestFile, fail, parseReceipt, parseReference, receiptDigest, type ChainProof, type FileDigest, type ProofReader, type Receipt, type TarReference } from './core.js';

export interface Verification {
  readonly status: 'verified' | 'mismatch' | 'unavailable';
  readonly code: string;
  readonly scope: 'registered-byte-integrity-only';
  readonly proof?: ChainProof;
}
function result(status: Verification['status'], code: string, proof?: ChainProof): Verification {
  return Object.freeze({ status, code, scope: 'registered-byte-integrity-only', ...(proof ? { proof } : {}) });
}
function proofMatches(ref: TarReference, input: ChainProof): ChainProof {
  const p = parseReference(input);
  if (p.tarId !== ref.tarId || p.chainId !== ref.chainId || p.contract !== ref.contract || p.version !== ref.version || p.contractVersion !== ref.contractVersion) fail('reference_mismatch');
  if (typeof input.blockNumber !== 'string' || !/^(?:0|[1-9][0-9]{0,77})$/.test(input.blockNumber)) fail('invalid_proof');
  return Object.freeze({ ...p, checksum: checksum(input.checksum), blockNumber: input.blockNumber, blockHash: checksum(input.blockHash) });
}
export async function verifyDigest(
  input: unknown, file: FileDigest, reader: ProofReader, expectedReceiptDigest?: string,
): Promise<Verification> {
  let receipt: Receipt;
  let fileSnapshot: FileDigest;
  try {
    receipt = parseReceipt(input);
    if (expectedReceiptDigest !== undefined) {
      if (!/^[0-9a-f]{64}$/.test(expectedReceiptDigest)) fail('invalid_receipt_fingerprint');
      if (receiptDigest(receipt) !== expectedReceiptDigest) return result('mismatch', 'receipt_changed');
    }
    if (!/^[0-9a-f]{64}$/.test(file.sha256) || !Number.isSafeInteger(file.size) || file.size < 1) fail('invalid_file_digest');
    fileSnapshot = Object.freeze({ sha256: file.sha256, size: file.size });
  } catch (error) {
    return result('unavailable', error instanceof ChainLogicError ? error.code : 'invalid_input');
  }
  // No green result without independent chain evidence, even when the file hash matches.
  let proof: ChainProof;
  try { proof = proofMatches(receipt, await reader.read(receipt)); }
  catch (error) { return result('unavailable', error instanceof ChainLogicError ? error.code : 'proof_unavailable'); }
  if (proof.checksum !== receipt.manifestChecksum) return result('mismatch', 'manifest_not_anchored', proof);
  if (receipt.manifest.fileSha256 !== fileSnapshot.sha256 || receipt.manifest.fileSize !== fileSnapshot.size) return result('mismatch', 'file_changed', proof);
  return result('verified', 'file_matches_pinned_version', proof);
}
export async function verifyFile(input: unknown, path: string, reader: ProofReader, expectedReceiptDigest?: string): Promise<Verification> {
  try { return await verifyDigest(input, await digestFile(path), reader, expectedReceiptDigest); }
  catch (error) { return result('unavailable', error instanceof ChainLogicError ? error.code : 'file_unavailable'); }
}

/** Only issue a usable receipt AFTER the chain has independently matched the API payload. */
export async function confirmReceipt(input: unknown, reader: ProofReader): Promise<{ receipt: Receipt; proof: ChainProof }> {
  const receipt = parseReceipt(input);
  const proof = proofMatches(receipt, await reader.read(receipt));
  if (proof.checksum !== receipt.manifestChecksum) fail('manifest_not_anchored');
  return Object.freeze({ receipt, proof });
}
