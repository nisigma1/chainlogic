export type Fetch = typeof globalThis.fetch;
export declare function trustedEndpoint(input: string): URL;
/** Bounded response, no redirects, deadline for fetch AND response body. */
export declare function requestJson(fetcher: Fetch, url: URL, init?: RequestInit, timeoutMs?: number): Promise<{
    status: number;
    data: unknown;
}>;
