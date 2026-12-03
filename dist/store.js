import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync, writeFileSync, unlinkSync, chmodSync, lstatSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { randomBytes, randomUUID, scryptSync } from 'node:crypto';
import { fail, parseReceipt, receiptDigest } from './core.js';
const VERSION_METADATA_COLUMNS = 'document_id, revision, filename, manifest, status, receipt, receipt_digest, user_id, idem_key, fingerprint, created_at';
const OWNER_MARKER = 'ChainLogic SQLite lease v1\n';
function assertRegularIfPresent(path) {
    try {
        if (!lstatSync(path).isFile())
            fail('unsafe_database');
    }
    catch (error) {
        if (error.code !== 'ENOENT')
            throw error;
    }
}
/** One application process per private directory. Do not share across machines or workers. */
export class Store {
    mode;
    db;
    directory;
    lockPath;
    lease;
    closed = false;
    constructor(directory, mode) {
        this.mode = mode;
        this.directory = resolve(directory);
        mkdirSync(this.directory, { recursive: true, mode: 0o700 });
        if (lstatSync(this.directory).isSymbolicLink())
            fail('unsafe_data_directory');
        chmodSync(this.directory, 0o700);
        this.lockPath = join(this.directory, 'app.lock');
        const leasePath = join(this.directory, 'process-lease.sqlite');
        assertRegularIfPresent(leasePath);
        this.lease = new DatabaseSync(leasePath);
        try {
            // The OS drops the exclusive SQLite lock when a process exits, even after a crash.
            this.lease.exec('BEGIN EXCLUSIVE');
            try {
                writeFileSync(this.lockPath, OWNER_MARKER, { flag: 'wx', mode: 0o600 });
            }
            catch (error) {
                if (error.code !== 'EEXIST')
                    throw error;
                const marker = lstatSync(this.lockPath);
                // Previous releases used a PID file. Only reclaim our own marker under the lease.
                if (!marker.isFile() || marker.size !== OWNER_MARKER.length || readFileSync(this.lockPath, 'utf8') !== OWNER_MARKER)
                    fail('data_directory_locked');
            }
        }
        catch {
            this.lease.close();
            fail('data_directory_locked');
        }
        try {
            const path = join(this.directory, 'chainlogic.sqlite');
            assertRegularIfPresent(path);
            this.db = new DatabaseSync(path);
            const meta = this.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='meta'").get();
            if (meta) {
                const getMeta = this.db.prepare('SELECT value FROM meta WHERE key=?');
                const schema = getMeta.get('schema'), stored = getMeta.get('mode');
                if (schema?.value !== '1')
                    fail('unsupported_database_schema');
                if (stored?.value !== mode)
                    fail('environment_mismatch');
            }
            else if (this.db.prepare("SELECT 1 FROM sqlite_master LIMIT 1").get())
                fail('unsupported_database_schema');
            chmodSync(path, 0o600);
            this.db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=2000; BEGIN IMMEDIATE;
    CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, salt TEXT NOT NULL, password_hash TEXT NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), csrf TEXT NOT NULL, expires_at INTEGER NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY, title TEXT NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS members(project_id TEXT NOT NULL REFERENCES projects(id), user_id TEXT NOT NULL REFERENCES users(id), role TEXT NOT NULL CHECK(role IN ('operator','auditor')), PRIMARY KEY(project_id,user_id)) STRICT;
    CREATE TABLE IF NOT EXISTS documents(id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id), title TEXT NOT NULL, created_at TEXT NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS versions(document_id TEXT NOT NULL REFERENCES documents(id), revision INTEGER NOT NULL CHECK(revision>0), filename TEXT NOT NULL, file BLOB NOT NULL, manifest TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('pending','confirmed','uncertain')), receipt TEXT, receipt_digest TEXT, user_id TEXT NOT NULL REFERENCES users(id), idem_key TEXT NOT NULL, fingerprint TEXT NOT NULL, created_at TEXT NOT NULL,
      PRIMARY KEY(document_id,revision), UNIQUE(user_id,idem_key)) STRICT;
    CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id), user_id TEXT NOT NULL REFERENCES users(id), action TEXT NOT NULL, document_id TEXT, revision INTEGER, detail TEXT NOT NULL, created_at TEXT NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS demo_proofs(tar_id TEXT NOT NULL, version INTEGER NOT NULL, checksum TEXT NOT NULL, PRIMARY KEY(tar_id,version)) STRICT;
    CREATE TRIGGER IF NOT EXISTS immutable_version BEFORE UPDATE ON versions WHEN OLD.status='confirmed'
      BEGIN SELECT RAISE(ABORT,'confirmed_version_immutable'); END;
    CREATE TRIGGER IF NOT EXISTS no_delete_version BEFORE DELETE ON versions BEGIN SELECT RAISE(ABORT,'version_deletion_forbidden'); END;
   `);
            this.db.prepare('INSERT OR IGNORE INTO meta VALUES (?,?)').run('mode', mode);
            this.db.prepare('INSERT OR IGNORE INTO meta VALUES (?,?)').run('schema', '1');
            // A crash after an external write must never trigger an automatic second write.
            this.db.prepare("UPDATE versions SET status='uncertain' WHERE status='pending'").run();
            this.db.exec('COMMIT');
        }
        catch (e) {
            try {
                this.db?.close();
            }
            finally {
                this.releaseLease();
            }
            throw e;
        }
    }
    releaseLease() {
        try {
            unlinkSync(this.lockPath);
        }
        finally {
            this.lease.close();
        }
    }
    close() {
        if (this.closed)
            return;
        this.closed = true;
        try {
            this.db.close();
        }
        finally {
            this.releaseLease();
        }
    }
    transaction(fn) { this.db.exec('BEGIN IMMEDIATE'); try {
        const v = fn();
        this.db.exec('COMMIT');
        return v;
    }
    catch (e) {
        this.db.exec('ROLLBACK');
        throw e;
    } }
    addUser(email, name, password) {
        if (password.length < 16)
            fail('password_too_short');
        const id = randomUUID(), salt = randomBytes(32).toString('hex');
        const hash = scryptSync(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }).toString('hex');
        this.db.prepare('INSERT INTO users VALUES (?,?,?,?,?)').run(id, email.toLowerCase(), name, salt, hash);
        return id;
    }
    provisionTestAccounts(title) {
        return this.transaction(() => {
            if (this.db.prepare('SELECT 1 FROM users LIMIT 1').get())
                fail('accounts_already_exist');
            const project = randomUUID();
            this.db.prepare('INSERT INTO projects VALUES (?,?)').run(project, title);
            return ['operator', 'auditor'].map(role => {
                const email = `${role}@chainlogic.test`, password = randomBytes(24).toString('base64url');
                const user = this.addUser(email, role === 'operator' ? 'Operatori demonstrues' : 'Auditori demonstrues', password);
                this.db.prepare('INSERT INTO members VALUES (?,?,?)').run(project, user, role);
                return { email, password };
            });
        });
    }
    user(email) { return this.db.prepare('SELECT * FROM users WHERE email=?').get(email.toLowerCase()); }
    session(id) {
        return this.db.prepare('SELECT s.*,u.name,u.email FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=? AND s.expires_at>?').get(id, Date.now());
    }
    projects(userId) { return this.db.prepare('SELECT p.id,p.title,m.role FROM projects p JOIN members m ON m.project_id=p.id WHERE m.user_id=? ORDER BY p.title').all(userId); }
    access(userId, projectId, write = false) {
        const m = this.db.prepare('SELECT role FROM members WHERE user_id=? AND project_id=?').get(userId, projectId);
        if (!m)
            fail('not_found');
        if (write && m.role !== 'operator')
            fail('forbidden');
        return m.role;
    }
    document(id) {
        const d = this.db.prepare('SELECT * FROM documents WHERE id=?').get(id);
        if (!d)
            fail('not_found');
        return d;
    }
    version(id, revision) {
        const v = this.db.prepare('SELECT * FROM versions WHERE document_id=? AND revision=?').get(id, revision);
        if (!v)
            fail('not_found');
        return v;
    }
    versionMetadata(id, revision) {
        const v = this.db.prepare(`SELECT ${VERSION_METADATA_COLUMNS} FROM versions WHERE document_id=? AND revision=?`).get(id, revision);
        if (!v)
            fail('not_found');
        return v;
    }
    priorJob(user, key) { return this.db.prepare(`SELECT ${VERSION_METADATA_COLUMNS} FROM versions WHERE user_id=? AND idem_key=?`).get(user, key); }
    get uncertain() { return !!this.db.prepare("SELECT 1 FROM versions WHERE status IN ('pending','uncertain') LIMIT 1").get(); }
    event(project, user, action, document = null, revision = null, detail = '') {
        this.db.prepare('INSERT INTO events(project_id,user_id,action,document_id,revision,detail,created_at) VALUES (?,?,?,?,?,?,?)').run(project, user, action, document, revision, detail, new Date().toISOString());
    }
    confirm(id, revision, input) {
        const receipt = parseReceipt(input);
        if (receipt.manifest.documentId !== id || receipt.version !== revision)
            fail('reference_mismatch');
        this.db.prepare("UPDATE versions SET status='confirmed',receipt=?,receipt_digest=? WHERE document_id=? AND revision=? AND status!='confirmed'").run(JSON.stringify(receipt), receiptDigest(receipt), id, revision);
    }
}
//# sourceMappingURL=store.js.map