# Napredek – arhiv (končano delo)

Zgodovina narejenega. Ni treba brati pred vsako nalogo – samo ko rabiš, kako in kdaj je bilo kaj narejeno.
Novo končano delo se dodaja na konec, z datumom. Odprto delo je v `NAPREDEK.md`.

## Faza 0 – Postavitev

- [x] 1. GitHub račun (`jakasodja`) – že obstaja
- [x] 2. Orodja: Git, Node.js – že nameščena
- [x] 3. Zasebni repozitorij `taprav-pripravljalnica` na GitHubu, povezan z mapo `C:\Prep-manager`
- [x] 4. Ogrodje aplikacije (Next.js 16 + TypeScript + Tailwind, PWA: manifest in ikone)
- [x] 5. Podatki lokalno:
  - shema baze za Supabase: `supabase/migrations/`
  - podatkovna plast: `src/lib/podatki/` (takrat lokalno SQLite; od 22. 12. 2026 lokalno PGlite)
  - testni podatki: 2 admina, 3 uporabniki, recept Smetanova omaka z zelišči
  - testni PIN-i so v `src/lib/podatki/testni-podatki.ts`
- [x] 6. Test na računalniku in telefonu v istem Wi-Fi (Jaka, 9. 12. 2026: deluje)
- [x] 7. Predaja programerju: [`PREDAJA.md`](PREDAJA.md) (Supabase, Vercel, nastavitve, preverjanje po objavi). Jaka doda programerja na GitHub.
  - Že narejeno: Supabase izvedba podatkovne plasti (`src/lib/podatki/postgres/`). Preklop = nastavitve
    `PODATKI=supabase`, `DATABASE_URL`, `SEJA_SKRIVNOST`, `ZACETNI_ADMIN_IME`/`ZACETNI_ADMIN_PIN` (glej `.env.example`).
  - Testirano na pravem Postgresu (PGlite) z istimi migracijami in istimi testi kot lokalna baza.

## Gradnja (vrstni red iz SPEC.md, poglavje 12)

- [x] 1. Prijava s PIN-om, vloge, spodnja navigacija s 6 zavihki
  - Odločitev (Jaka, 9. 12. 2026): **Plan dela je viden brez PIN-a (samo ogled)**, vse ostalo zahteva prijavo.
  - Seja 30 dni (podpisan piškotek), 5 napačnih PIN-ov → 1 min zaklepa, zavihek Admin samo za admine.
  - Telefon: spodnja vrstica; tablica/računalnik: meni na levi.
- [x] 2. Recepti: seznam in pregled recepta z izbiro količine (šarže / skupaj kg / po embalaži)
  - Preračun: `src/lib/preracun.ts` (sestavine na cel gram, najprej embalaža z naročilom, ostanek v zadnjo, nalepke, izgube % pri vpisu po embalaži).
  - Spremenljivke v korakih: `{kljuc_sestavine}` → »10.000 g kisla smetana«, `{st_<kljuc_embalaze>}` (npr. `{st_vrecka_kt}`, `{st_omacnica}`), `{st_nalepk}`, `{skupaj_kg}`.
  - Pogoj koraka: npr. `st_vrecka_kt > 0`.
- [x] 3. Izvedba recepta: zasloni 1–4
  - Recept → »Začni izvedbo« → količina (predlog = zadnja narejena šarža) → »Začni pripravo«.
  - Priprava: štoparica teče, kljukice (sestavine, postaja, KKT, embalaža), »Začni delo« se odklene.
  - Delovni način: velik trenutni korak, KKT v koraku, pogojni koraki izpuščeni, timer koraka, Pavza, Odpis; zaslon ne ugasne (deluje samo na HTTPS – torej na spletni verziji, ne prek domačega Wi-Fi).
  - Zaključek: izplen po embalaži (kg in %), odpisi v izvedbi, komentar, tvoj čas proti standardu (za 1 šaržo).
  - Čas beleži strežnik. Vsak klik je dogodek, ki se najprej shrani v napravo; brez povezave izvedba teče naprej in se pošlje, ko se povezava vrne.
  - Izvedba si zapomni verzijo recepta (HACCP). Nedokončane izvedbe so v zavihku Moje naloge.
  - »Na čakanje«: glej gradnjo 8.
- [x] 4. Plan dela: dnevni pogled, prevzem naloge, status v realnem času
  - Domači zaslon: Danes – odprto / v delu / končano danes, Ta teden (do nedelje). Gost vidi vse brez gumbov.
  - Admin: »Dodaj nalogo« (recept s količino ali prosta naloga, opomba), Dodeli, Sprosti, Izbriši.
  - Uporabnik: Prevzemi (dva hkrati → samo prvi), Sprosti, Končano (prosta naloga).
  - Naloga z receptom: »Začni recept« prenese količino in opombo iz plana; naloga gre »V delu«, ob koncu izvedbe »Končano«, ob preklicu nazaj na »Prevzeto«.
  - Osveževanje vsakih 10 s (ko bo Supabase, se lahko zamenja z Realtime).
  - Moje naloge: izvedbe v teku + moje prevzete naloge.

- [x] 5. Odpisi
  - »Nov odpis«: izdelek ali surovina (predlogi iz receptov in sestavin ali prosto besedilo), količina v g ali kos, razlog, opomba (obvezna pri »drugo«). Datum in oseba samodejno.
  - Seznam po mesecih (puščici za prejšnji/naslednji mesec) s seštevkom. Uporabnik vidi svoje odpise, admin vse.
  - Admin: »Izvoz CSV« (odpre se v Excelu s šumniki, ločilo »;«, decimalna vejica).
  - Odpis med receptom uporablja isti obrazec in je viden v seznamu z oznako recepta.

## Dopolnilo 1 (9. 12. 2026, glej konec SPEC.md) – stanje

1. Nič se ne briše, samo arhivira:
   - [x] Izvedbe: vsak klik je trajno v dnevniku dogodkov; preklicana izvedba ostane (status »preklicano«).
   - [x] Recepti: vsaka sprememba je nova verzija, stare ostanejo.
   - [x] Odpisi: brisanja ni.
   - [x] Naloge v planu: »Odstrani« nalogo samo arhivira (kdo, kdaj); izvedba ostane povezana z nalogo.
   - [x] Kljukice priprave se ob »Začni delo« shranijo v izvedbo (s težami in vsebino ob tistem trenutku).
   - [x] Pregled preteklih tednov: Plan dela → »Teden« → puščica za prejšnji teden.
2. Naprave: telefon/tablica za delo že deluje; računalniški pogledi (široke tabele, filtri) → pri Rezultatih in Adminu.
3. [x] Surovine kot šifrant: tabela `surovine` (ime, enota, kategorija, alergeni, prevodi, arhiv), sestavina povezana s surovino; model za cene `surovine_cene` pripravljen (še ni v uporabi). Admin → Surovine.

- [x] 6. Urejevalnik receptov za admine + zgodovina verzij
  - Recepti → »Nov recept«, na receptu »Uredi« in »Zgodovina verzij« (samo admin).
  - Urejevalnik: osnovni podatki, sestavine (izbira surovine s seznama, hitro dodajanje nove surovine), pripomočki, KKT, embalaža, koraki (faza, besedilo z gumbi za spremenljivke in predogledom, pogoj, timer, video, KKT). Premikanje s puščicama gor/dol.
  - Osnovna šarža = vsota sestavin (samodejno). Predlog alergenov iz surovin.
  - Preverjanje pred shranjevanjem (neznane spremenljivke, napačen pogoj, manjkajoči podatki) – vse napake naenkrat, v slovenščini.
  - Vsako shranjevanje = nova verzija; zgodovina pokaže kdo, kdaj in kaj se je spremenilo.
- [x] 7. Tedenski plan z drag and drop + fiksne naloge
  - Plan dela: preklop »Danes | Teden«. Teden pon–ned, puščici za prejšnji/naslednji teden (pretekli tedni samo za ogled).
  - Admin nalogo primi za ročaj in jo povleče na drug dan ali mesto (miška, prst na tablici, tudi tipkovnica). Naloga v delu ali končana ne more na drug dan.
  - Admin → Fiksne naloge: dan v tednu, recept (s količino) ali prosta naloga, opomba; arhiv namesto brisanja.
  - Fiksne naloge se same dodajo v plan za današnji in prihodnje dni (ob odprtju plana). Odstranjena ali premaknjena naloga se na prvotni dan ne doda ponovno.
  - Telefon: dnevi drug pod drugim; tablica: 2–4 stolpci; velik zaslon: 7 stolpcev.
- [x] 8. Več nalog hkrati
  - V izvedbi: gumb »Na čakanje« (minute + razlog, npr. hlajenje 30 min). Odštevanje čez cel zaslon, »Nadaljuj to nalogo« ali »Na Moje naloge«.
  - Čas čakanja se ne šteje kot delo; zapiše se posebej (pavza vrste »cakanje« z razlogom) in se pokaže na zaključku.
  - Naenkrat je aktivna samo ena naloga: nove izvedbe ni mogoče začeti, dokler druga ni na čakanju ali končana.
  - Ko čakanje poteče: rdeča pasica na vrhu kateregakoli zaslona, zvok in vibracija (»Utišaj« / »Odpri«); na Moje naloge so čakajoče naloge na vrhu z odštevanjem.
  - Naloga v planu sledi: v delu ↔ na čakanju.
  - Pavza: ustavi čas aktivne naloge; naloge na čakanju že tako niso delo, njihov timer (npr. hlajenje) teče naprej.
  - Omejitev: opozorilo deluje, ko je aplikacija odprta (tudi v ozadju zavihka); ko je zaprta, bi rabili potisna obvestila.
- [x] 9. Rezultati in izvoz CSV
  - Uporabnik vidi svoje končane izvedbe, admin vse. Filtri: od–do (privzeto zadnjih 30 dni), oseba (admin), recept.
  - Za vsako izvedbo: šarža, čas po fazah, skupaj proti standardu (iz verzije recepta, po kateri je bila narejena), odstopanje %, izplen %, odpis. Čakanje in pavze niso všteti v čas.
  - Povprečja po receptu in osebi ter za vse skupaj.
  - Računalnik: široka tabela; telefon: kartice. Admin: »Izvoz CSV« z istimi filtri.
  - Grafi: kasneje (spec, poglavje 14).

**Vseh 9 korakov gradnje iz SPEC.md je narejenih.**

- [x] Admin → Uporabniki in PIN-i
  - Nov uporabnik (ime, vloga, PIN – vpiši ali »Naključen PIN«), Uredi (ime, vloga), Nov PIN, V arhiv / Obnovi.
  - PIN je unikaten in zakodiran (ni ga mogoče prebrati, le zamenjati). Arhiviran uporabnik se ne more prijaviti (tudi obstoječa prijava neha veljati).
  - Sebe ne moreš dati v arhiv; vedno ostane vsaj en aktiven admin.

## Dopolnilo 2 (večjezičnost, glej konec SPEC.md) – stanje

- [x] Jeziki: slovenščina (sl) in angleščina (en). Hindijščina umaknjena (Jaka, 9. 12. 2026).
- [x] Izbira jezika v glavi (SL / EN) – shrani se osebi (in napravi, tudi za goste). Stran za prijavo ima izbiro jezika.
- [x] Vmesnik: `src/lib/besedila.ts` (sl), `besedila-en.ts`. Kar manjka, je slovensko.
- [x] Prevodi receptov: na receptu »Prevodi« (admin) – ime, kategorija, shranjevanje, pripomočki, KKT, embalaža, koraki in KKT v korakih; slovenski izvirnik ob strani. Preverjanje: prevedeni korak mora imeti iste {spremenljivke}. Shrani se kot nova verzija; urejanje slovenščine prevode ohrani.
- [x] Imena sestavin: Admin → Surovine → polje »Ime (EN)«.
- [x] Prikaz: recepti, izvedba (vsi zasloni), plan/teden/moje naloge v jeziku osebe; številke in količine ostanejo.
- [ ] Samodejni prevod ob shranjevanju (potrebuje prevajalsko storitev s ključem – nastavi programer).
- [ ] Sporočila o napakah s strežnika so še samo v slovenščini; izvozi CSV ostanejo v slovenščini.
- [ ] Opomba: če admin pozneje doda/premakne korake, preveri prevode (vezani so na vrstni red korakov).

## Dopolnilo 2 – stroški, ceniki, promet, tedenski seznam surovin – stanje

Vrstni red: 1 pravice → 2 surovine s cenami + uvoz RVC → 3 strošek izdelka → 4 kupci in ceniki → 5 promet in izdaje → 6 tedenski seznam surovin.

- [x] 1. Pravice po osebi
  - Admin → Uporabniki → gumb »Pravice« (samo za vlogo uporabnik): `vidi_cene` (cene, stroški, marže, promet), `ureja_zalogo`, `potrdi_plan`. Admin ima vse pravice vedno.
  - Privzeto nima uporabnik nobene. Shranjeno v stolpcu `uporabniki.pravice` (migracija `20261210000006_pravice.sql`).
  - V kodi: `imaPravico(u, "vidi_cene")` (`src/lib/pravice.ts`), `zahtevajPravico(...)` (`src/lib/seja.ts`). Naslednji koraki jo uporabijo za skrivanje cen.
- [x] 2. Surovine s cenami – ročni vnos (Jaka, 10. 12. 2026: tabela RVC je neurejena, uvoz pride pozneje)
  - Admin → Surovine: stolpca »Vrsta« in »Cena«; pri Uredi razdelek »Cena«: cena na kg (surovine v g) ali na kos, datum »velja od« (privzeto danes), dobavitelj (neobvezno).
  - Nova cena doda nov zapis, stare ostanejo v zgodovini cen (kdo in kdaj je vnesel). »Popravek« = nov vnos.
  - Vrsta zapisa: surovina / embalaža / nalepka (embalaža in nalepke so v šifrantu s ceno na kos).
  - Cene vidi in ureja samo admin (`vidi_cene` za branje, vnos samo admin). Migracija `20261210000007_cene_surovin.sql`.
  - Enote ni mogoče spremeniti, ko ima surovina ceno.
  - [ ] Uvoz iz obstoječe tabele (CSV/XLSX): pozneje, ko bo struktura urejena. Model je pripravljen (nov vnos cene s datumom in dobaviteljem).
- [x] 3. Strošek izdelka (planirani in dejanski)
  - [x] Admin → Nastavitve stroškov: ena skupna urna postavka (€/h) in režijski pribitek (%). Migracija `20261210000008_strosek.sql`.
  - [x] Material na enoto artikla: pri vsaki embalaži recepta (urejevalnik) seznam surovin iz šifranta + količina (npr. omačnica 50 g: 1 × omačnica + 1 × nalepka). Ročno, brez AI. Shrani se v verzijo recepta. Izbirnik sestavin kaže samo prave surovine.
  - [x] Planirani strošek na pregledu recepta (admin ali pravica »vidi cene«): surovine, embalaža in nalepke, delo (standardni čas izvedbe × urna postavka), režija (% na surovine+embalažo+delo), skupaj, na kg, na enoto embalaže. Za izbrano količino. Čista logika: `src/lib/strosek.ts`.
  - [x] Manjkajoča cena se ne računa kot 0 €: prikaže se opozorilo »strošek je nepopoln« s seznamom surovin brez cene.
  - [x] Dejanski strošek: ob zaključku izvedbe se shrani posnetek planiranega in dejanskega stroška (`izvedbe_stroski`, migracija `20261210000009`) po cenah, ki so veljale na dan zaključka. Dejansko = surovine po naročeni količini, embalaža po dejansko napolnjenih kosih, delo po dejanskem času (brez pavz in čakanja), odpis ovrednoten, režija; na kg po dejanskem izplenu.
  - Odpis se vrednoti po imenu: surovina/embalaža iz šifranta (enaka enota) = količina × cena; izdelek te izvedbe (v g) = količina × strošek izdelka na g. Ostalo je »neovrednoteno« in strošek je »nepopoln«.
  - Rezultati: stolpec Strošek (plan / dejanski, na kg, oznaka »nepopoln« z razlogom v opisu), samo za admina ali pravico »vidi cene«. Izvoz CSV ima dodatne stolpce.
  - Admin: gumb »Preračunaj« pri izvedbi brez posnetka ali z nepopolnim (npr. po vnosu manjkajoče cene z datumom izvedbe). Nov izračun doda nov zapis, stari ostanejo. Odpis, dodan po zaključku, sproži nov posnetek.
  - Pomembno: cena velja od datuma, ki ga vpišeš (privzeto danes). Za starejše izvedbe vpiši ceno z ustreznim datumom.
- [x] 4. Kupci in ceniki (admin: Kupci in ceniki; kupci z arhivom, cena na enoto embalaže z datumom »velja od«, zgodovina vnosov, marža v € in % glede na planirani strošek, »kaj če« cene brez kupca)
- [x] 5. Promet in izdaje
  - Odločitev: plan dela je samo proizvodnja (na zalogo), kupci so šele pri izdaji. »Narejeno« se bere iz zaključenih izvedb (izplen), ročnega vnosa ni. Naše podjetje ne potrebuje izdaje (vse gre v skladišče).
  - [x] Naročila strank in izdaje: zavihek »Izdaja« (pravica »ureja zalogo«), naročilo z rokom, delna izdaja, samodejno zapiranje naročila, storno z negativnim vnosom (nič se ne briše), preklic naročila. Migracija `20261210000011`.
  - [x] Pregledi za admina (Admin → Promet): narejeno in izdano po tednu/mesecu/letu, po izdelku in kupcu, razvrstitev (promet, marža, količina, ime), izvoz CSV za vsak pogled in vse izdaje. Promet = količina × cena na dan izdaje, marža = promet − planirani strošek; izdaje brez cene ali stroška so posebej označene, nikoli tiho 0.
  - [ ] (pozneje) Zaloga gotovih izdelkov = narejeno − izdano, z začetnim stanjem.
- [x] 6. Tedenski seznam surovin (Plan → Teden → »Seznam surovin«; cel teden skupaj; potrebno iz nalog tedna vključno z materialom pri embalaži; zaloga za teden ročno v kg/kosih; naročilo = potrebno − zaloga, navzgor na pakiranje, ki se vpiše pri surovini; »Potrdi plan« (pravica potrdi_plan) shrani posnetek in prstni odtis plana, ob spremembi plana opozorilo »seznam ni več veljaven«; zgodovina potrditev; kopiraj, deli, natisni/PDF; naloge brez količine ali recepta so posebej navedene)

## Dopolnilo 3 (12. 12. 2026) – stanje

- [x] Del A (1/8) – drobni popravki
  - Pavza je en gumb brez razloga: »Pavza« takoj ustavi čas, »Nadaljuj« ga nadaljuje; shrani se začetek in konec. Stari zapisi »malica« in »drugo« ostanejo in se štejejo kot pavza.
  - »Na čakanje« je svoj gumb poleg »Pavza« in »Odpis«. Na telefonu je glavni gumb v svoji vrstici.
  - Ena aktivna naloga tudi ob nadaljevanju: čakajoča se ne nadaljuje, dokler teče druga (tudi če je na pavzi); aplikacija ponudi povezavo na aktivno. Brez povezave tega ne more preveriti in nadaljevanje dovoli.
  - Spodnji gumbi izvedbe ostanejo na zaslonu tudi, ko je zgoraj rdeča pasica.
  - Jezika sta samo sl in en (že prej; brez sprememb). Baza brez sprememb.
- **Navodila za vse dele (A–H):** Google Drive, mapa »Dopolnilo 3 – prompti za Claude Code«, en dokument na del. Pred začetkom dela preberi ustrezni dokument (prek povezave Google Drive).
  - Starejši skupni dokument »2026-12-11_pripravljalnica_app-dopolnilo-3« ima zastarele dele D, E, F in H; velja različica v mapi.
- [x] Del B (2/8) – »2 – Dopolnilo 3 B – KKT«
  - Delovni način: brez KKT »Naprej«; ena KKT = gumb z njenim besedilom (en klik); več KKT = vsaka posebej, šele nato »Naprej«. Dvojni dotik ne potrdi KKT naslednjega koraka.
  - Številčna KKT (samo v korakih): v urejevalniku »Vpis vrednosti« + najmanj/največ/enota. Izven meje rdeče, naprej samo prek »Ni OK«. Vrednost se zapiše v izvedbo.
  - »Ni OK« pri vsaki KKT (tudi pred začetkom): obvezno »kaj je narobe« in »kaj je bilo narejeno«; delo se nato lahko nadaljuje.
  - Admin → Odstopanja: seznam po mesecih, samo za branje. Migracija `20261212000013_kkt_odstopanja.sql`.
- [x] Del C (3/8) – »3 – Dopolnilo 3 C – vloge in urnik« (delovanje: SPEC.md, »Dopolnilo 3, del C«)
  - Admin → Vloge in urnik (vloge, urniki, odsotnosti); delovne vloge pri Uporabnikih; vloga lastnika v urejevalniku recepta.
  - Plan, Teden in Moje naloge kažejo lastnika; opozorilo pri »Potrdi plan«. Migracija `20261212000014_vloge_urnik.sql`.
- [x] Del D (4/8) – »4 – Dopolnilo 3 D – zaloga in serije«
  - [x] 1. del – izdelki: obhod kot naloga v planu (tudi fiksna), štetje po skladiščih, »Pripravi plan dela«, zaloga, serije in opozorilo na rok, naloga »Pripravi izdajo« iz naročila. Pravica »obhod«. Migracija `20261212000015_zaloga.sql` – **na Supabase še ni zagnana**.
  - [x] 2. del – surovine: inventura (tudi izdelki), poraba po receptih in odpisih, prejem naročila, vnaprej izpolnjen »koliko imamo« (delovanje: SPEC.md). Migracija `20261212000016_zaloga_surovin.sql` – **na Supabase še ni zagnana**.
- [x] Del E (5/8) – »5 – Dopolnilo 3 E – ciljna zaloga« (delovanje: SPEC.md, »Dopolnilo 3, del E«)
  - Admin → Ciljna zaloga; manjko in »nujno« tudi pri »Pripravi plan dela«; predlog po izdajah 4 tednov; opozorilo na rok. Migracija `20261212000017_cilji_zaloge.sql` – **na Supabase še ni zagnana**.
- [x] Del F (6/8) – »6 – Dopolnilo 3 F – vrste nalog« (delovanje: SPEC.md, »Dopolnilo 3, del F«)
  - [x] 1. del – nastavitve pri receptu (vrsta naloge, šarža, najzgodnejši dan), predlogi šarž po obhodu, sprememba količine naloge. Migracija `20261212000018_vrste_nalog.sql` – **na Supabase še ni zagnana**.
  - [x] 2. del – Admin → Ciklični plan, prosti dnevi, predlogi po zalogi (dodatni termin, manjša šarža, izpust). Migracija `20261212000019_cikel.sql` – **na Supabase še ni zagnana**.
- [x] Del G (7/8) – »7 – Dopolnilo 3 G – oprema« (delovanje: SPEC.md, »Dopolnilo 3, del G«)
  - Admin → Oprema, stroj pri koraku recepta, zasedenost po dnevih v seznamu surovin. Migracija `20261212000020_oprema.sql` – **na Supabase še ni zagnana**.
- [x] Del G2 – »7b – model koraka in oprema« (delovanje: SPEC.md, »Dopolnilo 3, del G2«)
  - [x] 1. del – oprema (ozko grlo / pribor, kapaciteta), polja koraka, stalni ključ koraka, skaliranje v zasedenosti in urah. Migracija `20261212000022_model_koraka.sql` – **na Supabase še ni zagnana**.
  - [x] 2. del – Recept → »Meritve« (mediana kot predlog ali lastna vrednost, meri se vedno, datum spremembe koraka in čas prej/od takrat); delovni način: en klik »Postavi na čakanje« in »Lahko že začneš«. Baza brez sprememb.
- [x] Del H (8/8) – »8 – Dopolnilo 3 H – osnutek plana«
  - [x] 1. del – Teden → »Osnutek plana« (admin): sestavi iz obhoda in cikla, razporedi po dnevih in osebah, razlog pri nalogi, ure po osebah in strojih, urejanje z izbirniki, »Potrdi plan«. Meja ur v Admin → Nastavitve. Migracija `20261212000021_osnutek.sql` – **na Supabase še ni zagnana**.
  - [x] 2. del – premikanje nalog v osnutku z vlečenjem; delovni dnevi v Admin → Nastavitve (privzeto pon–pet).

- [x] Del U – uvoz iz MERITVE (»7c«; delovanje: SPEC.md, »Dopolnilo 3, del U«). Admin → Uvoz receptov. Migracija `20261212000023_uvoz.sql` – **na Supabase še ni zagnana**.
  - [ ] Jaka: izvozi tabelo MERITVE kot XLSX, pritisni »Preveri«, preglej povzetek in šele nato »Uvozi«. S pravim Googlovim izvozom uvoz še ni preizkušen (samo s preizkusno datoteko).
  - [ ] Po uvozu dopolni v urejevalniku: embalažo (teža, kupec), manjkajoče količine, zasedeno kapaciteto pri korakih s strojem.

- [x] Razdelitev recepta na dva dni (SPEC.md, »Dopolnilo 3, del G2«, »Dva dni«). Brez spremembe v bazi.
- [x] Domači zaslon: dvodnevni recept ima drugi dan oznako »2. dan« namesto »Nujno«. Brez spremembe v bazi.
- [x] (12. 12. 2026) Napaka 2: standardni čas je preračunan na količino (po skaliranju korakov) na zaključku, v Rezultatih, planerju in strošku dela; čakanje izpade iz obeh strani primerjave. Brez spremembe v bazi.
- [x] (12. 12. 2026) Promet: strošek in marža iz dejanskega stroška serij po FIFO (upošteva porabo, ki jo pokaže obhod); »Preračunaj« ohrani urno postavko in režijo serije. Brez spremembe v bazi.
- [x] (12. 12. 2026) Pasica po čakanju in zaslon Meritve izpišeta količine tudi tam, kjer so bile še oznake v oglatih oklepajih (starejša čakanja). Brez spremembe v bazi.
- [x] 12. 12. 2026 – `DESIGN.md`, razlogi ob pravilih v `CLAUDE.md`, zaslon ob napaki in med nalaganjem.
- [x] 12. 12. 2026 – grafična podoba po `DESIGN.md`: enake ploščice v Adminu, barve na enem mestu, urejeni razmiki, prazna stanja (ciljna zaloga, obhod), berljivejša kartica čakanja.
- [x] 12. 12. 2026 – gumbi med delom vsaj 56 px; pravica »vidi cene« odpre Cenike in Promet samo za ogled; polje »vrsta naloge« skrito. Brez spremembe v bazi.
- [x] 13. 12. 2026: Odpisi se izberejo s seznama, česar ni na njem, gre pod »Drugo« (ne šteje v zalogo, admin vidi). Na Supabase zagnane migracije 013–024 (varnostna kopija pred tem je na Jakovem računalniku, v Dokumentih).

- [x] 13. 12. 2026: dizajn po Oddu (barve, pisava, mere za računalnik in telefon, lebdeča spodnja vrstica, okna, uporabniški meni).
- [x] 13. 12. 2026: kartice v planu kažejo, kaj nastane; kljukica »Vpiši količino« odstranjena (tudi pri fiksnih nalogah).
- [x] 13. 12. 2026: nova ikona aplikacije (favicon, iPhone, namestitev) namesto »TP«; vrstica na vrhu telefona opečnata. Brez spremembe v bazi.
- [x] 13. 12. 2026: gumb »Razveljavi« za naloge v delu, končane naloge in odpise (migracija 025, zagnana na Supabase).
- [x] 13. 12. 2026: iskanje po receptih (sprotno, odpusti napake in vrstni red besed). Brez spremembe v bazi.
- [x] 13. 12. 2026 – Izbira jezika prestavljena iz zgornje vrstice v meni pod ikono osebe, brez znaka 文A (tudi na prijavi).
- [x] 14. 12. 2026: zaslona »količina« in »priprava« stisnjena, da na telefonu gresta na eno stran (daljši seznami še drsijo).
- [x] 14. 12. 2026: znak »Še spodaj« na zaslonih »količina« in »priprava«; gumb za začetek ni zaklenjen.
- [x] 14. 12. 2026: Premor (med njim druga naloga), »Je kdo pomagal?« (strošek dela), »Si bil vmes odsoten?«, normativi ločijo izvedbe s pomočnikom. Brez spremembe baze.
- [x] 14. 12. 2026: popravek – rdeča pasica »čakanje končano« ni več obvisela, ko se je čakanje končalo drugje (zdaj sama preverja strežnik). Brez spremembe baze.
- [x] 14. 12. 2026: Poenostavitev, 2. del: plan za zaposlenega (Moje, Prosto, Delajo drugi, Končano; »Začni recept« kot glavni gumb). Brez spremembe baze.
- [x] 14. 12. 2026: Poenostavitev, 3. del: zaslon »Naslednji teden« (preštej, potrdi, pošlji nabavniku); osnutek po štetju nastane sam. Brez spremembe baze.
- [x] 14. 12. 2026: Admin → Fiksne naloge → »Uvozi iz datoteke« (stalna opravila in cikli iz `plan-uvoz.csv`). Brez spremembe baze.
- [x] 14. 12. 2026: na spletu uvoženih 57 stalnih in cikličnih nalog; cikel nastavljen tako, da je teden od 21. 12. 1. teden.
- [x] 14. 12. 2026: Plan dela je ena sama stran po dnevih (prej Danes in Teden). Brez spremembe baze.
- [x] 16. 12. 2026 – Poenostavitev med receptom: manj gumbov v spodnji vrstici, »Na čakanje« samo v koraku, »Prejšnji korak«, brez prejšnjih korakov in praznega seznama odpisov.
- [x] 16. 12. 2026 – Poenostavitev plana in prvega zaslona recepta: količina iz plana brez izbire, brez seznama sestavin, kratka kartica, samo »Začni recept«, en gumb za sestavo plana.
- [x] 16. 12. 2026 – Poenostavitev: vsota »Skupaj« v Odpisih samo za admina; zbrisan neuporabljeni `kmalu.tsx`.
- [x] 16. 12. 2026 – Popravki po pregledu (količina 0 iz plana, vpisano na zaključku preživi vrnitev, čakanje največ 24 ur, dvojni dotik na »Prejšnji korak«) in podvojeni pripomočki (skriti pri prikazu; recepti so nespremenjeni).
- [x] 16. 12. 2026 – »Narejeno« brez aplikacije na nalogi z receptom: v zalogo po planu, strošek po standardnem času, brez meritve. Brez nove migracije.
- [x] 16. 12. 2026 – Pozabljen »Končaj«: opozorilo v »V teku«, zvok med delom, vprašanje ob zaključku (čas šteje ali ne). Brez migracije; zamenja vprašanje o pozabljenem premoru.
- [x] 16. 12. 2026 – »Delaj naslednji korak« med čakanjem (odštevanje v pasu na vrhu) in zanesljivejše, glasnejše piskanje (zvok se pripravi ob dotiku zaslona). Brez migracije.
- [x] 16. 12. 2026 – Plan: ▶ in ✓ v desnem kotu vsake naloge s potrditvijo. Brez migracije.
- [x] 16. 12. 2026 – Plan: potrditev za ▶ in ✓ se odpre kot okno čez zaslon.
- [x] 17. 12. 2026 – Nova naloga: iskanje receptov (brez razlike v šumnikih) in gumb »Dodaj v plan« vedno viden na dnu zaslona.
- [x] 17. 12. 2026 – Enotno iskanje: skupno polje in `isci` pri receptih, novi nalogi, fiksnih nalogah, odpisu in surovinah.
- [x] 17. 12. 2026 – Fiksne naloge: gumb »Dodaj« pri vsakem dnevu, urejanje, prestavljanje med dnevi, ✕ namesto arhiva; gumbi obrazcev vedno vidni (SpodnjaVrstica).
- [x] 18. 12. 2026 – Uvoz prodaje iz Mikrograma in RVC razveljavljen (PR #1 razveljavljen, PR #2 zaprt brez združitve); tabele izbriše migracija 032 (zagon po objavi na `main`).
- [x] 17. 12. 2026 – Koledar zaprtij: koda je na `main`, migracija 027 zagnana (17. 12.).
- [x] 17. 12. 2026 – Sestavine po korakih: koda je na `main`, migracija 028 (`sestavine_korak`) zagnana (17. 12.).
- [x] 18. 12. 2026 – Embalaža po korakih: koda je na `main`, migracija 029 (`embalaza_korak`) zagnana (18. 12.).
- [x] 19. 12. 2026: Popravek: inventura in prejem blaga se na Supabase shranita kot seznam (prej kot besedilo, zato ju aplikacija ni prebrala); enako zapis, kdo je razveljavil izvedbo. Obhod je deloval že prej. Test s pravim gonilnikom v `povezava.test.ts`. Brez nove migracije.
- [x] 20. 12. 2026 – Hitrejši zasloni (recepti se berejo naenkrat), recepti po skupinah, dolgi opisi pripomočkov se ne odrežejo več: na `main`, Jaka potrdil, da deluje. Prevod je objavljen, zagon v živo je še odprt (`NAPREDEK.md`). Brez nove migracije. Kopija receptov in surovin pred prevodom: shema `kopija_20261220` na Supabase.
- [x] 20. 12. 2026 – Urejanje recepta na pregledu (iz »Javi težavo«): urejanje po sklopih, pritisk na korak ali sestavino odpre samo to vrstico, nov recept s podvajanjem; dolgi obrazec odpade. Popravljeno: skupina sestavin se ob shranjevanju ne izgubi več. Na `main`, brez nove migracije.
- [x] Skupine receptov (težava »Ribanje sirov«, 21. 12. 2026): polje Skupina na receptu, meja dni v Nastavitvah, samodejni plan doda recepte skupine na isti dan, čas skupine v osnutku. Migracija 035 zagnana na Supabase (kopija v shemi `kopija_20261221_skupina`, preverjeno: 65 receptov, RLS), objavljeno na `main`, težava označena kot rešena.
- [x] 22. 12. 2026 – Iz »Javi težavo«: recept se ob ponovnem začetku ne podvoji več in ponudi nadaljevanje že začetega; gumb »Odstrani korak« v oknu koraka; okno »Embalaža« ima samo polja za zalogo in plan (kupec in spremenljivka skrita, ostalo pod »Več možnosti«). Brez nove migracije.
- [x] 22. 12. 2026 – Iz »Javi težavo« (Jakov OK): ime embalaže ni več obvezno (brez imena velja vsebina, npr. »120 g«); pavšal za embalažo in nalepko v Nastavitve → Stroški. Brez nove migracije. Trije odprti Falafli z 21. 12. so v živi bazi preklicani (kopija v shemi `kopija_20261222_falafel`).
- [x] 22. 12. 2026 – Povratna zanka: aplikacija sama zapiše zrušitve zaslona v tabelo `napake` (brez prijave nič), `/tezave` jih bere skupaj z javljenimi težavami. Migracija 036 zagnana (21. 12. 2026), na `main` 21. 12. 2026. Poslovni pregled `/pregled` je v `PLAN.md` pod KASNEJE.
- [x] 22. 12. 2026 – Gumb »Javi težavo« (19. 12. 2026): deluje v živi aplikaciji, javljenih je že 34 težav. Migracija 033 zagnana. Podrobnosti v dnevniku odločitev v `CLAUDE.md`.
- [x] 22. 12. 2026 – Ciljna zaloga in pakiranje: načrt P1–P7 (`PLAN.md`) je na `main` (P1, P2, P4–P6 do 21. 12. 2026), težave rešene; migracija 034 zagnana (20. 12. 2026). Ciljne zaloge in pakiranja vpiše Jaka sam v aplikaciji (odprta postavka spodaj).
- [x] 22. 12. 2026 – Pregled projekta, popravek 1/9: Ena podatkovna plast: SQLite je odstranjen, lokalno in v testih teče isti Postgres (PGlite) kot na spletu, nova migracija se lokalno zažene sama. Za uporabnika brez spremembe; razvoj je preprostejši in testi preverjajo isto kot živa baza.
- [x] 22. 12. 2026 – Pregled projekta, popravek 2/9: Varovala: `npm run ponastavi` izbriše samo lokalno testno bazo; testi tečejo na GitHubu ob vsakem push in `/tezave` pred objavo počaka nanje.
- [x] 22. 12. 2026 – Pregled projekta, popravek 3/9: Delo brez signala: obrazci ob izpadu povezave obdržijo vpisano, zavrnjena pošiljka izvedbe je vidna, shramba v napravi se čisti.
- [x] 22. 12. 2026 – Pregled projekta, popravek 4/9: Ponovni uvoz receptov: besedilo, povezave na korake in embalaža iz aplikacije imajo prednost pred tabelo; zgodovina opazi premik na drug korak.
- [x] 22. 12. 2026 – Pregled projekta, popravek 5/9: Zaključek naloge: izvedba in naloga v planu se zapišeta skupaj (transakcija in zaklep vrstice), tudi pri začetku, »Narejeno« in popravku izplena; dvojen pritisk ne ustvari dvojnega zapisa.
- [x] 22. 12. 2026 – Pregled projekta, popravek 6/9: Prijava: po 5 napačnih poskusih zaklep 1 minuto, nato dvakrat dlje do 15 minut; poskus se rezervira pred preverjanjem PIN-a, nov PIN odjavi druge naprave.
- [x] 22. 12. 2026 – Pregled projekta, popravek 7/9: Osnutek plana: po novem štetju se osnutek ne sestavi sam, zaslon opozori in ponudi »Sestavi znova«; potrditev osnutka je ena transakcija; ko osnutka še ni, piše »Zadnje štetje«.
- [x] 22. 12. 2026 – Pregled projekta, popravek 8/9: Plan dela: osveževanje samo ob spremembi (kratek podpis stanja vsakih 10 s) in cela stran vsakih 5 minut; plan bere manj podatkov, zato je hitrejši.
- [x] 22. 12. 2026 – Pregled projekta, popravek 9/9: Varnostna kopija žive baze: `npm run kopija` (dnevno ob 14.30 na Jakovem računalniku) in `npm run preveri-kopijo`; navodila v `PREDAJA.md`.
- [x] 22. 12. 2026 – UI/UX po uporabi, 1/3: izplen se vpiše, ne prepiše plana. Zaključek in ✓ »Narejeno« (nova stran `/plan/[id]/narejeno`) začneta s praznim izplenom, plan je siv namig; strežnik brez izplena zavrne (vsaka embalaža s planom nad 0 mora biti vpisana, vpisan 0 velja). V polje se lahko vpiše račun (`17*5`, `×`, `+`, `-`; `src/lib/izplen.ts`). Izplen 0 % v živi bazi: 2 testni izvedbi in 1 Brownie, vzrok je bilo prazno polje, ki je postalo 0. Brez spremembe baze.
- [x] 22. 12. 2026 – UI/UX po uporabi, 2/3: začetek dela z enim pritiskom. »Začni izvedbo« na receptu in ▶ → »Da« v planu naravnost ustvarita izvedbo in odpreta pripravo; zaslon »Začetek priprave« ostane samo za nalogo brez količine. Na pripravi je »Naprej« namesto »Začni delo« (isti dogodek, čas priprave se meri kot prej). Brez spremembe baze.
- [x] 22. 12. 2026 – UI/UX po uporabi, 3/3: pozabljen odprt recept. Ob vrnitvi po dolgem času brez pritiska (več kot standard koraka in vsaj 30 min) vprašanje »Si ves čas delal(a) na tem?«; »Ne« zapiše premor od zadnjega pritiska (dogodek `pavza` z `zaNazaj`, čas določi strežnik iz zadnjega dogodka). Brez spremembe baze.
- [x] 22. 12. 2026 – Vzorci iz znanih aplikacij: trak »V teku« nad spodnjo vrstico na vsakem zaslonu (telefon, tablica; odprti recepti, čakanje z odštevanjem, rdeče po izteku) in kratek tresljaj ob glavnem gumbu med delom in potrditvi v planu (`odziv`). Objavljeno na `main`. Brez spremembe baze.
- [x] 22. 12. 2026 – »Razveljavi« po ✓: prosta naloga se konča takoj, trak »… · Končano · Razveljavi« 8 s (`TrakRazveljavi`); razveljavi sme, kdor je končal, 60 s (čas strežnika), admin vedno (`vrniKoncano`). ▶, izdaja in ✓ za recept ostanejo kot prej. Objavljeno na `main` 23. 12. 2026. Brez spremembe baze.
- [x] 23. 12. 2026 – Čiščenje kot pavšal na nalogo (javljena težava): nastavitev »Čiščenje (minut na nalogo z receptom)« v Admin → Nastavitve → Plan dela, privzeto 5 min (ključ `ciscenje_min` v obstoječi tabeli `nastavitve`, brez migracije). Nadomesti pospravljanje iz recepta v planu dela, planiranem in dejanskem strošku dela; pri skupini receptov enkrat. Primerjava s standardom (zaključek, Rezultati) samo priprava + delo. Podrobno v `SPEC.md`.
- [x] 23. 12. 2026 – Pregled dizajna (poravnava): ploščice v Adminu bele z obrobo, naslovi v isti liniji; plan – glave dni enako visoke (»Danes« kot značka, danes obroba brez zamika), v 7 stolpcih ▶ ✓ v svoji vrstici in »+« brez napisa, puščici tedna ob naslovu na sredini; enotne velikosti naslovov strani (h1) in razdelkov (h2); gumbi na telefonu v enakomerni mreži (recept, uporabniki); naslov in glavni gumb v isti vrstici (Surovine, Uporabniki); iskalno polje se ne stisne; izbira količine – števci v isti liniji; menjava meseca pri Odpisih brez lomljenja; oblikovan gumb za izbiro datoteke; obrazec Shrani na računalniku brez belega traku. Pravila dopolnjena v `DESIGN.md`. Brez spremembe baze.
- [x] 23. 12. 2026 – Pregled dizajna, 2. krog (vsi zasloni, telefon/tablica/računalnik, sl/en): naslovi levo tudi na Naslednji teden, Osnutek plana in Seznamu surovin (menjava tedna pod naslovom); naloge v osnutku in izvirnik pri prevodih brez napačne ikone »i«; tabela tedna v osnutku z nepremičnim prvim stolpcem; vrstice v tabeli surovin poravnane na sredino; manjši naslovi dni pri fiksnih in cikličnih nalogah, fiksne po dnevih v karticah; enotne obrobe polj pri štetju; onemogočen glavni gumb med delom zbledi (kot drugje); na računalniku inventura, obhod in meritve v 2 stolpcih, obrazci (nova naloga, izplen, nov recept) omejene širine, brez belega bloka ob odpisih, nastavitve cikla ožje. Brez spremembe baze.
- [x] 23. 12. 2026 – Napisa »Naloga« in »Opomba« nad polji pri Novi nalogi in pri fiksnih nalogah (prej samo besedilo v polju); v polju ostane primer. Brez spremembe baze.
- [x] 23. 12. 2026 – Pregled na tablici: Surovine na tablici v karticah (2 stolpca) namesto stisnjene tabele, tabela samo na računalniku; gumb Shrani na dnu obrazca tudi na tablici brez belega traku; gumbi Shrani/Dodaj na dnu obrazca so nad trakom »V teku« (prej jih je trak delno prekril, ko je bil odprt recept; telefon in tablica). Brez spremembe baze.
- [x] 23. 12. 2026 – Recepti čez več dni: kljukica »Po tem koraku se nadaljuje naslednji dan« na vsakem koraku (poljubno dni), v planu vidni vsi dnevi, gumb »Za danes končano«, naslednji dan nadaljuje kdorkoli (▶ v planu). Objavljeno na `main`. Brez spremembe baze.
- [x] 23. 12. 2026 – Plan dela na računalniku: gumba ▶ in ✓ zaposlenemu ne prekrivata več besedila naloge (sta v svoji vrstici pod njim). Objavljeno na `main`. Brez spremembe baze.
- [x] 23. 12. 2026 – Težave iz prve uporabe (`/tezave`): količine 0 pri delu po embalaži (shranjena verzija recepta brez embalaže), »Prekliči izvedbo« na vrhu priprave, manjši »Prejšnji korak« ob »Naprej«, brez »Dodeli …« v planu, brez nalepk, »Teža enega kosa (g)«, okno za obvestila ob odprtju, smetnjak na kartici ciljne zaloge. Brez spremembe baze.
- [x] 24. 12. 2026 – Iz težav: zaprtje prestavi naloge na dan pred njim; recept v plan brez štetja z »Naslednji teden«; velike mere samo po »Začni«.
- [x] 24. 12. 2026 – Iz težav: pri embalaži z vrečko se vpiše število vrečk v škatli.
- [x] 23. 12. 2026 – Prenova videza V1–V8 v živo (preverjeno 25. 12.: na `main`, testi in objava na Vercelu uspešni). Brez spremembe baze.
- [x] 25. 12. 2026 – Iz težav: »Shrani« na Ciljni zalogi vedno v svoji vrstici; skriti vloga lastnika ter najmanjši in največji batch; recept se shrani tudi brez količine sestavine (vidno kot nepopolno, tudi na seznamu surovin, v nabavi in med delom); gumb »Aktiven/Neaktiven« ob naslovu recepta. Brez spremembe baze.
- [x] 25. 12. 2026 – Embalaža: polje teže se imenuje »Teža enega kosa«, kadar so vpisani kosi v vrečki, sicer »Gramov v vrečki ali posodi«. Brez spremembe baze.
- [x] 28. 12. 2026 – Iz težav: iskanje po receptih na Ciljni zalogi; ciljno zalogo admin vidi in shrani tudi v pregledu recepta. Brez spremembe baze.
- [x] 28. 12. 2026 – Iz težav: v navodilu koraka so imena sestavin (ne beseda »sestavine«); ob vstavljanju embalaže v korak se doda ime; pri urejanju koraka in pri kapaciteti opreme je kratko pojasnilo. Brez spremembe baze.
- [x] 28. 12. 2026: težava iz kuhinje – ciljna zaloga (tudi na receptu) in embalaža na pregledu recepta sta samo v kosih; pakiranje ostane pri štetju in vpisu izplena.
- [x] 28. 12. 2026: privzeta količina na receptu – admin jo nastavi, sicer velja zadnja narejena (brez migracije, v nastavitvah).
- [x] 1. 1. 2027: delo po receptu brez korakov – delovni zaslon je stran recepta (sestavine, embalaža, postopek kot eno besedilo), Premor/Odpis/Končaj, en čas dela, premor med delom da ▶ Nadaljuj (lahko jo nadaljuje kdo drug). Brez spremembe baze; stari zapisi se izračunajo enako kot prej.
