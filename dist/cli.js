#!/usr/bin/env node
import { open } from 'node:fs/promises';
import { ChainLogicError, digestFile, fail, manifestFromDigest, MAX_JSON_BYTES, parseStrictJson } from './core.js';
import { EvmProofReader } from './rpc.js';
import { verifyFile } from './verify.js';
import { parseEnvelope } from './service.js';
/** Read-only CLI. Network endpoints come from explicit operator configuration. */
async function main() {
    const [command, ...args] = process.argv.slice(2);
    if (command === 'manifest' && args.length === 1) {
        console.log(JSON.stringify({ status: 'not_registered', manifest: manifestFromDigest(await digestFile(args[0])) }, null, 2));
        return 0;
    }
    if (command !== 'verify' || (args.length !== 4 && args.length !== 6) || args[2] !== '--rpc' || (args.length === 6 && args[4] !== '--receipt-digest')) {
        console.error('Usage: node dist/cli.js manifest <file>\n       node dist/cli.js verify <file> <saved-receipt.json> --rpc <trusted-url> [--receipt-digest <pinned-sha256>]');
        return 2;
    }
    const handle = await open(args[1], 'r');
    let receipt;
    try {
        const info = await handle.stat();
        if (!info.isFile() || info.size > MAX_JSON_BYTES)
            fail('invalid_receipt_file');
        const bytes = Buffer.alloc(MAX_JSON_BYTES + 1);
        let used = 0;
        while (used < bytes.length) {
            const chunk = await handle.read(bytes, used, bytes.length - used, used);
            if (chunk.bytesRead === 0)
                break;
            used += chunk.bytesRead;
        }
        if (used > MAX_JSON_BYTES)
            fail('json_too_large');
        receipt = parseStrictJson(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, used)));
    }
    finally {
        await handle.close();
    }
    let expected = args[5];
    if (receipt && typeof receipt === 'object' && 'format' in receipt) {
        const exported = parseEnvelope(receipt);
        if (exported.environment !== 'live')
            fail('demo_receipt_is_not_on_chain_evidence');
        receipt = exported.receipt;
        expected ??= exported.receiptDigest;
    }
    const outcome = await verifyFile(receipt, args[0], new EvmProofReader(args[3]), expected);
    console.log(JSON.stringify({ ...outcome, warning: 'Integrity only; does not establish legal identity, truth of an invoice, or public-chain finality. Trust the original receipt and chosen RPC provider.' }, null, 2));
    return outcome.status === 'verified' ? 0 : outcome.status === 'mismatch' ? 1 : 2;
}
main().then(code => { process.exitCode = code; }).catch(error => {
    console.error(JSON.stringify({ status: 'unavailable', code: error instanceof ChainLogicError ? error.code : 'input_unavailable' }));
    process.exitCode = 2;
});
//# sourceMappingURL=cli.js.map