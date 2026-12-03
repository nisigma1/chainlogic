# Kush do ta përdorte ChainLogic

**Gjendja më 27 nëntor 2026.** Mekanizmi është provuar lokalisht me dokumente sintetike. Puna me përdorues të jashtëm, kërkesa për pilot dhe gatishmëria për pagesë mbeten për t’u verifikuar.

**Fakti teknik.** Auditori mund ta kontrollojë kopjen ndaj dëftesës v1 edhe pasi regjistrohet v2. Përputhja vlen për bajtët e versionit të referuar. Koha e dorëzimit, autenticiteti i faturës dhe identiteti juridik kërkojnë prova të tjera.

**Segmenti fillestar.** Propozojmë një program grantesh në Kosovë që merr raporte dhe korrigjime nga disa OJQ dhe nuk ruan një kopje të besuar për çdo dorëzim. Kur një OJQ ridërgon raportin me të njëjtin emër, zyrtarit të granteve mund t’i duhet të sqarojë cilën kopje mori fillimisht, sidomos kur dosja i kalon një auditori të jashtëm. Shpeshtësia dhe kostoja e këtij sqarimi mbeten të panjohura.

| Roli | Hipoteza për t’u provuar |
| --- | --- |
| Përgjegjësi i raportimit në OJQ | Regjistron raportin nga ekrani, dorëzon dëftesën dhe përcjell gjurmën veçmas përmes një kanali të njohur. |
| Zyrtari i granteve | Ruan dëftesën dhe gjurmën e marrë veçmas. Kontrollon kopjen dhe mund t’ia kalojë referencën auditorit përmes kanalit të besuar. |
| Drejtuesi i programit | Mund ta miratojë përdorimin. Financa ose operacionet mund të mbajnë buxhetin. Duhet konfirmuar kush vendos për blerjen dhe kush miraton sigurinë e të dhënave. |

**Alternativat.** Origjinali i ruajtur ose një gjurmë SHA-256 e besuar mjaftojnë për të zbuluar ndryshimin. Një arkiv me kopjen e fiksuar për çdo dorëzim, historiku i qasshëm ose një PDF i nënshkruar dhe i arkivuar mund ta mbulojnë të njëjtën nevojë. Vlera e mundshme e ChainLogic është që marrësi ruan një dëftesë për versionin e referuar dhe mund ta përdorë pas v2. Kjo vlerë duhet të justifikojë kohën për regjistrim, dorëzim dhe ruajtje të gjurmës.

**Arritja dhe pagesa.** Programi EJA i KCSF-së jep një shembull të një procesi me raporte periodike dhe shabllone të caktuara. Pas autorizimit të ekipit, mund të nisemi nga një OJQ përfituese e EJA-s ose e një programi të ngjashëm. Kërkojmë një rast real korrigjimi dhe një prezantim te zyrtari i granteve. Abonimi vjetor për program mbetet hipotezë. Përpara çmimit duhet kuptuar kush merr vendimin e blerjes dhe sa kushtojnë hostimi, mirëmbajtja dhe mbështetja. [Udhëzimi i raportimit i KCSF-së](https://kcsfoundation.org/wp-content/uploads/2025/04/EJA-Implementation-and-reporting-guideline.pdf)

**Prova eksploruese.** Një përgatitës dhe një kontrollues përdorin procesin aktual dhe ChainLogic në dy raste sintetike të barasvlershme. Në ChainLogic, kontrolluesi ruan dëftesën v1 dhe gjurmën e marrë veçmas para krahasimit. Kontrollon dy kopje me të njëjtin emër dhe rikontrollon v1 pas v2. Për të dy rolet shënohen saktësia, ndihma, interpretimi, koha e matur dhe puna shtesë nga dorëzimi te kontrolli.

**Vendimi pas provës.** Për një pilot të vogël, të dy rolet duhet të arrijnë te rezultati pa ndihmë dhe zyrtari duhet të dallojë saktë origjinalin nga kopja e ndryshuar, edhe pas v2. Përpara seancës, programi përcakton sa kohë shtesë do të pranonte për dorëzimin dhe ruajtjen e kodit. Rezultatet maten kundrejt procesit aktual. E rishqyrtojmë pilotin nëse arkivi ekzistues jep të njëjtën saktësi me më pak punë. Çdo angazhim për pilot ose pagesë kërkon vendim të veçantë nga programi.

Për ftesat, pyetjet dhe fletën e vëzhgimit përdoret [udhëzuesi i intervistës](adoption/interview-kit.md).
