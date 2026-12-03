import { checksum, fail, parseReference, record, type ChainProof, type ProofReader, type TarReference } from './core.js';
import { requestJson, trustedEndpoint, type Fetch } from './http.js';

// Keccak-256 ABI method selectors; signatures read from DCAP.Web contract definition.
// No custom cryptography is used at runtime. Evidence records the source and checks.
export const GET_CHECKSUM_SELECTOR = '0x4c9c2757'; // getChecksum(uint256)
export const TOTAL_VERSIONS_SELECTOR = '0x0644f83a'; // totalVersions()
function quantity(value: unknown): bigint {
  if (typeof value !== 'string' || !/^0x(?:0|[1-9a-f][0-9a-f]*)$/.test(value) || value.length > 66) fail('invalid_rpc_quantity');
  return BigInt(value);
}
function block(input: unknown, expectedNumber: string): string {
  const b = record(input);
  if (b.number !== expectedNumber) fail('inconsistent_rpc_block');
  return checksum(b.hash);
}

/** Read-only proof reader: fixed version, fixed block, configured RPC endpoint.
 * It does not trust/follow URLs embedded in a receipt or smart-contract dataUri.
 * A JSON-RPC provider is still a trust boundary; this is not a light-client proof.
 */
export class EvmProofReader implements ProofReader {
  readonly endpoint: URL;
  readonly fetcher: Fetch;
  readonly timeoutMs: number;
  #requestId = 0;
  constructor(endpoint: string, options: { fetcher?: Fetch; timeoutMs?: number } = {}) {
    this.endpoint = trustedEndpoint(endpoint);
    this.fetcher = options.fetcher ?? globalThis.fetch;
    this.timeoutMs = options.timeoutMs ?? 10_000;
  }
  async #rpc(method: string, params: unknown[]): Promise<unknown> {
    const id = ++this.#requestId;
    const response = record((await requestJson(this.fetcher, this.endpoint, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
    }, this.timeoutMs)).data);
    if (response.jsonrpc !== '2.0' || response.id !== id || 'error' in response || !('result' in response)) fail('rpc_failure');
    return response.result;
  }
  async networkId(): Promise<string> { return (await this.#rpc('eth_chainId', []).then(quantity)).toString(); }
  async read(input: TarReference): Promise<ChainProof> {
    const ref = parseReference(input); // Snapshot before asynchronous work.
    if ((await this.#rpc('eth_chainId', []).then(quantity)).toString() !== ref.chainId) fail('wrong_network');
    const height = await this.#rpc('eth_blockNumber', []).then(quantity);
    const tag = `0x${height.toString(16)}`;
    const blockHash = block(await this.#rpc('eth_getBlockByNumber', [tag, false]), tag);
    const code = await this.#rpc('eth_getCode', [ref.contract, tag]);
    if (typeof code !== 'string' || !/^0x(?:[0-9a-fA-F]{2})+$/.test(code) || /^0x0*$/.test(code)) fail('contract_unavailable');
    const total = checksum(await this.#rpc('eth_call', [{ to: ref.contract, data: TOTAL_VERSIONS_SELECTOR }, tag]));
    if (BigInt(ref.contractVersion) >= BigInt(total)) fail('version_unavailable');
    const call = GET_CHECKSUM_SELECTOR + BigInt(ref.contractVersion).toString(16).padStart(64, '0');
    const sum = checksum(await this.#rpc('eth_call', [{ to: ref.contract, data: call }, tag]));
    const [afterBlock, afterChain] = await Promise.all([
      this.#rpc('eth_getBlockByNumber', [tag, false]),
      this.#rpc('eth_chainId', []),
    ]);
    const afterHash = block(afterBlock, tag);
    if (afterHash !== blockHash) fail('chain_changed_during_read');
    if (quantity(afterChain).toString() !== ref.chainId) fail('wrong_network');
    return Object.freeze({ ...ref, checksum: sum, blockNumber: height.toString(), blockHash });
  }
}
