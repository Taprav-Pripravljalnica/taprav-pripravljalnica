# Napredek – Taprav Pripravljalnica

Tu je samo stanje in odprto delo. Končano je v `NAPREDEK-arhiv.md`.

## Stanje

- Narejeno: vseh 9 korakov gradnje iz `SPEC.md`, Dopolnilo 1, večjezičnost (sl/en), stroški–ceniki–promet–seznam surovin, Dopolnilo 3 (deli A–H, G2, U), razdelitev recepta na dva dni.
- Navodila za Dopolnilo 3: Google Drive, mapa »Dopolnilo 3 – prompti za Claude Code«, en dokument na del. Starejši skupni dokument »2026-12-11_pripravljalnica_app-dopolnilo-3« ima zastarele dele D, E, F in H.
- Popravek (12. 12. 2026): ogled plana brez prijave ne zapiše ničesar več v bazo. Fiksne naloge se ustvarijo ob prijavi (ta in naslednji teden) in ko prijavljeni odpre plan, največ 8 tednov naprej. Brez nove migracije.
- Popravki (12. 12. 2026): gumbi med delom vsaj 56 px; »vidi cene« odpre Cenike in Promet za ogled (gumba na zaslonu Rezultati); »vrsta naloge« je skrita. Brez nove migracije.
- Popravek (12. 12. 2026): strošek in marža v Prometu sta iz stroška serij po FIFO. Brez nove migracije.

## Odprto

- [ ] Prodaja iz Mikrograma (17. 12. 2026): 1. korak (uvoz prodaje, PR #1) in 2. korak (uvoz RVC, migracija 029 zagnana na Supabase 17. 12. 2026, samo nova tabela) sta v veji `uvoz-prodaje-mesecna-poraba`; na `main` še ne. 3. korak (sezonski faktorji v osnutku plana in predlogih po obhodu) je narejen v isti veji; trend proti lani šele od dec 2027. 4. korak: Admin → Poraba iz prodaje (samo prikaz porab izdelkov in surovin, največja zaloga = cilj); dopolnjevanje praznih količin v receptih iz RVC ni narejeno. Jaka: potrdi normativ jedi (Uvoz RVC) in povezave (Prodaja), sicer je pokritje majhno. Jaka: potrdi, ali je `KT Šarf` prodaja v lokalu; stranke `MP` in `CT` primerjaj s kupci v Cenikih.

- [ ] Sestavine po korakih (17. 12. 2026): koda je narejena v veji `worktree-sestavine-po-korakih` (ni na `main`). Migracija 028 je zagnana na Supabase (17. 12. 2026; samo nov prazen stolpec, preverjeno). Jaka: obstoječim receptom razporedi sestavine po korakih (urejevalnik, izbira »Korak« pri sestavini); dokler tega ne narediš, se vse pokaže pri pripravi kot doslej.
- [ ] Embalaža po korakih (17. 12. 2026): koda je narejena v veji `embalaza-po-korakih` (ni na `main`). Migracija 029 (samo nov prazen stolpec `embalaza.korak_kljuc`) je zagnana na Supabase (18. 12. 2026, preverjeno). Čaka še objava na `main` po Jakovem OK. Jaka: obstoječi recepti delujejo kot prej, dokler embalaže ne razporediš po korakih.
- [ ] Koledar zaprtij (17. 12. 2026): koda je narejena v veji `koledar-zaprtij` (ni na `main`). Migracija 027 je zagnana na Supabase (17. 12. 2026; Free plan nima varnostnih kopij, migracija pa samo ustvari novo tabelo). Čaka še objava na `main` po Jakovem OK. Jaka: preveri, ali se ob zaprtju zaloga poveča toliko, kot pričakuješ (Admin → Ciljna zaloga mora imeti porabo ali dovolj izdaj).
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
- [ ] Samodejni prevod receptov ob shranjevanju (programer nastavi ključ prevajalske storitve).
- [ ] Sporočila o napakah s strežnika in izvozi CSV so samo v slovenščini.

## Na kaj paziti

- Če admin doda ali premakne korake recepta, preveri prevode (vezani so na vrstni red korakov).
- Potisna obvestila: koda je objavljena, migracija 026 je zagnana (16. 12.). Manjkajo ključi v Vercelu, urnik v Supabase in Redeploy (`PREDAJA.md`, razdelek 8); Vercel projekt je v programerjevem računu (Jakov nima dostopa); Matej je 16. 12. dobil mail s prošnjo, čaka se odgovor. Potem preizkus na pravem telefonu.
- 13. 12. 2026: spletni plan je obvisel na »Nalagam …«. Izklopljeno cevljenje poizvedb (`postgres/povezava.ts`), vzrok še ni potrjen. Če se ponovi: dnevniki na Vercelu in Supabase.
- Predaja programerju: `PREDAJA.md`.

## Uporabni ukazi

- `npm run dev` – zaženi aplikacijo za razvoj
- `npm test` – zaženi teste
- `npm run ponastavi` – izbriši lokalne testne podatke (ob naslednjem zagonu se vnesejo znova)

- [ ] Migracija 030 (`rvc_preslikava`) je pripravljena, a zagnana na Supabase 17. 12. 2026 (6 stolpcev preverjeno).
