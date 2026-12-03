// These are synthetic contract fixtures. They are NOT a live Registry or blockchain.
import { digestBytes, manifestFromDigest, manifestChecksum, parseReceipt } from '../dist/core.js';
export const ORIGINAL = Buffer.from('SYNTHETIC PROJECT REPORT\nAmount: 1200 EUR\nNot a real invoice.\n');
export const ALTERED = Buffer.from('SYNTHETIC PROJECT REPORT\nAmount: 9200 EUR\nNot a real invoice.\n');
export const DOCUMENT = '11111111-1111-4111-8111-111111111111';
export const TAR = 'urn:tar:eip155.31337:' + '1'.repeat(40);
export const OTHER_TAR = 'urn:tar:eip155.31337:' + '2'.repeat(40);
export const BLOCK = '0x' + 'b'.repeat(64);
export function manifest(bytes = ORIGINAL, revision = 1) { return manifestFromDigest(digestBytes(bytes), DOCUMENT, revision); }
export function receipt(m = manifest(), tarId = TAR) {
  const address = tarId.split(':').at(-1);
  const chainId = tarId.split(':')[2].split('.')[1];
  return parseReceipt({ kind: 'chainlogic-receipt/v1', tarId, chainId, contract: `0x${address.replace(/^0x/,'').toLowerCase()}`, version: m.revision, contractVersion: m.revision-1, manifest: m, manifestChecksum: manifestChecksum(m) });
}
export function proof(r = receipt()) { return { tarId: r.tarId, chainId: r.chainId, contract: r.contract, version: r.version, contractVersion: r.contractVersion, checksum: r.manifestChecksum, blockNumber: '10', blockHash: BLOCK }; }
export function proofReader(r = receipt()) { return { read: async () => proof(r) }; }
export function response(m = manifest(), tar = TAR) { return { id: tar, receipt: '22222222-2222-4222-8222-222222222222', data: m, checksum: manifestChecksum(m).toUpperCase().replace('0X', '0x'), version: m.revision, _sdHashes: null }; }
export const jsonResponse = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
export const errorCode = code => error => error?.code === code;
