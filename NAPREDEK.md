# Napredek – Taprav Pripravljalnica

Tu je samo stanje in odprto delo. Končano je v `NAPREDEK-arhiv.md`.

## Stanje

- Narejeno: vseh 9 korakov gradnje iz `SPEC.md`, Dopolnilo 1, večjezičnost (sl/en), stroški–ceniki–promet–seznam surovin, Dopolnilo 3 (deli A–H, G2, U), razdelitev recepta na dva dni.
- Navodila za Dopolnilo 3: Google Drive, mapa »Dopolnilo 3 – prompti za Claude Code«, en dokument na del. Starejši skupni dokument »2026-12-11_pripravljalnica_app-dopolnilo-3« ima zastarele dele D, E, F in H.
- Popravek (12. 12. 2026): ogled plana brez prijave ne zapiše ničesar več v bazo. Fiksne naloge se ustvarijo ob prijavi (ta in naslednji teden) in ko prijavljeni odpre plan, največ 8 tednov naprej. Brez nove migracije.
- Popravki (12. 12. 2026): gumbi med delom vsaj 56 px; »vidi cene« odpre Cenike in Promet za ogled (gumba na zaslonu Rezultati); »vrsta naloge« je skrita. Brez nove migracije.
- Popravek (18. 12. 2026): osnutek plana ne išče več delov receptov `id#1`/`id#2` v bazi (na Postgresu je to zrušilo stran, če je v tednu recept z dvodnevno pripravo). Reset žive baze na svežo: glej dnevnik odločitev v `CLAUDE.md`. Nesmiselne količine v planu (npr. 40.760 vrečk Polpetov): vzrok je teža embalaže 1 g v predlogu embalaže (20. 12. 2026), popravek je korak 1 v `PLAN.md`.
- Popravek (20. 12. 2026, objavljen): dvodnevni recepti (npr. slanina, orehove rolce) so v osnutku plana šteli 0 minut; zdaj štejejo v ure ljudi. Brez nove migracije.
- Popravek (20. 12. 2026): Admin → Nastavitve so v 4 zložljivih sklopih (odprt največ eden). Brez nove migracije.
- Popravek (12. 12. 2026): strošek in marža v Prometu sta iz stroška serij po FIFO. Brez nove migracije.

## Odprto

- [ ] **Povratna zanka: samodejne zrušitve zaslona** (veja `povratna-zanka`, 21. 12. 2026): koda in preizkusi so narejeni (test, lint, tsc, gradnja). Migracija 036 je zagnana na Supabase (21. 12. 2026, preverjeno: tabela `napake` prazna, RLS vklopljen, ostali podatki enaki; kopija vseh 41 tabel v shemi `kopija_20261221_napake`). Objavljeno na `main` 21. 12. 2026 (Jakov OK; po spojitvi 350 testov, lint, tsc in gradnja brez napak). Odprto: na spletu še ni bilo preizkusa prave zrušitve (predogled Vercela je za Jako zaprt); prvi pravi zapis v `napake` pokaže, da deluje. Poslovni pregled `/pregled` je v `PLAN.md` pod KASNEJE.

- [ ] Jaka: v pregledu recepta (svinčnik pri glavi) vpiši skupine receptov, npr. Ribež (parmezan, kozji sir, tolminec), Omake GN, Omačnice. Meja dni je v Admin → Nastavitve → Plan dela.
- [ ] **Start v kuhinji (MVP):** načrt in vrstni red v `PLAN.md` (potrjen 20. 12. 2026). Skrivanje in mail nabavi sta objavljena na `main` (20. 12. 2026); čaka vpis naslova nabave in prvi preizkus s pravim mailom. Čaka Jakove podatke: `lokalni-podatki/teze-embalaze.xlsx` in `lokalni-podatki/plan-podatki.xlsx`.
- [ ] **Ciljna zaloga in pakiranje** (3 javljene težave): načrt P1–P7 v `PLAN.md` je potrjen (20. 12. 2026). P1, P2 in P4–P6 so na `main` (P4–P6: 21. 12. 2026, Jakov OK); težave označene kot rešene 21. 12. 2026; P3 in P7: Jaka podatke vpiše sam v aplikaciji (21. 12. 2026), tabela ni potrebna. Migracija 034 je zagnana na Supabase (20. 12. 2026, preverjeno: podatki enaki, RLS; kopija v shemi `kopija_20261220_pakiranje`). 
- [ ] **Prevod receptov v angleščino:** koda je na `main` (20. 12. 2026), v pravi bazi pa še ni nobenega prevoda. Jaka v Chromu na računalniku pritisne »Prevedi v angleščino« (Recepti), nato preveri stanje v bazi in nekaj receptov.
- [ ] Gumb »Javi težavo« (19. 12. 2026): objavljeno na `main`. Migracija 033 je zagnana na Supabase (19. 12. 2026, preverjeno: prazna tabela, RLS). Čaka prvi preizkus s telefona v živi aplikaciji (predogled zahteva prijavo v Matejev Vercel).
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

- Potisna obvestila: koda je objavljena, migracija 026 je zagnana (16. 12.). Manjkajo ključi v Vercelu, urnik v Supabase in Redeploy (`PREDAJA.md`, razdelek 8); Vercel projekt je v programerjevem računu (Jakov nima dostopa); Matej je 16. 12. dobil mail s prošnjo, čaka se odgovor. Potem preizkus na pravem telefonu.
- 13. 12. 2026: spletni plan je obvisel na »Nalagam …«. Izklopljeno cevljenje poizvedb (`postgres/povezava.ts`), vzrok še ni potrjen. Če se ponovi: dnevniki na Vercelu in Supabase.
- Predaja programerju: `PREDAJA.md`.

## Uporabni ukazi

- `npm run dev` – zaženi aplikacijo za razvoj
- `npm test` – zaženi teste
- `npm run ponastavi` – izbriši lokalne testne podatke (ob naslednjem zagonu se vnesejo znova)
