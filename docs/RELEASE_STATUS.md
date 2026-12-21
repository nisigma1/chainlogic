# ChainLogic · v0.3.1-local.1 · 7 dhjetor 2026

Kandidati identifikohet nga manifesti SHA-256 në këtë pako.

## Kandidati aktual për BlockJump

Kandidati lokal `0.3.1-local.1+b5954e531159d52b` përdor PDF reale sintetike në shembullin pa hyrje. Kopja origjinale përputhet me referencën v1. Kopja e ndryshuar dhe v2 japin mospërputhje me v1. Kur mungon skedari, shfletuesi raporton se kontrolli nuk mund të kryhet. Shembulli bën vetëm lexime.

Në një mjedis të veçuar me Compellio Registry v0.0.7 të korrigjuar dhe Anvil 31337, Chrome kaloi 16 kontrolle. Operatori regjistroi PDF v1 dhe v2 nga ekrani. Auditori verifikoi v1 e refuzoi kopjen e ndryshuar. V1 mbeti e verifikueshme pas v2 dhe pas rinisjes së aplikacionit. CLI e kontrolloi v1 përmes RPC-së me aplikacionin të ndalur. Dështimet e Registry-t dhe RPC-së u simuluan me ndërmjetësit e testit. [Prova në Chrome](../evidence/current/competition-browser.json)

ZIP-i u nxor dhe u kompilua nga lockfile në Windows. Nisësi hapi të njëjtin build në [4174](http://127.0.0.1:4174/) me ruajtje të veçuar. Kaluan 116 teste në Windows, me rastin e lidhjes simbolike të anashkaluar. Në Linux kaluan të 117 testet pas nxjerrjes së ZIP-it. Rinisja e dy kontejnerëve të provës ruajti bllokun fundor dhe CLI verifikoi sërish v1. [Nisja](../evidence/current/competition-startup.json) · [Linux](../evidence/current/competition-linux-tests.txt) · [Rinisja e stack-ut](../evidence/current/competition-stack-restart.json)

[ZIP-i](submission/ChainLogic-source-candidate.zip) · [Raporti PDF, 2 faqe](submission/report/ChainLogic-PoC-Report-candidate.pdf) · [Videoja, 1:57](submission/video/ChainLogic-candidate.mp4) · [Identifikimi i pakos](submission/verification.json)

Burimi i kandidatit është publik te commit-i `fe07d8a` në `main`. GitHub Actions e kaloi verifikimin në Linux dhe Windows për atë commit. [Burimi i kandidatit](https://github.com/nisigma1/chainlogic/tree/fe07d8a0e9d858b8278d32897db1648189e8027b) · [Kontrollet në GitHub](https://github.com/nisigma1/chainlogic/actions/runs/47742926234)

Faqja [chainlogic.vip](https://chainlogic.vip/) shërben build-in e kandidatit `10ca01f71fb72e89035fc2c672aa72e3d6586648d2e9e0e5a2c6dab367368756` përmes tunelit Cloudflare. Pas gabimit `WSL_E_USER_NOT_FOUND`, u ruajtën të dy disqet virtuale të Docker-it me kontroll SHA-256 dhe u rikrijua distribucioni i nisjes. Motori Linux u rikthye me volumet ekzistuese. Registry dhe Anvil përgjigjen në të dy mjediset, ndërsa prova e fokusuar lokale kaloi gjashtë kontrolle në Chrome, përfshirë regjistrimin v1/v2 dhe verifikimin e origjinalit e kopjes së ndryshuar. [Prova pas riparimit](../evidence/current/docker-recovery-browser.json). Lidhja e videos për jurinë, kanali i dorëzimit, pranueshmëria e korrigjimit të Registry-t dhe prova me një OJQ e auditor të jashtëm mbeten të hapura.

## Kandidati i 3 dhjetorit

Kandidati `0.3.1-local.1+d71041befe338f0d` shpjegon në hyrje çfarë kontrollon ChainLogic. Operatori gjen raportet dhe versionet te **Dokumentet**. Auditori ndjek hapat te **Verifikimi** me dëftesën, kodin e marrë veçmas dhe skedarin për kontroll. Lidhja dhe QR-ja hapin referencën e versionit të zgjedhur brenda instalimit.

Në dy sesione Chrome u regjistruan v1 dhe v2, u ruajt dëftesa dhe u provuan origjinali dhe kopja me një bajt të ndryshuar në të njëjtën lidhje e me të njëjtin emër. Pas rinisjes së aplikacionit v1 mbeti i verifikueshëm. Me aplikacionin të ndalur, CLI dha **Përputhet** për origjinalin dhe **Nuk përputhet** për kopjen përmes RPC-së. Kaluan 16 kontrolle në Chrome, 114 teste në Windows dhe rasti i lidhjes simbolike në Linux. [Chrome](../evidence/ux-iteration/blockjump-final/live/browser-checks.json) · [Windows](../evidence/ux-iteration/blockjump-final/backend-windows.tap) · [Linux](../evidence/ux-iteration/blockjump-final/symlink-linux.tap)

Pakoja lokale përfshin [ZIP-in](submission/ChainLogic-source-candidate.zip), [pakon Git me commit-in për import](submission/ChainLogic-jury-source.bundle), [raportin PDF me 2 faqe](submission/report/ChainLogic-PoC-Report-candidate.pdf) dhe [videon 1:57](submission/video/ChainLogic-candidate.mp4). [Identifikimi dhe gjurmët](submission/verification.json) mbulojnë të katërta. [Skenari 1:55](DEMO_SCRIPT.md) përfshin rrjedhën e OJQ-së dhe financuesit bashkë me pilotin e propozuar.

Për import lokal nga dosja e projektit përdor `git clone --branch main docs/submission/ChainLogic-jury-source.bundle ChainLogic-jury`. Qasja e Compellio-s te repository dhe videoja, kanali i dorëzimit dhe pranueshmëria e korrigjimit të Registry-t mbeten të pakonfirmuara.

## Instalimi i 3 dhjetorit në 4174

[ChainLogic](http://127.0.0.1:4174/) shërbeu kandidatin e 3 dhjetorit gjatë kësaj prove. U krahasuan 88 skedarët e instalimit me manifestin dhe pesë asetet me përgjigjen HTTP. Identifikuesi i build-it përputhej me provën në Chrome. Prova përdori SQLite të përkohshme dhe dy sesione të veçuara. [Prova historike e nisjes](../evidence/ux-iteration/blockjump-final/active-4174.json)

Për ta rihapur në këtë kompjuter, përdor `npm.cmd run start:live-local` nga `C:/Users/Nisigma/AppData/Local/Temp/chainlogic-competition-29nov/candidate` me `PORT=4174`, `CHAINLOGIC_REGISTRY_PORT=56260` dhe `CHAINLOGIC_RPC_PORT=58545`. Llogaritë sintetike të instalimit ruhen te `.local/compellio-app/demo-accounts.txt` brenda asaj dosjeje. Për instalim të ri përdor `Start-ChainLogic.cmd` nga ZIP-i i nxjerrë. [Udhëzimet](../README.md)

### Instalimet e mëparshme

Materialet e kandidatit `0.3.1-local.1+cfa43d33ecb9b9ce` dhe prova e bllokimit të mëparshëm ruhen për referencë. [Arkivi](archive/candidate-cfa43d33ecb9b9ce/verification.json) · [Prova historike në 4174](../evidence/ux-iteration/jury-candidate/active-4174.json)

Kandidati `0.3.1-local.1+0d4843b1f9fbe5e7` shërbente më parë në 4174. Kur auditori hap zgjedhësin e skedarëve, rezultati mbetet i dukshëm deri te zgjedhja e re. Pas zgjedhjes, fokusi kalon te **Verifiko dokumentin**. Operatori nis versionin pasues nga versioni i fundit në server, edhe kur lista në skedën e tij tregon ende v1.

Dëftesat dhe statusi i regjistrimit lexojnë vetëm të dhënat e versionit që u duhen. Shkarkimi i dokumentit vazhdon të krahasojë skedarin e ruajtur me gjurmën e dëftesës. Kaluan 93 teste të fokusuara në Windows. [Prova e backend-it](../evidence/ux-iteration/presentation-4174/backend-windows.tap)

Kaluan 14 kontrolle në Chrome nga i njëjti build në portën 4174 me ruajtje sintetike të veçuar dhe Compellio v0.0.7 të korrigjuar me Anvil lokal. Dy sesionet provuan regjistrimin nga ekrani, kontrollin e kopjes me një bajt të ndryshuar dhe rileximin e v1 pas v2. Databaza e instalimit të demonstrimit u ruajt kur u vendos build-i i provuar. [Prova në Chrome](../evidence/ux-iteration/presentation-4174/live/browser-checks.json) · [Instalimi në 4174](../evidence/ux-iteration/presentation-4174/installed-4174.json)

Materialet e atij versioni ruhen në arkiv. [Verifikimi i kandidatit të mëparshëm](archive/candidate-0d4843b1f9fbe5e7/verification.json)

## Kandidati i mëparshëm me rrjedhën e udhëzuar

Kandidati `0.3.1-local.1+d397b4a6b80a4c42` hap formularin e regjistrimit në projektin e zgjedhur. Operatori zgjedh skedarin dhe mund ta ndryshojë titullin e sugjeruar. Historiku shfaq v1 dhe v2 si zgjedhje më vete. Te auditori, zgjedhja e raportit hapet pasi dëftesa dhe kodi konfirmojnë referencën. Më pas rezultati shfaqet veçmas, me veprime për një kopje tjetër ose një dëftesë tjetër.

Kontrolli lexon Registry-n dhe provën në zinxhir paralelisht dhe kërkon përputhje nga të dy burimet. Shkarkimi refuzohet nëse skedari në ruajtje ndryshon nga ai i lidhur me dëftesën. Dëftesa historike mbetet e qasshme. [Testet e backend-it](../evidence/ux-iteration/guided-workflow/backend-windows.tap)

Kaluan 93 teste në Windows dhe 13 kontrolle në Chrome me dy sesione dhe me Compellio/Anvil lokal. U provuan tastiera, gjerësitë 320 dhe 390 piksel, refuzimi i një kopjeje të ndryshuar dhe verifikimi i v1 pas v2. [Prova në shfletues](../evidence/ux-iteration/guided-workflow/live/browser-checks.json)

Raporti, videoja 117 sekonda dhe ZIP-i i atij kandidati ruhen në arkiv. [Identifikimi i kandidatit të mëparshëm](archive/candidate-d397b4a6b80a4c42/verification.json)

## Kandidati i mëparshëm me pamjet sipas rolit

Kandidati `0.3.1-local.1+1bf567f1cddc40a4` ka hyrje të ridizajnuar, pamje të veçanta të dokumenteve dhe verifikimit për operatorin, si dhe ekran me dy hapa për auditorin. Rezultati identifikon skedarin e kontrolluar dhe versionin nga dëftesa. Dorëzimi ndan dokumentin e dëftesën nga kodi që dërgohet veçmas.

Serveri kërkon kodin veçmas para leximit të skedarit për krahasim. Shkrimet në Registry kanë afat 25 sekonda dhe ruajnë kodin teknik të gabimit në gjurmën lokale nëse konfirmimi mungon. Aplikacioni ruan kufirin që një shkrim i paqartë kërkon rikontroll para shkrimit tjetër.

Kaluan 92 teste të fokusuara në Windows dhe 13 kontrolle në Chrome me Compellio v0.0.7 të korrigjuar dhe Anvil 31337. Sesionet sintetike kaluan regjistrimin, dorëzimin, verifikimin e v1 pas v2, refuzimin e një skedari me një bajt të ndryshuar dhe mosdhënien e rezultatit kur mungonte prova. Ndërfaqja u provua me tastierë dhe në gjerësi 320 dhe 390 piksel. [Prova në Chrome](../evidence/ux-iteration/role-workspaces/live/browser-checks.json) · [Testet e backend-it](../evidence/ux-iteration/role-workspaces/backend-windows.tap)

Raporti me dy faqe, videoja 117 sekonda dhe ZIP-i i atij kandidati ruhen në arkiv. [Identifikimi i kandidatit të mëparshëm](archive/candidate-1bf567f1cddc40a4/verification.json)

## Kandidati i mëparshëm me kontroll paraprak të dëftesës

Kandidati `0.3.1-local.1+c16a11921ba904ba` shfaq titullin dhe versionin pasi serveri lidh dëftesën dhe kodin e marrë veçmas me regjistrimin. Auditori zgjedh më pas kopjen për kontroll. Para shkrimit të v1, aplikacioni kontrollon gatishmërinë e Registry-t. Mungesa e shërbimit në këtë hap lejon riprovim pa lënë një regjistrim pezull. Kur statusi i një shkrimi mbetet i paqartë, vlejnë rregullat e rikuperimit.

Kaluan 90 teste të fokusuara në Windows dhe 12 kontrolle në Chrome me Compellio v0.0.7 të korrigjuar dhe Anvil 31337. Rrjedha përdori llogari dhe dokumente sintetike me ruajtje të veçuar. Origjinali kaloi, një ndryshim me të njëjtin emër u refuzua dhe v1 mbeti e verifikueshme pas v2. CLI-ja verifikoi v1 drejtpërdrejt përmes RPC. Ndërprerjet e Registry-t dhe RPC-së në shfletues u provuan me ndërmjetës testues. [Kontrollet](../evidence/ux-iteration/delivery-reference/live/browser-checks.json) · [Testet e backend-it](../evidence/ux-iteration/delivery-reference/backend-windows.tap)

Instalimi `.local/stabilization-demo` në portën 4174 përputhej me 88 hyrjet e manifestit dhe me katër skedarët e shërbyer të atij kandidati. Nisësi pret që motori Linux i Docker-it të përgjigjet. Vonesa pas hapjes së Docker Desktop u provua me simulim të përgjigjeve. Nisja e kandidatit pas gatishmërisë së motorit dhe ripërdorimi i kontejnerëve ekzistues u provuan në Windows. [Identiteti i instalimit](../evidence/ux-iteration/delivery-reference/installed-4174.json)

[Raporti sipas shabllonit të BlockJump](submission/report/ChainLogic-PoC-Report-candidate.pdf) ka dy faqe. [Videoja e kandidatit](submission/video/ChainLogic-candidate.mp4) zgjat 117 sekonda. [Identifikimi dhe gjurmët e pakos](submission/verification.json) mbulojnë burimin dhe materialet. Plani i adoptimit mbetet hipotezë për t'u provuar me përdorues të jashtëm. Qasja e jurisë te repository dhe videoja, konfirmimi i korrigjimit të Compellio-s dhe dorëzimi zyrtar mbeten të hapura.

## Kandidati i mëparshëm me rikuperimin e regjistrimit

Kandidati `0.3.1-local.1+cd887b63262cee76` rikthen regjistrimet pas konfirmimit të një përditësimi që e humbi përgjigjen. Rikontrolli kërkon të njëjtën referencë, version dhe checksum në Registry dhe Anvil. Kur prova mungon, dëftesa dhe shkrimet pasuese mbeten të bllokuara.

Prova me Compellio dhe Anvil lokal hoqi përgjigjen e suksesshme të v2 përmes një proxy-je të testit. Rikontrolli konfirmoi v2 pa shkrim, v3 u regjistrua dhe v1 mbeti e verifikueshme. Prova e zakonshme me Chrome kaloi me PDF sintetike dhe sesione të veçanta. [Rikuperimi](../evidence/ux-iteration/reconciliation/reconciliation-live.json) · [Prova në Chrome](../evidence/ux-iteration/reconciliation/live/browser-checks.json) · [Verifikimi i pakos](submission/verification.json)

Ky kandidat u shërbye nga instalimi `.local/stabilization-demo` në portën 4174. Përputheshin 88 hyrjet e manifestit dhe katër skedarët e shërbyer të ndërfaqes. Hyrja si operator dhe hapja e dialogut të regjistrimit kaluan në 1366, 390 dhe 320 px. Rrjedha operator–auditor kaloi në një SQLite sintetike të veçuar me të njëjtin burim të instaluar dhe me Registry/Anvil të këtij mjedisi. [Prova e prezantimit](../evidence/ux-iteration/reconciliation/installed-4174.json)

Nisja riktheu kontejnerët ekzistues që ishin tashmë të ndalur. Gjendja e SQLite, volumet dhe gjurma e bllokut fillestar u ruajtën. Cikli i kontrolluar i ndaljes dhe rinisjes së Registry-t dhe Anvil-it mbetet i paprovuar për këtë kandidat. Shkaku i tentativave historike ku v1 mbeti pa konfirmim është i papërcaktuar.

Më 28 nëntor ZIP-i i këtij kandidati u nxor në një dosje të pastër. Instalimi nga lockfile, kompilimi dhe dy testet e fokusuara të rikuperimit kaluan. Të 36 skedarët e kompiluar përputheshin bajt për bajt me arkivin. [Riprodhimi](EXECUTION.md)

## Kandidati i mëparshëm me nisësin e Windows-it

Kandidati `0.3.1-local.1+c0566c9012b52dc0` shtoi **Start-ChainLogic.cmd** për hapjen e zakonshme. Nisësi përdor dosjen ku ndodhet, nis shërbimet lokale me skriptet ekzistuese dhe hap shfletuesin vetëm pasi identifikon build-in dhe instalimin e duhur. Ky kandidat shërbehej në 4174 para kalimit te kandidati i korrigjuar.

Nga ZIP-i i nxjerrë në dosje të izoluar, prova në Windows hapi shfletuesin, ripërdori të njëjtin proces në hapjen e dytë dhe refuzoi një portë të zënë nga instalimi tjetër. Prova me Chrome përdori PDF sintetike, Compellio dhe Anvil lokal, regjistrimin nga ndërfaqja, dëftesën, gjurmën e marrë veçmas dhe rikontrollin e v1 pas v2. [Nisja](../START_HERE.md) · [Prova me PDF](../evidence/ux-iteration/practical-delivery/live/browser-checks.json) · [Verifikimi i pakos](submission/verification.json)

Në tentativën e parë të kësaj prove v1 mbeti e pakonfirmuar dhe aplikacioni nuk ofroi dëftesë. Shkaku mbetet i papërcaktuar. Prova pasuese kaloi me skedarët e arkivit. [Tentativa e parë](../evidence/ux-iteration/practical-delivery/first-attempt.json)

Rinisja e plotë e Registry-t dhe Anvil-it mbetet e paprovuar për shkak të bllokimit automatik. Videoja 89 sekonda mbulon rrjedhën normale të produktit.

## Provat e kandidatit të stabilizuar të mëparshëm

Kandidati `0.3.1-local.1+90b964a99be56bdd` identifikohet te [verifikimi i pakos së arkivuar](archive/candidate-90b964a99be56bdd/verification.json). Mjedisi u nis nga ZIP-i me një komandë në portën 4174. Llogaritë dhe databaza sintetike ruheshin privatisht te instalimi i projektit. Nisja e dytë ripërdori të njëjtin proces dhe kontejnerët. Një portë me kandidatin e mëparshëm u refuzua pa e ndalur atë.

Prova e mëparshme e parë ndaloi pa dëftesë. Mjedisi raportoi një transaksion lokal, por të dhënat e ruajtura nuk e lidhin me siguri me kërkesën e papërfunduar. Bllokimi i dëftesës ishte sjellja e duhur. Tani operatori rikontrollon regjistrimin e saktë nga ndërfaqja, edhe pas rihapjes së faqes. Rikontrolli përdor vetëm referencën e ruajtur ose TAR-in e v1 për një version pasues dhe kontrollon manifestin e versionit. V1 pa referencë të ruajtur mbetet pa konfirmim.

[Prova në shfletues](../evidence/ux-iteration/stabilization/live/browser-checks.json) mbulon PDF v1/v2, dy sesionet, humbjen e përgjigjes në shfletues pa dyfishim dhe rikthimin pas rinisjes së procesit të aplikacionit. Prova e plotë e rinisjes së Registry-t dhe Anvil-it mbetet e bllokuar nga kontrolli automatik i mëparshëm. Videoja e rrjedhës normale ruhet. [Nisja](../START_HERE.md)

Kontrolli pasues vetëm me lexim konfirmoi se PDF-ja sintetike v1 ende verifikohet përmes CLI-së me dëftesën dhe gjurmën e ruajtur nga prova në shfletues. Kandidati aktiv në portën 4174 përputhej me provën e nisjes. Anvil-i aktual raportoi hash-in e bllokut fillestar `0xe76532d97a76a2a59701ec55159046948b5f6a044ef53c027a74ae3998d97372`. Kjo vlerë dhe dëftesa e ruajtur shërbejnë për krahasim gjatë një prove të ardhshme të rinisjes së plotë. [Dëftesa sintetike v1](../evidence/ux-iteration/stabilization/live/retained-v1.json)

## Kandidati i mëparshëm me hapësirën e dokumenteve

Kandidati `0.3.1-local.1+7df5d2640dd842da` identifikohet te [manifesti i arkivuar](archive/candidate-7df5d2640dd842da/candidate-source-manifest.json) dhe [gjurmët e pakos së arkivuar](archive/candidate-7df5d2640dd842da/verification.json). Operatori kërkon dokumentet sipas titullit, skedarit ose ID-së dhe hap versionet ose shton një version nga lista. Auditori përdor dëftesën, kodin e marrë veçmas dhe një skedar.

Prova me Chrome nga nxjerrja e pastër përdori PDF sintetike, dy sesione, SQLite të veçuar, Compellio v0.0.7 të korrigjuar dhe Anvil 31337. Ajo mbuloi regjistrimin nga ndërfaqja, dokumentet me emra identikë, rikthimin e listës pas një kërkese të ndërprerë, v1 pas v2, gjurmën e pavarur, pamundësinë e verifikimit dhe ruajtjen e v1 pas rinisjes së aplikacionit. Ndërprerjet e Registry-t dhe RPC-së u provuan përmes ndërmjetësve të testit. [Prova](../evidence/ux-iteration/product-completion/live/browser-checks.json)

[Aplikacioni i demonstrimit në këtë kompjuter](http://127.0.0.1:4176/) · [Nisja](../START_HERE.md) · [ZIP-i](submission/ChainLogic-source-candidate.zip) · [Raporti](submission/report/ChainLogic-PoC-Report-candidate.pdf) · [Videoja](submission/video/ChainLogic-candidate.mp4)

Shqyrtimi i ekipit, validimi me përdorues të jashtëm, pranueshmëria e korrigjimit nga organizatori dhe dorëzimi zyrtar mbeten të hapura.

## Provat e kandidatit të mëparshëm më 27 nëntor 2026

Kandidati `0.3.1-local.1+c8b403c90032e0ec` ka burim SHA-256 `c8b403c90032e0ecf4c784cffb83cc810723c6d429b2f5162bb89c4d541c21e2`. [Manifesti i arkivuar](archive/candidate-c8b403c90032e0ec/candidate-source-manifest.json)

Operatori regjistron v1/v2 nga ekrani dhe rihap dorëzimin nga **Dëftesat e versioneve**. Auditori zgjedh dëftesën, fut kodin e marrë veçmas dhe kontrollon një dokument. [Prova në Chrome nga arkivi](../evidence/ux-iteration/phase5-candidate/live/browser-checks.json)

[ZIP-i kandidat](submission/ChainLogic-source-candidate.zip) · [Raporti PDF](submission/report/ChainLogic-PoC-Report-candidate.pdf) · [Videoja](submission/video/ChainLogic-candidate.mp4)

**Faza 5, pakoja lokale.** Burimi me logon aktuale, arkivi, raporti dhe videoja u verifikuan bashkë. Videoja me titra në anglisht mbulon vlerësimin pa pitch live sipas njoftimit të përcjellë nga ekipi. [Raporti Word](submission/report/ChainLogic-PoC-Report-candidate.docx) · [Udhëzimet](../README.md) · [Identifikimi](submission/verification.json)

Mjedisi i veçuar Compellio/Anvil u kontrollua në [portën 4175](http://127.0.0.1:4175/). Nisja standarde nga ZIP-i përdor portën 4174. Qasja e jurisë kërkon lidhje dhe leje të konfirmuara.

Arkivi u nxor në një dosje të veçuar. Varësitë u instaluan nga lockfile dhe skedarët e kompiluar dolën identikë. Prova përdori SQLite të përkohshme, Compellio v0.0.7 me korrigjim lokal dhe Anvil 31337 në porta të veçanta. Kandidati 99807c8984f17fba ruhet si provë historike. [Prova e këtij kandidati](../evidence/ux-iteration/phase5-candidate/live/browser-checks.json)

Pranimi nga Enisi dhe Gramozi, vendimi për korrigjimin e Compellio-s, qasja e jurisë te repository dhe validimi me përdorues të jashtëm mbeten të hapura.

### Pakoja dhe adoptimi më 27 nëntor 2026

| Karta | Përgjegjësi | Prova lokale dhe hapi i mbetur |
| --- | --- | --- |
| CL2-15 | Enisi, për adoptimin | [Plani](ADOPTION.md) dhe [protokolli](adoption/interview-kit.md) përcaktojnë programin e granteve, alternativat, hipotezën e abonimit dhe provën sintetike. CL2-02/13 presin pjesëmarrës dhe një seancë të vëzhguar. |
| CL2-14 | Koordinatori, për kontrollin e arkivit | Në ZIP-in kandidat u verifikuan udhëzimet, lockfile-i, konfigurimi shembull, skedarët sintetikë, CLI-ja dhe receta e Registry-t. Riprovimi nga anëtari i dytë mbetet i hapur. |
| CL2-16 | Koordinatori, për pakon | [Raporti](submission/report/ChainLogic-PoC-Report-candidate.pdf) përdor segmentin e zgjedhur dhe shpjegon kufijtë e dëftesës. Ekipi dhe organizatori konfirmojnë qasjen dhe pranueshmërinë e korrigjimit. |
| CL2-17 | Product, për rishikimin e videos | [Videoja](submission/video/ChainLogic-candidate.mp4) zgjat 117 sekonda dhe demonstron rrjedhën e kandidatit aktual. Ekipi ende duhet të sigurojë qasjen për vlerësuesin. |
| CL2-18/19 | Koordinatori, për provën teknike | [Verifikimi i pakos](submission/verification.json) mban gjurmët e dokumenteve dhe provat ekzistuese të instalimit dhe rrjedhës. Gramozi dhe Enisi regjistrojnë veçmas riprovimin dhe pranimin e tyre. |

Përditësimi i dokumenteve në arkiv ruan identifikuesin e burimit dhe provën në shfletues për të njëjtat hyrje teknike. Gjurmët e raportit dhe të arkivit lidhen veçmas te [verifikimi i pakos](submission/verification.json). Kopja e mëparshme e materialeve ruhet në historik.

Kontrolli i pakos aktuale nuk gjeti `Invoice.pdf`, databaza, `.env`, `node_modules`, imazhe të kontejnerëve ose skedarë me emërtimet e kontrolluara për çelësa privatë. Lockfile-i liston `@types/node` dhe `undici-types` me MIT dhe TypeScript me Apache-2.0. Arkivi përmban recetën e Compellio-s dhe licencat e kodit të përfshirë. [Kontrolli i pakos](submission/verification.json)

### Përgatitja e ekipit për pyetjet e jurisë

Përgjigjet për CL2-21 shoqërojnë [videon e kandidatit aktual](submission/video/ChainLogic-candidate.mp4) dhe [skedarët sintetikë](../fixtures/).

| Pyetja | Përgjigjja | Prova |
| --- | --- | --- |
| Çfarë vërteton ChainLogic? | Që bajtët e kopjes përputhen me versionin e referuar. Autenticiteti i faturës, identiteti juridik dhe koha e dorëzimit kërkojnë prova të tjera. | [Raporti](submission/report/ChainLogic-PoC-Report-candidate.pdf) |
| Çfarë ndodh pasi OJQ-ja regjistron v2? | Auditori e kontrollon ende origjinalin e v1 me dëftesën dhe gjurmën e v1 të ruajtur më parë. Lidhja e v1 e kërkon dëftesën e pikërisht atij versioni. | [Prova në shfletues](../evidence/ux-iteration/blockjump-final/live/browser-checks.json) |
| Çfarë ndodh kur prova është e paarritshme? | Ekrani thotë **Nuk mund të verifikohet**. **Nuk përputhet** shfaqet kur kontrolli kryhet dhe bajtët ndryshojnë. | [Prova në shfletues](../evidence/ux-iteration/blockjump-final/live/browser-checks.json) |
| Sa i pavarur është kontrolli? | CLI-ja kontrollon dëftesën dhe skedarin përmes RPC-së pa përdorur aplikacionin web. Marrësi i beson burimit të gjurmës dhe endpoint-it RPC. Operatori kontrollon rrjetin lokal. Varianti i provuar përdor Compellio v0.0.7 me korrigjimin e dokumentuar. | [Udhëzimet](../README.md) · [Integrimi lokal](../evidence/live-local/README.md) |
| Pse ta përdorë një financues? | Një origjinal, një gjurmë e besuar ose një arkiv i mirë mund të mjaftojnë. Vlera e mundshme është një dëftesë e versionit që financuesi e ruan dhe e përdor edhe pas korrigjimit. Përfitimi dhe abonimi për program grantesh mbeten hipoteza për pilotin. | [Plani i adoptimit](ADOPTION.md) |

Vlerësimi teknik për CL2-19 i referohet [provës së kandidatit aktual](../evidence/ux-iteration/blockjump-final/live/browser-checks.json). Prova e përbashkët e Enisit dhe Gramozit, formati i pjesëmarrjes dhe qasja e jurisë mbeten për konfirmim.

### Krahasimi me planin fillestar

- **Qëllimi.** Regjistrimi nga një OJQ, dëftesa për një version të caktuar, verifikimi nga auditori dhe tri rezultatet e dallueshme përputhen me Challenge 3.
- **Operimi.** Versioni i konfirmuar rihapet nga historiku ose nga lidhja e tij. QR-ja e hap të njëjtën lidhje brenda instalimit. Dëftesa dhe dokumenti janë të qasshme sipas lejeve të projektit.
- **Besimi.** Compellio është integruar realisht në mjedis lokal me korrigjimin e dokumentuar. CLI-ja përdor RPC-në e zgjedhur dhe gjurmën e marrë veçmas. Kërkohen prova të tjera për identitetin e OJQ-së, pavarësinë e rrjetit dhe gatishmërinë për përdorim me të dhëna reale.
- **Strategjia.** Piloti i parë duhet të tregojë nëse dorëzimi me referencë të ruajtur ka vlerë ndaj origjinalit të nënshkruar ose historikut ekzistues. Pa pilot, vlera tregtare mbetet hipotezë. Përdorimi real kërkon qasje të sigurt, administrim llogarish dhe rikuperim të provuar të të dhënave dhe provës.

### Provat T1–T9

Për kandidatin aktual, prova me Compellio dhe Anvil lokal u krye në Chrome nga burimi i kompiluar në kopje të veçuar. Kaluan 114 teste në Windows dhe rasti i lidhjes simbolike veçmas në Linux. [Prova aktuale](../evidence/ux-iteration/blockjump-final/live/browser-checks.json) · [Testet](../evidence/ux-iteration/blockjump-final/backend-windows.tap)

| Rasti | Rezultati i vëzhguar dhe shtresa |
| --- | --- |
| T1 Origjinali | Origjinali dha **Përputhet** në Chrome dhe u verifikua nga CLI përmes RPC-së lokale. |
| T2 Ndryshim i bajtëve | Një bajt i ndryshuar dha **Nuk përputhet** në Chrome. |
| T3 I njëjti emër dhe URL | Në lidhjen e njëjtë të v1, Chrome verifikoi origjinalin dhe refuzoi kopjen me një bajt të ndryshuar e me të njëjtin emër. |
| T4 Manifest i ndryshuar | Testi i njësisë refuzoi manifestin e ndryshuar kundrejt gjurmës së versionit të ankoruar në skenarin e testit. |
| T5 V2 kundrejt v1 | Në Chrome u regjistrua v2. Origjinali i v1 u verifikua përsëri dhe kombinimi i tij me gjurmën e v2 u refuzua. |
| T6 Referencë tjetër | Testet e njësisë dhe të përshtatësit refuzuan TAR, version ose rrjet tjetër dhe dëftesën e zëvendësuar kundrejt gjurmës së ruajtur. |
| T7 Akses pa leje | Chrome konfirmoi refuzimin e shkrimit nga auditori dhe të eksportit anonim. Testet HTTP me dy projekte konfirmuan refuzimin e leximit dhe shkrimit nga anëtarët e projektit tjetër. |
| T8 Provë ose skedar i paarritshëm | Chrome tregoi **Nuk mund të verifikohet** kur Registry dhe RPC u bllokuan veçmas përmes ndërmjetësve të testit. Testi i njësisë dha të njëjtën gjendje për skedarin e munguar. |
| T9 Klikim i dyfishtë dhe riprovim | Suite me ruajtje të veçuar dhe përgjigje të kontrolluara konfirmoi një shkrim për kërkesën e përsëritur. Pas një rezultati të paqartë, regjistrimi mbeti për sqarim. |

### Lista e përbashkët për pranimin dhe dorëzimin

- [ ] Enisi dhe Gramozi provojnë të njëjtin kandidat. Secili hyn me rolet demo, provon regjistrimin nga ekrani, shkarkon dëftesën, kontrollon origjinalin dhe kopjen e ndryshuar dhe provon CLI-në sipas [README](../README.md). Secili ruan datën dhe rezultatin e provës.
- [ ] Ekipi regjistron miratimin e kandidatit dhe përgjigjet e organizatorit për korrigjimin e Registry-t, mënyrën e qasjes dhe kanalin e dorëzimit. [Drafti për organizatorin](SOURCES.md#draft-për-organizatorin)
- [ ] Pas autorizimit për shpërndarje, kontrollohen qasja e vlerësuesit te kodi dhe videoja, kufiri i faqeve dhe përputhja e materialeve me kandidatin. [Identifikimi i pakos](submission/verification.json)
- [ ] Pas autorizimit për dorëzim, ruhen koha e dërgimit në CET, lidhjet, identifikuesi i kandidatit dhe përgjigjja e organizatorit. Kur pranimi është në pritje, regjistrohet veçmas.

## Iteracioni i rrjedhës operator–auditor

26 nëntor 2026. Dokumentet kanë një veprim kryesor sipas rolit. Historiku dallon versionin e zgjedhur nga versioni më i fundit. Në dorëzim, skedari, dëftesa dhe udhëzimi për gjurmën e marrë veçmas shfaqen së bashku. Në verifikim, kopja e importuar kërkon gjurmën e marrë nga një kanal i njohur. Rezultati identifikon skedarin dhe versionin. Detajet teknike hapen sipas nevojës.

Pamjet para dhe pas u gjeneruan me raporte sintetike në Chrome, desktop 1440 px dhe telefon 390 px. V1, v2, importi, verifikimi, autorizimi dhe ndërprerjet e proxy-ve të testit kaluan me Compellio/Anvil lokal. Llogaritë dhe databaza e testit ishin të veçuara. Gjurmët e Invoice.pdf v1 dhe të dëftesës ekzistuese u krahasuan me gjendjen e dokumentuar më parë. [Para](../evidence/ux-iteration/before/live/browser-checks.json) · [Pas](../evidence/ux-iteration/after/live/browser-checks.json)

Videoja dhe ZIP-i historik i 26 nëntorit i përkasin ndërfaqes së mëparshme. Materialet e kandidatit aktual janë të lidhura në krye.

## Çfarë provohet

| Shtresa | Mjedisi dhe prova | Rezultati |
| --- | --- | --- |
| Bytes, dëftesë, role dhe ruajtje | `npm.cmd test` në Windows 11 Home, Node 24.13.1, SQLite. E njëjta suite me Node 24.13.1 në Ubuntu 24.04/WSL 2.6.3. | Windows 105 kaluan, Linux 106 kaluan. Shih `evidence/current/windows-tests.txt` dhe `linux-tests.txt`. Rasti i lidhjes simbolike me skedar kërkon privilegj që mungon në Windows dhe ushtrohet në Linux. |
| Simulator | `uv run tools/browser-check.py`; Chromium me transport HTTP dhe SQLite lokal. `browser-dom-check.py` përdor transport në memorie. | Rezultatet ndahen në `evidence/browser-current/demo/` dhe `dom/`. |
| Kontrata Compellio DCAPv2 | `node evidence/live-local/check-contract.mjs` me Ganache 7, kontratë e deployuar në chain sintetik lokal, pa Registry. | CLI dalloi origjinalin, ndryshimin prej një byte-i dhe mungesën e RPC-së. `evidence/live-local/contract-evidence.json`. |
| Registry zyrtar v0.0.7 | Docker Desktop + Anvil 31337, versioni dhe checksum-i real lexuar nga Registry dhe kontrata. | V1 u regjistrua. PUT për v2 ktheu 500 kur Registry ndërtoi adresën me dy prefikse 0x. V2 ktheu 404, v1 mbeti i verifikueshëm. `evidence/live-local/unmodified-release.json`. |
| Registry me korrigjimin lokal | I njëjti version burimor dhe kontratë, me normalizim të adresës në PUT. `npm.cmd run smoke:live`. | V1/v2 në të njëjtin TAR. Versioni i parë mbeti i lexueshëm dhe i verifikueshëm pas v2. CLI me v1 dha kodet 0, 1, 2. `evidence/live-local/registry-smoke.json`, `openapi-v1.json`. |
| Shfletues → HTTP → SQLite → Registry → Anvil | Chrome 158, `uv run tools/browser-check.py --live --video`. | 39 kontrolle, 0 gabime JavaScript. U verifikuan dëftesa e eksportuar, v1 pas v2, ndryshimi prej një byte-i, ndërprerja veçmas e Registry dhe RPC, QR, rolet dhe CLI. Video H.264 103 s. `evidence/browser-current/live/browser-checks.json`. |
| Rinisja reale e shërbimeve | Ndalje dhe rinisje e të dy kontejnerëve, me volume të ruajtura. | Të dy versionet dhe hash-i i bllokut origjinal mbetën të lexueshëm. `evidence/live-local/restart.json`. |
| Testnet publik | Asnjë transaksion ose wallet publik. | Pa provë në testnet. |

U ruajtën burimet në TypeScript/Node dhe storage SQLite. Rinisja pas ndërprerjes liron kyçjen e procesit, ruan dokumentet dhe mban të paqartë një shkrim të pambyllur. Kontrolli i rolit zbatohet në server për metadata, dokumentin, versionin dhe shkarkimet. Aplikacioni live pranon vetëm endpoint-e loopback. Te CLI-ja auditori zgjedh RPC-në e vet.

## Kontrollet e pranimit

| Rreziku | Ku u provua |
| --- | --- |
| Origjinali, ndryshimi i një byte-i dhe i njëjti emër me bytes të tjerë | `tests/core.test.mjs`, `tests/verify.test.mjs`, `registry-smoke.json`, testet e shfletuesit |
| V2 mbetet i dallueshëm nga v1; dëftesa e ndryshuar ose TAR tjetër nuk merr përputhje | `tests/app.test.mjs`, `tests/verify.test.mjs`, `registry-smoke.json` |
| Pa sesion; dy projekte me anëtarësi organizatash të ndryshme; auditor vetëm lexues | `tests/app.test.mjs` dhe shfletuesi |
| Registry pa përgjigje ose përgjigje e paplotë; RPC i padisponueshëm | `tests/live-adapter.test.mjs`, `tests/network.test.mjs`; CLI raporton kod 2 për mungesë prove |
| Shkrim i paqartë dhe rinisje; klikim i dyfishtë; dy kërkesa konkurrente; riprovim i sigurt pas dështimit vetëm në lexim | `tests/app.test.mjs`, `tests/submission.test.mjs`, `tests/live-adapter.test.mjs` |
| Skedar bosh, kufiri 25 MiB, tejkalim, emra të pasigurt, shkarkim si attachment me nosniff | `tests/app.test.mjs`, `tests/core.test.mjs` |
| Ndërrim projekti, dokumenti, versioni, skadim sesioni, logout, QR në të njëjtin host | `evidence/browser-current/` |
| Llogari të vlefshme që ndërrojnë role disa herë; refuzim i endpoint-eve të largëta për shkrim | `tests/review-regression.test.mjs` |

## Për ekipin dhe jurinë

Raporti DOCX/PDF bazohet në shabllonin e Kutia-s. [Burimet dhe fusha e aplikimit](SOURCES.md) · [Skenari](DEMO_SCRIPT.md) · [Materiali për OJQ dhe auditor](adoption/interview-kit.md). Formulari online është për ekipin dhe idenë. Në burimet publike të kontrolluara mungon udhëzimi i fundit për destinacionin e pakos.

Ekipi ChainLogic dha emailin për raport dhe rolet paraprake. Gramoz Shala është Team Lead & Co-Founder dhe Enis Qetaj është Co-Founder, Product Strategy & Business Development. Në pritje janë konfirmimi final i roleve, pranueshmëria e korrigjimit nga organizatori, verifikimi nga të dy anëtarët, validimi me përdorues të jashtëm, lidhjet e lejuara për jurinë dhe dorëzimi. Organizatat, blerësit dhe piloti në dokumentet e adoptimit janë hipoteza. Integriteti i bytes nuk vërteton origjinën ligjore, shpenzimin ose datën e krijimit. Një zinxhir lokal kontrollohet nga operatori.

Afati i publikuar është 13 dhjetor 2026, ora 23:59 CET. Statusi i këtij checkpoint-i është prototip i provuar lokalisht.
