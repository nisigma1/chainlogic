import { ChainLogicError, fail, MAX_JSON_BYTES, parseStrictJson } from './core.js';
export function trustedEndpoint(input) {
    let u;
    try {
        u = new URL(input);
    }
    catch {
        fail('invalid_endpoint');
    }
    if (u.username || u.password || u.search || u.hash)
        fail('invalid_endpoint');
    if (!['http:', 'https:'].includes(u.protocol))
        fail('invalid_endpoint');
    if (u.protocol === 'http:' && !['127.0.0.1', '[::1]', 'localhost'].includes(u.hostname))
        fail('insecure_endpoint');
    // Endpoint is administrator/CLI configuration, NEVER taken from a receipt.
    return u;
}
/** Bounded response, no redirects, deadline for fetch AND response body. */
export async function requestJson(fetcher, url, init = {}, timeoutMs = 10_000) {
    if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 60_000)
        fail('invalid_timeout');
    const controller = new AbortController();
    let timer;
    const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => { controller.abort(); reject(new ChainLogicError('request_timeout')); }, timeoutMs);
    });
    const work = async () => {
        const response = await fetcher(url, { ...init, redirect: 'error', signal: controller.signal });
        if (!response.ok) {
            await response.body?.cancel();
            // Never surface a remote body, token, request URL or server traceback.
            fail(`http_${response.status}`);
        }
        const length = response.headers.get('content-length');
        if (length !== null && (!/^\d+$/.test(length) || Number(length) > MAX_JSON_BYTES)) {
            await response.body?.cancel();
            fail('response_too_large');
        }
        const reader = response.body?.getReader();
        if (!reader)
            fail('empty_response');
        const chunks = [];
        let size = 0;
        try {
            while (true) {
                const next = await reader.read();
                if (next.done)
                    break;
                size += next.value.byteLength;
                if (size > MAX_JSON_BYTES) {
                    await reader.cancel();
                    fail('response_too_large');
                }
                chunks.push(next.value);
            }
        }
        finally {
            reader.releaseLock();
        }
        let text;
        try {
            text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
        }
        catch {
            fail('invalid_unicode');
        }
        return { status: response.status, data: parseStrictJson(text) };
    };
    try {
        return await Promise.race([work(), timeout]);
    }
    catch (error) {
        if (error instanceof ChainLogicError)
            throw error;
        return fail('network_unavailable');
    }
    finally {
        if (timer)
            clearTimeout(timer);
        controller.abort();
    }
}
//# sourceMappingURL=http.js.map