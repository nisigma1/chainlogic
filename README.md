# ChainLogic

[![Build and tests](https://github.com/nisigma1/chainlogic/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/nisigma1/chainlogic/actions/workflows/ci.yml?query=branch%3Amain)

Enis Qetaj dhe Gramoz Shala · BlockJump Kosovo, Challenge 3 · v0.3.1-local.1

ChainLogic ndihmon financuesin të kontrollojë nëse kopja e raportit përputhet me versionin që dorëzoi OJQ-ja. Operatori regjistron raportin dhe ia përcjell auditorit me dëftesën dhe kodin e konfirmimit të marrë veçmas. Auditori mund ta kontrollojë v1 edhe pasi OJQ-ja regjistron v2.

[Provo shembullin pa llogari](https://chainlogic.vip/#shembull) · [Hyrja në aplikacion](https://chainlogic.vip/#hyrje) · [Demonstrimi me dy role](#demonstrimi-me-dy-role) · [Rezultatet në GitHub](https://github.com/nisigma1/chainlogic/actions/workflows/ci.yml?query=branch%3Amain) · [Provat e integrimit dhe kufizimet](docs/RELEASE_STATUS.md)

Kandidati lokal `0.3.1-local.1+b5954e531159d52b` krahason PDF-në që zgjedh vizitori me gjurmën e v1 nga dëftesa sintetike e ruajtur. Shfletuesi e bën krahasimin pa llogari. Në projekt, auditori verifikon dëftesën, kodin dhe provën Compellio. [Prova e këtij kandidati](evidence/current/competition-browser.json)

## Struktura e kodit

| Dosja | Çfarë gjen aty |
| --- | --- |
| [`src/`](src/) | API, autorizimi, SQLite, integrimi me Compellio dhe verifikuesi CLI. |
| [`public/`](public/) | Ndërfaqja e operatorit dhe auditorit. |
| [`tests/`](tests/) dhe [`fixtures/`](fixtures/) | Testet automatike dhe dokumentet sintetike për demonstrim. |
| [`tools/`](tools/) | Nisësi lokal, receta e Registry-t dhe prova në shfletues. |
| [`docs/`](docs/) dhe [`evidence/`](evidence/) | Udhëzimet, vendimet dhe rezultatet e provave. |

`dist/` përmban JavaScript-in e kompiluar nga TypeScript. Për ndryshime në server ose në CLI, puno te `src/`.

## Nisja në Windows

Ekzekutoji komandat në folderin që përmban `package.json`. Kërkohet Node.js 22.16+; pakoja lokale përmban edhe `dist/`. Në një kopje me vetëm kodin burimor, fillo me `npm.cmd ci` dhe `npm.cmd run build`. Në Linux përdor `npm` dhe `python3` në vend të `npm.cmd` dhe `py`.

**Compellio me blockchain lokal.** Në Windows kliko dy herë **Start-ChainLogic.cmd**. Kërkohen Python 3 dhe Docker Desktop me kontejnerë Linux e Compose. Nisësi kontrollon motorin lokal dhe përpiqet të hapë Docker Desktop nëse motori i tij Linux është i fikur. Nëse Docker-i yt kërkon hapje manuale, hape dhe kliko sërish nisësin. Komanda e njëjtë pa hapje automatike të shfletuesit është:

```powershell
npm.cmd run start:live-local
```

Hap adresën që shfaq terminali, zakonisht **http://127.0.0.1:4174**. Nisësi kontrollon kandidatin në atë portë, verifikon Docker Compose dhe pret deri në 60 sekonda për Registry-n dhe Anvil-in pasi kontejnerët nisen. Ripërdor shërbimet e përshtatshme. Shkarkimi ose ndërtimi i parë i varësive të Registry-t mund të kërkojë internet. Registry përdor portën 16060, Anvil portën 18545 dhe chain ID 31337. Konfliktet e portave raportohen në terminal.

Registry v0.0.7 përdor korrigjimin për prefiksin e dyfishtë `0x` gjatë PUT nga `tools/compellio-registry.Dockerfile`. Për të ndalur aplikacionin shtyp Ctrl+C. Vetëm kur duhet të ndalësh edhe kontejnerët e këtij instalimi, `py tools/start-local-registry.py --stop` i ndal dhe ruan volumet.

**Simulator lokal.** Përdor `npm.cmd run demo` dhe hap **http://127.0.0.1:4173**. Ky modalitet ka llogari, databazë dhe dëftesa të veçanta. Në Linux mund të përdorësh `sh start-chainlogic.sh`. Ndërfaqja e shënon simulatorin gjatë punës.

### Pas rinisjes së kompjuterit

Kliko **Start-ChainLogic.cmd** nga e njëjta dosje. Databaza dhe llogaritë ruhen në `.local/compellio-app/`. I njëjti instalim ripërdor volumet e veta. Një nxjerrje tjetër e ZIP-it ka ruajtje të veçantë.

Kur duhet nisur një kopje e izoluar krahas një instalimi aktiv, cakto qëllimisht tri porta të lira në terminal përpara hapjes së nisësit. Përdor `PORT` për aplikacionin, `CHAINLOGIC_REGISTRY_PORT` për Registry-n dhe `CHAINLOGIC_RPC_PORT` për Anvil-in. Mbaj të njëjtën dosje dhe të njëjtat porta për kopjen e izoluar.

Llogaritë sintetike janë `operator@chainlogic.test` dhe `auditor@chainlogic.test`. Në instalim të ri, fjalëkalimet krijohen te skedari privat `.local/compellio-app/demo-accounts.txt`. Instalimi ekzistues vazhdon me llogaritë që ka. Për demonstrim përdor `fixtures/raporti-v1.pdf`, `fixtures/raporti-ndryshuar.pdf` dhe `fixtures/raporti-v2.pdf`. Të njëjtat raste janë në dispozicion edhe si skedarë TXT.

Nisja standarde nga ZIP-i përdor portën **4174**. Për adresën e demonstrimit aktiv në kompjuterin e ekipit, shih [udhëzuesin hyrës](START_HERE.md).

## Demonstrimi me dy role

Operatori hyn te **Dokumentet**. Mund të hapë **Verifikimi** nga navigimi i projektit. Llogaria e auditorit hap drejtpërdrejt verifikimin, me dëftesën dhe kodin në hapin e parë dhe raportin për krahasim në të dytin.

1. Operatori zgjedh projektin te **Dokumentet**, klikon **Regjistro dokument** dhe zgjedh skedarin. Titullin e sugjeruar mund ta ndryshojë para **Regjistro dokumentin**. Pastaj përdor **Ruaj dëftesën** dhe **Kopjo kodin e konfirmimit**. Kodin ia përcjell auditorit veçmas përmes një kanali të besuar. Për v2 hap **Shto version** te dokumenti ekzistues.
2. Te **Vendos dëftesën dhe kodin**, auditori zgjedh dëftesën dhe ngjit kodin që mori veçmas. Te **Kontrollo raportin që more**, zgjedh kopjen e raportit dhe klikon **Kontrollo raportin**.
3. Për të njëjtën përmbajtje rezultati është **Përputhet**. Një bajt i ndryshuar nën të njëjtin emër jep **Nuk përputhet**. Prova e paarritshme jep **Nuk mund të verifikohet**. V1 ende mund të kontrollohet pasi regjistrohet v2.
4. Për ta marrë përsëri një dorëzim, operatori kërkon dokumentin sipas titullit, emrit të skedarit ose ID-së dhe klikon **Shiko versionet**. Zgjedh v1 ose një version tjetër nga lista dhe shkarkon skedarin e dëftesën e tij. **Shto version** nga historiku hap formularin për versionin pasues të atij dokumenti.

Te dorëzimi, **Lidhja dhe QR-ja e versionit** hap të njëjtin version në këtë instalim, edhe pasi regjistrohet një version më i ri. Për verifikim përdor një llogari me qasje në projekt, dëftesën e atij versioni dhe kodin që more veçmas. Kur lidhja përdor 127.0.0.1, hape në kompjuterin ku po punon instalimi.

Kur një regjistrim mbetet i paqartë, përdor **Kontrollo gjendjen**. Rikontrolli lexon regjistrimin ekzistues dhe provën e versionit. Dëftesa mbetet e bllokuar derisa të konfirmohet. Nëse v1 nuk ka referencë të ruajtur, jepi administratorit ID-në e dokumentit për shqyrtim.

[Skenari i videos](docs/DEMO_SCRIPT.md) · [Shtrirja e garës dhe burimet](docs/SOURCES.md) · [Pyetjet për validim](docs/ADOPTION.md)

## Si lidhet dokumenti me provën

Aplikacioni llogarit SHA-256 mbi bytes e plota; në TAR shkruan një manifest me skemë, UUID dokumenti, revision, SHA-256 dhe gjatësi. Emri, përmbajtja e skedarit dhe identitetet qëndrojnë jashtë Registry-t. Checksum-i është SHA-256 i JSON-it kanonik sipas RFC 8785. Registry i numëron versionet prej 1; kontrata e testuar ka indeksim prej 0.

Aplikacioni kontrollon kodin e marrë veçmas kundrejt dëftesës së importuar. Serveri verifikon dëftesën kundrejt versionit të lëshuar dhe kërkon anëtarësi në projekt. Në një kontroll live lexohen paralelisht versioni konkret nga Registry dhe checksum-i nga kontrata në RPC-në e konfiguruar. Para shkarkimit të dokumentit, kontrollohet që skedari i ruajtur përputhet me dëftesën. CLI kontrollon dëftesën e ruajtur jashtë aplikacionit përmes RPC-së që zgjedh auditori.

```powershell
node dist/cli.js verify fixtures/raporti-v1.txt deftesa-v1.json --rpc http://127.0.0.1:18545 --receipt-digest GJURMA_E_RUAJTUR
```

Përdor skedarin e eksportuar dhe digest-in që ke ruajtur veçmas në dorëzim. Kodi i daljes 0 tregon përputhje, 1 mospërputhje dhe 2 pamundësi verifikimi. Kur digest-i merret nga po ai eksport, origjina e eksportit varet nga kanali i dorëzimit. Zinxhiri lokal kontrollohet nga operatori i tij. Koha e regjistrimit daton regjistrimin. Verifikimi i identitetit ligjor të OJQ-së dhe vërtetësisë së faturës kërkon prova të tjera.

## Ruajtja dhe rikuperimi

SQLite ruan dokumentet, anëtarësitë, sesionet dhe dëftesat te `.local/demo/` ose `.local/compellio-app/`. Të dyja rrjedhat dëgjojnë vetëm në loopback. Përdor të dhëna sintetike. Kufijtë janë 1 byte–25 MiB për skedar dhe 500 MiB për projekt. Shkarkimet përmbajnë header-in attachment. Ndalo aplikacionin para kopjimit manual të databazës; zinxhiri dhe Registry kanë volume të veçanta Docker.

Një kontroll leximi që dështon para regjistrimit lejon riprovimin. Pas një shkrimi me rezultat të paqartë, aplikacioni ruan gjendjen dhe ndal shkrimet e tjera. Pas rinisjes, një rezervim i mbetur në pritje kërkon sqarim. Me server të fikur, përdor TAR-in e gjetur nga operatori dhe konfigurimin eksplicit të instalimit live:

```powershell
$env:CHAINLOGIC_DATA_DIR = '.local/compellio-app'
$env:CHAINLOGIC_EXPECTED_CHAIN_ID = '31337'
$env:CHAINLOGIC_REGISTRY = 'http://127.0.0.1:16060'
$env:CHAINLOGIC_RPC = 'http://127.0.0.1:18545'
node dist/reconcile.js DOCUMENT_ID REVISION TAR_ID
```

Komanda lexon provat pa dërguar një transaksion tjetër. Kur mungon një TAR i identifikueshëm, rezultati mbetet i paqartë. Një skedar `app.lock` nga një instalim i vjetër me PID kërkon kontroll nga operatori. [Modeli i besimit dhe kufijtë](docs/SECURITY.md).

## Riprodhimi i kontrolleve

GitHub Actions kompilon TypeScript-in, kontrollon sintaksën e JavaScript-it të ndërfaqes dhe ekzekuton `npm test` në Linux dhe Windows për çdo ndryshim te `main`. [Rezultatet e kontrolleve](https://github.com/nisigma1/chainlogic/actions/workflows/ci.yml?query=branch%3Amain)

```powershell
npm.cmd ci --ignore-scripts
npm.cmd test
uv run tools/browser-check.py
```

Dy komandat e para ndërtojnë TypeScript dhe provojnë bërthamën, SQLite, API-në e aplikacionit dhe adaptuesit me fixture HTTP. E treta hap Chromium përmes HTTP dhe SQLite me simulator. Testet browser kërkojnë Chromium të instaluar ose `CHROMIUM_PATH` me rrugën e tij.

Pasi të jetë nisur stack-u lokal, hape një PowerShell tjetër në të njëjtin folder dhe cakto:

```powershell
$env:CHAINLOGIC_REGISTRY = 'http://127.0.0.1:16060'
$env:CHAINLOGIC_RPC = 'http://127.0.0.1:18545'
$env:CHAINLOGIC_EXPECTED_CHAIN_ID = '31337'
$env:CHAINLOGIC_ALLOW_TEST_WRITE = 'yes'
$env:CHAINLOGIC_LOCAL_ANVIL = 'yes'
uv run tools/browser-check.py --live --restart-app --out .local/rehearsal
```

Skripti përdor ekranin e operatorit dhe një sesion të veçantë auditori. Regjistron dokumente sintetike në chain-in lokal me SQLite të përkohshme dhe ruan dëftesën dhe rezultatin te `.local/rehearsal/live/`. Kur përdor një stack prove të veçuar, vendos portat e tij te `CHAINLOGIC_REGISTRY` dhe `CHAINLOGIC_RPC`. Për ta regjistruar rrjedhën me kontrollin e referencave, përdor `--live --video`. Versioni i provuar në Windows është Node 24.13.1. [Gjendja e provave](docs/RELEASE_STATUS.md) · [Build Map v2](docs/buildmap/chainlogic-plan-v2.json).
