# Burimet e përgatitjes

## BlockJump Kosovo 2026

Kontrolluar më 26 nëntor 2026.

| Çështja | Çfarë publikoi organizatori |
| --- | --- |
| Afati | E diel, 13 dhjetor 2026, ora 23:59 CET (ora e Kosovës). Vlerësimi nga Compellio më 14–16 dhjetor, Selection Day online më 17 dhjetor dhe ceremonia më 18 dhjetor. [Brief-i i Sfidës 3](https://kutia.net/wp-content/uploads/2026/11/BlockJump_Challenge_3_-_Cybersecurity_v1.2.pdf) |
| Pranimi | Individë dhe ekipe, idealisht me 2–5 veta. Çdo anëtar duhet të jetë banor i regjistruar në Kosovë, me një ekip për person dhe një sfidë për ekip. Brief-i përfshin të diplomuar/studentë BlockJump, studentë të Universitetit të Prishtinës, startup-e, kompani dhe ekipe të sektorit publik. Ekipi konfirmon vetë kategorinë dhe rezidencën. [Brief-i i Sfidës 3](https://kutia.net/wp-content/uploads/2026/11/BlockJump_Challenge_3_-_Cybersecurity_v1.2.pdf) |
| Vlerësimi | 70% fusha e zgjidhjes dhe funksionimi, përfshirë integrimin dhe përputhjen me raportin. 30% plani i adoptimit, përfshirë përdoruesin, blerësin dhe mënyrën e arritjes së tyre. Tri materialet dhe integrimi funksional me Registry API janë kusht për vlerësim. BCBCTI është opsional. [Brief-i i Sfidës 3](https://kutia.net/wp-content/uploads/2026/11/BlockJump_Challenge_3_-_Cybersecurity_v1.2.pdf) |
| Raporti dhe lidhjet | Raporti eksportohet në PDF me maksimumi 4 faqe. Shablloni kërkon emrin e ekipit, emrat dhe rolet, një email kontakti dhe lidhjet e kodit e të videos. Repository mund të jetë privat me qasje për Compellio, ose publik. Videoja tregon PoC-në në punë dhe zgjat deri në 2 minuta. [Shablloni zyrtar DOCX v1.2](https://kutia.net/wp-content/uploads/2026/11/BlockJump_PoC_Report_Template_v1.2.docx) |
| Regjistrimi | Formulari publik mbledh të dhëna për ekipin, përzgjedhjen e sfidës dhe pëlqimet. Nuk ka fusha të dukshme për raport, repository apo video. Kanali i dorëzimit përfundimtar, identiteti që duhet ftuar për qasje private dhe gjuhët e pranuara mbeten për konfirmim. Discord-i figuron si kanal pyetjesh. [Formulari dhe kalendari](https://kutia.net/block-jump-kosovo/open-innovation-challenges/) |
| Teknologjia | Çdo PoC regjistron TAR përmes Compellio Registry API. Udhëzuesi përdor një blockchain lokal për ndërtimin e PoC-së dhe jep hapa të veçantë për provë në testnet. JSON-i i manifestit ruhet jashtë zinxhirit. Në zinxhir lexohet gjurma e versionit të kanonizuar. [Udhëzuesi i organizatorit](https://kutia.net/wp-content/uploads/2026/11/BlockJump_Getting_Started_Guide_Registry_API_BCBCTI_v1.1.pdf) |

DOCX-i origjinal u hap nga lidhja e faqes së garës. SHA-256 e skedarit është `e822de6b834626a8777ce4c2f1080bab5431a6f5772603f1f161e90708b21b54`. Tri fushat e raportit janë fusha dhe funksionet, potenciali i tregut, dhe risia e ndikimi. Raporti i ekipit përdor anglishten e shabllonit. Pritet konfirmimi i të dhënave të kontaktit, roleve dhe lidhjeve të dorëzimit.

## Pranueshmëria e korrigjimit në Registry v0.0.7

Më 26 nëntor 2026 u kontrolluan brief-i i Sfidës 3, udhëzuesi teknik, shablloni dhe faqja e programit. Brief-i kërkon përdorim funksional të Compellio Registry API për një problem sigurie. Udhëzuesi pranon një blockchain lokal dhe përshkruan POST, PUT dhe leximin e versionit të fiksuar. Tekstet publike të kontrolluara nuk përcaktojnë nëse lejohet ndryshimi i kodit të Registry-t. Pranueshmëria nga organizatori mbetet e pakonfirmuar. [Brief-i zyrtar v1.2](https://kutia.net/wp-content/uploads/2026/11/BlockJump_Challenge_3_-_Cybersecurity_v1.2.pdf) · [Udhëzuesi zyrtar v1.1](https://kutia.net/wp-content/uploads/2026/11/BlockJump_Getting_Started_Guide_Registry_API_BCBCTI_v1.1.pdf)

ChainLogic përdori endpoint-et dhe kontratën Compellio për të dy versionet. Korrigjimi lokal normalizon prefiksin e adresës gjatë PUT. Raporti dhe videoja identifikojnë variantin e përdorur. [Problemi, korrigjimi dhe provat e të dy varianteve](../evidence/live-local/README.md)

Pyetje e përgatitur për kanalin zyrtar të mbështetjes, në pritje të miratimit të ekipit:

> Does Challenge 3 accept Compellio Registry v0.0.7 with a disclosed one-line fix that avoids adding a second 0x prefix during PUT? The unmodified image registered v1 but returned HTTP 500 on update. The local fix preserves the API and original TAR contract, and we can provide evidence from both runs.

## Plani i ekipit

`docs/buildmap/chainlogic-plan-v2.json` ruan kriteret dhe gjendjen aktive. Markdown-i dhe HTML-ja u rikuperuan nga paketa v2.

## Dokumentacioni zyrtar OpenAI i lexuar më 25.11.2026
- Custom subagents dhe skema name/description/developer_instructions: https://learn.chatgpt.com/docs/agent-configuration/subagents
- Konfigurimi lokal, trust dhe kufiri i agjentëve: https://learn.chatgpt.com/docs/config-file/config-reference
- Projektet lokale dhe bashkëngjitja e folderëve: https://learn.chatgpt.com/docs/projects
- Hapja e një projekti lokal: https://learn.chatgpt.com/training/codex-lab/index.html?step=project

Konfigurimi nuk fiksion modelin, nuk ul lejet dhe nuk krijon agjentë vetë. Dokumentacioni nuk është provë që klienti i përdoruesit e ka ngarkuar konfigurimin.
