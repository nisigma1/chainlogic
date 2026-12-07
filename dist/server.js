import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { ChainLogicError, fail, MAX_FILE_BYTES, parseStrictJson, parseReceipt, sha256 } from './core.js';
import { DocumentService, envelope } from './service.js';
const TTL = 2 * 60 * 60 * 1000;
const SESSION_COOKIE = 'chainlogic_session';
const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const VERSION_LINK = /^\/r\/([a-f0-9-]{36})\/([1-9][0-9]{0,8})$/;
const SAMPLE_REPORTS = new Map([
    ['/examples/raporti-v1.pdf', new URL('../fixtures/raporti-v1.pdf', import.meta.url)],
    ['/examples/raporti-ndryshuar.pdf', new URL('../fixtures/raporti-ndryshuar.pdf', import.meta.url)],
    ['/examples/raporti-v2.pdf', new URL('../fixtures/raporti-v2.pdf', import.meta.url)],
]);
export function localBuildId() {
    const files = ['core', 'http', 'main', 'registry', 'rpc', 'server', 'service', 'store', 'verify'].map(name => new URL(name + '.js', import.meta.url));
    files.push(...['app.js', 'index.html', 'styles.css', 'chainlogic-logo.png', 'vendor/qrcode.js'].map(name => new URL('../public/' + name, import.meta.url)));
    files.push(...SAMPLE_REPORTS.values());
    return sha256(files.map(path => sha256(readFileSync(path))).join('\n'));
}
const json = (res, status, value) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(value)); };
function header(req, key) { const v = req.headers[key]; return typeof v === 'string' ? v : ''; }
function token(req) {
    const values = header(req, 'cookie').split(';').map(s => s.trim()).filter(s => s.startsWith(`${SESSION_COOKIE}=`));
    if (values.length !== 1)
        return '';
    const t = values[0].slice(SESSION_COOKIE.length + 1);
    return /^[a-f0-9]{64}$/.test(t) ? t : '';
}
async function body(req, limit) {
    if (header(req, 'content-encoding'))
        fail('unsupported_content_encoding');
    const declared = header(req, 'content-length');
    if (declared && (!/^\d+$/.test(declared) || Number(declared) > limit))
        fail('body_too_large');
    const chunks = [];
    let length = 0;
    for await (const chunk of req) {
        const b = Buffer.from(chunk);
        length += b.length;
        if (length > limit)
            fail('body_too_large');
        chunks.push(b);
    }
    return Buffer.concat(chunks);
}
async function jsonBody(req, limit = 8192) {
    if (header(req, 'content-type').split(';')[0] !== 'application/json')
        fail('unsupported_content_type');
    let text;
    try {
        text = new TextDecoder('utf-8', { fatal: true }).decode(await body(req, limit));
    }
    catch (e) {
        if (e instanceof ChainLogicError)
            throw e;
        fail('invalid_json');
    }
    const v = parseStrictJson(text, limit);
    if (!v || typeof v !== 'object' || Array.isArray(v))
        fail('invalid_json');
    return v;
}
async function rawBody(req) { if (header(req, 'content-type') !== 'application/octet-stream')
    fail('unsupported_content_type'); return body(req, MAX_FILE_BYTES); }
const validId = (v) => { if (!/^[a-f0-9-]{36}$/.test(v))
    fail('not_found'); return v; };
const validRevision = (v) => { if (!/^[1-9][0-9]{0,8}$/.test(v))
    fail('not_found'); return Number(v); };
function receiptPin(value) {
    if (!/^[a-f0-9]{64}$/.test(value))
        fail('invalid_receipt_fingerprint');
    return value;
}
function linkedVersion(params) {
    const links = params.getAll('ref');
    if (links.length === 0)
        return undefined;
    const match = links.length === 1 ? VERSION_LINK.exec(links[0]) : null;
    if (!match)
        fail('invalid_version_link');
    return { documentId: match[1], revision: Number(match[2]) };
}
function derive(password, salt) { return new Promise((resolve, reject) => scrypt(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (error, key) => error ? reject(error) : resolve(key))); }
export function createApp(store, backend, localAnvil = false, publicOrigin) {
    if (publicOrigin !== undefined) {
        const parsed = URL.parse(publicOrigin);
        if (!parsed || parsed.protocol !== 'https:' || parsed.origin !== publicOrigin)
            fail('invalid_public_origin');
    }
    const service = new DocumentService(store, backend);
    const build = localBuildId();
    let origin = '';
    let inflight = 0;
    const secureCookie = publicOrigin ? '; Secure' : '';
    const loginLimits = new Map();
    const dummySalt = randomBytes(32).toString('hex');
    const dummyHash = randomBytes(64);
    const session = (req) => { const t = token(req); return t ? store.session(sha256(t)) : undefined; };
    const auth = (req) => { const s = session(req); if (!s)
        fail('authentication_required'); return s; };
    function reserveLoginAttempt(key) {
        const now = Date.now();
        for (const [k, v] of loginLimits)
            if (v.until < now)
                loginLimits.delete(k);
        const current = loginLimits.get(key);
        if (current) {
            if (current.count >= 12)
                fail('rate_limited');
            current.count++;
            return current;
        }
        if (loginLimits.size >= 1024)
            fail('rate_limited');
        const window = { count: 1, until: now + 15 * 60 * 1000 };
        loginLimits.set(key, window);
        return window;
    }
    const server = createServer({ maxHeaderSize: 16384, requestTimeout: 60000, headersTimeout: 10000 }, (req, res) => {
        res.setHeader('cache-control', 'no-store');
        res.setHeader('x-content-type-options', 'nosniff');
        res.setHeader('referrer-policy', 'no-referrer');
        res.setHeader('x-frame-options', 'DENY');
        res.setHeader('content-security-policy', "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'");
        res.setHeader('permissions-policy', 'camera=(), microphone=(), geolocation=()');
        if (inflight >= 8) {
            req.resume();
            json(res, 503, { error: 'server_busy' });
            return;
        }
        inflight++;
        void route(req, res).catch(error => {
            if (res.headersSent) {
                res.destroy();
                return;
            }
            const code = error instanceof ChainLogicError ? error.code : 'internal_error';
            const status = code === 'authentication_required' || code === 'invalid_credentials' ? 401 : code === 'not_found' ? 404 : code === 'forbidden' || code === 'origin_rejected' || code === 'csrf_rejected' || code === 'host_rejected' ? 403 : code === 'rate_limited' ? 429 : code === 'body_too_large' ? 413 : ['revision_conflict', 'idempotency_conflict', 'reconciliation_required', 'environment_mismatch', 'version_unconfirmed', 'stored_file_mismatch', 'linked_version_mismatch'].includes(code) ? 409 : code === 'registry_unavailable' ? 503 : code === 'internal_error' ? 500 : 400;
            req.resume();
            json(res, status, { error: code });
        }).finally(() => { inflight--; });
    });
    async function route(req, res) {
        if (header(req, 'host') !== new URL(origin).host)
            fail('host_rejected');
        if (header(req, 'sec-fetch-site') === 'cross-site')
            fail('origin_rejected');
        const url = new URL(req.url ?? '/', origin), path = url.pathname, method = req.method;
        if (url.origin !== origin)
            fail('origin_rejected');
        if (method !== 'GET' && method !== 'POST') {
            req.resume();
            json(res, 405, { error: 'method_not_allowed' });
            return;
        }
        if (method === 'POST' && header(req, 'origin') !== origin)
            fail('origin_rejected');
        if (method === 'GET' && path === '/favicon.ico') {
            res.writeHead(204);
            res.end();
            return;
        }
        if (method === 'GET' && (path === '/' || VERSION_LINK.test(path))) {
            res.setHeader('content-type', 'text/html; charset=utf-8');
            res.end(await readFile(`${PUBLIC}index.html`));
            return;
        }
        if (method === 'GET' && path === '/chainlogic-logo.png') {
            res.setHeader('content-type', 'image/png');
            res.end(await readFile(`${PUBLIC}chainlogic-logo.png`));
            return;
        }
        if (method === 'GET' && ['/app.js', '/styles.css', '/vendor/qrcode.js'].includes(path)) {
            res.setHeader('content-type', path.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'text/css; charset=utf-8');
            res.end(await readFile(PUBLIC + path.slice(1)));
            return;
        }
        const sample = SAMPLE_REPORTS.get(path);
        if (method === 'GET' && sample) {
            const bytes = await readFile(sample);
            res.writeHead(200, { 'content-type': 'application/pdf', 'content-disposition': 'attachment; filename="raporti.pdf"' });
            res.end(bytes);
            return;
        }
        if (path === '/api/health' && method === 'GET') {
            json(res, 200, { status: 'ok', environment: backend.mode, version: '0.3.1-local.1', build, instance: sha256(store.directory) });
            return;
        }
        if (path === '/api/session' && method === 'GET') {
            const s = session(req);
            json(res, 200, { authenticated: !!s, environment: backend.mode, localAnvil: backend.mode === 'live' && localAnvil, ...(s ? { user: { name: s.name, email: s.email }, csrf: s.csrf, projects: store.projects(s.user_id), requiresReconciliation: store.uncertain } : {}) });
            return;
        }
        if (path === '/api/login' && method === 'POST') {
            const attempt = reserveLoginAttempt(req.socket.remoteAddress ?? 'unknown');
            const b = await jsonBody(req);
            if (typeof b.email !== 'string' || typeof b.password !== 'string' || b.email.length > 254 || b.password.length > 256)
                fail('invalid_credentials');
            const u = store.user(b.email.trim());
            const key = await derive(b.password, u?.salt ?? dummySalt);
            if (!timingSafeEqual(key, u ? Buffer.from(u.password_hash, 'hex') : dummyHash) || !u)
                fail('invalid_credentials');
            attempt.count--; // Keep failures and in-flight attempts in the same window.
            // Login rotates any previous session and limits retained sessions.
            const previous = token(req);
            if (previous)
                store.db.prepare('DELETE FROM sessions WHERE id=?').run(sha256(previous));
            store.db.prepare('DELETE FROM sessions WHERE expires_at<=?').run(Date.now());
            const count = store.db.prepare('SELECT COUNT(*) AS n FROM sessions WHERE user_id=?').get(u.id);
            if (Number(count?.n) >= 10)
                store.db.prepare('DELETE FROM sessions WHERE id=(SELECT id FROM sessions WHERE user_id=? ORDER BY expires_at LIMIT 1)').run(u.id);
            const t = randomBytes(32).toString('hex'), csrf = randomBytes(32).toString('hex');
            store.db.prepare('INSERT INTO sessions VALUES (?,?,?,?)').run(sha256(t), u.id, csrf, Date.now() + TTL);
            res.setHeader('set-cookie', `${SESSION_COOKIE}=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${TTL / 1000}${secureCookie}`);
            json(res, 200, { ok: true });
            return;
        }
        if (!path.startsWith('/api/'))
            fail('not_found');
        const s = auth(req);
        if (method === 'POST' && header(req, 'x-csrf-token') !== s.csrf)
            fail('csrf_rejected');
        if (path === '/api/logout' && method === 'POST') {
            store.db.prepare('DELETE FROM sessions WHERE id=?').run(s.id);
            res.setHeader('set-cookie', `${SESSION_COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secureCookie}`);
            req.resume();
            json(res, 200, { ok: true });
            return;
        }
        let m;
        if ((m = /^\/api\/projects\/([^/]+)\/registration$/.exec(path)) && method === 'GET') {
            json(res, 200, service.registrationStatus(s.user_id, validId(m[1]), header(req, 'idempotency-key')));
            return;
        }
        if ((m = /^\/api\/documents\/([^/]+)\/versions\/([^/]+)\/recheck$/.exec(path)) && method === 'POST') {
            json(res, 200, await service.recheckRegistration(s.user_id, validId(m[1]), validRevision(m[2])));
            return;
        }
        if ((m = /^\/api\/projects\/([^/]+)\/documents$/.exec(path))) {
            const project = validId(m[1]);
            store.access(s.user_id, project, method === 'POST');
            if (method === 'GET') {
                const rows = store.db.prepare(`SELECT d.id,d.title,d.created_at,v.revision,v.status,v.filename,length(v.file) AS fileSize FROM documents d JOIN versions v ON v.document_id=d.id WHERE d.project_id=? AND v.revision=(SELECT MAX(revision) FROM versions WHERE document_id=d.id) ORDER BY d.created_at DESC LIMIT 200`).all(project);
                json(res, 200, { documents: rows, requiresReconciliation: store.uncertain });
                return;
            }
            const result = await service.submit({ userId: s.user_id, projectId: project, title: url.searchParams.get('title') ?? '', filename: url.searchParams.get('filename') ?? '', key: header(req, 'idempotency-key'), bytes: await rawBody(req) });
            json(res, result.status === 'confirmed' ? 201 : 202, result);
            return;
        }
        if ((m = /^\/api\/projects\/([^/]+)\/events$/.exec(path)) && method === 'GET') {
            const project = validId(m[1]);
            store.access(s.user_id, project);
            json(res, 200, { events: store.db.prepare('SELECT e.id,e.action,e.revision,e.detail,e.created_at,u.name FROM events e JOIN users u ON u.id=e.user_id WHERE e.project_id=? ORDER BY e.id DESC LIMIT 50').all(project) });
            return;
        }
        if ((m = /^\/api\/documents\/([^/]+)$/.exec(path)) && method === 'GET') {
            const d = store.document(validId(m[1]));
            const role = store.access(s.user_id, d.project_id);
            const versions = store.db.prepare('SELECT revision,filename,status,receipt,receipt_digest,created_at,length(file) AS fileSize FROM versions WHERE document_id=? ORDER BY revision DESC').all(d.id).map(v => ({ ...v, receipt: undefined, export: v.status === 'confirmed' && v.receipt ? envelope(backend.mode, parseReceipt(JSON.parse(String(v.receipt)))) : null }));
            json(res, 200, { document: d, role, versions });
            return;
        }
        if ((m = /^\/api\/documents\/([^/]+)\/versions$/.exec(path)) && method === 'POST') {
            const d = store.document(validId(m[1]));
            store.access(s.user_id, d.project_id, true);
            const expectedRevision = validRevision(url.searchParams.get('expectedRevision') ?? '');
            const result = await service.submit({ userId: s.user_id, projectId: d.project_id, title: d.title, documentId: d.id, expectedRevision, filename: url.searchParams.get('filename') ?? '', key: header(req, 'idempotency-key'), bytes: await rawBody(req) });
            json(res, result.status === 'confirmed' ? 201 : 202, result);
            return;
        }
        if ((m = /^\/api\/documents\/([^/]+)\/versions\/([^/]+)\/(file|receipt)$/.exec(path)) && method === 'GET') {
            const d = store.document(validId(m[1]));
            store.access(s.user_id, d.project_id);
            const download = m[3] === 'file';
            const revision = validRevision(m[2]);
            const original = download ? store.version(d.id, revision) : undefined;
            const v = original ?? store.versionMetadata(d.id, revision);
            if (v.status !== 'confirmed' || !v.receipt)
                fail('version_unconfirmed');
            const receipt = parseReceipt(JSON.parse(v.receipt));
            if (original && (original.file.byteLength !== receipt.manifest.fileSize || sha256(original.file) !== receipt.manifest.fileSha256))
                fail('stored_file_mismatch');
            const filename = download ? v.filename : `chainlogic-${d.id}-v${v.revision}.json`;
            res.setHeader('content-disposition', `attachment; filename="chainlogic-${v.revision}${download ? '.bin' : '.json'}"; filename*=UTF-8''${encodeURIComponent(filename).replace(/'/g, '%27')}`);
            store.event(d.project_id, s.user_id, download ? 'file_downloaded' : 'receipt_exported', d.id, v.revision);
            if (original) {
                res.setHeader('content-type', 'application/octet-stream');
                res.end(original.file);
            }
            else
                json(res, 200, envelope(backend.mode, receipt));
            return;
        }
        if (path === '/api/verify/reference' && method === 'POST') {
            const { receiptDigest, fileSha256, fileSize } = await jsonBody(req);
            if (typeof receiptDigest !== 'string' || !/^[a-f0-9]{64}$/.test(receiptDigest) ||
                typeof fileSha256 !== 'string' || !/^[a-f0-9]{64}$/.test(fileSha256) ||
                typeof fileSize !== 'number' || !Number.isSafeInteger(fileSize) || fileSize < 1 || fileSize > MAX_FILE_BYTES)
                fail('invalid_reference');
            const match = store.db.prepare(`SELECT v.receipt FROM versions v
    JOIN documents d ON d.id=v.document_id
    JOIN members m ON m.project_id=d.project_id AND m.user_id=?
    WHERE v.receipt_digest=? AND v.status='confirmed'`).get(s.user_id, receiptDigest);
            if (typeof match?.receipt !== 'string')
                fail('not_found');
            const receipt = parseReceipt(JSON.parse(match.receipt));
            const issued = envelope(backend.mode, receipt);
            if (issued.receiptDigest !== receiptDigest)
                fail('not_found');
            if (receipt.manifest.fileSha256 !== fileSha256 || receipt.manifest.fileSize !== fileSize)
                fail('original_file_mismatch');
            json(res, 200, issued);
            return;
        }
        if (path === '/api/verify/receipt' && method === 'POST') {
            const pin = receiptPin(header(req, 'x-chainlogic-receipt-digest'));
            const target = linkedVersion(url.searchParams);
            json(res, 200, service.verificationReference(s.user_id, await jsonBody(req, 6144), pin, target));
            return;
        }
        if (path === '/api/verify' && method === 'POST') {
            const pin = receiptPin(header(req, 'x-chainlogic-receipt-digest'));
            const target = linkedVersion(url.searchParams);
            const encoded = header(req, 'x-chainlogic-receipt');
            if (encoded.length > 8192 || !encoded || !/^[A-Za-z0-9+/]*={0,2}$/.test(encoded))
                fail('invalid_export');
            let text;
            try {
                text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.from(encoded, 'base64'));
            }
            catch {
                fail('invalid_unicode');
            }
            const exported = parseStrictJson(text, 6144);
            json(res, 200, await service.verify(s.user_id, exported, () => rawBody(req), pin, target));
            return;
        }
        fail('not_found');
    }
    return { server, service, async listen(port = 0) { await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', () => { server.removeListener('error', reject); resolve(); }); }); const address = server.address(); if (!address || typeof address === 'string')
            fail('listen_failed'); const loopback = `http://127.0.0.1:${address.port}`; origin = publicOrigin ?? loopback; return loopback; }, async close() { await new Promise((resolve, reject) => { server.close(e => e ? reject(e) : resolve()); server.closeIdleConnections(); }); } };
}
//# sourceMappingURL=server.js.map