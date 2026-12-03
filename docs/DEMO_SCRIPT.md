# Demonstrimi i ChainLogic · 1:55

Para prezantimit hyr si operator dhe auditor në dy sesione të veçanta. Përdor `fixtures/raporti-v1.pdf`, `fixtures/raporti-ndryshuar.pdf` dhe `fixtures/raporti-v2.pdf`. Për demonstrim, ruaji në tri dosje të ndryshme me të njëjtin emër, `raporti.pdf`. Në kompjuterin e prezantimit kopjet janë përgatitur te `.local/presentation-files`.

| Koha | Çka tregon në ekran | Çka thua |
| --- | --- | --- |
| 0:00–0:12 | Dy kopjet me të njëjtin emër. | Kur një OJQ dërgon raportin te financuesi, kopjet mund të kenë të njëjtin emër dhe shuma të ndryshme. ChainLogic lidh skedarin e dorëzuar me një version të caktuar. |
| 0:12–0:38 | Operatori klikon **Regjistro dokument** dhe ngarkon v1. Pastaj klikon **Ruaj dëftesën** dhe **Kopjo kodin e konfirmimit**. | OJQ-ja regjistron v1 nga ekrani. Aplikacioni ruan referencën përmes Compellio Registry. OJQ-ja dërgon raportin me dëftesën dhe e jep kodin në një kanal të besuar veçmas. |
| 0:38–1:06 | Auditori zgjedh dëftesën, ngjit kodin dhe verifikon PDF-në. Me **Kontrollo një kopje tjetër** provon PDF-në me 900 EUR. | Dëftesa tregon cilin version kontrolloj. Kodi e lidh dëftesën me referencën që mora veçmas. Kopja me 100 EUR përputhet me v1. Ndryshimi në 900 EUR zbulohet edhe kur emri mbetet i njëjtë. |
| 1:06–1:34 | Operatori zgjedh **Shto version** për v2 dhe rihap v1 te **Shiko versionet**. Auditori verifikon përsëri v1. | Raporti i përditësuar regjistrohet si v2. Dëftesa e parë vazhdon të kontrollojë v1. Sistemi jep **Nuk mund të verifikohet** kur prova është e paarritshme. |
| 1:34–1:55 | Mbylle te rezultati i auditorit. | Prova e parë në terren do ta krahasonte kohën dhe saktësinë e kontrollit me rrjedhën që një OJQ dhe financuesi i saj përdorin sot. ChainLogic kontrollon integritetin e skedarit. Financuesi e shqyrton shpenzimin veçmas. |

Për këtë rrjedhë mjaftojnë dëftesa dhe kodi i marrë veçmas. Nëse juria pyet për gjetjen e v1, hap **Lidhja dhe QR-ja e versionit** nga historiku. Lidhja hap vetëm referencën në të njëjtin instalim.

Videoja ka titra në anglisht dhe përdor Compellio v0.0.7 me korrigjim lokal, Anvil 31337 dhe dokumente sintetike. Pritjet në ekran janë shkurtuar.

[Videoja](submission/video/ChainLogic-candidate.mp4) · [Prova në shfletues](../evidence/ux-iteration/blockjump-final/live/browser-checks.json) · [Nisja](../README.md) · [Plani i adoptimit](ADOPTION.md)
