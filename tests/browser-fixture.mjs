// Browser-only bootstrap. All accounts, passwords, project data and listeners are ephemeral.
import { createServer, request } from 'node:http';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, readdir, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { Store } from '../dist/store.js';
import { LiveBackend, DemoBackend } from '../dist/service.js';
import { createApp } from '../dist/server.js';

const live = process.argv.includes('--live');
const mode = live ? 'live' : 'demo';
const rawPort = process.argv.find(arg=>arg.startsWith('--fixture-port='))?.slice('--fixture-port='.length);
const port = rawPort===undefined ? 0 : Number(rawPort);
if(rawPort!==undefined&&(!/^\d+$/.test(rawPort)||!Number.isInteger(port)||port<1024||port>65535)){
  throw new Error('The browser fixture requires a loopback port from 1024 to 65535.');
}
const proxies = new Map();
async function localProxy(label, raw) {
  const target = new URL(raw);
  if (target.protocol !== 'http:' || !['127.0.0.1','localhost'].includes(target.hostname) ||
      target.username || target.password || target.pathname !== '/' || target.search || target.hash) {
    throw new Error('Browser fixture requires loopback HTTP services.');
  }
  const proxy = { online: true };
  const server = createServer((req, res) => {
    if (!proxy.online) {
      req.resume(); res.writeHead(503); res.end(); return;
    }
    const relay = request({hostname:target.hostname, port:target.port, path:req.url, method:req.method,
      headers:{...req.headers,host:target.host}}, upstream => {
      res.writeHead(upstream.statusCode, upstream.headers);
      upstream.pipe(res);
    });
    relay.on('error', () => { if(!res.headersSent)res.writeHead(502); res.end(); });
    req.pipe(relay);
  });
  await new Promise((resolve,reject) => server.once('error',reject).listen(0,'127.0.0.1',resolve));
  proxy.server=server; proxies.set(label,proxy);
  return 'http://127.0.0.1:'+server.address().port;
}

if(live && (process.env.CHAINLOGIC_ALLOW_TEST_WRITE!=='yes' ||
  !['1337','31337'].includes(process.env.CHAINLOGIC_EXPECTED_CHAIN_ID))) {
  throw new Error('Enable a local test chain explicitly before running the live flow.');
}
const suppliedDirectory=process.argv.find(arg=>arg.startsWith('--fixture-dir='))?.slice('--fixture-dir='.length);
const resume=process.argv.includes('--resume');
const dir=suppliedDirectory?await realpath(suppliedDirectory):await mkdtemp(join(tmpdir(),'chainlogic-browser-'));
if(suppliedDirectory&&(dirname(dir)!==await realpath(tmpdir())||!basename(dir).startsWith('chainlogic-browser-restart-'))){
  throw new Error('Only a temporary browser fixture directory is allowed.');
}
if(resume&&!suppliedDirectory)throw new Error('Fixture resumption needs its original temporary directory.');
if(!resume&&suppliedDirectory&&(await readdir(dir)).length)throw new Error('A new fixture needs an empty directory.');
const store=new Store(dir,mode);
let project, otherProject, password;
if(resume){
  const projects=store.db.prepare('SELECT id,title FROM projects').all();
  project=projects.find(p=>p.title==='Lumen · Dokumentet e projektit')?.id;
  otherProject=projects.find(p=>p.title==='Zana · Projekt sintetik')?.id;
  if(!project||!otherProject)throw new Error('Could not find original fixture projects.');
}else{
  project=randomUUID(); otherProject=randomUUID();
  store.db.prepare('INSERT INTO projects VALUES (?,?)').run(project,'Lumen · Dokumentet e projektit');
  store.db.prepare('INSERT INTO projects VALUES (?,?)').run(otherProject,'Zana · Projekt sintetik');
  password=randomBytes(24).toString('base64url');
  for(const [role,email,name]of [
    ['operator','operator@chainlogic.test','Operator OJQ'],
    ['auditor','auditor@chainlogic.test','Auditor'],
    ['auditor','outsider@chainlogic.test','Pa projekt'],
  ]) {
    const id=store.addUser(email,name,password);
    if(!email.startsWith('outsider'))store.db.prepare('INSERT INTO members VALUES (?,?,?)').run(project,id,role);
    if(role==='operator')store.db.prepare('INSERT INTO members VALUES (?,?,?)').run(otherProject,id,role);
  }
}

const backend = live ? new LiveBackend(await localProxy('registry',process.env.CHAINLOGIC_REGISTRY),
  await localProxy('rpc',process.env.CHAINLOGIC_RPC),process.env.CHAINLOGIC_EXPECTED_CHAIN_ID) : new DemoBackend(store);
const app=createApp(store,backend,live&&process.env.CHAINLOGIC_LOCAL_ANVIL==='yes');
const origin=await app.listen(port);
// Private IPC for the runner; passwords are never written to an evidence file.
console.log(JSON.stringify({origin, project, otherProject, password, mode}));
const input=createInterface({input:process.stdin});
let stopping=false;
async function stop(){
  if(stopping)return;
  stopping=true; input.close();
  await app.close();
  for(const {server} of proxies.values()){
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }
  store.close();if(!suppliedDirectory)await rm(dir,{recursive:true});process.exit(0);
}
input.on('line',line=>{
  if(line==='stop'){void stop();return;}
  const match=/^(online|offline) (rpc|registry)$/.exec(line);
  if(!match)throw new Error('Unknown fixture command');
  if(live)proxies.get(match[2]).online=match[1]==='online';
  else backend.available=match[1]==='online';
  console.log(JSON.stringify({ack:line}));
});
input.on('close',()=>void stop());
process.once('SIGTERM',()=>void stop());process.once('SIGINT',()=>void stop());
