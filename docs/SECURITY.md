# Kufijtë e sigurisë — version lokal

## Çfarë zbatohet
- Hash SHA-256 mbi bytes e skedarit; manifest kanonik, receipt që fikson TAR/chain/version/checksum.
- API kontrollon sesionin dhe caktimin në projekt për metadata, shkarkime dhe shkrime. Auditori nuk shkruan.
- Shkarkimi i dokumentit kontrollon gjatësinë dhe gjurmën e skedarit të ruajtur ndaj dëftesës së atij versioni. Një skedar i dëmtuar refuzohet dhe dëftesa mbetet e lexueshme si referencë.
- Password hashing me scrypt; token sesioni rastësor 256-bit, në DB ruhet vetëm hash-i. Cookie HttpOnly + SameSite=Strict; afat 2 orë. Logout e fshin në server.
- Kontroll Host/Origin, token CSRF, refuzim cross-site, query SQL me parametra, whitelist për asset-et publike.
- Emrat dhe titujt shfaqen si tekst. Skedarët nuk ekzekutohen ose serviren inline.
- Rezervim i qëndrueshëm para shkrimit të jashtëm, serializim, idempotencë dhe kontroll i revision. Rezultati i paqartë mbijeton rinisjen dhe ndal shkrimet.
- Versionet e konfirmuara nuk ndryshohen/fshihen përmes aplikacionit; trigger SQLite ndalon UPDATE/DELETE të zakonshëm. Kjo nuk e ndal administratorin e sistemit të ndryshojë databazën.
- Dëftesa kandidate nuk eksportohet para konfirmimit. Reconciliation lexon prova; nuk dërgon automatikisht transaksion të dytë.
- Kufij inputi/ruajtjeje dhe kufi 8 kërkesash paralele; limit tentativash hyrjeje. Këto janë kontrolle PoC, jo mbrojtje e certifikuar DoS.

## Jashtë pretendimit
- Nuk provohet vërtetësia e faturës, origjina e fotos, shpenzimi, identiteti ligjor ose përputhshmëria ligjore.
- Nuk garantohet finaliteti publik, pavarësia e chain-it lokal, ndershmëria e RPC-së ose operatorit me akses administrator.
- Nuk ka MFA, menaxhim enterprise llogarish, reset fjalëkalimesh, antivirus, encryption-at-rest të dokumenteve, backup operacional ose review të pavarur sigurie.
- SQLite i ruan dokumentet si bytes në një folder privat. Mbrojtja e OS/diskut mbetet përgjegjësi e operatorit. Jo të dhëna reale sensitive në këtë demonstrim.
- Cookie nuk ka Secure sepse serveri është HTTP vetëm loopback. Interneti/proxy/tunnel publik kërkon projektim TLS, cookie Secure, kontroll origin dhe testim të ri. Mos e ekspozo këtë build publikisht.
- Demonstruese: prova e simulatorit kontrollohet nga e njëjta DB; nuk është provë e pavarur dhe nuk është Compellio.
- Log-u i veprimeve është lokal, jo i ankoruar në chain.
- Një dëftesë duhet marrë nga lëshuesi përmes kanalit të njohur. Një fingerprint brenda së njëjtës dëftesë nuk provon identitet ose autenticitet të kanalit.

## Gjetje të trajtuara në këtë sesion
- Pas logout/login, DOM-i i dokumentit dhe dëftesa pastrohen; nuk i shfaqen një llogarie tjetër.
- Referenca fiksohet gjatë verifikimit. Inputs bllokohen dhe përgjigjet e vjetra hidhen poshtë pas invalidimit, që rezultati të mos etiketohet me version tjetër.
- Kandidati TAR ruhet para kontrollit RPC pa u paraqitur si i konfirmuar; ndihmon sqarimin pas një ndërprerjeje.
- Mbrojtja Host u testua me node:http sepse fetch nuk transmetonte Host-in e ndryshuar të testit.

Kjo nuk është listë e plotë e çdo problemi të mundshëm. Për provat e sesionit aktual dhe kufizimet sipas nivelit, shih RELEASE_STATUS.md.

## Referenca projektimi (lexuar 26.11.2026)
- Node.js v22.16 SQLite: https://nodejs.org/download/release/v22.16.0/docs/api/sqlite.html
- Node.js crypto/scrypt: https://nodejs.org/docs/latest-v22.x/api/crypto.html
- OWASP CSRF prevention: https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html


## Lëshuesi dhe besimi i auditorit

Llogaritë sintetike dhe anëtarësitë krijohen në instalimin e ekipit. Administratori cakton projektin dhe rolin. Për një pilot, financuesi dhe OJQ-ja duhet të identifikojnë veçmas organizatën dhe operatorin përpara caktimit; ky hap njerëzor mbetet i paprovuar. Një ID në manifest dhe një transaksion i nënshkruar nga wallet-i i Registry-t nuk identifikojnë vetvetiu OJQ-në.

Aplikacioni krahason dëftesën me gjurmën e versionit të lëshuar që ruhet në databazë. Në modalitetin live kontrollon TAR-in/versionin në Registry dhe kontratën në bllokun e lexuar përmes RPC-së. Nëse një burim i nevojshëm mungon, aplikacioni tregon pamundësi verifikimi. CLI përdor dëftesën e auditorit dhe RPC-në e zgjedhur nga ai; mund të funksionojë edhe kur shërbimi i aplikacionit ose Registry është i fikur. Auditori që ka ruajtur gjurmën përmes një kanali të njohur mund të dallojë zëvendësimin e të gjithë dëftesës.

Aksesi në PoC kontrollohet nga anëtarësia në projekt. Dy projekte me anëtarësi të ndara modelojnë kufirin mes dy organizatave; nuk ka regjistër identiteti juridik. Ndërfaqja e operatorit paraqet versionet e konfirmuara në dritaren ekzistuese dhe shkarkimet e tyre kërkojnë autorizimin e serverit. Kopjet e shkarkuara mbeten në kontrollin e marrësit. Përmbajtja e versioneve dhe fjalëkalimet nuk përfshihen në provat e publikuara me projektin.
