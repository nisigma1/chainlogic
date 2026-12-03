# Prova e Registry dhe kontratës lokale · 26 nëntor 2026

Të gjitha transaksionet në këtë dosje u kryen mbi një blockchain lokal me dokumente sintetike. Për versionet e Docker, Anvil, imazheve dhe mjedisit shih [runtime.json](runtime.json).

## Çfarë kaloi

| Ekzekutimi | Prova e ruajtur |
| --- | --- |
| Registry zyrtar v0.0.7 pa modifikime dhe Anvil | Krijimi i v1, leximi dhe kontrolli i saj në kontratë kaluan. PUT për v2 përfundoi me HTTP 500. Leximi i mëvonshëm tregoi 404 për v2 dhe vetëm një version në kontratë. [Rezultati](unmodified-release.json) |
| I njëjti Registry me korrigjimin lokal të adresës | Krijimi, përditësimi dhe leximi i të dy versioneve kaluan. Dëftesa v1 verifikoi origjinalin pas v2. Ndryshimi i një byte-i dhe përdorimi i v2 kundrejt v1 dhanë mospërputhje. CLI dha kodet 0, 1 dhe 2. [Rezultati](registry-smoke.json) |
| Rinisja e Registry dhe Anvil | Të dy portat u mbyllën. Pas rinisjes, të dy dëftesat u kontrolluan përsëri dhe blloku origjinal ruajti të njëjtin hash. [Rezultati](restart.json) |
| Vetëm kontrata e Compellio | Një EVM e veçantë Ganache ekzekutoi bytecode-in zyrtar. CLI kontrolloi gjurmët në dy indekse të kontratës pas dy transaksioneve reale lokale. Kjo provë nuk përfshin Registry. [Rezultati](contract-evidence.json) |

OpenAPI 3.0.1, versioni i API-së 1.0, u lexua nga një kontejner me të njëjtin imazh zyrtar në Development, me rrjetin e jashtëm të çaktivizuar. Regjistrimet e demonstrimit përdorën modalitetin Production të Registry. [OpenAPI](openapi-v1.json)

Implementimi i Compellio ruan manifestin dhe SHA-256 të JSON-it që merr. ChainLogic dërgon JSON të kanonizuar sipas RFC 8785, ku SHA-256 i skedarit llogaritet mbi bytes. Leximi i versionit përdor GET /api/v1/TAR/version/{tarId}:{version}. RPC lexon getChecksum(version − 1) në adresën e TAR-it. Përdorimi i një chain-i lokal i lë operatorit të makinës kontrollin e rrjetit.

## Korrigjimi lokal

Release v0.0.7 kthen adresën e kontratës me prefiksin 0x. Gjatë përditësimit, metoda AddOrUpdateAsync në RestApi/Models/V1/TAR.cs i shton përsëri 0x. Anvil refuzoi adresën gjatë eth_estimateGas. Kërkimi me identifikuesin pa prefiks ktheu 404. Imazhi lokal ruan prefiksin ekzistues dhe e shton vetëm kur mungon. Kodi burimor i Compellio, arkivi SHA-256 dhe imazhet bazë janë fiksuar në [Dockerfile](../../tools/compellio-registry.Dockerfile). Rregullimi zbatohet lokalisht gjatë build-it. Release zyrtar mbetet i pandryshuar. Brief-i i garës kërkon integrim me Registry API. Burimet publike nuk japin vendim për këtë korrigjim lokal. [Kontrolli i rregullave dhe pyetja e përgatitur për organizatorin](../../docs/SOURCES.md#pranueshmëria-e-korrigjimit-në-registry-v007).

## Riprodhimi në PowerShell

Nga folderi i projektit, me Docker Linux në ekzekutim dhe Node të instaluar:

~~~powershell
npm.cmd ci
npm.cmd run build
py tools/start-local-registry.py
$env:CHAINLOGIC_REGISTRY='http://127.0.0.1:16060'
$env:CHAINLOGIC_RPC='http://127.0.0.1:18545'
$env:CHAINLOGIC_EXPECTED_CHAIN_ID='31337'
$env:CHAINLOGIC_ALLOW_TEST_WRITE='yes'
npm.cmd run smoke:live
~~~

Çdo ekzekutim i ri krijon një TAR sintetik të ri. Shkrimet kryhen një nga një. Kur një përgjigje shkrimi mbetet e paqartë, ruaj identifikuesin e dokumentit dhe kontrollo Registry dhe kontratën përpara riprovimit. Komanda e ndaljes është `py tools/start-local-registry.py --stop`. Ajo ruan volume-t. Imazhet, SDK dhe burimet publike duhen në ndërtimin e parë. Në këtë konfigurim vetëm portat loopback 16060 dhe 18545 ekspozohen në kompjuter.

Prova e veçantë e kontratës mund të përsëritet me:

~~~powershell
npm.cmd install --ignore-scripts --no-audit --no-fund --prefix .local/compellio/evm ganache@7.9.2 ethers@6.16.0
node evidence/live-local/check-contract.mjs
~~~

Kjo komandë lexon bytecode-in nga burimi i fiksuar i Compellio dhe verifikon SHA-256 të tij përpara ekzekutimit. Chain-i i përkohshëm Ganache mbyllet në përfundim. Për integrimin e plotë përdor provën me Registry më sipër.
