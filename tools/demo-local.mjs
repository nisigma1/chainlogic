// Synthetic demonstration only: no Compellio or blockchain connection.
import assert from 'node:assert/strict';
import { digestBytes, receiptDigest } from '../dist/core.js';
import { verifyDigest } from '../dist/verify.js';
import { ORIGINAL, ALTERED, receipt, proofReader } from '../tests/helpers.mjs';
const original = receipt();
const pinned = receiptDigest(original);
const cases = [
 ['original', ORIGINAL, proofReader(original), 'verified'],
 ['modified', ALTERED, proofReader(original), 'mismatch'],
 ['network unavailable', ORIGINAL, {read: async()=>{throw Error('offline')}}, 'unavailable']
];
console.log('SYNTHETIC FIXTURE DEMO — NOT LIVE COMPELLIO');
for (const [name, bytes, reader, expected] of cases) {
 const result = await verifyDigest(original, digestBytes(bytes), reader, pinned);
 assert.equal(result.status, expected);
 console.log(JSON.stringify({name, ...result}));
}
