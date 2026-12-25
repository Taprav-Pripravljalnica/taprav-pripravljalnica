# Predaja programerju – Taprav Pripravljalnica

Aplikacija za pripravljalnico Taprav (plan dela, recepti po korakih, merilni listi, odpisi, rezultati).
Lastnik: Jaka (vodja pripravljalnice). Celoten opis: [`SPEC.md`](SPEC.md), stanje: [`NAPREDEK.md`](NAPREDEK.md).

Aplikacija je v živo na Vercelu s podatki na Supabase (od 13. 12. 2026); lokalno (razvoj in testi) teče isti Postgres v obliki PGlite s testnimi podatki. Spodnja navodila so za postavitev od začetka in za vzdrževanje: **Supabase (Postgres, EU)** in **Vercel**.

---

## 1. Tehnika na kratko

| | |
|---|---|
| Ogrodje | Next.js 16 (App Router), React 19, TypeScript, Tailwind 4, PWA (manifest + ikone) |
| Podatki | ena podatkovna plast `src/lib/podatki/` z vmesnikom `Podatki` (`vmesnik.ts`) in eno izvedbo `postgres/`: na spletu prek `postgres.js` (Supabase), lokalno in v testih prek PGlite (`lokalno.ts`, mapa baze `lokalni-podatki/baza/`) |
| Izbira | okoljska spremenljivka `PODATKI=lokalno` (privzeto) ali `PODATKI=supabase` (`src/lib/podatki/index.ts`) |
| Dostop do baze | **samo strežnik** (server components, server actions, route handlers). Brskalnik nikoli ne kliče Supabase neposredno; anon ključ se ne uporablja. |
| Prijava | 4-mestni PIN (bcrypt), seja = podpisan piškotek (HMAC, 30 dni) – `src/lib/seja.ts`. 5 napačnih PIN-ov → zaklep 1 min, nato dvakrat dlje do 15 min (po IP); nov PIN odjavi druge naprave. |
| Jezik | slovenščina + angleščina (vmesnik `src/lib/besedila*.ts`, prevodi receptov v `recepti.prevodi`, imena surovin v `surovine.prevodi`) |
| Testi | `npm test` (Vitest); testi tečejo tudi na GitHubu ob vsakem `push`; isti »pogodbeni« testi (`src/lib/podatki/pogodba.ts`) tečejo na pravem Postgresu (PGlite) z migracijami iz `supabase/migrations`, plus test gonilnika `postgres.js` prek omrežja |

Pomembna načela iz speca (prosim upoštevaj):
- **Nič se ne briše** (Dopolnilo 1) – »odstrani« = arhiv (`arhivirano`, `aktivna/aktiven = false`). Recepti imajo verzije (`recept_verzije`), izvedbe imajo trajni dnevnik dogodkov (`izvedbe_dogodki`), iz katerega se izračunajo `izvedbe_koraki` in `pavze`.
- **Čas beleži strežnik**; naprava dogodke pošlje (tudi z zamikom, če je bila brez povezave) – `src/lib/izvedbe-streznik.ts`.

---

## 2. Supabase

1. Nov projekt, **regija EU – Frankfurt (eu-central-1)**. Geslo baze shrani v upravitelja gesel.
2. Zaženi migracije **po vrstnem redu** (SQL Editor ali `supabase db query --file <datoteka>`; ukaze CLI v Bashu zaženi s ključem projekta: `set -a; . ./.env.supabase; set +a; npx --yes supabase@2 …`). **Ne uporabljaj `supabase db push`**: na Supabase ni evidence zagnanih migracij, številki 028 in 029 pa sta dvojni, zato bi stare migracije poskusil zagnati znova:
   1. `supabase/migrations/20261209000001_zacetna_shema.sql`
   2. `…000002_arhiv_nalog.sql`
   3. `…000003_surovine.sql`
   4. `…000004_fiksne_naloge.sql`
   5. `…000005_jeziki.sql`
   6. `20261210000006_pravice.sql`
   7. `…000007_cene_surovin.sql`
   8. `…000008_strosek.sql`
   9. `…000009_izvedbe_stroski.sql`
   10. `…000010_kupci_ceniki.sql`
   11. `…000011_narocila_izdaje.sql`
   12. `…000012_tedenski_seznam.sql`
   13. `20261212000013_kkt_odstopanja.sql`
   14. `20261212000014_vloge_urnik.sql` (delovne vloge, urnik, odsotnosti; vnese 4 začetne vloge)
   15. `20261212000015_zaloga.sql` (obhod in izdaja kot nalogi v planu, štetje zaloge, skladišče pri receptu)
   16. `20261212000016_zaloga_surovin.sql` (inventure in prejemi surovin)
   17. `20261212000017_cilji_zaloge.sql` (ciljna in minimalna zaloga izdelkov)
   18. `20261212000018_vrste_nalog.sql` (vrsta naloge, velikost šarže in najzgodnejši dan pri receptu)
   19. `20261212000019_cikel.sql` (teden cikla pri fiksni nalogi; nastavitev cikla je v tabeli nastavitve)
   20. `20261212000020_oprema.sql` (stroji; stroj in minute pri koraku recepta)
   21. `20261212000021_osnutek.sql` (osnutek plana)
   22. `20261212000022_model_koraka.sql` (vrste opreme in polja koraka)
   23. `20261212000023_uvoz.sql` (uvoz receptov iz MERITVE)
   24. `20261213000024_odpis_surovina.sql` (odpis iz seznama: vrsta vpisa in povezava na surovino)
   25. `20261213000025_razveljavi_odpis.sql` (razveljavitev odpisa: kdo in kdaj)
   26. `20261216000026_potisna_obvestila.sql` (naročene naprave za potisna obvestila)
   27. `20261217000027_zaprtja.sql` (koledar zaprtij in posebnih dni; samo nova tabela, obstoječih podatkov ne spreminja)
   28a. `20261217000028_prodaja.sql` (prodaja iz Mikrograma; razveljavljeno, tabele izbriše migracija 32)
   29a. `20261217000029_rvc.sql` (predlogi iz tabele RVC; razveljavljeno, tabele izbriše migracija 32)
   30. `20261217000030_rvc_preslikava.sql` (preslikava imen RVC; razveljavljeno, tabele izbriše migracija 32)
   32. `20261217000032_razveljavi_prodajo.sql` (izbriše tabele `prodaja_mesec`, `prodaja_povezava`, `rvc_predlog`, `rvc_preslikava`, `rvc_prezri`; ne zaženi, dokler razveljavitev kode ni živa v `main`)
   28b. `20261217000028_sestavine_korak.sql` (sestavina dobi neobvezen korak; samo nov prazen stolpec, obstoječih podatkov ne spreminja)
   29b. `20261217000029_embalaza_korak.sql` (embalaža dobi neobvezen korak; samo nov prazen stolpec, obstoječih podatkov ne spreminja)
   33. `20261219000033_tezave.sql` (gumb »Javi težavo«; samo nova prazna tabela, obstoječih podatkov ne spreminja)
   34. `20261220000034_pakiranje.sql` (kosov v pakiranju, pakiranj v škatli, stalna naloga »po potrebi«; samo nova prazna polja)
   35. `20261221000035_skupina_recepta.sql` (skupina recepta; samo novo prazno polje)
   36. `20261221000036_napake.sql` (samodejno zabeležene zrušitve zaslona; samo nova prazna tabela, obstoječih podatkov ne spreminja)
3. RLS je vklopljen na vseh tabelah **brez politik** → dostop ima samo povezava z vlogo `postgres` (strežnik). Ne dodajaj politik za `anon`/`authenticated`, razen če se kasneje odločimo za Realtime v brskalniku.
4. Povezava: **Project Settings → Database → Connection string → Transaction pooler (vrata 6543)**. To gre v `DATABASE_URL`. (Gonilnik uporablja `prepare: false`, kar transaction pooler zahteva.)
5. Varnostne kopije: preveri, kaj ima izbrani paket (dnevne kopije / PITR). Podatki so HACCP evidenca – priporočam vsaj dnevne kopije.
   Brezplačni paket kopij nima, zato jih dela skripta na računalniku (samo branje žive baze, brez AI):
   - `npm run kopija` shrani vse tabele sheme `public` (razen `prijava_poskusi`) v en posnetek: `lokalni-podatki/kopije/<leto-mesec-dan_ura-minuta>.json.gz` (mapa je v `.gitignore`; kopije vsebujejo prave podatke, nikoli v repozitorij). Projekt najde sama prek Supabase CLI. Ključ za ta projekt: `npm run kljuc-kopije` (ključ z <https://supabase.com/dashboard/account/tokens>, shrani se v `.env.supabase` v glavni mapi, v `.gitignore`); prevlada nad `supabase login`, ki ga lahko rabi drug projekt. Brez datoteke velja prijava CLI. Kopija se najprej preveri (število vrstic po tabelah), šele nato dobi končno ime; prazna ali nepopolna kopija = napaka (koda 1). Starih kopij ne briše; brisanje starih je ročno.
   - `npm run preveri-kopijo` vzame zadnjo kopijo (ali podano pot) in jo naloži v prazen Postgres v pomnilniku z migracijami iz `supabase/migrations`; primerja število vrstic in vsebino po tabelah ter izpiše razlike med živo shemo in migracijami. To je dokaz, da se iz kopije da obnoviti. Z `npm run preveri-kopijo -- --v-lokalno` isto naloži v lokalno razvojno bazo `lokalni-podatki/baza` (samo če ta še ne obstaja).
   - Obnova žive baze (samo po Jakovem OK): migracije na prazen projekt, nato vrstice iz kopije vstavi enako kot `preveri-kopijo` (`insert … overriding system value select * from json_populate_recordset(null::tabela, …)` s `session_replication_role = replica`).
   - Dnevni zagon ob 14.30 (Windows Razporejevalnik opravil, brez skrbniških pravic; če je računalnik takrat ugasnjen, se opravilo izvede ob prvem naslednjem vklopu). Enkrat zaženi v PowerShellu:

```powershell
New-Item -ItemType Directory -Force C:\Prep-manager\lokalni-podatki\kopije | Out-Null
$a = New-ScheduledTaskAction -Execute 'cmd.exe' -Argument '/c npm run kopija >> lokalni-podatki\kopije\dnevnik.txt 2>&1' -WorkingDirectory 'C:\Prep-manager'
$t = New-ScheduledTaskTrigger -Daily -At 14:30
$s = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 1)
Register-ScheduledTask -TaskName 'Kopija baze pripravljalnice' -Action $a -Trigger $t -Settings $s
```

   Izpis je v `lokalni-podatki/kopije/dnevnik.txt`. Odstranitev: `Unregister-ScheduledTask -TaskName 'Kopija baze pripravljalnice' -Confirm:$false`.

Opomba: testni podatki z računalnika (Ana, Marko …) se **ne** prenesejo. Na Supabase se ob prvem zagonu ustvari samo prvi admin (glej spodaj).

---

## 3. Vercel

1. **Import** GitHub repozitorija `Taprav-Pripravljalnica/taprav-pripravljalnica` (Framework: Next.js, privzete nastavitve gradnje).
2. Node.js: **22.x ali novejši**.
3. Regija funkcij: `vercel.json` nastavi **`fra1`** (Frankfurt, blizu Supabase).
4. **Environment Variables** (Production in Preview):

| Ime | Vrednost | Opomba |
|---|---|---|
| `PODATKI` | `supabase` | brez tega aplikacija uporabi lokalno bazo (PGlite) |
| `DATABASE_URL` | Transaction pooler niz iz Supabase | vsebuje geslo – samo v Vercel, nikoli v kodo |
| `SEJA_SKRIVNOST` | naključnih ≥ 32 znakov, npr. `openssl rand -base64 48` | brez nje prijava v produkciji ne deluje (namerno); če jo zamenjaš, se vsi odjavijo |
| `ZACETNI_ADMIN_IME` | `Jaka` | samo za prvi zagon |
| `ZACETNI_ADMIN_PIN` | 4 števke – **Jaka ga vpiše sam** | po prvi prijavi spremenljivko izbriši; Jaka PIN lahko zamenja v Admin → Uporabniki |
| `VNESI_TESTNI_RECEPT` | `da` (neobvezno) | ob prvem zagonu vnese recept Smetanova omaka z zelišči in njene surovine |

Seznam je tudi v [`.env.example`](.env.example).

5. Deploy. Ob prvi zahtevi aplikacija ustvari prvega admina (samo če v bazi še ni nobenega uporabnika).
6. Domena: po želji (npr. `pripravljalnica.taprav.si`). **HTTPS je nujen** za funkcijo »zaslon ne ugasne« (Wake Lock) in za namestitev na domači zaslon (PWA).
7. Po vsakem `push` na `main` Vercel sam objavi novo verzijo.

---

## 4. Preverjanje po objavi (5 minut)

1. Odpri domeno → Plan dela je viden brez prijave (namenoma – samo ogled).
2. »Prijava« → Jakov PIN → v glavi se pokaže »Jaka«, zavihek Admin je viden.
3. Admin → Uporabniki in PIN-i → dodaj enega testnega uporabnika; Admin → Surovine (če je `VNESI_TESTNI_RECEPT=da`, je seznam poln).
4. Recepti → Smetanova omaka → »Začni izvedbo« → »Začni pripravo« → obkljukaj → »Začni delo« → nekaj korakov → Zaključek → »Končaj«.
5. Rezultati → izvedba je vidna. Supabase → Table Editor → `izvedbe`, `izvedbe_dogodki` imajo vrstice.
6. Izbriši `ZACETNI_ADMIN_PIN` v Vercelu in ponovno objavi.

---

## 5. Lokalni razvoj

```bash
npm install
npm run dev          # http://localhost:3000, lokalna baza (PGlite) s testnimi podatki (testni PIN-i: src/lib/podatki/testni-podatki.ts)
npm test             # vsi testi (Postgres testi uporabljajo PGlite, nič ni treba namestiti)
npm run ponastavi    # izbriše lokalno bazo
npm run lint && npm run build
```

Na Vercelu z `PODATKI=supabase` se PGlite sploh ne naloži (ni v paketu).
Stara datoteka `lokalni-podatki/pripravljalnica.db` (SQLite) se ne uporablja več.

Nove spremembe sheme: dodaj novo datoteko v `supabase/migrations/` (ne spreminjaj starih) in nič drugega za shemo: lokalna baza jo ob zagonu zažene sama. Nato metodo v `postgres/index.ts` in test v `pogodba.ts`.

---

## 6. Znano, a še ni narejeno (za kasneje)

- **Samodejni prevod receptov** naredi Chrome na adminovem računalniku (vgrajeni `Translator`, brez ključa; `recepti/prevajanje.tsx`) in ga shrani v `recepti.prevodi` in `surovine.prevodi`. Na strežniku ni treba nastaviti ničesar. Drugi brskalniki in telefon prevajanja ne ponudijo, prevode samo prikažejo.
- **Realtime**: zdaj plan vsakih 10 s vpraša za kratek podpis stanja in se osveži samo ob spremembi, cela stran vsakih 5 minut (`osvezevalec.tsx`). Supabase Realtime bi zahteval politike RLS za branje – premisliti.
- Sporočila o napakah s strežnika so samo v slovenščini; izvozi CSV so v slovenščini.
- Omejitev poskusov prijave je po IP – v kuhinji ima lahko več telefonov isti javni IP (isti Wi-Fi), zato bi 5 napačnih poskusov na enem telefonu zaklenilo vse (od 1 minute do 15 minut). Če bo težava: ključ po napravi (piškotek) + IP.
- Sočasnost na Supabase poolerju v testih ni bila preizkušena pod obremenitvijo (testi tečejo prek ene povezave).

---

## 7. Dostop do kode

Repozitorij je **javen** (vanj nikoli ne gredo gesla, ključi ali podatki iz baze): `github.com/Taprav-Pripravljalnica/taprav-pripravljalnica`. Jaka te doda kot sodelavca (Settings → Collaborators → Add people).
Commit sporočila so v slovenščini; spremembe gredo v svojo vejo, na `main` šele po Jakovem »OK«.

---

## 8. Potisna obvestila (konec čakanja pri zaprti aplikaciji)

Brez teh nastavitev aplikacija deluje kot prej, gumb za vklop je skrit.
Korake 2–5 (razen Redeploy) poenostavi `node scripts/nastavi-obvestila.mjs`: ključe da v odložišče, da jih samo prilepiš.

1. Supabase → SQL Editor: zaženi migracijo `20261216000026_potisna_obvestila.sql`.
2. Na računalniku v mapi projekta naredi par ključev: `npx web-push generate-vapid-keys`.
3. Vercel → Environment Variables (ključev ne zapisuj v kodo):
   - `NEXT_PUBLIC_VAPID_JAVNI` = Public Key
   - `VAPID_ZASEBNI` = Private Key
   - `PUSH_SKRIVNOST` = naključnih vsaj 32 znakov (npr. iz upravitelja gesel)
4. Vercel → Redeploy (javni ključ se vgradi ob gradnji).
5. Supabase → SQL Editor: urnik, ki vsako minuto vpraša aplikacijo (zamenjaj domeno in skrivnost):

```sql
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('obvestila', '* * * * *', $$
  select net.http_post(
    url := 'https://DOMENA/api/obvestila',
    headers := jsonb_build_object('Authorization', 'Bearer SKRIVNOST'),
    timeout_milliseconds := 30000
  );
$$);
```

6. Na vsakem telefonu: prijava → ikona osebe → »Vklopi obvestila na tej napravi« → Dovoli.
   iPhone: najprej Safari → Deli → »Dodaj na začetni zaslon« in odpri aplikacijo s te ikone.
7. Preizkus: začni recept s čakanjem, pritisni »Na čakanje«, zakleni telefon.
