# Napredek – Taprav Pripravljalnica

## Faza 0 – Postavitev

- [x] 1. GitHub račun (`jakasodja`) – že obstaja
- [x] 2. Orodja: Git, Node.js – že nameščena
- [x] 3. Zasebni repozitorij `taprav-pripravljalnica` na GitHubu, povezan z mapo `C:\Prep-manager`
- [x] 4. Ogrodje aplikacije (Next.js 16 + TypeScript + Tailwind, PWA: manifest in ikone)
- [x] 5. Podatki lokalno:
  - shema baze za Supabase: `supabase/migrations/`
  - podatkovna plast: `src/lib/podatki/` (lokalno: SQLite baza v mapi `lokalni-podatki/`)
  - testni podatki: 2 admina, 3 uporabniki, recept Smetanova omaka z zelišči
  - testni PIN-i so v `src/lib/podatki/testni-podatki.ts`
- [x] 6. Test na računalniku in telefonu v istem Wi-Fi (Jaka, 9. 12. 2026: deluje)
- [ ] 7. Predaja programerju (`PREDAJA.md`) – Jaka: kasneje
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
  - V izvedbi: »Pavza« → tudi »Na čakanje« (minute + razlog, npr. hlajenje 30 min). Odštevanje čez cel zaslon, »Nadaljuj to nalogo« ali »Na Moje naloge«.
  - Čas čakanja se ne šteje kot delo; zapiše se posebej (pavza vrste »cakanje« z razlogom) in se pokaže na zaključku.
  - Naenkrat je aktivna samo ena naloga: nove izvedbe ni mogoče začeti, dokler druga ni na čakanju ali končana.
  - Ko čakanje poteče: rdeča pasica na vrhu kateregakoli zaslona, zvok in vibracija (»Utišaj« / »Odpri«); na Moje naloge so čakajoče naloge na vrhu z odštevanjem.
  - Naloga v planu sledi: v delu ↔ na čakanju.
  - Malica: ustavi čas aktivne naloge; naloge na čakanju že tako niso delo, njihov timer (npr. hlajenje) teče naprej.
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

- [x] Jeziki: slovenščina (sl), angleščina (en), hindijščina (hi) – Jaka, 9. 12. 2026.
- [x] Izbira jezika v glavi (SL / EN / HI) – shrani se osebi (in napravi, tudi za goste). Stran za prijavo ima izbiro jezika.
- [x] Vmesnik: `src/lib/besedila.ts` (sl), `besedila-en.ts`, `besedila-hi.ts`. Kar manjka, je slovensko. Hindijski prevod naj pregleda govorec hindijščine.
- [x] Prevodi receptov: na receptu »Prevodi« (admin) – ime, kategorija, shranjevanje, pripomočki, KKT, embalaža, koraki in KKT v korakih; slovenski izvirnik ob strani. Preverjanje: prevedeni korak mora imeti iste {spremenljivke}. Shrani se kot nova verzija; urejanje slovenščine prevode ohrani.
- [x] Imena sestavin: Admin → Surovine → polji »Ime (EN)« in »Ime (HI)«.
- [x] Prikaz: recepti, izvedba (vsi zasloni), plan/teden/moje naloge v jeziku osebe; številke in količine ostanejo.
- [ ] Samodejni prevod ob shranjevanju (potrebuje prevajalsko storitev s ključem – nastavi programer).
- [ ] Sporočila o napakah s strežnika so še samo v slovenščini; izvozi CSV ostanejo v slovenščini.
- [ ] Opomba: če admin pozneje doda/premakne korake, preveri prevode (vezani so na vrstni red korakov).

## Naslednji korak

Možnosti (Jaka izbere):
- Samodejni prevod receptov ob shranjevanju (ko programer nastavi ključ prevajalske storitve).
- Faza 0, korak 7: `PREDAJA.md` za programerja (Supabase, Vercel).
(`PREDAJA.md` za programerja kasneje, ko Jaka reče.)

## Uporabni ukazi

- `npm run dev` – zaženi aplikacijo za razvoj
- `npm test` – zaženi teste
- `npm run ponastavi` – izbriši lokalne testne podatke (ob naslednjem zagonu se vnesejo znova)
