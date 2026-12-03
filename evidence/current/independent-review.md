# Rishikimi i integritetit dhe i kufijve të aksesit

26 nëntor 2026 · Windows 11, Node 24.13.1, v0.3.1-local.1 · CL2-12, CL2-14 dhe CL2-18

Rishikuesi `/root/chainlogic_security` lexoi kodin, kontratën e eksportit, konfigurimin Compose dhe procedurat e nisjes. Asnjë skedar i produktit nuk u shkrua nga rishikuesi. Kopja e punës nuk ka Git HEAD. Të gjitha kontrollet përdorën dokumente dhe llogari sintetike.

| Kontrolli | Prova dhe kufiri |
| --- | --- |
| T1–T6. Bytes, manifesti dhe versioni | `node evidence/live-local/check-contract.mjs` ngriti një Ganache të ri me bytecode-in zyrtar të Compellio. Pas regjistrimit të v2, CLI ktheu 0 për origjinalin kundrejt v1, 1 për ndryshimin e një byte-i, 1 për v2 kundrejt v1 dhe 0 për v2 kundrejt v2. Driver-i Windows përdori transportin JavaScript të Ganache. Kjo procedurë regjistron drejtpërdrejt në kontratë. |
| T7. Anëtarësia dhe rolet | Kodi kontrollon anëtarësinë në server për leximin, shkarkimin, dëftesën dhe verifikimin. Regjistrimi kontrollon rolin e operatorit. Testi HTTP me dy projekte të veçuara dhe testi i rolit të auditorit kaluan. Posedimi i URL-së së versionit nuk autorizon shkarkim. |
| T8. Prova e paarritshme | Pas ndaljes së RPC-së së testit, CLI ktheu 2 dhe `unavailable`. Kriteri i aplikacionit live përfshin edhe leximin e versionit konkret në Registry. Një kontroll me fixture provohet veçmas nga ndërprerja e shërbimit real. |
| T9. Shkrime të paqarta | Testet lokale konfirmuan se një rezervim i papërfunduar mbetet i paqartë pas daljes së menjëhershme të procesit. Kërkesa me të njëjtin çelës kthen rezultatin e ruajtur. Sqarimi i një TAR-i të njohur lexon regjistrimin dhe provën pa krijuar transaksion tjetër. Një rezultat pa kandidat të identifikuar kërkon kontroll të operatorit. |

Përzgjedhja e rishikuesit përfshiu 13 teste të kaluara me komandën e mëposhtme në Windows.

```powershell
node --test --test-concurrency=1 '--test-name-pattern=version|T6|outage|uncertain|organization|different|abrupt|incomplete|throttling' tests/app.test.mjs tests/live-adapter.test.mjs tests/verify.test.mjs
```

## Gjetje për korrigjim dhe riprovim

- Tentativa e 13-të me kredenciale të vlefshme në provën e ndërrimit operator–auditor ktheu 429. Çdo hyrje e suksesshme konsumonte kuotën e gabimeve. Prova fikson 14 hyrje të sakta.
- Konstruktori i aplikacionit me shkrim pranonte një URL HTTPS jashtë loopback për Registry ose RPC. Prova e konstruktorit me një domen të rezervuar nuk dërgoi trafik. Kufiri i shkrimit lokal duhet të zbatohet edhe për nisjen me konfigurim manual. Kontrolli CLI mund të lexojë RPC-në e zgjedhur nga auditori.
- Ndërfaqja e importit rindërtonte JSON-in përpara kërkesës së verifikimit. Kështu një çelës i përsëritur në skedarin e ruajtur humbiste përpara parser-it strikt në server. Bytes e dëftesës së importuar duhen ruajtur deri te validimi në server.

Dy rastet e para dështuan në kontrollin fillestar me `node --test tests/review-regression.test.mjs`. Pas korrigjimeve, rishikuesi krijoi një ZIP lokal me `py tools/package-local.py --output <zip-i-përkohshëm>`, kontrolloi shtigjet dhe e nxori në një folder të ri. Kopja kishte 120 skedarë dhe nuk përfshinte `.local/`, `.git/` ose `node_modules/`. Në kopjen e sapo nxjerrë kaluan `npm.cmd ci --ignore-scripts --no-audit --no-fund`, `npm.cmd run build` dhe të dy testet e regresionit. Me `node tools/start-local-live.mjs` dhe port të veçuar u provuan nisja e aplikacionit, versioni 0.3.1-local.1, mjedisi live dhe sesioni fillestar i paautentikuar. Testi mbylli vetëm procesin e vet.

## Leximi i instalimit zyrtar

Me Python 3.14 dhe bibliotekën standarde u lexua dosja sintetike `fixtures/raporti-v1.txt` prej 200 bytes dhe prova `evidence/live-local/unmodified-release.json`. Për imazhin zyrtar v0.0.7, rishikuesi verifikoi SHA-256 e skedarit dhe të manifestit kanonik. Endpoint-i `/api/v1/TAR/version/{TAR}:1` ktheu 200 dhe të njëjtin manifest/checksum. `eth_getBlockByNumber` dhe `eth_call getChecksum(0)` në bllokun e ruajtur dhanë të njëjtin hash blloku dhe checksum. Regjistrimi i v2 në këtë provë fillestare kishte dështuar; leximi i v2 ktheu 404.

Në ndërtimin lokal `v0.0.7-address-fix`, rishikuesi lexoi `tools/compellio-registry.Dockerfile` dhe konfirmoi se ndryshimi në burimin e fiksuar normalizon prefiksin hexadecimal të adresës së kontratës gjatë përditësimit. `docker ps` konfirmoi emrin e imazhit dhe dëgjimin e të dy shërbimeve në loopback. Me Python, HTTP dhe RPC u rikontrolluan veçmas të dy versionet e TAR-it të ruajtur në `evidence/live-local/registry-smoke.json`.

1. Për secilin skedar sintetik u kontrolluan madhësia dhe SHA-256. U rillogaritën checksum-i i manifestit dhe gjurma e dëftesës nga JSON kanonik. Këto manifeste përmbanin vetëm fusha ASCII, numra të plotë dhe tekste.
2. `GET /api/v1/TAR/version/{TAR}:1` dhe `:2` kthyen të njëjtën kontratë, me revision, të dhëna dhe checksum që përputheshin me secilin skedar.
3. `eth_chainId` dha 31337. Në bllokun 3 të provës, `eth_getBlockByNumber` dha hash-in e ruajtur; `totalVersions()` dha 2. Leximet `getChecksum(0)` dhe `getChecksum(1)` u përputhën me secilin nga dy manifestet përkatëse.

Për gjetjen e dëftesës së dykuptimtë, u rishikua korrigjimi që dërgon bytes e importuara pa rishkruar JSON-in, dekoduesi strikt UTF-8 dhe rasti i ri i shfletuesit që kontrollon header-in dhe rezultatin. Verifikimi CLI ka kufi 128 KiB edhe gjatë leximit të dëftesës. Prova e shfletuesit dhe videoja kanë raportin e vet te `evidence/browser-current/live/`.

Të dhënat e përdoruesve realë, përfaqësimi ligjor i OJQ-së, finaliteti i një rrjeti publik dhe nisja nga dy anëtarët e ekipit kërkojnë prova të veçanta.
