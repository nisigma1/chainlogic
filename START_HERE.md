# ChainLogic

ChainLogic kontrollon nëse raporti që mban financuesi përputhet me versionin që OJQ-ja i referoi gjatë dorëzimit. [Manifesti i burimit](evidence/current/candidate-source-manifest.json) dhe [prova në Chrome](evidence/ux-iteration/blockjump-final/live/browser-checks.json) gjenden edhe në repository-n e kandidatit.

Kandidati i pakos është `0.3.1-local.1+d71041befe338f0d`. Prova me operatorin dhe auditorin u krye në 4174 me të dhëna sintetike. Në të njëjtën portë punon instalimi demonstrues me të njëjtin build. [Gjendja aktuale](docs/RELEASE_STATUS.md)

## Hap dhe demonstro

Në Windows, kliko dy herë **Start-ChainLogic.cmd** në dosjen e nxjerrë nga ZIP-i. Nisësi kontrollon Docker Desktop dhe hap [ChainLogic](http://127.0.0.1:4174/) pasi verifikon kandidatin. Për të rihapur demonstrimin ekzistues në kompjuterin e ekipit, shih dosjen dhe portat te [nisja e kandidatit](docs/RELEASE_STATUS.md#instalimi-në-4174). Për instalimin e parë duhen Node.js 22.16+, Python 3 dhe Docker Desktop me kontejnerë Linux e Compose. ZIP-i përmban aplikacionin e kompiluar.

Përdor `operator@chainlogic.test` dhe `auditor@chainlogic.test` në sesione të veçuara. Fjalëkalimet sintetike ruhen në `.local/compellio-app/demo-accounts.txt` brenda instalimit. Për ta ndalur aplikacionin shtyp Ctrl+C në dritaren që e nisi. [README](README.md) shpjegon ndaljen e veçantë të kontejnerëve duke ruajtur volumet.

1. Si operator, regjistro [raportin sintetik v1](fixtures/raporti-v1.pdf). Ruaj dëftesën dhe përcill veçmas kodin e konfirmimit nga ndërfaqja.
2. Si auditor, ngarko dëftesën dhe vendos kodin. Ekrani tregon titullin dhe versionin që i përkasin asaj dëftese. Kontrollo v1 dhe shih **Përputhet**. Pastaj zgjidh [kopjen e ndryshuar](fixtures/raporti-ndryshuar.pdf). Ekrani jep **Nuk përputhet**.
3. Gjeje raportin te **Dokumentet e projektit**, kliko **Shto version** dhe regjistro [raportin v2](fixtures/raporti-v2.pdf). Hape v1 te **Shiko versionet**. Si auditor, përdor sërish dëftesën, kodin dhe skedarin e v1. Ekrani jep përsëri **Përputhet**.

Për shpjegimin: “OJQ-ja e regjistron raportin dhe financuesi ruan dëftesën. Më vonë, kur vjen një korrigjim, financuesi mund të kontrollojë ende kopjen kundrejt versionit që mori fillimisht. Përputhja tregon se skedari është i njëjtë me versionin e referuar. Për vërtetësinë e shpenzimit duhen prova të tjera.”

[Videoja e kandidatit](docs/submission/video/ChainLogic-candidate.mp4) mund të shfaqet nëse demonstrimi live ndërpritet. [Pyetjet e jurisë](docs/RELEASE_STATUS.md#përgatitja-e-ekipit-për-pyetjet-e-jurisë) japin përgjigjet për v1, rrjetin lokal dhe adoptimin.

## Merreni kodin për punë

Përdor [ZIP-in kandidat](docs/submission/ChainLogic-source-candidate.zip) si pikënisje në një dosje pune. [Pakoja Git](docs/submission/ChainLogic-jury-source.bundle) ruan të njëjtin burim me commit-in gati për import në repository-n e miratuar. Burimi i serverit është te `src/` dhe ndërfaqja te `public/`. Për nisje dhe kompilim ndiq [README](README.md). [Gjurmët e pakos](docs/submission/verification.json) identifikojnë versionin e provuar.

[Raporti PDF](docs/submission/report/ChainLogic-PoC-Report-candidate.pdf) · [Statusi i dorëzimit](docs/RELEASE_STATUS.md) · [Roadmap-i](docs/buildmap/chainlogic-plan-v2.json)
