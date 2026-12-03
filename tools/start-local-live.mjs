// Starts the verified local Compellio stack and a private, persistent workspace.
import { spawnSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const directory = fileURLToPath(new URL('../.local/compellio-app', import.meta.url));
const accountsFile = join(directory, 'demo-accounts.txt');
const port = Number(process.env.PORT ?? 4174);
const registryPort = Number(process.env.CHAINLOGIC_REGISTRY_PORT ?? 16060);
const rpcPort = Number(process.env.CHAINLOGIC_RPC_PORT ?? 18545);
const origin = 'http://127.0.0.1:' + port;
const openBrowser = process.argv.includes('--open');

function occupied() {
  return new Promise((resolve, reject) => {
    const socket = connect({host: '127.0.0.1', port});
    socket.setTimeout(1500, () => {socket.destroy(); reject(new Error('Porta nuk mund të kontrollohej.'));});
    socket.once('connect', () => {socket.destroy(); resolve(true);});
    socket.once('error', error => error.code === 'ECONNREFUSED' ? resolve(false) : reject(error));
  });
}

try {
  const ports = [port, registryPort, rpcPort];
  if (ports.some(value => !Number.isInteger(value) || value < 1024 || value > 65535) || new Set(ports).size !== ports.length) {
    throw new Error('Aplikacioni, Registry dhe Anvil kërkojnë tri porta të ndryshme nga 1024 deri në 65535.');
  }
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major < 22 || (major === 22 && minor < 16)) throw new Error('Kërkohet Node.js 22.16 ose më i ri.');
  if (!existsSync(join(root, 'dist', 'main.js'))) throw new Error('Ndërtimi mungon. Ndiq hapat npm ci dhe npm run build te README.');
  const { localBuildId } = await import('../dist/server.js');
  const { sha256 } = await import('../dist/core.js');
  const expectedBuild = localBuildId();
  const expectedInstance = sha256(directory);
  async function isExpectedApp() {
    const response = await fetch(origin + '/api/health', {signal: AbortSignal.timeout(2500)}).catch(() => null);
    const health = response?.ok ? await response.json().catch(() => null) : null;
    return health?.environment === 'live' && health.build === expectedBuild && health.instance === expectedInstance;
  }
  const running = await occupied();
  if (running && !await isExpectedApp()) {
    throw new Error('Porta ' + port + ' është zënë nga një proces ose kandidat tjetër. Procesi ekzistues mbetet aktiv.');
  }

  const python = (process.platform === 'win32' ? ['py', 'python'] : ['python3', 'python'])
    .find(command => spawnSync(command, ['-c', 'import sys; sys.exit(sys.version_info.major != 3)'], {stdio: 'ignore', timeout: 3000}).status === 0);
  if (!python) throw new Error('Python 3 mungon. Ndiq kërkesat te README.');
  const start = spawnSync(python, ['tools/start-local-registry.py', ...(running ? ['--check'] : [])],
    {cwd: root, stdio: 'inherit', timeout: 240000, env: {
      ...process.env, CHAINLOGIC_REGISTRY_PORT: String(registryPort), CHAINLOGIC_RPC_PORT: String(rpcPort),
    }});
  if (start.error || start.status !== 0) throw new Error('Registry ose Anvil nuk u bënë gati. Shih mesazhin më sipër.');

  if (running) {
    console.log('Kandidati i duhur është tashmë aktiv te ' + origin);
  } else {
    Object.assign(process.env, {
      CHAINLOGIC_MODE: 'live',
      CHAINLOGIC_LOCAL_ANVIL: 'yes',
      CHAINLOGIC_REGISTRY: 'http://127.0.0.1:' + registryPort,
      CHAINLOGIC_RPC: 'http://127.0.0.1:' + rpcPort,
      CHAINLOGIC_EXPECTED_CHAIN_ID: '31337',
      CHAINLOGIC_ALLOW_TEST_WRITE: 'yes',
      CHAINLOGIC_DATA_DIR: directory,
      PORT: String(port),
    });
    process.umask(0o077);
    const { Store } = await import('../dist/store.js');
    const store = new Store(directory, 'live');
    try {
      if (!store.db.prepare('SELECT 1 FROM users LIMIT 1').get()) {
        if (existsSync(accountsFile)) throw new Error('Ekziston një skedar i llogarive pa llogari në databazë. Ruaje dhe kontrollo instalimin.');
        const accounts = store.provisionTestAccounts('Projekti i OJQ-së · Compellio lokal');
        writeFileSync(accountsFile, accounts.map(({email,password}) => email + '  ' + password).join('\n') + '\n',
          {mode: 0o600, flag: 'wx'});
      }
    } finally {
      store.close();
    }
    if (existsSync(accountsFile)) console.log('Llogaritë sintetike ruhen privatisht te ' + accountsFile);
    else console.log('Përdor llogaritë sintetike të këtij instalimi.');
    await import('../dist/main.js');
  }
  if (openBrowser) {
    if (!await isExpectedApp()) throw new Error('Aplikacioni nuk u konfirmua te ' + origin + '.');
    if (process.platform === 'win32') {
      const opened = spawnSync('cmd.exe', ['/d', '/c', 'start', '""', origin + '/'], {stdio: 'ignore', windowsHide: true, timeout: 5000});
      if (opened.error || opened.status !== 0) console.log('Hape shfletuesin te ' + origin);
      else console.log('U hap shfletuesi te ' + origin);
    }
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : 'ChainLogic nuk u nis.');
  process.exitCode = 1;
}
