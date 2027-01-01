# Napredek – Taprav Pripravljalnica

Tu je samo stanje in odprto delo. Končano je v `NAPREDEK-arhiv.md`.

## Stanje

- 31. 12. 2026: kopija aplikacije pri Jaku (veja `poenostavitev-meni`): Vercel projekt `pripravljalnica-kopija` (https://pripravljalnica-kopija.vercel.app), nova baza Supabase `pripravljalnica-kopija` (ref `qepvesqtgfixpyiqkhfd`, Frankfurt). Podatki iz kopije 22. 12. 2026 19:57 (41 tabel, 2673 vrstic). Gesla in povezava so v `lokalni-podatki/kopija-pri-jaku.env` (ni v gitu).

- 1. 1. 2027: poenostavitev obstoječe aplikacije po načrtu Pripravljalnica: koraki 1 (skrij odvečno, poenostavi meni), 2 (tedenski plan brez prevzema), 3 (prikaz recepta po novem načrtu) in 4 (naročanje surovin s kljukico »Imamo« in seznamom za naročilo) so na `main`.

- Narejeno: vseh 9 korakov gradnje iz `SPEC.md`, Dopolnilo 1, večjezičnost (sl/en), stroški–ceniki–promet–seznam surovin, Dopolnilo 3 (deli A–H, G2, U), razdelitev recepta na dva dni.
- Stanje 22. 12. 2026: aplikacija je v živo (Vercel + Supabase, od 13. 12. 2026) in je v fazi priprave na start v kuhinji (`PLAN.md`). Pregled celega projekta (22. 12. 2026) je popravljen (devet popravkov, glej arhiv): ena podatkovna plast, varnejša prijava, osveževanje plana, varnostna kopija, testi na GitHubu.
- Navodila za Dopolnilo 3: Google Drive, mapa »Dopolnilo 3 – prompti za Claude Code«, en dokument na del. Starejši skupni dokument »2026-12-11_pripravljalnica_app-dopolnilo-3« ima zastarele dele D, E, F in H.
- Popravek (12. 12. 2026): ogled plana brez prijave ne zapiše ničesar več v bazo. Fiksne naloge se ustvarijo ob prijavi (ta in naslednji teden) in ko prijavljeni odpre plan, največ 8 tednov naprej. Brez nove migracije.
- Popravki (12. 12. 2026): gumbi med delom vsaj 56 px; »vidi cene« odpre Cenike in Promet za ogled (gumba na zaslonu Rezultati); »vrsta naloge« je skrita. Brez nove migracije.
- Popravek (18. 12. 2026): osnutek plana ne išče več delov receptov `id#1`/`id#2` v bazi (na Postgresu je to zrušilo stran, če je v tednu recept z dvodnevno pripravo). Reset žive baze na svežo: glej dnevnik odločitev v `CLAUDE.md`. Nesmiselne količine v planu (npr. 40.760 vrečk Polpetov): vzrok je teža embalaže 1 g v predlogu embalaže (20. 12. 2026), popravek je korak 1 v `PLAN.md`.
- Popravek (20. 12. 2026, objavljen): dvodnevni recepti (npr. slanina, orehove rolce) so v osnutku plana šteli 0 minut; zdaj štejejo v ure ljudi. Brez nove migracije.
- Popravek (20. 12. 2026): Admin → Nastavitve so v 4 zložljivih sklopih (odprt največ eden). Brez nove migracije.
- Popravek (12. 12. 2026): strošek in marža v Prometu sta iz stroška serij po FIFO. Brez nove migracije.

## Odprto

- [ ] **Delo po receptu brez korakov** (1. 1. 2027): koraki 1–4 so narejeni; čaka le še ogled v brskalniku in preizkus na telefonu (5. korak).
- [ ] Težave z 28. 12., še odprte: odvečna sestavina v koraku (odgovorjeno), samo številka pri embalaži v že napisanih besedilih, privzeta količina na receptu (odločitev).
- [ ] **Sestavine po korakih v pravih receptih** (kopija 22. 12. 2026): od 337 korakov ima samo 1 količine sestavin z oznakami, 11 od 424 sestavin je vezanih na korak (2 recepta). Dokler niso povezane, je seznam z velikimi grami med delom skoraj povsod prazen; grami so pri pripravi in pod gumbom »Sestavine«. 35 korakov ima grame vpisane na roko (ne preračunajo se s količino).
- [ ] Jaka: pri falaflu (in drugih večdnevnih receptih) označi korake, po katerih se nadaljuje naslednji dan (svinčnik pri koraku).
- [ ] **Brownie** (težava 25. 12.): 9 kosov v vrečki; vpis embalaže v recept čaka Jakov OK in delujočo varnostno kopijo.
- [ ] **Podatki v živi bazi** (branje 22. 12. 2026): 61 aktivnih receptov: 40 brez časa dela, vsi brez vloge, 22 brez roka uporabe, 13 s težo embalaže 1 g, 9 s sestavino 0 g, 0 prevodov; 5 ciljnih zalog, 0 štetij, 0 surovin s ceno ali pakiranjem. Brez teh podatkov samodejni plan in nabavni seznam ne dasta pravih rezultatov; vpisuje Jaka (spodaj).
- [ ] **Odpis ob izgubljenem odgovoru strežnika:** če odgovor ne pride nazaj in oseba odpis pritisne znova, se lahko podvoji (pri izvedbi in nalogi je to že preprečeno). Odpis je treba popraviti ročno (»Razveljavi«, admin).
- [ ] **Pot štetje → plan → nabava v živo še ni preizkušena** (v bazi ni nobenega štetja). Prvi teden: Jaka prešteje, pregleda osnutek, pošlje mail nabavi.

- [ ] Jaka: v pregledu recepta (svinčnik pri glavi) vpiši skupine receptov, npr. Ribež (parmezan, kozji sir, tolminec), Omake GN, Omačnice. Meja dni je v Admin → Nastavitve → Plan dela.
- [ ] **Start v kuhinji (MVP):** načrt in vrstni red v `PLAN.md` (potrjen 20. 12. 2026). Skrivanje in mail nabavi sta objavljena na `main` (20. 12. 2026); čaka vpis naslova nabave in prvi preizkus s pravim mailom. Čaka Jakove podatke: `lokalni-podatki/teze-embalaze.xlsx` in `lokalni-podatki/plan-podatki.xlsx`.
- [ ] **Prevod receptov v angleščino:** koda je na `main` (20. 12. 2026), v pravi bazi pa še ni nobenega prevoda. Jaka v Chromu na računalniku pritisne »Prevedi v angleščino« (Recepti), nato preveri stanje v bazi in nekaj receptov.
- [ ] Jaka: obstoječim receptom razporedi sestavine po korakih (okno »Sestavine«, izbira »Korak«); dokler tega ne narediš, se vse pokaže pri pripravi kot doslej.
- [ ] Jaka: obstoječim receptom razporedi embalažo po korakih (okno »Embalaža«, izbira »Korak«); do takrat delujejo kot prej.
- [ ] Jaka: preveri, ali se ob zaprtju zaloga poveča toliko, kot pričakuješ (Admin → Ciljna zaloga mora imeti porabo ali dovolj izdaj).
- [ ] Jaka: vpiši ciljne zaloge (Admin → Ciljna zaloga) – brez njih plan ne predlaga ničesar po zalogi.
- [ ] Jaka: preveri količine stalnih in cikličnih nalog – brez podatka je vpisan 1 batch, pri nekaterih receptih je to 40–76 kg (npr. tiramisu, cheesecake, polpet).
- [ ] Jaka: stalne naloge brez recepta (ne gredo na nabavni seznam) – poveži z receptom ali ga dodaj: priprava za KT, bidoni marmelada in BBQ, karamelizirana čebula, omačnice BBQ in spicy mayo, testo in peka piškotov, pakiranje sladic.
- [ ] Plan: ločiti, kaj je treba v ponedeljek še enkrat preveriti (zdaj ni posebnega koraka).
- [ ] »Razveljavi« za izvedbe, začete neposredno iz recepta (brez naloge v planu) – zdaj ga ni.
- [ ] Dizajn: zvonec s številko ter iskanje in filtri – izpuščeno, dokler ni določeno, kaj štejejo in kje so (13. 12.).
- [ ] Dizajn: pritrjen prvi stolpec v širokih tabelah na telefonu, zložljivi seznami in ikone za urejanje v tabelah.

- [ ] Jaka: preveri korake, nastavljene na »fiksno« (stari koraki so to dobili samodejno) – v urejevalniku »Čas glede na količino«.
- [ ] Jaka: v Prometu preveri enote »brez stroška«; pri teh serijah v Rezultatih pritisni »Preračunaj« (po potrebi prej vpiši ceno s takratnim datumom). Serije, shranjene pred 12. 12. 2026, ob »Preračunaj« dobijo današnjo urno postavko in režijo.
- [ ] Jaka: odloči, kako šteti fazo brez korakov (npr. priprava): zdaj čas recepta × količina z oznako »ocena«.
- [ ] Jaka: preveri uvožene recepte (65, na spletu od 13. 12. 2026): alergene z opozorilom »preveri«, manjkajoče količine. Podvojene surovine so združene; če uvoziš neposredno iz tabele MERITVE (stara imena), se vrnejo – uporabi datoteko za uvoz. V 36 receptih iz Knjige receptur: 1 ml = 1 g, brez časov in strojev. Datoteka `lokalni-podatki/uvoz-vsi-recepti.xlsx` (ni v gitu).
- [ ] Jaka: dopolni v urejevalniku: embalažo (teža, kupec), manjkajoče količine, zasedeno kapaciteto pri korakih s strojem.
- [ ] Uvoz cen surovin iz tabele RVC (CSV/XLSX): pozneje, ko bo tabela urejena.
- [ ] Sporočila o napakah s strežnika in izvozi CSV so samo v slovenščini.

## Na kaj paziti

- `npm run build` na računalniku občasno pade z »could not create file« ali »Aborted()«: več procesov gradnje hkrati odpre isto lokalno testno bazo (PGlite). Ponovi gradnjo; na Vercelu tega ni (Supabase).
- **Varnostna kopija** (25. 12. 2026): skripta uporablja ključ samo za ta projekt (`npm run kljuc-kopije`, vpiše ga Jaka). Dokler ga ni, `npm run kopija` in `/tezave` po CLI ne delujeta; zadnja uspešna kopija 22. 12. ob 19.57 (28. 12.: ključ še ni shranjen). Pred tem nobene spremembe baze.

- Potisna obvestila: strežnik je nastavljen (Matej, 22. 12.; preverjeno: ključi v Vercelu, javni ključ vgrajen v aplikacijo, urnik v Supabase kliče aplikacijo vsako minuto, odgovor OK). Na nobenem telefonu obvestila še niso vklopljena. Odprto: Jaka vklopi na telefonih (ikona osebe → »Vklopi obvestila na tej napravi«) in preizkusi (`PREDAJA.md`, razdelek 8, točki 6–7).
- 13. 12. 2026: spletni plan je obvisel na »Nalagam …«. Izklopljeno cevljenje poizvedb (`postgres/povezava.ts`), vzrok še ni potrjen. Če se ponovi: dnevniki na Vercelu in Supabase.
- Predaja programerju: `PREDAJA.md`.

## Uporabni ukazi

- `npm run dev` – zaženi aplikacijo za razvoj
- `npm test` – zaženi teste
- `npm run ponastavi` – izbriše samo lokalno testno bazo `lokalni-podatki/baza` (ob naslednjem zagonu se testni podatki vnesejo znova); žive baze se ne dotakne
- `npm run kopija` – posnetek žive baze na računalnik (samo branje); `npm run preveri-kopijo` preveri, da se iz njega da obnoviti (`PREDAJA.md`)
