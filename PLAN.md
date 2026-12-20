# Načrt: start v kuhinji (MVP)

> Prejšnji načrt (gumb »Javi težavo«) je končan; ostane v zgodovini gita.
> En korak = ena naloga. Opus vodi in pregleda, korake s kodo izvede pomočnik `izvajalec`. Stanje: potrjen (Jaka, 20. 12. 2026); koraka 1 in 4 čakata na Jakove podatke.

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

### 0. Zasebni repozitorij
- [x] Mateju poslana prošnja (20. 12. 2026).
- [ ] Matej preklopi; preveri z `gh repo view --json visibility`. Do takrat v repozitorij ne gre nič o receptih in dostopih.

### 1. Embalaža in teže (podatki)
Živa baza (branje, 20. 12. 2026): 61 od 65 receptov nima vpisane embalaže. Izdelek brez embalaže se ne šteje, nima ciljne zaloge in ga samodejni plan ne vidi. Zato je to prvi pogoj za plan.
Nesmiselna količina polpetov ima isti izvor: vrečka ima namesto neznane teže vpisan 1 g (batch 40.760 g : 1 g = 40.760 vrečk). Izračun v kodi je pravilen.
- [x] Claude prebere živo bazo in pripravi tabelo (`lokalni-podatki/teze-embalaze.xlsx`, ni v gitu): 16 tež ni znanih, 21 je ocen, 33 je znanih.
- [ ] Jaka izpolni list »Izpolni« in preleti »Samo preleti«.
- [ ] Varnostna kopija → Jakov OK → vnos kot nova verzija recepta.
- [ ] Preveri: vsak izdelek je v »Ciljna zaloga«, v planu ni nobene nesmiselne količine.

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
- [ ] **F3. Podvoji recept** namesto praznega obrazca »Nov recept«; kopija je neaktivna, dokler je admin ne vklopi. (Narejeno na veji, čaka OK za `main`.)

## KASNEJE

- Mail brez pritiska, če se po nekaj tednih izkaže, da seznama ni treba popravljati.
- Izdaja, Rezultati, Ceniki, Promet, Uvoz cen.
- Pakiranja surovin (brez njih je naročilo v točnih gramih, ne v škatlah).
- Zvonec, iskanje s filtri, »Razveljavi« za recept brez naloge, potisna obvestila (čakajo ključe v Vercelu).
