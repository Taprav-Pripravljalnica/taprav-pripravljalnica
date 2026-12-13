# Napredek – Taprav Pripravljalnica

Tu je samo stanje in odprto delo. Končano je v `NAPREDEK-arhiv.md`.

## Stanje

- Narejeno: vseh 9 korakov gradnje iz `SPEC.md`, Dopolnilo 1, večjezičnost (sl/en), stroški–ceniki–promet–seznam surovin, Dopolnilo 3 (deli A–H, G2, U), razdelitev recepta na dva dni.
- Navodila za Dopolnilo 3: Google Drive, mapa »Dopolnilo 3 – prompti za Claude Code«, en dokument na del. Starejši skupni dokument »2026-12-11_pripravljalnica_app-dopolnilo-3« ima zastarele dele D, E, F in H.
- Popravek (12. 12. 2026): ogled plana brez prijave ne zapiše ničesar več v bazo. Fiksne naloge se ustvarijo ob prijavi (ta in naslednji teden) in ko prijavljeni odpre plan, največ 8 tednov naprej. Brez nove migracije.
- Popravki (12. 12. 2026): gumbi med delom vsaj 56 px; »vidi cene« odpre Cenike in Promet za ogled (gumba na zaslonu Rezultati); »vrsta naloge« je skrita. Brez nove migracije.
- Popravek (12. 12. 2026): strošek in marža v Prometu sta iz stroška serij po FIFO. Brez nove migracije.

## Odprto

- [ ] Dizajn, Prompt 2: lebdeča spodnja vrstica na telefonu in tablici (poglavje 6 navodil z dne 13. 12.; največ 5 zavihkov, ostalo pod »Več«).
- [ ] Dizajn, česar še ni: zvonec s številko, uporabniški meni, iskanja in filtri (to so nove funkcije), okna z X in gumboma spodaj desno, podčrtani zavihki.

- [ ] Jaka: preveri korake, nastavljene na »fiksno« (stari koraki so to dobili samodejno) – v urejevalniku »Čas glede na količino«.
- [ ] Jaka: v Prometu preveri enote »brez stroška«; pri teh serijah v Rezultatih pritisni »Preračunaj« (po potrebi prej vpiši ceno s takratnim datumom). Serije, shranjene pred 12. 12. 2026, ob »Preračunaj« dobijo današnjo urno postavko in režijo.
- [ ] Jaka: odloči, kako šteti fazo brez korakov (npr. priprava): zdaj čas recepta × količina z oznako »ocena«.
- [ ] Jaka: uvoz receptov – tabelo MERITVE izvozi kot XLSX, Admin → Uvoz receptov → »Preveri«, preglej povzetek, nato »Uvozi«. S pravim Googlovim izvozom še ni preizkušeno.
- [ ] Po uvozu dopolni v urejevalniku: embalažo (teža, kupec), manjkajoče količine, zasedeno kapaciteto pri korakih s strojem.
- [ ] Uvoz cen surovin iz tabele RVC (CSV/XLSX): pozneje, ko bo tabela urejena.
- [ ] Samodejni prevod receptov ob shranjevanju (programer nastavi ključ prevajalske storitve).
- [ ] Sporočila o napakah s strežnika in izvozi CSV so samo v slovenščini.
- [ ] Planer: več različnih nalog hkrati v istem stroju (skupna polnitev pečice) – zdaj se časi seštejejo.

## Na kaj paziti

- Če admin doda ali premakne korake recepta, preveri prevode (vezani so na vrstni red korakov).
- Zvočno opozorilo po čakanju deluje, samo ko je aplikacija odprta.
- 13. 12. 2026: spletni plan je obvisel na »Nalagam …«. Izklopljeno cevljenje poizvedb (`postgres/povezava.ts`), vzrok še ni potrjen. Če se ponovi: dnevniki na Vercelu in Supabase.
- Predaja programerju: `PREDAJA.md`.

## Uporabni ukazi

- `npm run dev` – zaženi aplikacijo za razvoj
- `npm test` – zaženi teste
- `npm run ponastavi` – izbriši lokalne testne podatke (ob naslednjem zagonu se vnesejo znova)
