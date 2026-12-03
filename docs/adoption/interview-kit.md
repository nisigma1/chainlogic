# Provë me OJQ dhe auditor

**Dy ftesa të gatshme për shqyrtim nga ekipi.** Marrësit, dërgimi dhe çdo përdorim i një citimi vendosen veçmas nga ekipi dhe pjesëmarrësi. Përdorim vetëm dokumente sintetike.

**Për OJQ-në.** Përshëndetje, po ndërtojmë ChainLogic për një pyetje që lind kur korrigjohet një raport projekti. Si e gjeni më vonë kopjen që ia keni dorëzuar auditorit? A mund të na jepni 20 minuta për të na treguar si e bëni sot dhe për të provuar një shembull të sajuar? Ne i sjellim të gjithë skedarët.

**Për auditorin ose zyrtarin e granteve.** Përshëndetje, po testojmë një mënyrë për të kontrolluar nëse një raport përputhet me versionin e dorëzuar. Do të na ndihmonte të kuptonim çfarë prove pranoni sot dhe si e trajtoni një kopje që ka ndryshuar. A do të kishit 20 minuta për një ushtrim të shkurtër me dy dokumente sintetike?

## Biseda para demonstrimit

1. Kujtoni dorëzimin e fundit të një raporti me korrigjime. Kush e dërgoi, ku u ruajt dhe si e gjetët versionin fillestar? Mjafton përshkrimi i procesit.
2. Kur dy kopje kanë të njëjtin emër, cilat prova pranoni? Çfarë ju jep kopja lokale, historiku i storage-it apo nënshkrimi digjital?
3. Kur ju është dashur ta sqaroni këtë për herë të fundit? Kush u përfshi dhe çfarë vendimi priti sqarimin? Regjistroni edhe përgjigjen “nuk na ka ndodhur”.
4. Si e miratuat zgjidhjen e fundit të ngjashme? Kush vendosi, nga cili buxhet dhe çfarë prove iu desh? Kush miraton pilotin dhe qasjen te dokumentet?

## Detyra pa udhëzim hap pas hapi

**Përgatitja për vëzhguesin.** Përdor një projekt testues dhe sesione të veçuara për operatorin dhe auditorin. Raporti për dorëzim është `fixtures/raporti-v1.txt`. Për krahasimet, përgatit nga një kopje të `raporti-v1.txt` dhe `raporti-ndryshuar.txt` në dosje të ndryshme, të dyja me emrin `Raporti.txt`. Jepja auditorit për krahasim një nga një, pa i treguar cili pritet të përputhet. Ruaj `fixtures/raporti-v2.txt` për pjesën e fundit.

Përdor të njëjtin përgatitës të OJQ-së dhe të njëjtin kontrollues të programit të granteve për dy raste sintetike të barasvlershme. Në rastin e parë përdorin procesin e tyre të zakonshëm. Në të dytin përdorin ChainLogic. Mat nga përgatitja e dorëzimit deri te rezultati, duke shënuar kohën dhe punën e secilit rol.

1. **Operatori.** Jepi raportin sintetik dhe kërkoji ta regjistrojë nga ekrani dhe t’ia dorëzojë auditorit bashkë me dëftesën. Gjurma e dëftesës i kalon auditorit veçmas, përmes kanalit të besuar të ushtrimit, për shembull në një fletë të veçantë nga operatori. Regjistro nëse operatori e gjen vetë shkarkimin dhe kopjimin e gjurmës.
2. **Auditori.** Jepi dëftesën e v1 dhe gjurmën veçmas. Kërkoji të kontrollojë secilin skedar kundrejt dorëzimit. Në ekran, auditori zgjedh dëftesën, ngjit kodin dhe zgjedh një dokument për kontroll. Mbaje këtë udhëzim për vëzhguesin dhe jepja pjesëmarrësit vetëm nëse i duhet ndihmë. Regjistro cilin rezultat pa dhe si e shpjegoi.
3. **Versioni i ri.** Operatori regjistron raportin e përditësuar si v2 të dokumentit ekzistues. Kërkoji auditorit të provojë përsëri origjinalin me gjurmën e v1 që ka ruajtur. Pyete çfarë provon një përputhje dhe çfarë do të bënte nëse kontrolli nuk mund të kryhej.

## Fleta e vëzhgimit

| Regjistro gjatë seancës | Vlera që plotëson vëzhguesi |
| --- | --- |
| Data, roli i pjesëmarrësit, mjedisi i provës | |
| Procesi aktual dhe shembulli i dhënë | |
| Saktësia, koha dhe përfundimi vetë / me ndihmë / u ndal, për secilin rol dhe proces | |
| Hapi ku u bllokua dhe ndihma e dhënë | |
| Rezultati për secilën kopje dhe shpjegimi i pjesëmarrësit | |
| Dallimi mes kopjes së ndryshuar dhe kontrollit që nuk mund të kryhet | |
| Çfarë ndryshoi pas shtimit të v2 sipas pjesëmarrësit | |
| Hapat shtesë, puna e kursyer dhe dallimi nga procesi aktual | |
| Vendimi i pjesëmarrësit për hapin pasues | |

Shënimet e plotësuara ruhen privatisht. Në raport mund të kalojë vetëm një rezultat i vëzhguar për të cilin pjesëmarrësi ka dhënë leje.
