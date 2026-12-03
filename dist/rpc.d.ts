import { type ChainProof, type ProofReader, type TarReference } from './core.js';
import { type Fetch } from './http.js';
export declare const GET_CHECKSUM_SELECTOR = "0x4c9c2757";
export declare const TOTAL_VERSIONS_SELECTOR = "0x0644f83a";
/** Read-only proof reader: fixed version, fixed block, configured RPC endpoint.
 * It does not trust/follow URLs embedded in a receipt or smart-contract dataUri.
 * A JSON-RPC provider is still a trust boundary; this is not a light-client proof.
 */
export declare class EvmProofReader implements ProofReader {
    #private;
    readonly endpoint: URL;
    readonly fetcher: Fetch;
    readonly timeoutMs: number;
    constructor(endpoint: string, options?: {
        fetcher?: Fetch;
        timeoutMs?: number;
    });
    networkId(): Promise<string>;
    read(input: TarReference): Promise<ChainProof>;
}
