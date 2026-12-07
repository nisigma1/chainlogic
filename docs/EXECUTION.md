# ChainLogic — gjendja e nisjes

## Checkpoint 07.12.2026 · b5954e531159d52b

- Shembulli pa llogari llogariti gjurmën e skedarit PDF dhe e krahasoi me v1. Ndërrimi i bajtëve në URL-në e origjinalit dha mospërputhje. Kur kërkesa për PDF dështoi, UI raportoi se kontrolli nuk mund të kryhej.
- Dy sesione të veçuara Chrome kaluan 16 kontrolle me Registry në 56271 dhe Anvil në 58556. CLI kontrolloi origjinalin dhe kopjen e ndryshuar me aplikacionin të ndalur. Rinisja e të dy kontejnerëve të provës ruajti bllokun fundor dhe provën e v1. [Chrome](../evidence/current/competition-browser.json) · [Rinisja](../evidence/current/competition-stack-restart.json)
- ZIP-i u verifikua kundrejt manifestit të 92 skedarëve. Në Windows u kompilua build-i i njëjtë dhe u nis në 4174. Në Linux kaluan 117 testet nga ZIP-i i nxjerrë. Raporti ka dy faqe dhe videoja zgjat 117 sekonda. [Nisja](../evidence/current/competition-startup.json) · [Identifikimi](submission/verification.json)

## Checkpoint 03.12.2026 · d71041befe338f0d

- Kopja e veçuar u kompilua me `npm.cmd ci --ignore-scripts --offline --no-audit --no-fund` dhe `npm.cmd run build`. U krahasuan 88 skedarë me manifestin. Kaluan 114 teste në Windows dhe rasti i lidhjes simbolike veçmas në Linux. [Windows](../evidence/ux-iteration/blockjump-final/backend-windows.tap) · [Linux](../evidence/ux-iteration/blockjump-final/symlink-linux.tap)
- `uv run --offline --script tools/browser-check.py --live --pdf --video --restart-app --port 4174` kaloi 16 kontrolle me Compellio të korrigjuar në 56260 dhe Anvil në 58545. Chrome regjistroi v1 dhe v2 nga ekrani, ruajti dëftesën dhe kodin veçmas, dalloi kopjen me një bajt të ndryshuar dhe verifikoi v1 pas v2. Ndërprerjet u simuluan. CLI kontrolloi të dy skedarët përmes RPC-së pasi aplikacioni i provës u ndal. [Prova](../evidence/ux-iteration/blockjump-final/live/browser-checks.json)
- Nisësi ekzistues hapi kandidatin në 4174 me ruajtjen sintetike të demonstrimit. Procesi, përgjigjja e shërbyer dhe të 88 gjurmët përputhen me manifestin. [Nisja](../evidence/ux-iteration/blockjump-final/active-4174.json)
- ZIP-i dhe pakoja Git me të njëjtën pemë, raporti me dy faqe dhe videoja 117 sekonda u lidhën me kandidatin. [Verifikimi historik](archive/candidate-d71041befe338f0d/verification.json)

## Checkpoint 29.11.2026 · cfa43d33ecb9b9ce

- U kompilua kopja e veçuar pas instalimit nga lockfile dhe u krahasuan 88 skedarët me burimin. Kaluan 114 teste në Windows. Rasti i lidhjes simbolike që u anashkalua në Windows kaloi veçmas në kontejner Linux. [Windows](../evidence/ux-iteration/jury-candidate/backend-windows.tap) · [Linux](../evidence/ux-iteration/jury-candidate/symlink-linux.tap)
- `uv run --offline --script tools/browser-check.py --live --pdf --video --restart-app` kaloi 16 kontrolle në Chrome me Registry/Anvil të izoluar në 56060 dhe 58545. Lidhja e v1 mbeti e njëjtë pas v2, kërkoi hyrjen dhe refuzoi dëftesën e v2. Në të njëjtën lidhje, origjinali kaloi dhe kopja me një bajt të ndryshuar u refuzua. Pas rinisjes së aplikacionit, v1 mbeti i verifikueshëm. Pas ndaljes së aplikacionit, CLI dha rezultatet 0 dhe 1 për dy kopjet. [Prova](../evidence/ux-iteration/jury-candidate/live/browser-checks.json)
- Në 4174 u konfirmua instalimi i mëparshëm. Mjeti i ekzekutimit refuzoi komandën për ndaljen e tij me mesazhin `blocked by policy`. Provat e kandidatit të ri u kryen me mjedisin e veçuar. [Identiteti dhe bllokimi](../evidence/ux-iteration/jury-candidate/active-4174.json)
- ZIP-i dhe pakoja Git përmbajnë të njëjtën pemë të verifikuar. Importi i pakos Git u provua lokalisht. Kandidati lidhet me raportin me dy faqe dhe videon 117 sekonda. [Manifesti i materialeve](submission/verification.json)

## Checkpoint 29.11.2026 · 0d4843b1f9fbe5e7

- Prova me build-in e mëparshëm në 4174 tregoi se rezultati fshihej kur hapej zgjedhësi për kopjen tjetër dhe historiku propozonte v2 edhe pasi v2 ishte regjistruar nga një skedë tjetër. U korrigjuan të dyja. Prova pas korrigjimit kontrolloi edhe hyrjen në versionin pasues drejt nga lista. [Matja fillestare](../evidence/ux-iteration/presentation-4174/baseline-4174.json)
- U instaluan varësitë nga lockfile në kopje të veçuar dhe u kompilua kandidati. Kaluan 93 teste. Regresioni konfirmoi që dëftesa dhe statusi lexohen pa ngarkuar skedarin, ndërsa shkarkimi i një skedari të dëmtuar refuzohet. [Testet](../evidence/ux-iteration/presentation-4174/backend-windows.tap)
- `uv run --offline --script tools/browser-check.py --live --pdf --video --port 4174` kaloi 14 kontrolle me Regjistrin e korrigjuar dhe Anvil-in izoluar në 56060/58545. Ndërprerja dhe humbja e përgjigjes u simuluan në ndërmjetësit e testit. Regjistrimi i v1/v2, kontrolli i v1, krahasimi me kopjen e ndryshuar dhe verifikimi përmes CLI-së përdorën integrimin real lokal. [Prova në Chrome](../evidence/ux-iteration/presentation-4174/live/browser-checks.json)
- Build-i i provuar u vendos në instalimin ekzistues. Në 4174 përputheshin 88 skedarët e manifestit, katër skedarët e shërbyer dhe identifikuesi i build-it nga prova në Chrome. Numri i dokumenteve e versioneve mbeti i njëjtë. [Prova e instalimit](../evidence/ux-iteration/presentation-4174/installed-4174.json)

## Checkpoint 29.11.2026 · d397b4a6b80a4c42

- Varësitë u instaluan nga lockfile në kopje të veçuar. Kompilimi përputhej me 88 hyrjet e manifestit. Kaluan 93 teste të fokusuara në Windows. Prova e ruajtjes ndryshoi një bajt me të njëjtën gjatësi dhe verifikoi refuzimin e shkarkimit bashkë me ruajtjen e dëftesës. [Testet](../evidence/ux-iteration/guided-workflow/backend-windows.tap)
- Chrome përdori dy sesione me Compellio Registry dhe Anvil në portat e provës 56060 dhe 58545. U regjistrua v1 nga ekrani, u ruajtën dëftesa dhe kodi veçmas, u refuzua kopja e ndryshuar dhe v1 kaloi pas v2. Prova simuloi ndërprerjet dhe humbjen e përgjigjes së regjistrimit. Auditorit i refuzoi shkrimin. Videoja 117 sekonda është nga kjo rrjedhë. [Prova e ndërfaqes](../evidence/ux-iteration/guided-workflow/live/browser-checks.json)
- Aplikacioni në 4174 përdor të njëjtën databazë dhe volumet ekzistuese të demonstrimit. Gjurmët e skedarëve të shërbyer dhe build-it përputhen me kandidatin. [Identiteti i nisjes](../evidence/ux-iteration/guided-workflow/installed-4174.json)

## Checkpoint 29.11.2026 · 1bf567f1cddc40a4

- Kompilimi në kopje të veçuar riprodhoi 88 hyrjet e manifestit. Kaluan 92 teste në Windows, përfshirë kërkesën për kodin e konfirmimit para leximit të skedarit, afatin e shkrimit dhe mosdublikimin e një shkrimi të paqartë. [TAP](../evidence/ux-iteration/role-workspaces/backend-windows.tap)
- Prova e parë në shfletues la një v1 sintetike pa konfirmim lokal. Inspektimi i Registry-t dhe Anvil-it gjeti të njëjtin dokument në bllokun 11. Shkaku i saktë i dështimit të atij konfirmimi mbeti i papërcaktuar. Afati i shkrimeve u rrit nga 10 në 25 sekonda dhe serveri ruan kodin teknik kur konfirmimi mbetet pezull. [Prova e tentativës](../evidence/ux-iteration/role-workspaces/initial-registration-check.json)
- `uv run --offline --script tools/browser-check.py --live --pdf --video` kaloi 13 kontrolle në dy sesione Chrome me Compellio dhe Anvil lokal në ruajtje të veçuar. Pamjet janë nga 1440, 390 dhe 320 piksel. Kontrolli i avarive të Registry-t dhe RPC-së përdori ndërmjetës testues. Videoja 117 sekonda u dekodua me sukses. [Prova në shfletues](../evidence/ux-iteration/role-workspaces/live/browser-checks.json)
- Kandidati u vu në punë në instalimin ekzistues pasi u mbyll procesi i mëparshëm i aplikacionit. Databaza dhe volumet e demonstrimit u ruajtën. [Identiteti në 4174](../evidence/ux-iteration/role-workspaces/installed-4174.json)

## Checkpoint 29.11.2026 · c16a11921ba904ba

- `npm.cmd ci --ignore-scripts --offline --no-audit --no-fund` dhe `npm.cmd run build` kaluan në kopjen e veçuar. 88 hyrjet e manifestit përputheshin me skedarët e kandidatit.
- `node --test --test-reporter=tap tests/app.test.mjs tests/live-adapter.test.mjs tests/network.test.mjs tests/verify.test.mjs tests/submission.test.mjs tests/review-regression.test.mjs` kaloi 90 teste në Windows. Regresioni i Registry-t simuloi HTTP 503 para shkrimit të parë dhe verifikoi që i njëjti çelës mund të përdoret pas rikthimit. [TAP](../evidence/ux-iteration/delivery-reference/backend-windows.tap)
- `uv run --offline --script tools/browser-check.py --live --pdf --video` kaloi 12 kontrolle në Chrome 158.0.8127.37 me dy sesione, SQLite të përkohshme, Registry dhe Anvil në porta të veçuara 56060 dhe 58545. Prova e ndërprerjeve përdori ndërmjetësin e testit. Videoja 117 sekonda u dekodua dhe u kontrolluan titrat e skenave. [Prova](../evidence/ux-iteration/delivery-reference/live/browser-checks.json)
- Nisësi thirri Docker Desktop kur motori mungonte. Prova e parë tregoi që motori Linux nuk ishte i gatshëm menjëherë pas përgjigjes së Desktop. Pritja u korrigjua dhe u provua me përgjigje të simuluara. Aplikacioni dhe shërbimet e instalimit ekzistues u nisën në Windows. Përputhen procesi i nisur, identifikuesi i build-it, instalimi, manifesti dhe ndërfaqja e shërbyer në 4174. [Prova e instalimit](../evidence/ux-iteration/delivery-reference/installed-4174.json)

## Snapshot i përgatitjes: 25 nëntor 2026
- U rihapën JSON-i, Markdown-i dhe paketat e Build Map-it ekzistues.
- Nuk u gjet repository ChainLogic mes repository-ve të arritshme përmes lidhjes GitHub. Kjo nuk provon mungesën e një kopjeje lokale ose repository-je jashtë qasjes së lidhjes.
- Lidhja e disponueshme GitHub ofron veprime leximi, jo krijim repository-je ose nisje Codex. Lejet e përdoruesit në GitHub nuk shtojnë funksione në lidhjen e këtij sesioni.
- Browser ktheu gabim për mungesën e kontekstit të shfletuesit. Nuk u hap ose kontrollua aplikacioni i përdoruesit.
- Në runtime nuk u gjet komandë Codex, konfigurim Codex ose folder i montuar i projekteve Windows të përdoruesit.
- U krijua pako lokale `/mnt/data/ChainLogic`, e ndarë nga Build Map v1/v2. Ajo nuk është projekti në kompjuterin/llogarinë e përdoruesit.

## Gjendja e saktë
**Konfigurime të përgatitura:** 4. **Agjentë të nisur:** 0. **Detyra të deleguara te procese reale:** 0.
**Projekte të krijuara në Codex:** 0. **Repository remote të krijuara:** 0.
**Kod i produktit i ndryshuar:** asnjë. **Integrim Compellio i testuar:** jo.
Statuset e 21 detyrave të planit janë ruajtur siç ishin; nuk janë shënuar të përfunduara nga përgatitja e paketës.

## Bllokuesi
Për nisje reale duhet një sesion Codex me folderin e projektit të bashkëngjitur dhe mjetet e ekzekutimit të disponueshme. Autorizimi verbal “full access” nuk krijon lidhje teknike me kompjuterin ose Codex-in.

## Pas nisjes reale
Koordinatori shton datën, vendndodhjen e verifikuar, branch/commit-in, versionin e Codex-it, ID-të reale të agjentëve dhe rezultatet. Snapshot-i më lart mbetet historik; mos e rishkruaj si të kishte pasur nisje në këtë sesion.

## Checkpoint 26.11.2026 — local chat runtime
Existing TypeScript core inspected and rebuilt. 62 tests pass (synthetic fixtures, not live blockchain). Added executable fixture demonstration and explicit opt-in test Registry smoke script. Live smoke blocked by missing configured endpoints; no transaction attempted. No external Codex agents started. No remote repository operations. Product UI, durable submission state and authorization remain pending. See evidence/test-run-03.tap and evidence/demo-local.txt.

## 26.11.2026 — v0.3.0-local.1, sesioni kryesor i chat-it

Baza e rihapur: `ChainLogic_Development_Checkpoint.zip`, e nxjerrë në një direktori të veçantë pune. Arkivi burim nuk u mbishkrua. Folderi Windows i përdoruesit dhe Codex i tij nuk janë të montuar. Nuk ka commit real për këtë arkiv; përdoret manifest me SHA-256 të skedarëve, jo SHA commit-i i shpikur.

U rindërtuan dhe kaluan 62 testet e bazës. U implementuan store SQLite, backend demo/live, service dokumentesh, API HTTP, autorizim, sesione, idempotencë persistente, UI responsive, CLI për eksportet dhe sqarim read-only. U shtuan kontrolli i rrjetit lokal për shkrime dhe ruajtja e referencës kandidate pa eksport para konfirmimit.

U rregulluan: pastrimi i të dhënave vizuale pas ndërrimit të përdoruesit; snapshot/invalidim i verifikimit për të mos treguar përgjigje të vjetër; mosmbivendosja e njoftimit mbi sidebar; refuzimi i përzierjes demo/live dhe i skemave DB të panjohura.

Rezultat: 95/95 teste Node; 32/32 kontrolle DOM Chromium. Në raport ndahen core, HTTP app, adapterë me stub, DOM dhe integrimi real. Browser HTTP u bllokua nga policy; nuk u anashkalua. Npm registry nuk zgjidhej nga DNS; ndërtimi përdori TypeScript/@types të instaluar. Smoke real u ndal për konfigurim të munguar.

Nuk u nisën workerë, nuk u dërguan komanda te Codex, nuk u prek GitHub, nuk u bënë kontakte të jashtme, deploy publik ose dorëzim konkursi. Dërgimi i paketës nuk aktivizon agjentë. Shih `evidence/RELEASE_CHECKS.json` dhe `docs/RELEASE_STATUS.md` për kufijtë aktualë.


## 26.11.2026 · Windows, v0.3.1-local.1

CWD i kontrolluar ishte C:/Users/Nisigma/Downloads/chainlogic, fillimisht bosh; nuk kishte Git/branch/HEAD ose remote. Kërkimi në Downloads gjeti NIS_CHAINLOGIC.cmd. Dy procese të nisësit ekzistonin paraprakisht; u lanë në vend. CMD u inspektua si tekst. ZIP i integruar, SHA-256 `04e2daa4a14a00976e1fdc277183ba1e2f291c7d9072ad686911bf4febfd4531`, u nxor në një folder të ri të përkohshëm. U kontrolluan rrugët, emrat e dyfishtë, madhësitë, lidhjet dhe CRC. U kopjuan 127 skedarë duke refuzuar mbishkrimin; u kontrolluan gjurmët pas kopjimit. Origjinali mbetet në Downloads.

Windows 11 Home build 26300, Node 24.13.1, npm 11.8.0, Python 3.14.6, Git 2.53.0, Codex CLI 0.171.0-alpha.13.2. Kontrolli i parë me npm test dha 94/95, pasi llogaria nuk mund të krijonte symlink skedari për test. U ndanë rastet për skedarët e zakonshëm, junction dhe symlink. I njëjti test për symlink kaloi në Linux/WSL.

Në këtë sesion punuan /root/chainlogic_engineer, /root/chainlogic_product, /root/chainlogic_adoption dhe më pas /root/chainlogic_security me shtigje të veçanta. Rishikuesi gjeti konsumimin e kuotës së hyrjeve pas ndërrimeve të suksesshme të roleve, humbjen e çelësave JSON të dyfishtë gjatë importit nga UI dhe mungesën e kufizimit loopback në fillimin live. U korrigjuan dhe u ritestuan. Provat dhe kufijtë janë te evidence/current/independent-review.md.

Me miratimin e përdoruesit u instalua Docker Desktop për llogarinë Windows. Procedura zyrtare me Docker dhe WSL solli imazhin Compellio dhe Anvil. Një provë në Windows native u refuzua nga Application Control. Imazhi origjinal në kontejner regjistroi v1; te PUT ndërtoi adresë me prefiks të dyfishtë. Burimi i njëjtë i fiksuar dhe një ndryshim lokal në modelin TAR mundësuan v1 dhe v2 dhe referencën e pandryshuar. Të dyja variantet, OpenAPI dhe digest-et ruhen te evidence/live-local/. Dy volumet dhe zinxhiri mbijetuan ndaljen/rinisjen e shërbimeve. Vetëm dokumente sintetike.

Provat përfundimtare të këtij checkpoint-i janë te RELEASE_STATUS.md. Raporti, videoja dhe arkivi janë lokalë te docs/submission/. Nuk u bë deploy publik, krijim repository, kontakt me palë të treta ose dorëzim aplikimi.

## 27.11.2026 · CL2-19

Asistenti provoi kandidatin `0.3.1-local.1+20626db198ab6f30` nga arkivi me SHA-256 `afa576a3b21cb9e7cfe28183c2744f9fc72299a8360df1bb1b06fc44f11326e8`. Aplikacioni në portin 4175 përdori SQLite të veçuar, Compellio të korrigjuar në 26060 dhe Anvil 31337 në 28545. Operatori regjistroi raportin sintetik v1 në shfletues dhe shkarkoi dëftesën për dokumentin `8e502406-d6d5-411e-9dcd-9e1fcc7b4f40`. Pas daljes së operatorit, auditori përdori gjurmën e dëftesës të ruajtur nga ekrani i operatorit. Origjinali dha **Përputhet**, kopja e ndryshuar dha **Nuk përputhet** dhe CLI-ja ktheu `verified / file_matches_pinned_version` për origjinalin përmes RPC-së lokale. Prova u krye nga asistenti. Miratimi nga të dy anëtarët, qasja për jurinë dhe dorëzimi mbeten të hapura.

### Riprodhimi nga ZIP-i i kandidatit

`npm ci --ignore-scripts` dhe `npm run build` kaluan në një nxjerrje të pastër me Node 24.13.1. U verifikuan të 83 skedarët e manifestit, përfshirë 36 skedarët e kompiluar. Chrome kaloi nëntë kontrolle me volume të reja, SQLite të veçuar, Compellio v0.0.7 të korrigjuar të ndërtuar më herët dhe Anvil lokal. Ndërprerjet e Registry dhe RPC u simuluan veçmas. Në një kopje tjetër me simulator, testi i regjistrimit dështoi në mënyrën e pritur kur butoni u fsheh. [Riprodhimi](../evidence/ux-iteration/candidate-clean-rehearsal/reproduction.json) · [Rezultatet në Chrome](../evidence/ux-iteration/candidate-clean-rehearsal/live/browser-checks.json) · [Prova me butonin e fshehur](../evidence/ux-iteration/candidate-clean-rehearsal/registration-negative-control.json)

Suite e kandidatit nga e njëjta nxjerrje kaloi 106 nga 107 raste në Windows. Rasti i anashkaluar për shkak të lejeve të Windows-it kaloi në kontejnerin Linux duke përdorur Node 24.13.1 dhe kodin e kandidatit. Provenanca dhe gjurmët e rezultateve ruhen te [verifikimi i pakos](submission/verification.json). Për demonstrimin e CL2-19 u rinisën vetëm Registry dhe Anvil të mjedisit të veçuar dhe aplikacioni në 4175 me databazën ekzistuese sintetike. Aplikacioni u përgjigj me HTTP 200 dhe CLI-ja verifikoi dëftesën v1 e ruajtur më parë.

## Rishikimi kundrejt planit fillestar

Rrjedha e operatorit humbte hyrjen vizuale te dëftesa pasi mbyllej dritarja e regjistrimit. U shtua rihapja e versioneve të konfirmuara duke përdorur të njëjtat rrugë dhe leje të serverit. Pas v2, prova në Chrome shkarkoi v1 dhe krahasoi bajtët e skedarit, bajtët e dëftesës dhe gjurmën me v1 fillestar. Kaluan 10 kontrolle me Compellio/Anvil të izoluar. [Rezultatet](../evidence/ux-iteration/version-handover/live/browser-checks.json) · [Identifikimi i kandidatit](submission/verification.json)

## 27.11.2026 · Kontrolli i kandidatit c0566c9012b52dc0

Në Windows me Node 24.13.1 u krahasuan 88 skedarët e manifestit me burimin dhe arkivin. ZIP-i kaloi kontrollin e integritetit për 179 hyrje. Gjurmët e ZIP-it, raportit Word/PDF dhe videos përputheshin me verifikimin e kandidatit. Aplikacioni te porta 4174 iu përgjigj kontrollit HTTP me të njëjtin build që regjistroi prova e nisësit. [Verifikimi](submission/verification.json) · [Prova e nisësit](../evidence/ux-iteration/practical-delivery/windows-launcher.json)

Në provën vetëm me lexim, CLI-ja e verifikuar kundrejt ZIP-it përdori dëftesën e v1 pas v2, kodin e marrë nga prova e shfletuesit dhe RPC-në e Anvil-it të izoluar në portën 58545. [Dëftesa](../evidence/ux-iteration/practical-delivery/live/retained-v1.json) · [Prova e shfletuesit](../evidence/ux-iteration/practical-delivery/live/browser-checks.json)

```powershell
node dist/cli.js verify fixtures/raporti-v1.pdf evidence/ux-iteration/practical-delivery/live/retained-v1.json --rpc http://127.0.0.1:58545 --receipt-digest <kodi-nga-prova-e-shfletuesit>
```

| Rasti | Dalja | Rezultati |
| --- | --- | --- |
| PDF origjinale | 0 | `verified / file_matches_pinned_version` |
| PDF me një bajt të ndryshuar | 1 | `mismatch / file_changed` |
| PDF origjinale me kod të gabuar | 1 | `mismatch / receipt_changed` |
| PDF origjinale me portë RPC pa dëgjues | 2 | `unavailable / network_unavailable` |

Paketa, databazat dhe volumet u ruajtën. Rinisja e plotë e Registry-t dhe Anvil-it për këtë kandidat mbetet e paprovuar. Kontrolli i CLI-së u krye automatikisht nga asistenti në mjedisin lokal.

## 28.11.2026 · Regjistrimi pas rikuperimit

Kur Registry e ruante v2 dhe përgjigjja humbiste, rikontrolli e konfirmonte v2, por përshtatësi vazhdonte të bllokonte v3. Testi ekzistues te `tests/live-adapter.test.mjs` u zgjerua dhe riprodhoi gjendjen e pakonfirmuar të v3. Pas korrigjimit, bllokimi hiqet vetëm kur Registry dhe RPC konfirmojnë të njëjtën referencë, version dhe checksum, dhe kur SQLite e ruan konfirmimin.

U kompilua me Node 24.13.1 dhe kaluan 73 teste në `tests/live-adapter.test.mjs`, `tests/network.test.mjs`, `tests/submission.test.mjs` dhe `tests/app.test.mjs`. Me Compellio të korrigjuar dhe Anvil lokal në portat e izoluara 56060/58545, proxy-ja hodhi përgjigjen HTTP 201 të v2 dhe përkohësisht ktheu 503 për leximin e provës. Gjatë 503 shkrimet mbetën të bllokuara. Kur prova u kthye, v2 u konfirmua pa shkrim, u regjistrua v3 dhe v1 u verifikua sërish. Prova e përqendruar me Chrome kaloi katër kontrolle të rrjedhës PDF. [Rikuperimi](../evidence/ux-iteration/reconciliation/reconciliation-live.json) · [Prova në Chrome](../evidence/ux-iteration/reconciliation/live/browser-checks.json)

### Riprodhimi i ZIP-it pas korrigjimit

ZIP-i me SHA-256 `48d252cdfe4f5992b7acd6419a493c9b31bb77db850d02a33e3b01ca41b1f413` u nxor në një dosje të veçuar në Windows me Node 24.13.1. U kontrolluan 187 hyrje dhe 88 gjurmët e manifestit. `npm.cmd ci --ignore-scripts --offline --no-audit --no-fund` instaloi tri varësitë nga lockfile. `npm.cmd run build` riprodhoi të 36 skedarët e kompiluar me të njëjtat gjurmë. Dy provat e rikuperimit te `tests/live-adapter.test.mjs` kaluan nga dosja e nxjerrë, përfshirë bllokimin e eksportit gjatë pasigurisë.

Kontrolli automatik bllokoi komandën për zëvendësimin e procesit ekzistues në 4174 dhe komandën për nisjen e një instance të veçuar në 4182. Porta 4174 vazhdoi të përgjigjej me build-in e mëparshëm.

### 28.11.2026 · Nisja për prezantim

Kontrolli pasues gjeti portën 4174 të lirë dhe Docker Desktop të ndalur. `docker desktop start --timeout 45` e bëri motorin të disponueshëm. Në kopjen e ndalur `.local/stabilization-demo` u vendosën nëntë skedarët që ndryshonin kundrejt arkivit të mëparshëm dhe u kontrolluan të 88 hyrjet e manifestit. Nisësi ekzistues i Windows-it nisi aplikacionin në 4174 dhe ripërdori kontejnerët e volumet ekzistuese. SQLite kaloi kontrollin e integritetit dhe ruajti gjendjen e projektit e dokumenteve.

Chrome hyri si operator në 4174 dhe verifikoi katër skedarët e shërbyer dhe dialogun e regjistrimit në 1366, 390 e 320 px. Rrjedha e shfletuesit nga e njëjta kopje e instaluar përdori sesione të ndara dhe SQLite sintetike të përkohshme. Kaluan regjistrimi, dorëzimi, kontrolli i origjinalit dhe kopjes së ndryshuar, si dhe rikontrolli i v1 pas v2. Katër kontrollet morën 14,75 sekonda në automatizim. [Prova](../evidence/ux-iteration/reconciliation/installed-4174.json)
