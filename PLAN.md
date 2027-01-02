# Načrt: start v kuhinji (MVP)

## Poenostavitev obstoječe aplikacije (31. 12. 2026)

Odločitev Jake: obstoječa aplikacija (mapa `C:\Prep-manager`) ostane, poenostavi se po načrtu Pripravljalnica. Prijava, videz in baza ostanejo. Podatki se ne brišejo. Skrito = ni gumba, stran in podatki ostanejo.

1. [x] Skrij odvečno in poenostavi meni (31. 12. 2026): meni ima samo Plan dela, Recepti, Naročanje in Admin; v Adminu samo Uporabniki; brez povezav na skrite strani na planu in seznamu surovin.
2. [x] Tedenski plan: samo seznam nalog po dnevih, brez prevzema (1. 1. 2027): na planu ni gumba »Prevzemi«, »Sprosti«, imena osebe ali »Prosto/Tvoja«; navadna naloga se konča neposredno s ✓. Koda prevzema in podatki ostanejo.
3. [x] Recepti: prikaz po novem načrtu (1. 1. 2027): sestavine v gramih (kosi ostanejo v kosih), pri vsaki sestavini pakiranje surovine (npr. 1,5 × 1 kg) in količina na 1 kos izdelka, postopek kot eno golo besedilo (brez številk, faz, časovnikov, opozoril in videa; urejanje korakov ostane pod svinčnikom).
4. [x] Naročanje surovin (1. 1. 2027): pri vsaki surovini je kljukica »Imamo« (samo za prikaz, nič se ne shrani); vnos količine »Imamo« ostane za delno zalogo. Odkljukane surovine (privzeto tiste, ki jih zaloga že pokrije) niso na seznamu za naročilo; kar ostane neodkljukano, je seznam za naročilo s celotno količino »Potrebno« (in pakiranjem). Kopiraj/Deli uporabita ta seznam.

## Delo po receptu brez korakov (načrt, 1. 1. 2027)

Odločitev Jake (1. 1. 2027): med delom recepta ni več korakov. Dela se po eni strani recepta, kot je prikazan v pregledu recepta (sestavine z grami in pakiranjem, postopek kot eno besedilo). Med delom so gumbi Premor, Odpis in Končaj (zgoraj še Prekliči izvedbo). Preverjanja (KKT), časovniki in čakanje se med delom ne uporabljajo več. Večdnevni recept: prekineš in naslednji dan začneš znova; čas se šteje le, ko delaš.

1. [x] **Delovni zaslon po receptu** (1. 1. 2027): ko na pripravi pritisneš »Naprej« (ali nadaljuješ recept), se odpre ista stran kot recept (sestavine, embalaža, postopek kot eno besedilo), zgoraj štoparica in »Prekliči izvedbo«, spodaj Premor, Odpis in Končaj. Brez gumbov »Naprej« po korakih, brez KKT, časovnikov in »Na čakanje«. Priprava in zaslon za izplen ostaneta.
2. [x] **En čas dela** (1. 1. 2027): čas teče od začetka dela do »Končaj« (ali »Prekliči«), premor ga ustavi. Ob »Končaj« ostane vprašanje o predolgem času in primerjava s standardnim časom recepta. Meritve po korakih in odstopanja »Ni OK« se med delom ne zbirajo več (koda in podatki ostanejo).
3. [x] **Večdnevni recept** (1. 1. 2027): »Premor« pusti izvedbo odprto; naloga v planu dobi ▶ »Nadaljuj« in nadaljuje isto izvedbo (lahko jo nadaljuje kdo drug). Čas med dnem in naslednjim dnem se ne šteje. Oznaka »po tem koraku se nadaljuje naslednji dan« se ne uporablja več (podatki in urejevalnik korakov ostanejo).
4. [x] **Stare odprte izvedbe s koraki** (1. 1. 2027): ob nadaljevanju tečejo po novem zaslonu; prejšnji koraki se ne prikazujejo več. Dokončane izvedbe in njihovi podatki se ne spremenijo.
5. [ ] **Preverjanje:** testi, lint, tsc in gradnja (webpack) uspeli; pregled v brskalniku (375, 768, 1280 px, sl in en) narejen 2. 1. 2027; preizkus na telefonu še ni.

## Skriti ostanki (2. 1. 2027)

Po ogledu v brskalniku (Jaka): na receptu ni več »Ciljna zaloga« in »Meritve«, na Pripravi ni KKT pred začetkom, pri novi nalogi ni »Obhod skladišč«; napis za neprijavljene ne omenja več prevzema. Strani, koda in podatki ostanejo. To velja pred opisi teh zaslonov v `SPEC.md`.

---

> Prejšnji načrt (gumb »Javi težavo«) je končan; ostane v zgodovini gita.
> En korak = ena naloga. Opus vodi in izvede korake sam (pomočnik `izvajalec` je opuščen od 21. 12. 2026, glej `CLAUDE.md`). Stanje: potrjen (Jaka, 20. 12. 2026); koraka 1 in 4 čakata na Jakove podatke.

**Kaj je ta app:** zaposlenemu v pripravljalnici pokaže, kaj mora danes narediti in kako, vodja pa iz zaloge dobi plan za naslednji teden in nabavni seznam.

**Uspeh:** en cel teden v kuhinji teče po planu iz aplikacije, nabavnik pa dobi seznam po mailu takoj po potrditvi plana.

## Funkcije ob startu

1. **Samodejni plan za naslednji teden:** preštej zalogo → aplikacija sestavi osnutek → Jaka popravi in potrdi.
2. **Nabavni seznam po mailu**, takoj ko je plan potrjen.
3. **Recept po korakih:** količina, koraki, zaključek; čas se meri v ozadju.

Odpisi ostanejo: že delajo in popravljajo zalogo surovin, iz katere nastane nabavni seznam.

## Kaj se vidi in kaj je skrito

| | Ostane | Skrito ob startu |
|---|---|---|
| Meni | Plan, Recepti, Odpisi, Admin | Izdaja, Rezultati |
| Admin | Ciljna zaloga, Vloge in urnik (s koledarjem zaprtij), Fiksne naloge, Cikel, Surovine, Uporabniki, Nastavitve, Odstopanja, Oprema (plan jo rabi za ozka grla) | Ceniki, Promet, Uvoz |
| Drugo | »Naslednji teden«, osnutek, obhod, inventura, seznam surovin, Javi težavo, angleščina | |

Skrito = ni gumba. Koda, podatki in naslovi strani ostanejo.

## Odločitve

| Vprašanje | Odločitev |
|---|---|
| Nabavni seznam ob startu | Da, kot mail takoj po potrjenem planu (Jaka, 20. 12. 2026). |
| Samodejni plan ob startu | Da, z vsem, kar zanj potrebujemo (Jaka, 20. 12. 2026). |
| Kako gre mail | Gumb »Pošlji nabavi« odpre pripravljen mail, Jaka pritisne Pošlji (potrjeno, 20. 12. 2026). Pošiljanje brez pritiska potrebuje poštno storitev in ključ v Vercelu (Matej). |
| Naslov, zadeva, pozdrav in podpis maila | Ureja jih admin v Admin → Nastavitve → »Mail nabavi« (Jaka, 20. 12. 2026). Naslov je samo v aplikaciji, ne v kodi. |
| Oprema | Ostane vidna, ker plan iz nje računa ozka grla (Jaka, 20. 12. 2026). |

## Koraki

### 0. Zasebni repozitorij (opuščeno 21. 12. 2026)
Jaka je odločil, da repozitorij ostane javen (`CLAUDE.md`, dnevnik odločitev). V repozitoriju je samo koda; vsebina receptov in normativov vanj ne spada.
- [x] Mateju poslana prošnja (20. 12. 2026).
- [~] Opuščeno (Matej ne preklaplja). Prvotno: Matej preklopi; preveri z `gh repo view --json visibility`. Do takrat v repozitorij ne gre nič o receptih in dostopih.

### 1. Embalaža in teže (podatki)
Živa baza (branje, 20. 12. 2026): 61 od 65 receptov ni imelo vpisane embalaže; stanje 22. 12. 2026: embalažo imajo vsi aktivni recepti (61), vendar ima 13 receptov še vedno težo embalaže 1 g. Izdelek brez embalaže se ne šteje, nima ciljne zaloge in ga samodejni plan ne vidi. Zato je to prvi pogoj za plan.
Nesmiselna količina polpetov ima isti izvor: vrečka ima namesto neznane teže vpisan 1 g (batch 40.760 g : 1 g = 40.760 vrečk). Izračun v kodi je pravilen.
- [x] Claude prebere živo bazo in pripravi tabelo (`lokalni-podatki/teze-embalaze.xlsx`, ni v gitu): 16 tež ni znanih, 21 je ocen, 33 je znanih.
- [x] Embalaža je vpisana pri vseh aktivnih receptih (22. 12. 2026, branje žive baze).
- [ ] Jaka popravi težo embalaže pri 13 receptih, ki imajo še 1 g (pregled recepta, okno »Embalaža«; po potrebi iz `teze-embalaze.xlsx`).
- [ ] Preveri: vsak izdelek je v »Ciljna zaloga« (zdaj samo 5 ciljnih zalog), v planu ni nobene nesmiselne količine.

### 2. Skrij, česar ob startu ne rabimo (koda)
- [x] `src/app/(app)/navigacija.tsx`: brez Izdaje in Rezultatov. `src/app/(app)/admin/page.tsx`: brez Cenikov, Prometa in Uvoza.
- [x] Preveri, da na vidnih zaslonih ni povezav na skrito in da je inventura dosegljiva brez Izdaje.
- [x] Ogled kot admin na 375, 768 in 1280 px; angleščina in pogled zaposlenega samo na 375 px.

### 3. Mail nabavniku (koda)
- [x] Admin → Nastavitve: naslov, zadeva, pozdrav in podpis.
- [x] Na »Naslednji teden«, korak 3: glavni gumb »Pošlji nabavi«; besedilo iz obstoječega `besediloNarocila`.
- [x] Šumniki, dolg seznam na Windows (kopira se v odložišče) in neuspelo kopiranje: preverjeno v brskalniku s prestreženim mailom.
- [ ] Jaka: preizkus s pravim mailom na telefonu in računalniku.

### 4. Podatki za samodejni plan
Živa baza (branje, 20. 12. 2026): ciljne zaloge ni nobene; stroj je povezan samo pri 9 od 65 receptov, zato plan ozkih grl večinoma ne vidi; 44 receptov nima časa dela; noben recept nima vloge; nobena surovina nima pakiranja.
- [x] Claude pripravi tabelo s predlogi (`lokalni-podatki/plan-podatki.xlsx`, ni v gitu): izdelki (čas, peč, šoker, ciljna zaloga, rok), stalne naloge, kdo dela.
- [ ] Jaka izpolni razdelek A (19 izdelkov), stalne naloge in kdo dela.
- [ ] Varnostna kopija → Jakov OK → vnos.

### 5. Vaja in prvi teden
- [x] Poskusna vaja na lokalni kopiji s predlaganimi težami in živimi stalnimi nalogami (20. 12. 2026): cela pot dela, 40 surovin na seznamu, brez nesmiselnih količin.
- [ ] Vaja s pravimi podatki: štetje → osnutek → potrditev → mail. Jaka primerja s planom, ki bi ga napisal sam.
- [ ] Zamenjava testnih dostopov s pravimi (vpiše Jaka).
- [ ] Preizkus na telefonu: en recept od začetka do konca in »Javi težavo«.
- [ ] Jakov OK → `main` → prvi pravi teden.

## Popravki iz prve uporabe (20. 12. 2026, veja `tezave-hitrost-skupine`)

Ločeno od korakov 1–5; ne spreminja zgradbe baze in ne potrebuje migracije. Vrstni red: A → B → C → D, po vsakem commit.

**Vzrok počasnosti (prebrano v kodi):** en recept = 7 poizvedb. Zasloni Recepti, Odpisi, plan (opozorila o roku) in večina Admina berejo vse recepte enega po enega, torej pri 65 receptih približno 450 poizvedb na ogled. Plan to ponovi vsakih 10 sekund. V angleščini se ob vsakem receptu znova prebere še ves šifrant surovin.

**Merilo:** število poizvedb na zaslon ne raste s številom receptov. Prikazano ostane natančno enako kot prej.

### A. Branje več receptov naenkrat (podatkovna plast)
- [x] `vmesnik.ts`: `receptiPoIdih(ids: readonly string[]): Promise<Map<string, Recept>>`. Neobstoječi id manjka v rezultatu, podvojen šteje enkrat, prazen seznam vrne prazen Map brez poizvedbe.
- [x] `postgres/index.ts`: največ 7 poizvedb za poljubno število receptov (`recept_id in (select (jsonb_array_elements_text($1::jsonb))::uuid)`, vzorec je v `koncaneIzvedbe`). Vrstni red znotraj recepta ostane. `receptPoId` kliče isto preslikavo, da je na enem mestu.
- [x] `lokalno/index.ts`: ista metoda prek obstoječega `receptPoId`.
- [x] `ReceptPovzetek` dobi `prevodi` (obe izvedbi), da seznam imen ne rabi celih receptov.
- [x] `fiksneNaDneh(od, do_)`: množica ključev `fiksnaId|datum` po `fiksna_datum`, **tudi arhivirane in prestavljene** naloge (sicer bi se odstranjena naloga vrnila).
- [x] Skupni testi v `pogodba.ts`: enakost z `receptPoId` (dva recepta, tudi vrstni red sestavin, korakov in KKT), prazen seznam, neobstoječi id, arhivirana in prestavljena fiksna naloga. V `postgres.test.ts`: števec poizvedb za 1 in za več receptov je enak.

### B. Uporaba na zaslonih
- [x] Imena brez celih receptov (`prevodi` iz povzetka): `recepti/page.tsx`, `moznostiOdpisa`.
- [x] `receptiPoIdih` namesto zank: `page.tsx` (plan), `zalogaZdaj`, `predlogiPlana`, `predlogiCikla`, `okolje`, `sestaviOsnutek`, `pogledOsnutka`, `seznam-streznik.ts`, `admin/cikel`, `admin/fiksne`, `plan/nova`, ter `ceniki`, `izdaje` in `promet` na strežniku. Posamezna branja (en recept) ostanejo.
- [x] `imenaSurovin`: enkrat na ogled (`cache` iz `react`, kot v `seja.ts`).
- [x] `zagotoviFiksne`: najprej `fiksneNaDneh`, `dodajIzFiksne` samo za manjkajoče. Zaščita pred podvajanjem v bazi ostane.
- [x] Plan (`page.tsx`): neodvisna branja hkrati (`Promise.all`). `zagotoviFiksne` mora končati **pred** branjem nalog.
- [x] Osveževanje na 10 s ostane (drugi morajo videti prevzem).
- [x] Test s števcem poizvedb: `zalogaZdaj` in ponovni `zagotoviFiksne` ne rasteta s številom receptov oz. nalog.

### C. Recepti po skupinah
- [x] `recepti/seznam.tsx`: brez iskanja so recepti v zložljivih skupinah po kategoriji (`<details>`, vrstica vsaj 56 px: puščica, ime, število; `DESIGN.md`, »Seznam skupin«). Skupine po abecedi, recepti v skupini v dosedanjem vrstnem redu, brez kategorije zadnji pod »Ostalo«.
- [x] Ob odprtju zaprte; odprta skupina ostane odprta, ko se oseba vrne z recepta (spremenljivka modula, brez shranjevanja v napravo).
- [x] Med iskanjem raven seznam čez vse skupine, najboljši zadetek prvi (pravilo iskanja ostane).
- [x] V vrstici recepta se kategorija ne ponavlja, med iskanjem pa je vidna. Oznaka »neaktiven« ostane.
- [x] Besedila v `besedila.ts` in `besedila-en.ts`. Skupina se v angleščini razvrsti po prevedenem imenu.

### D. Preverjanje in zapis
- [x] `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build`.
- [x] Ogled 20. 12. 2026 na lokalni kopiji: 375, 768 in 1280 px; admin slovensko in angleško (11 zaslonov), zaposleni slovensko (Plan, Recepti, Odpisi).
- [x] Po objavi: hitrost v živo (Jaka potrdil 20. 12. 2026).
- [ ] Pravi Chromov prevajalnik v živi aplikaciji: 20. 12. 2026 ob 12.00 v bazi še ni nobenega prevoda.
- [x] `NAPREDEK.md`, `SPEC.md` (seznam receptov po skupinah).
- [x] Jakov OK → `main` (20. 12. 2026).

**Že urejeno na `main` (953db77):** Izdaje ni v meniju; gumba »Več« ni, zadnji je »Admin«. Rezultati so po potrjenem načrtu ob startu skriti.

### E. Samodejni prevod v angleščino (po B in C, pred D)
Odločitev (Jaka, 20. 12. 2026): prevaja brskalnik, kot Chrome prevede tujo stran; brez AI storitve in brez ključa. Uporabi se Chromov vgrajeni prevajalnik (`Translator`, sl → en; preverjeno na Jakovem računalniku, Chrome 159: par je na voljo, jezikovni paket se prenese ob prvi uporabi). Prevede se enkrat na adminovem računalniku in shrani v obstoječa polja `prevodi`, zato angleščino vidijo vsi telefoni.
Zakaj ne prevajanje cele strani na telefonu zaposlenega: odvisno je od nastavitev vsakega telefona, v nameščeni aplikaciji ni zanesljivo in lahko podre zaslon med delom.
- [x] Strežnik (admin): seznam manjkajočih prevodov receptov in imen surovin; shranjevanje zavrne prevod, če je recept medtem dobil novo verzijo.
- [x] Ob spremembi recepta se prevod prenese po slovenskem besedilu, ne po vrstnem redu; spremenjeno besedilo ostane brez prevoda in se prevede znova.
- [x] Recepti (admin): vrstica »Brez prevoda: N« z gumbom »Prevedi v angleščino« in napredkom. Prvič na pritisk, pozneje steče sam, ko admin v Chromu na računalniku odpre Recepte. Drugje se vrstica ne pokaže; pojasnilo je na strani »Prevodi«.
- [x] Prevajajo se samo prazna polja; ročni popravki ostanejo.
- [x] Varovalo: spremenljivke `{…}` in številke (°C, minute) morajo biti enake kot v slovenščini, sicer polje ostane prazno (pokaže se slovenščina).
- [x] Testi za prenos prevodov, varovalo in zavrnitev stare verzije (prevajalnik je v testih nadomeščen).
- [ ] V živi bazi prevod sproži Jaka sam, po varnostni kopiji in objavi. Predogled uporablja isto bazo, zato se tam gumb ne pritiska.

### F. Urejanje recepta na pregledu (težava z gumba »Javi težavo«, 20. 12. 2026)
Odločitev (Jaka, 20. 12. 2026): pregled recepta je edina stran, ureja se po sklopih. Brez spremembe baze; vsako shranjevanje je nova verzija celega recepta.
- [x] **F1. Sklopi:** svinčnik ob vsakem sklopu odpre okno samo s tem sklopom. Stran »Uredi recept« odpade. (Na `main` 20. 12. 2026.)
- [x] **F2. Ena vrstica:** pritisk na korak ali sestavino odpre samo to vrstico; redka polja so pod »Več možnosti«. (Na `main` 20. 12. 2026.)
- [x] **F3. Podvoji recept** namesto praznega obrazca »Nov recept«; kopija je neaktivna, dokler je admin ne vklopi. (Na `main` 20. 12. 2026.)

## Ciljna zaloga in pakiranje (20. 12. 2026, veja `claude/ciljna-zaloga-8f7969`)

> Stanje: **potrjen (Jaka, 20. 12. 2026).** Obsega tri težave z gumba »Javi težavo« na zaslonu Ciljna zaloga.

**Namen:** Jaka vpiše samo, kar ve (koliko se porabi in koliko gre največ v hladilnico). Kdaj in koliko delati, izračuna aplikacija.

### Kaj je Jaka povedal (20. 12. 2026)
- Zaloga se šteje v četrtek in ponedeljek. Iz četrtka nastane plan, ponedeljek ga lahko dopolni z dodajanjem.
- Naredi se toliko, kolikor dopuščata poraba in rok uporabe. Pri dolgem roku za približno mesec vnaprej. Večina izdelkov ima največjo zalogo zaradi prostora.
- Ameriška solata: stalen batch, tretjič v tednu po potrebi (odpade, če se je porabilo malo).
- Štejejo se polne škatle in kosi. Škatla ima lahko vrečke, vrečka kose.

### Zakaj dva dela in v tem vrstnem redu
1. **Pakiranje najprej.** Največjo zalogo Jaka pove v škatlah, teže pakiranj pa so pogoj, da so količine v planu smiselne. Vnos je tako samo en.
2. **Kdaj in koliko delati.** Minimum in pogostost sta isto vprašanje, zato gresta skupaj.

### Pravila izračuna
- **Cilj** = poraba v roku uporabe, a največ za 4 tedne in največ toliko, kolikor je prostora. Brez vpisanega roka veljata samo zadnji dve meji.
- **Kdaj delati:** aplikacija od zaloge odšteva dnevno porabo (tedenska / 7) in prišteva delo, ki je že v planu. Izdelek gre v plan, če bi zmanjkal pred začetkom tedna za planiranim (iz četrtka je to približno 10 dni). Zaprtje to obdobje podaljša.
- **Kateri dan:** aplikacija določi samo okno, od prvega možnega dne do zadnjega dne pred koncem zaloge. Dan znotraj okna izbere razporeditev osnutka (najmanj zaseden dan, ljudje, stroji), ne vedno zadnji dan (Jaka, 20. 12. 2026). Količina se izračuna za izbrani dan: dopolni do cilja vsa pakiranja tega recepta.
- **Večkrat na teden:** če cilj ne zdrži do konca obdobja, predlaga dve ali več izdelav. Pogostosti ni treba vpisovati.
- **Minimuma** pri teh izdelkih ni več; »nujno« pomeni, da zmanjka, preden ga je mogoče narediti.
- Izdelek **brez vpisane porabe** deluje kot doslej (do cilja).
- **Stalne naloge** ostanejo, kot so. Aplikacija njihovo količino samo upošteva v zalogi.

Predlogi Clauda, potrjeni skupaj z načrtom: rok se skrajša za 2 dni rezerve (obstoječa nastavitev opozorila na rok); količina se zaokroži navzgor na polne škatle, a ne čez največjo zalogo; v ponedeljek dodajanje potrdi admin z gumbom, nič se ne doda samo.

### Koraki
Oznaki: **[BAZA]** = nova polja v bazi, obstoječi podatki ostanejo; **[PODATKI]** = vpis ali sprememba obstoječih podatkov. Oboje na Supabase šele po kopiji in Jakovem OK.

#### P1. Polja za pakiranje in nalogo po potrebi **[BAZA]**
- [x] Ena migracija (034) za vse korake: `embalaza.kosov` (kosov v enem pakiranju), `embalaza.v_skatli` (pakiranj v škatli), `fiksne_naloge.po_potrebi`. Prazno = kot doslej.
- [x] Obe izvedbi podatkov, `lokalno/shema.ts`, skupni test v `pogodba.ts`; polji v oknu »Embalaža« pri receptu. (Lokalno preverjeno 20. 12. 2026: 375/768/1280 px, angleščina, shranjevanje. Na `main` šele po zagonu migracije 034 na Supabase, sicer shranjevanje recepta pade.)
- Zaloga, stroški in prodaja ostanejo v istih enotah kot zdaj; škatla je samo preračun.

#### P2. Škatle na zaslonih
- [x] Vnos »škatle + posamezno«: obhod in inventura. Na zaključku recepta in pri izbiri količine samo preračun (»= 2 škatli + 30«), ker se tam šteje s + in −. Ciljna zaloga v P4.
- [x] (Lokalno preverjeno 20. 12. 2026: inventura 2 + 3 = 19, Ciljna zaloga, 375/768/1280 px, angleščina.) Prikaz »2 škatli + 30«: plan, osnutek, pregled recepta, stalne in ciklične naloge. Izdelek brez škatle ostane enak.

#### P3. Vnos pakiranj **[PODATKI]**
- [x] Claude pripravi novo tabelo `lokalni-podatki/pakiranje-in-zaloga.xlsx` (ni v gitu, iz žive baze 20. 12. 2026): teža, kosov v pakiranju, pakiranj v škatli, poraba na teden in največ na zalogi v eni vrstici na izdelek. Nadomesti `teze-embalaze.xlsx` (ta ostane neizpolnjena) in stolpec »koliko hočeš imeti na zalogi« v `plan-podatki.xlsx`.
- [ ] Jaka izpolni rumena polja.
- [ ] Kopija → OK → vnos kot nova verzija recepta. Brownie: vrečka ima 9 kosov (ne 16), 8 vrečk v škatli; ostanek se šteje v vrečkah (Jaka, 20. 12. 2026). Pri nekaterih izdelkih število kosov v imenu pakiranja ne drži več, popravi se tudi ime.

#### P4. Izračun in zaslon Ciljna zaloga
- [x] Kartica: »Poraba na teden« in »Največ na zalogi« (dosedanje polje cilja), pod njima izračunan cilj in »zdrži do«. Minimum odpade z zaslona, shranjene vrednosti ostanejo.
- [x] Izdelek s stalno nalogo na kartici pokaže dneve (»stalno: tor, pet«).
- [x] (Lokalno preverjeno 20. 12. 2026: 19 na zalogi, poraba 14 → cilj 24 (3 škatle), zdrži čez obdobje; poraba 28 → zdrži do čet., izdelava pon–čet; 375/768/1280 px, angleščina.) Čista funkcija z testi: en termin, več terminov, kratek rok, omejen prostor, že planirano delo, zaprtje.

#### P5. Četrtek in ponedeljek
Opomba: do P5 osnutek še uporablja `manjka` (cilj − zaloga) brez okna, zato bi predlagal izdelavo, tudi ko zaloga zdrži. P4 zato ne gre na `main` brez P5.
- [x] Osnutek uporabi nov izračun. Recept, ki je že v planu, se ne preskoči več, ampak se njegovo delo upošteva.
- [x] Po ponedeljkovem štetju: česa bo zmanjkalo ta teden in gumb »Dodaj v plan«, s povezavo na seznam surovin tekočega tedna (nabava je za to že poslana).
- [x] Ciklični recepti: če bi zaloga in batch presegla največjo zalogo, predlog manjšega batcha. Recept s porabo nima rezervnega termina cikla (okna ga že pokrijejo).
- Lokalno preverjeno 20. 12. 2026: osnutek postavi izdelavo v okno (pon–čet) z razlogom »19, cilj 24«. Predlog med tednom in povezava do surovin samo s testi (na nedeljo tekočega tedna ni več). Znana omejitev: kar v četrtek zmanjka že pred ponedeljkom, gre v osnutku na ponedeljek kot nujno; po dodani petkovi izdelavi pomaga »Sestavi znova«. Količina nad največjo šaržo ostane ena naloga.

#### P6. Izdelava po potrebi (ameriška solata)
- [x] Stalna naloga ima oznako »po potrebi«. V planu je od četrtka, zato so surovine že na nabavnem seznamu.
- [x] V ponedeljek: če je zaloge vsaj toliko, kot je vpisana meja, predlog »Izpusti«; sicer ostane. Meja uporabi obstoječe polje minimuma.
- Lokalno preverjeno 20. 12. 2026: kljukica pri stalni nalogi, oznaka v planu, meja na Ciljni zalogi (8 na zalogi, meja 5) → predlog »Izpusti« z Da/Ne → naloga arhivirana; 375/768/1280 px, angleščina. Znano: sprejet predlog iz povprečja izdaj (izdaje so ob startu skrite) lahko zniža mejo na največjo zalogo.

#### P7. Porabe in največje zaloge **[PODATKI]**
- [x] Poraba in največ na zalogi sta v isti tabeli kot pakiranje (P3); vnos skupaj s P3.
- [ ] Jaka potrdi, ali že vpisana cilja pomenita največjo zalogo. Kopija → OK → vnos.
- [ ] Vaja: štetje → osnutek → Jaka primerja s svojim planom.

Po P2 in P3 je rešena težava s pakiranjem, po P5 težava z minimumom, po P6 težava s pogostostjo. Vsaka se označi kot rešena po objavi na `main`.

### Skupine receptov (težava »Ribanje sirov«, 21. 12. 2026)
Odločitve (Jaka): sirovi so trije ločeni recepti (parmezan, kozji sir, tolminec), ne en. Isti princip imajo še omake GN, polnjenje omačnic in podobno: delo z isto opremo enkrat, več stvari hkrati.
- Recept dobi polje **»Skupina«** (npr. Ribež, Omake GN, Omačnice); nastavi ga admin v pregledu recepta.
- Če plan določi izdelavo enega recepta iz skupine na dan X, v isti dan doda tudi vsak drug recept skupine, ki ima **manj kot 5 dni zaloge** (meja je nastavitev skupine, privzeto 5). Ostali ostanejo, kjer so.
- V planu vsak recept ostane **svoja kartica**, kartice skupine so zaporedoma. Priprava in pospravljanje se štejeta **samo enkrat** na skupino (pospravljanje na zadnji kartici). Za omake velja enako.
- Sprememba baze (nova migracija: polje skupine + meja) in izračuna plana: vodi Opus (načrt, baza), korake izvaja Sonnet. Težava se zapre po objavi na `main`.
- Odprto za načrt: kateri recepti so v skupinah omak; kako skupina vpliva na čas (osebo-minute) in ozka grla.

Odločitve (Jaka, 21. 12. 2026, 2. krog):
- Recept brez vpisane porabe se doda, če je pod ciljno zalogo. Recept s porabo se doda, če ima zjutraj na dan X manj kot mejo dni zaloge (najslabša embalaža).
- Dodani recept se naredi **do ciljne zaloge** (s porabo: `kolicinaZaDan` za dan X; poznejša okna istega recepta se zato zmanjšajo ali odpadejo).
- Meja je **ena nastavitev** za vse skupine (Admin → Nastavitve → Plan dela, privzeto 5 dni). V bazi je skupina samo besedilo na receptu.
- Čas: priprava (najdaljša v skupini) šteje samo na prvi kartici, pospravljanje (najdaljše) samo na zadnji, vmes samo delo. Stroji se štejejo kot do zdaj.
- Vse kartice skupine na isti dan dobi **ista oseba** (oseba sprožilne naloge).
- Velja samo za samodejni plan (osnutek »Naslednji teden« in predlogi po štetju), ne za ročno dodajanje.

Načrt (vodi in izvede Opus; pomočnik `izvajalec` opuščen 21. 12. 2026):
- [x] **S1 Baza in vnos.** Migracija 035: `recepti.skupina text` (prazno = brez skupine), isto v `lokalno/shema.ts`. Polje po isti poti kot `najzgodnejeDan` (tipi, lokalno, postgres, `pogodba.ts`, obrazec, urejanje, pregled recepta). Nastavitev `mejaSkupineDni` (JSON v `nastavitve`, brez migracije) v sklopu Plan dela. Besedila sl in en.
- [x] **S2 Osnutek.** Po razporeditvi: za vsak dan, kjer je (nova ali obstoječa nedokončana) naloga recepta iz skupine, dodaj druge recepte skupine po pravilu zgoraj. Preskoči recept, ki je ta teden že v planu ali je na ta dan že v osnutku. Kartice skupine so v osnutku zaporedoma. Čas skupine v pregledu osnutka (ure oseb) po pravilu zgoraj. Test v `osnutek.test.ts`.
- [ ] Preizkusi, ogled (375/768/1024, sl in en), migracija na Supabase po kopiji in OK, objava, težava rešena.

Ne zdaj: popust skupine pri strošku dela in maržah (tam ostane čas vsakega recepta posebej); kartice skupine za že obstoječo nalogo dneva niso nujno takoj za njo (gredo na konec dneva).

### Še odprto (ne ustavlja P1 in P2)
- Ameriška solata: kateri dan je izdelava po potrebi in pri koliko vrečkah v ponedeljek odpade? Jaka še ne ve; brez meje naloga ostane v planu (predlog izpusta se ne pokaže).

### Ne zdaj
Gumb za dvojni batch (nadomesti ga izdelava po potrebi), samodejni izračun porabe iz štetij, škatle na nabavnem seznamu, škatle na skritih zaslonih (Izdaja, Promet, Ceniki).

## UI/UX po uporabi (22. 12. 2026)

> Stanje: vrstni red potrjen (Jaka, 22. 12. 2026). Vsak predlog teče v svojem pogovoru in na svoji veji; naslednji se začne, ko je prejšnji na `main`.

**Zakaj (branje žive baze, 22. 12. 2026):** večina zaključenih izvedb ima izplen točno enak planu, ker je izplen ob zaključku vnaprej izpolnjen; iz izplena nastane zaloga in iz nje samodejni plan. Preklicane izvedbe so bile odprte po več ur. Do začetka dela vodijo trije skoraj enaki zasloni.

### 1. Izplen se vpiše, ne prepiše plana (Sonnet)
- [x] Ob zaključku je izplen prazen, plan je samo siv namig; »Končaj« se odklene šele, ko je izplen vpisan (preveri tudi strežnik).
- [x] ✓ pri nalogi z receptom v planu odpre okno za izplen.
- [x] V polje izplena se lahko vpiše račun (npr. 17*5 = 85), brez kalkulatorja.
- [x] Preveri vzrok izvedb z izplenom 0 %.

### 2. Iz recepta v delo z enim pritiskom (Sonnet, po točki 1)
Odločitev (Jaka prepustil Claudu, 22. 12. 2026): količina se izbere na receptu (ali pride iz plana), »Začni« odpre pripravo brez vmesnega zaslona »Začetek priprave«. Priprava je prvi korak z gumbom »Naprej« kot vsi drugi; njen čas se še meri posebej (namen odločitve s 16. 12. ostane, odpade samo podvojen zaslon).
- [x] Iz recepta in iz plana naravnost v pripravo; zaslon s količino ostane samo, kjer količina še ni izbrana.
- [x] Priprava: sestavine, pripomočki, preverjanja; spodaj »Naprej« namesto »Začni delo«.

### 3. Pozabljen odprt recept (Opus, po točki 2)
Odločitev (Jaka prepustil Claudu, 22. 12. 2026): čas se ob odhodu iz aplikacije ne ustavi (telefon v žepu med delom je običajen). Ko se oseba vrne po dolgem času brez pritiska (dlje kot standard koraka in vsaj 30 min, brez standarda 30 min), aplikacija vpraša »Si ves čas delal na tem?«; »Ne« ustavi čas ob zadnjem pritisku, ki ga je zabeležil strežnik (premor za nazaj).
- [x] Vprašanje ob vrnitvi in premor od zadnjega pritiska; brez spremembe baze, sicer najprej vprašaj Jaka.

### Ne zdaj (odločitev Jaka, posebej)
Sestavine v kosih (sprememba baze), označen predlagan batch. (Čiščenje kot pavšal je narejeno 23. 12. 2026.)

## Prenova videza (23. 12. 2026, veja `prenova-videza`)

> Smer izbrana (A »tehtalni list« + vrstica dni iz B). Pravila: `DESIGN.md`. En zaslon naenkrat: naredi → preveri → commit → objava na `main` (objavi vodilni pogovor po preizkusih, Jaka 23. 12.) → Jaka pogleda.

**Namen:** aplikacija je berljiva z razdalje, enotna in ne deluje amatersko. **Meja:** samo videz in razporeditev; baza, pravice, izračuni in potek dela ostanejo. Brez nove knjižnice.

- [x] **V1. Temelj** (23. 12. 2026): pisava, barve, velikosti, vogali v `globals.css` in `layout.tsx`; glava, spodnja vrstica, stranski meni, trak »V teku«, »Razveljavi«, »Javi težavo«. Zadene vse zaslone hkrati, zato ogled vseh, da se nič ne prelomi.
- [x] **V2. Recept med delom** (23. 12. 2026): priprava, korak, čakanje, premor, zaključek. Grami v seznamu.
- [x] **V3. Plan dela** (23. 12. 2026): telefon z vrstico dni, računalnik z delovnimi dnevi, »Nadaljuj« na vrhu.
- [x] **V4. Recepti in prijava** (23. 12. 2026): seznam, pregled recepta, okna za urejanje, tipkovnica za PIN.
- [x] **Objava 1** (Jakov OK, 23. 12. 2026): V1–V4 skupaj, da v živo ni pol starega in pol novega videza.
- [x] **V5. Odpisi, obhod, inventura, izplen** (23. 12. 2026). Na `main` skupaj z V6.
- [x] **V6. Naslednji teden** (23. 12. 2026): osnutek, seznam surovin, nova naloga. V živo od 23. 12. 2026 (skupaj z V5).
- [x] **V7. Admin** (23. 12. 2026): kartice zamenjale tanke črte, en poln gumb na zaslon, več stolpcev na računalniku. V živo od 23. 12. 2026.
- [x] **V8. Končni pregled** (23. 12. 2026): vse zaslone na 375–1280 px, sl/en, admin in zaposleni; popravljene nizke povezave, polje za PIN, vrstni red gumbov Prekliči/Shrani v Adminu, tisk seznama surovin. V živo od 23. 12. 2026.
- [x] **Objave sproti:** po vsakem koraku na `main`; V5 gre v živo skupaj z V6.

Skriti zasloni (Izdaja, Rezultati, Ceniki, Promet, Uvoz) dobijo samo temelj iz V1.

**Grami v koraku (V2):** besedilo koraka ima količine kot oznake (`{kisla_smetana}`). Seznam = sestavine iz oznak v besedilu + sestavine, vezane na korak (vsaka enkrat). V navodilu ostanejo imena brez gramov (beseda »sestavine« namesto imen je opuščena, 28. 12. 2026). Količine, ki so v besedilo vpisane na roko, ostanejo v navodilu. Shranjeno besedilo recepta se ne spremeni. Test: nobena količina ne izgine.

**Preverjanje vsakega koraka:** `npm test`, lint, `tsc`, build; 375, 768 in 1280 px; slovensko in angleško; admin in zaposleni. Pred vsakim korakom se v vejo prevzame svež `origin/main` (popravki iz `/tezave`).

## KASNEJE

- Poslovni pregled (`/pregled`): Claude ročno prebere odstopanja časov, odpise »Drugo« in zalogo ter predlaga popravke receptov in plana; samo bere. Smiselno šele, ko je v aplikaciji nekaj tednov podatkov po resetu 18. 12. 2026 (zapisano 21. 12. 2026, Jaka je pri povratni zanki izbral obe smeri).
- Samodejno zapisovanje še napak strežniških akcij in neujetih napak v brskalniku (zdaj samo zrušitve zaslona); omejitev števila zapisov na uro, če jih bo preveč.

- Mail brez pritiska, če se po nekaj tednih izkaže, da seznama ni treba popravljati.
- Izdaja, Rezultati, Ceniki, Promet, Uvoz cen.
- Pakiranja surovin (brez njih je naročilo v točnih gramih, ne v škatlah).
- Izbira sestavin, ki se vidijo na izvedbi (zaslon »Priprava«): nova funkcija, dodana 28. 12. 2026 iz težave.
- Embalaža po kosih (vodenje vsega po kosih; obhod samo za nastimat količine): nova funkcija, dodana 28. 12. 2026 iz težave.
- Dodajanje nalog (čiščenje, pranje lončkov) na Recepti: nova funkcija, dodana 28. 12. 2026 iz težave.
- Zvonec, iskanje s filtri, »Razveljavi« za recept brez naloge, potisna obvestila (čakajo ključe v Vercelu).
