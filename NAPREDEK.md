# Napredek – Taprav Pripravljalnica

Tu je samo stanje in odprto delo. Končano je v `NAPREDEK-arhiv.md`.

## Stanje

- Narejeno: vseh 9 korakov gradnje iz `SPEC.md`, Dopolnilo 1, večjezičnost (sl/en), stroški–ceniki–promet–seznam surovin, Dopolnilo 3 (deli A–H, G2, U), razdelitev recepta na dva dni.
- Navodila za Dopolnilo 3: Google Drive, mapa »Dopolnilo 3 – prompti za Claude Code«, en dokument na del. Starejši skupni dokument »2026-12-11_pripravljalnica_app-dopolnilo-3« ima zastarele dele D, E, F in H.
- Popravek (12. 12. 2026): ogled plana brez prijave ne zapiše ničesar več v bazo. Fiksne naloge se ustvarijo ob prijavi (ta in naslednji teden) in ko prijavljeni odpre plan, največ 8 tednov naprej. Brez nove migracije.
- Popravki (12. 12. 2026): gumbi med delom vsaj 56 px; »vidi cene« odpre Cenike in Promet za ogled (gumba na zaslonu Rezultati); »vrsta naloge« je skrita. Brez nove migracije.
- Popravek (12. 12. 2026): strošek in marža v Prometu sta iz stroška serij po FIFO. Brez nove migracije.

## Odprto

- [ ] Poenostavitev, skupina 1, točka 1: »Količina« in »Priprava« v en zaslon – Jaka odloči, ker se potem čas priprave ne meri več.
- [ ] Poenostavitev plana (skupina 2): pri receptu samo »Začni recept«, kartica ne ponavlja statusa in imena, samo gumb »Naslednji teden«, brez »Nadaljuj« v vrstici.
- [ ] Poenostavitev (skupina 3): vsota »Skupaj« v Odpisih samo za admina, zbrisati neuporabljeni `kmalu.tsx`.
- [ ] Opomnik za pozabljen »Končaj« (izvedba, ki ostane odprta).
- [ ] Jaka: vpiši ciljne zaloge (Admin → Ciljna zaloga) – brez njih plan ne predlaga ničesar po zalogi.
- [ ] Jaka: preveri količine stalnih in cikličnih nalog – brez podatka je vpisan 1 batch, pri nekaterih receptih je to 40–76 kg (npr. tiramisu, cheesecake, polpet).
- [ ] Jaka: stalne naloge brez recepta (ne gredo na nabavni seznam) – poveži z receptom ali ga dodaj: priprava za KT, bidoni marmelada in BBQ, karamelizirana čebula, omačnice BBQ in spicy mayo, testo in peka piškotov, pakiranje sladic.
- [ ] Plan: ločiti, kaj je treba v ponedeljek še enkrat preveriti (zdaj ni posebnega koraka).
- [ ] Poenostavitev: počistiti podvojene pripomočke in preverjanja v receptih iz uvoza (podatki, ne zasloni).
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
- Zvočno opozorilo po čakanju deluje, samo ko je aplikacija odprta.
- 13. 12. 2026: spletni plan je obvisel na »Nalagam …«. Izklopljeno cevljenje poizvedb (`postgres/povezava.ts`), vzrok še ni potrjen. Če se ponovi: dnevniki na Vercelu in Supabase.
- Predaja programerju: `PREDAJA.md`.

## Uporabni ukazi

- `npm run dev` – zaženi aplikacijo za razvoj
- `npm test` – zaženi teste
- `npm run ponastavi` – izbriši lokalne testne podatke (ob naslednjem zagonu se vnesejo znova)
