# Taprav Pripravljalnica – aplikacija za delo (SPEC za Claude Code)

Datum: 2026-12-09 · Lastnik: Jaka (vodja pripravljalnice Taprav) · Status: spec za MVP v1

Ta dokument v celoti prilepi v Claude Code kot prvo sporočilo. Najprej je navodilo za Claude Code (del A), nato spec aplikacije (del B).

---

## DEL A – Navodilo za Claude Code (preberi najprej)

Si moj razvijalec in mentor za to aplikacijo. Nisem programer. Imam ADHD, zato:

- Vodi me **en korak naenkrat**. Vsak korak: kaj bova naredila (1 stavek), zakaj (1 stavek), točno kaj kliknem ali vpišem. Nato **počakaj, da napišem »OK« ali »narejeno«**, šele nato naslednji korak.
- Piši v **slovenščini**, kratko, brez žargona. Ko uporabiš tehnično besedo, jo prvič razloži v pol stavka.
- Kar lahko narediš sam (koda, ukazi v terminalu, datoteke), naredi sam. Od mene zahtevaj samo to, kar moram narediti jaz (računi, gesla, klikanje v brskalniku).
- Gesel, ključev in PIN-ov **nikoli ne zahtevaj v klepetu** – povej mi, kam jih prilepim (npr. v datoteko `.env.local` ali v nastavitve Vercela).
- Na začetku vsake seje na kratko povej, kje sva ostala in kaj je naslednji korak. Vodi seznam opravljenega v datoteki `NAPREDEK.md` v repozitoriju.
- Če moraš izbirati med dvema rešitvama, izberi preprostejšo in mi to povej v enem stavku.

### Faza 0 – Postavitev (vodi me korak za korakom)

Preveri, kaj že imam, in preskoči, kar je narejeno. Imam že aplikacijo za nabavo, zato imam verjetno že GitHub račun – najprej me vprašaj.

**Supabase (baza) in Vercel (spletno gostovanje) poveže naš programer, ne jaz.** Moja naloga je samo izdelava aplikacije. Zato aplikacijo do takrat gradi tako, da teče na mojem računalniku s testnimi podatki, preklop na Supabase pa je kasneje samo nastavitev.

1. **GitHub račun** – preveri, ali ga imam; če ne, me vodi skozi registracijo.
2. **Orodja na računalniku** – preveri Git in Node.js (LTS); če manjkata, me vodi skozi namestitev za moj sistem (najprej vprašaj, ali imam Windows ali Mac).
3. **Nov repozitorij** `taprav-pripravljalnica` (zasebni) na GitHubu in povezava z mapo na računalniku.
4. **Ogrodje aplikacije** (to narediš ti): Next.js (App Router) + TypeScript + Tailwind, PWA (da se doda na domači zaslon telefona/tablice).
5. **Podatki lokalno** (to narediš ti): shemo baze iz dela B napiši kot Postgres/Supabase migracije v repozitoriju, da jih programer samo zažene. Dokler baza ni povezana, naj aplikacija dostopa do podatkov prek ene podatkovne plasti ki lokalno teče na Postgresu v procesu (PGlite) z istimi migracijami kot Supabase, tako da prehod na Supabase ne spremeni zaslonov. Vnesi testne podatke: 2 admina, 3 uporabnike in recept Smetanova omaka z zelišči. Ne zahtevaj od mene nobenih računov za Supabase ali Vercel.
6. **Test na računalniku** – pokaži mi, kako aplikacijo zaženem in odprem v brskalniku (po možnosti tudi na telefonu v istem Wi-Fi omrežju). Skupaj preveriva prijavo s PIN-om in en celoten recept od začetka do konca.
7. **Predaja programerju** – napiši datoteko `PREDAJA.md`: kaj aplikacija rabi (Supabase projekt v EU, migracije, seznam okoljskih spremenljivk, kako se preklopi s testnih podatkov na Supabase, nastavitev Vercela). Povej mi, kako programerju dam dostop do repozitorija na GitHubu.
8. Šele nato gradiva naprej po vrstnem redu iz dela B, poglavje »Vrstni red gradnje«.

Po vsaki večji spremembi: commit z opisom v slovenščini in push na GitHub. Ko programer poveže Vercel, se bo spletna verzija po vsakem pushu posodobila sama; takrat mi povej, ko je nova verzija na voljo.

---

## DEL B – Spec aplikacije

### 1. Namen

Ena aplikacija, ki v pripravljalnici nadomesti liste na papirju: knjigo receptur, merilne liste (čas, izplen), checkliste KKT, plan dela in odpisni list. Zaposleni na svojem telefonu ali tablici vidi plan dela, prevzame nalogo, gre skozi recept po korakih, aplikacija pa sama beleži čase, izplen in odpis po osebi. Vodja dobi podatke brez ročnih analiz, zaposleni takoj vidi, kje je.

**Ločena aplikacija** (ni del nabavne aplikacije). Povezava z nabavo morda kasneje.

### 2. Uporabniki in prijava

- Vsak dela na **svoji napravi** (telefon ali tablica), več ljudi dela več stvari hkrati.
- Prijava **samo s PIN kodo** (4 števke), brez uporabniškega imena in gesla. PIN je unikaten na uporabnika, shranjen kot hash (bcrypt/argon2). Seja ostane prijavljena na napravi (npr. 30 dni), odjava z enim gumbom. Poskus se rezervira, preden se PIN preveri (hkratni poskusi ne mimoidejo zaklepa): peti zaporedni napačen poskus zaklene prijavo za 1 minuto, vsak naslednji napačen za dvakrat dlje (2, 4, 8), največ 15 minut; uspešna prijava števec počisti, po več kot 12 urah od zaklepa se začne znova. Žeton seje vsebuje odtis PIN-a, zato po menjavi PIN-a stare prijave na drugih napravah prenehajo veljati (kdor si PIN zamenja sam, ostane prijavljen na tej napravi).
- Vlogi:
  - **Admin** (Jaka, vodja izmene): ureja recepte, postopke, plan dela, uporabnike, fiksne naloge; vidi rezultate vseh.
  - **Uporabnik**: vidi plan, recepte, prevzame in izvaja naloge, vpisuje odpis; Rezultatov ne vidi (spremenjeno 14. 12. 2026, glej »Poenostavitev«).
- Jezik vmesnika: slovenščina. Besedila vmesnika naj bodo v eni datoteki s prevodi, da se kasneje doda angleščina (del ekipe so tujci).

### 3. Zavihki (MVP ima vse zavihke, nekateri so lahko še skoraj prazni)

1. **Plan dela** (domači zaslon, vidijo ga vsi)
2. **Recepti** (pregled vseh; admin ureja)
3. **Odpisi** (odpis izven recepta + seznam)
4. **Rezultati** (časi, izplen, odpis; samo admin in oseba s pravico »vidi cene« (spremenjeno 14. 12. 2026, glej »Poenostavitev«)) – v MVP dovolj preprosta tabela
5. **Admin** (uporabniki in PIN-i, fiksne naloge, standardni časi) – samo za admine

Navigacija: spodnja vrstica z velikimi ikonami (telefon), na tablici lahko stranski meni.

### 4. Plan dela (domači zaslon)

- Tedenski pogled (pon–ned) in dnevni pogled (danes). Na telefonu privzeto **danes**.
- Naloga v planu: recept (ali prosta naloga z besedilom, npr. »čiščenje hladilnice«), **količina** (vpisana vnaprej, lahko prazna), kupec ali razdelitev (npr. Taprav / KT), opomba, status (odprto / prevzeto / v delu / na čakanju / končano), kdo je prevzel.
- **Fiksne naloge**: admin nastavi predloge, ki se ponavljajo (npr. vsak ponedeljek Smetanova omaka 1 šarža). Sistem jih samodejno doda v plan za nov teden. Ustvarijo se ob prijavi (ta in naslednji teden) in ko prijavljeni odpre plan, največ 8 tednov naprej; ogled brez prijave v bazo ne zapiše ničesar. Zaslon ima pri vsakem dnevu gumb »Dodaj«; naloga se uredi (recept, količina, opomba) ali prestavi na drug dan (pri ciklični tudi na drug teden); že ustvarjene naloge v planu ostanejo. »✕« nalogo odstrani s seznama (v ozadju se arhivira, nič se ne izbriše).
- Admin naloge **prestavlja z drag and drop** med dnevi in po vrstnem redu, dodaja, briše.
- Vsak uporabnik pri nalogi pritisne **»Prevzemi«** → naloga je njegova (ime se vidi vsem). Sledljivost: kdo je prevzel, kdaj, kdo je končal. Admin lahko nalogo dodeli ali prevzem prekliče.
- Razdelki na domačem zaslonu: Danes – odprto, Danes – v delu (kdo dela kaj), Končano danes, Ta teden.

### 5. Izvedba recepta – potek

#### Zaslon 1: Količina (samo kjer količina še ni izbrana)
- **Začetek z enim pritiskom (22. 12. 2026):** »Začni izvedbo« na strani recepta (z izbrano količino) in ▶ → »Da« v planu (s količino iz plana) takoj ustvarita izvedbo in odpreta pripravo; zaslona »Začetek priprave« vmes ni. Ta zaslon ostane samo za nalogo v planu brez količine ali neposredno povezavo. Zamenja odločitev 16. 12. 2026 o dveh zaslonih (tisti pred delom).
- **Predlagana šarža = zadnja narejena šarža** tega recepta (faktor in razdelitev). Če je količina vpisana v planu, uporabi to.
- Možnost vpisa, koliko potrebuješ, v enotah, ki imajo smisel za recept: skupna teža (kg) ali po embalaži in kupcu (npr. »KT: 5 vrečk po 1 kg, Taprav: ostalo v omačnice« ali »Taprav: 200 omačnic«).
- Količina, vpisana v planu, se ob začetku recepta samo pokaže in je ni mogoče spreminjati (velja tudi na strežniku; 16. 12. 2026). Izbira je le pri receptu, začetem brez plana, ali pri nalogi brez količine. Kjer se količina izbira, so pod izbiro vidne sestavine za izbrano količino (21. 12. 2026, težava iz `/tezave`; kot na strani recepta); pri količini iz plana jih ni (so na zaslonu Priprava).
- Količina se pri nalogi z receptom v planu izbere vedno. Privzeto je izbrano »Po embalaži« (prvi gumb) s kosi, preračunanimi iz 1 batcha; recept brez embalaže ima privzeto 1 batch. V vmesniku se šarža imenuje »batch«. Kartica naloge pokaže, kaj nastane (kosi, embalaža, kupec), brez skupne teže; teža se pokaže le, če ne nastane noben cel kos.
- Vse količine sestavin, embalaže in nalepk se preračunajo samodejno (zaokroženo na cel gram). Recept ima polje »izgube %« (privzeto 0, admin nastavi), ki se prišteje pri preračunu iz embalaže v težo.

#### Zaslon 2: Pripravi (štoparica že teče)
- Kljukice in odklepanje spodaj ne veljajo več (spremenjeno 14. 12. 2026, glej »Poenostavitev«).
- Štoparica (faza PRIPRAVA) teče že od začetka izvedbe (iz recepta, plana ali zaslona s količino).
- **Že začet recept** (22. 12. 2026): če oseba ta recept (ali to nalogo iz plana) že ima v teku, je na vrhu zaslona povezava »V teku · čas · Nadaljuj«. Priprava, ki jo je zapustila pred »Naprej« (premor), se ob novem začetku prekliče, da recept ni v teku večkrat; vnos ostane v dnevniku. Začeto delo in recept na čakanju ostaneta.
- **Seznam sestavin s pravimi težami** za izbrano šaržo, vsaka s kljukico. Brez lokacij.
- **Seznam pripomočkov**, potrjen z **eno kljukico** »Postaja pripravljena«.
- Posebej s svojo kljukico samo: **KKT pred začetkom** (npr. »posoda, metlica, polnilka čiste«, »smetana in jogurt iz hladilnice«) in **embalaža z izračunano količino** (npr. »290 omačnic, 5 vrečk, 295 nalepk«).
- Spodaj je gumb »Naprej« (kot pri vseh korakih), vedno aktiven; ob njem se zabeleži začetek dela, čas priprave se meri posebej kot doslej (22. 12. 2026).

#### Zaslon 3: Delovni način
- Potrjevanje KKT spodaj ne velja več (spremenjeno 14. 12. 2026, glej »Poenostavitev«).
- Lasten celozaslonski način, ki **ves čas ostane odprt med delom**. Zaslon ne ugasne (Screen Wake Lock API).
- **Trenutni korak čez večino zaslona, velika pisava**, z natančnimi količinami za to šaržo. Prejšnji koraki se ne kažejo; gumb »Prejšnji korak« (tudi na zaključku) vrne nazaj, v dnevnik se zapiše nov začetek koraka in časi se seštejejo (spremenjeno 16. 12. 2026). Naslednji 1–2 koraka spodaj manjša in bleda, da se lahko pripravi naprej. Brez scrollanja in iskanja.
- **Čim manj korakov** – en korak = ena logična enota dela (npr. »Natehtaj in zmešaj …«), ne vsaka sestavina posebej.
- Korak ima lahko **KKT preverjanja** (v koraku, ne ločeni koraki). KKT je vedno zavestna potrditev, nikoli samodejna:
  - brez KKT: velik gumb »Naprej«; ena KKT: gumb z njenim besedilom (»✓ Homogeno, brez grudic → naprej«); več KKT: vsaka se potrdi posebej, nato se odklene »Naprej«;
  - **številčna KKT** (npr. temperatura): vpis vrednosti, recept ima spodnjo in/ali zgornjo mejo; izven meje je rdeče in zahteva »Ni OK«;
  - **»Ni OK«** pri vsaki KKT (tudi pred začetkom): obvezen opis, kaj je narobe in kaj je bilo narejeno. Zapiše se odstopanje, delo se lahko nadaljuje. Admin vidi seznam odstopanj (evidenca korektivnih ukrepov).
- **Pogojni koraki**: korak se prikaže samo, če velja pogoj (npr. »vrečke za KT« samo, če je količina za KT > 0). Pakiranje po logiki naročila: **najprej količina za kupca z naročilom (vrečke KT), ostanek v omačnice**.
- Korak ima lahko **timer** (npr. hlajenje 30 min) in **video ali sliko** postopka (povezava, neobvezno).
- Ob vsakem »Naprej« se zabeleži **čas koraka** (začetek, konec).
- Gumbi (spremenjeno 16. 12. 2026): **Odpis** vedno (hiter vnos med receptom); **Premor**, **Sestavine** in **Uredi** samo med delom. **Uredi** (17. 12. 2026) popravi besedilo trenutnega koraka kot novo verzijo recepta; vidi ga, kdor ima pravico »ureja recepte« (admin vedno); med urejanjem teče premor, čas se ne šteje; samo v slovenščini; teče izvedba ostane na svoji verziji, popravek velja do ponovnega nalaganja in za nove izvedbe. **Premor** ustavi čas osebe, med njim gre lahko na drugo nalogo. **Na čakanje** je samo v koraku s čakanjem in časom iz recepta (en pritisk, brez vpisovanja); uporabnik lahko začne drugo nalogo.
- **Delaj naslednji korak** (16. 12. 2026): gumb na zaslonu čakanja. Čas naslednjega koraka se šteje kot delo, odštevanje ostane v pasu na vrhu (zvok, ko poteče); dotik pasu vrne na korak, ki čaka. Pas opozarja samo, dokler je odprt recept.
- Faza POSPRAVLJANJE: zadnji korak(i) recepta so označeni kot pospravljanje, njihov čas se beleži posebej.

#### Zaslon 4: Zaključek
- **Izplen**: vpis števila kosov po embalaži (npr. 290 omačnic, 5 vrečk) → izračun kg in % izplena glede na plan. Če recept nima embalaže, vpis teže.
- **Odpis** v tej izvedbi (če je bil).
- **Komentar** (prosto besedilo).
- Prikaz: **tvoj čas proti standardnemu času** (priprava, delo in skupaj; pospravljanje samo izmerjeno, glej »Čiščenje kot pavšal«).
- Gumb »Končaj« → naloga v planu je končana.
- Izvedba in stanje naloge v planu se zapišeta skupaj (vse ali nič): ob izpadu povezave ne ostane končana izvedba pri nalogi »v delu« ali končana naloga brez zaloge, ponovna pošiljka pa stanje popravi. »Narejeno« in začetek recepta hkrati z dveh naprav ustvarita samo eno izvedbo; druga dobi sporočilo »Naloga je že …«.

### 6. Več nalog hkrati (potrjeno, Jaka 12. 12. 2026)
- Uporabnik ima **eno aktivno nalogo**, ki ji teče čas dela.
- Druge naloge so lahko **na čakanju** s timerjem (hlajenje, vzhajanje). Čas čakanja se beleži posebej, ne kot delo.
- Ko timer poteče: zvok, vibracija, pasica z zvokom kjerkoli v aplikaciji; čakanje z odštevanjem je v okviru »V teku« na vrhu plana.
- **Potisna obvestila** (16. 12. 2026): ko čakanje poteče, dobi obvestilo tudi naprava z zaprto aplikacijo (enkrat, do približno 1 minute po poteku). Vsaka naprava jih vklopi sama (meni pod ikono osebe ali zaslon čakanja); na iPhonu šele, ko je aplikacija na domačem zaslonu. Obvestilo dobi oseba, ki je zadnja uporabljala napravo.
- Pavza ustavi čas aktivne naloge; timerji nalog na čakanju tečejo naprej.
- Čakajočo nalogo lahko nadaljuje šele, ko je druga aktivna na čakanju ali zaključena.

### 7. Recepti in urejanje (samo admin)
- Pregled recepta (prenova videza, 23. 12. 2026): »Začni izvedbo« je na telefonu in tablici vedno viden na dnu, na računalniku ob naslovu. Povezave za admina (Zgodovina, Meritve, Prevodi, Podvoji) so pod vsebino recepta, nov recept je gumb + ob iskanju.
- Urejanje je na pregledu recepta po sklopih (20. 12. 2026): svinčnik ob sklopu odpre okno samo s tem sklopom, pritisk na korak ali sestavino pa samo to vrstico (redka polja koraka so pod »Več možnosti«); dodajanje, brisanje in vrstni red so v oknu sklopa, korak je mogoče odstraniti tudi v njegovem oknu (»Odstrani korak« s potrditvijo; njegove sestavine gredo med »pred začetkom«). Shrani se nova verzija celega recepta. Nov recept nastane kot kopija obstoječega (»Nov recept« ali »Podvoji«): vpiše se ime, kopija je brez številke in neaktivna, dokler je admin ne vklopi v »Osnovni podatki«. Sklopi: osnovni podatki, sestavine, pripomočki, KKT pred začetkom, embalaža, koraki (dodaj, briši, premakni z drag and drop), standardni časi po fazah. Na seznamu receptov so neaktivni recepti v sklopu »Neaktivno« (samo admin).
- Besedilo koraka uporablja **spremenljivke**, ki se preračunajo: npr. `Zmešaj {kisla_smetana} in {majoneza} z metlico.` → »Zmešaj 10.000 g kisle smetane in 5.000 g majoneze z metlico.« Plus izračunane vrednosti: `{st_omacnic}`, `{st_vreck_kt}`, `{st_nalepk}`, `{skupaj_kg}`.
- **Zgodovina sprememb**: vsaka shranjena sprememba je nova verzija recepta (kdo, kdaj, kaj). Izvedba si zapomni verzijo, po kateri je bila narejena (HACCP sledljivost).
- **Iskanje po receptih** (13. 12. 2026): polje na vrhu seznama, zadetki se filtrirajo med tipkanjem po imenu in kategoriji. Šumniki in vrstni red besed niso pomembni, v daljših besedah oprosti tipkarsko napako.
- Uporabniki vidijo vse recepte v načinu za branje (tudi izven izvedbe, z možnostjo izbire količine).

### 8. Odpisi
- Odpis izven recepta: datum (samodejno), izdelek ali surovina, količina (g ali kos), razlog (izbira: pokvarjeno, pretečen rok, napaka, test, degustacija, drugo + besedilo), oseba (samodejno).
- Odpis med receptom se poveže z izvedbo.
- **Kaj se odpisuje, se izbere s seznama** (dopolnilo 13. 12. 2026): surovine iz šifranta (tudi embalaža in nalepke; enota je določena s surovino) ali izdelek. Iskanje ne upošteva šumnikov. Česar ni na seznamu, se vpiše pod **»Drugo«** z opozorilom, da se **ne odšteje od zaloge**; admin ima te vpise na seznamu odpisov označene, s številom in filtrom, v CSV pa s stolpcem »Zaloga«.
- Količina s piko za tisočice (»1.000«) se zavrne.
- Pravilo iz pripravljalnice: najprej stehtaj, nato zavrzi; vpisuje se tudi majhne količine.
- Seznam odpisov s filtrom po mesecu; admin izvoz v CSV.

### 9. Rezultati (MVP preprosto)
- Uporabnik brez pravice »vidi cene«: brez zavihka in brez dostopa (spremenjeno 14. 12. 2026, glej »Poenostavitev«).
- Admin: vse izvedbe s filtri (oseba, recept, obdobje), povprečni čas na recept in osebo, izvoz v CSV.
- Grafi kasneje.

### 10. Podatkovni model (izhodišče, Claude Code lahko prilagodi)
- `uporabniki` – id, ime, pin_hash, vloga (admin/uporabnik), aktiven
- `recepti` – id, stevilka, ime, kategorija, osnovna_sarza_g, izgube_pct, rok_uporabe_dni, shranjevanje, alergeni, std_cas_priprava_min, std_cas_delo_min, std_cas_pospravljanje_min, aktiven, trenutna_verzija
- `recept_verzije` – id, recept_id, verzija, celoten recept kot JSON, spremenil_id, cas
- `sestavine` – id, recept_id, kljuc (za spremenljivko), ime, kolicina_g, vrstni_red
- `pripomocki` – id, recept_id, ime, vrstni_red
- `kkt_pred_zacetkom` – id, recept_id, besedilo, vrstni_red
- `embalaza` – id, recept_id, kljuc, ime, vsebina_g, kupec (npr. Taprav/KT), prioriteta (vrstni red polnjenja), nalepka (da/ne)
- `koraki` – id, recept_id, vrstni_red, faza (priprava/delo/pospravljanje), besedilo, pogoj (neobvezno), timer_min, video_url, std_cas_min
- `koraki_kkt` – id, korak_id, besedilo, enota, meja_min, meja_max (meje samo pri številčni KKT)
- `odstopanja` – id, izvedba_id, uporabnik_id, korak_st (prazno = pred začetkom), kkt, vrednost, enota, meja_min, meja_max, narobe, ukrep, cas
- `fiksne_naloge` – id, dan_v_tednu, recept_id ali besedilo, kolicina, razdelitev, aktivna
- `plan_naloge` – id, datum, vrstni_red, recept_id ali besedilo, kolicina, razdelitev (JSON po kupcih), opomba, status, prevzel_id, prevzel_cas, fiksna_naloga_id
- `izvedbe` – id, plan_naloga_id, uporabnik_id, recept_id, recept_verzija, faktor_sarze, razdelitev, status, zacetek, konec, izplen_kosi (JSON), izplen_g, izplen_pct, komentar
- `izvedbe_koraki` – id, izvedba_id, korak_id, faza, zacetek, konec, kkt_potrjeno (JSON)
- `pavze` – id, uporabnik_id, izvedba_id, vrsta (pavza/cakanje; malica in drugo samo v starih zapisih), zacetek, konec
- `odpisi` – id, datum, uporabnik_id, izvedba_id (neobvezno), izdelek_ali_surovina, kolicina, enota, razlog, opomba

Varnost: Row Level Security v Supabase ali vsi dostopi prek strežniških funkcij aplikacije; uporabnik lahko piše samo svoje izvedbe in odpise, recepte in plan ureja samo admin.

### 11. Tehnika
- Next.js (App Router) + TypeScript + Tailwind, PWA (namestitev na domači zaslon, ikona).
- Supabase (Postgres, regija EU) za bazo; realni čas (Realtime), da vsi takoj vidijo, kdo je kaj prevzel.
- Gostovanje na Vercelu, koda na GitHubu (zasebni repozitorij). Supabase in Vercel nastavi in poveže programer Taprava; do takrat aplikacija teče lokalno s testnimi podatki.
- Velik, kontrasten vmesnik za kuhinjo: gumbi vsaj 56 px, velikosti pisave med delom so v `DESIGN.md`, deluje tudi z rokavicami (veliki dotiki, brez drobnih elementov).
- Deluje na telefonu in tablici (pokončno in ležeče).
- Čas se beleži na strežniku (ne zanašaj se samo na uro naprave); če povezava pade, naj izvedba teče naprej in se sinhronizira, ko se povezava vrne (vsaj za tekočo izvedbo). Če strežnik pošiljko zavrne, se na vrhu pokaže sporočilo z gumbom »Poskusi znova« (brez samodejnega ponavljanja, dogodki se ne zavržejo). Zapis na napravi se po končani ali preklicani izvedbi, ko ima strežnik vse dogodke, odstrani. Obrazci z vpisanimi podatki (štetje, inventura, izplen, odpis) ob izpadu povezave obdržijo vpisano in pokažejo »Ni povezave«.

### 12. Vrstni red gradnje
1. Prijava s PIN-om, vloge, spodnja navigacija z vsemi 6 zavihki (prazni zasloni z naslovom).
2. Recepti: podatkovni model + vnos Smetanove omake (spodaj) + pregled recepta.
3. Izvedba recepta: zasloni 1–4, štoparica po korakih, pavza, izplen.
4. Plan dela: dnevni pogled, prevzem naloge, status v realnem času: odprt plan vsakih 10 s vpraša strežnik za kratek podpis stanja (`/api/plan-podpis`, deluje tudi brez prijave) in se osveži samo, če se je podpis spremenil; ne glede na to se cela stran osveži vsakih 5 minut in ob spremembi datuma; skrit zavihek ne sprašuje, ob vrnitvi takoj preveri.
5. Odpisi.
6. Urejevalnik receptov za admine + zgodovina verzij.
7. Tedenski plan z drag and drop + fiksne naloge.
8. Več nalog hkrati (na čakanju, timerji, obvestila).
9. Rezultati in izvoz CSV.

Po vsakem koraku: test z Jako (lokalno, po povezavi programerja na spletni verziji na telefonu).

### 13. Testni recept – št. 2 Smetanova omaka z zelišči

Osnovna šarža: 17.220 g (cca 17,2 kg). Rok uporabe 14 dni, hladilnica. Alergeni: mleko, jajca, gorčica. Standardni čas skupaj cca 40 min (priprava 5, delo 28, pospravljanje 7 – razdelitev je ocena, Jaka popravi). 1 oseba.

Sestavine (ključ – ime – količina za osnovno šaržo):
- kisla_smetana – Kisla smetana – 10.000 g
- majoneza – Majoneza – 5.000 g
- grski_jogurt – Grški jogurt – 2.000 g
- drobnjak – Drobnjak suh – 30 g
- persilj – Peteršilj suh – 30 g
- koper – Koper suh – 15 g
- cesen – Česen v prahu – 15 g
- sol – Sol – 120 g
- poper – Poper – 10 g

Pripomočki: velika posoda, metlica, polnilka, tehtnica, vakuumirka.

KKT pred začetkom: posoda, metlica in polnilka čiste · smetana in jogurt iz hladilnice.

Embalaža (vrstni red polnjenja):
1. vrecka_kt – vakuum vrečka 1 kg (20x30 cm) – 1.000 g – kupec KT – nalepka da
2. omacnica – omačnica 50 g s pokrovom – 50 g – kupec Taprav – nalepka da (ostanek gre v omačnice)

Koraki:
1. (delo) V veliko posodo natehtaj {kisla_smetana}, {majoneza}, {grski_jogurt}, {drobnjak}, {persilj}, {koper}, {cesen}, {sol} in {poper}. Drobnjak po potrebi zdrobi v rokah.
2. (delo) Zmešaj z metlico. KKT: homogeno, brez grudic, zelišča enakomerno razporejena · okus OK.
3. (delo, pogoj: st_vreck_kt > 0) Za KT napolni {st_vreck_kt} vrečk po 1 kg in jih vakuumiraj. KKT: vrečke dobro zavarjene.
4. (delo) Ostanek s polnilko napolni po 50 g v omačnice (cca {st_omacnic}), zapri in zloži v sivo košaro.
5. (delo) Nalepi nalepke z deklaracijo. Omačnice takoj odnesi v hladilnico, vrečke za KT v hladilnik v pripravljalnici. KKT: nalepke na vseh · takoj v hladilnico.
6. (pospravljanje) Počisti posodo, metlico, polnilko in prostor.

Primer preračuna: če je naročilo »KT 5 vrečk, ostalo omačnice« pri 1 šarži: 5 vrečk = 5.000 g, ostanek 12.220 g = cca 244 omačnic, nalepk 249.

### 14. Izven MVP (kasneje)
Povezava z nabavno aplikacijo (poraba surovin, samodejna nabava), stroški surovin in marže, deklaracije in tisk nalepk, mentorski listi in ocena delovne uspešnosti, grafi, angleški jezik, slike in videi postopkov, temperature in HACCP evidence.

---

## Dopolnilo 1 (Jaka, 9. 12. 2026) – upoštevaj pri nadaljnji gradnji, nič ne podiraj

1. **Zgodovina: nič se ne briše.** Plani, naloge, izvedbe, kljukice, časi, izpleni in odpisi se ob »brisanju« samo arhivirajo. Pregled preteklih tednov mora biti mogoč.
2. **Naprave:** telefon in tablica za delo, računalnik za preglede in admin (široke tabele, filtri). Postavitev naj se prilagaja velikosti zaslona.
3. **Surovine kot šifrant:** sestavina v receptu je povezana s surovino iz seznama surovin (ne prosto besedilo), da kasneje dodamo cene, stroške recepta, marže in tedenski seznam za nabavo. Cen še ne gradi, samo pripravi model.

## Dopolnilo 2 (Jaka, 9. 12. 2026) – večjezičnost

- Vsak uporabnik si v nastavitvah izbere svoj jezik: **slovenščina (sl) in angleščina (en)**. (Hindijščina je bila sprva načrtovana; Jaka jo je 9. 12. 2026 umaknil.)
- Prevedeni so vmesnik **in vsebina receptov** (imena sestavin, koraki, KKT, pripomočki).
- Admin piše recept v slovenščini; angleški prevod naredi vgrajeni prevajalnik Chroma na računalniku (Recepti → »Prevedi v angleščino«, pozneje sam ob odprtju Receptov) in ga shrani, zato ga vidijo vsi telefoni (Jaka, 20. 12. 2026). Prevedejo se samo prazna polja; admin lahko prevod popravi. Prevod s spremenjeno številko ali spremenljivko se ne shrani.
- Prevod je vezan na slovensko besedilo: če se vrstni red korakov spremeni, gre z njim; če se besedilo spremeni, se prevede znova.
- Seznam receptov je razdeljen v zložljive skupine po kategoriji; iskanje išče čez vse skupine.
- Številke in količine se ne prevajajo.
- Če prevoda ni, se prikaže slovenščina.

## Dopolnilo 3, del C (Jaka, 12. 12. 2026) – delovne vloge kot lastniki nalog in urnik

- **Delovne vloge** (Slaščičar, Glavni pripravljalec, Pripravljalec, Pomoč; admin jih dodaja, preimenuje, arhivira) so ločene od pravic admin/uporabnik. Oseba ima lahko več vlog.
- Recept ima lahko **vlogo lastnika**. Naloga jo dobi ob nastanku v planu; naloge, ki so že v planu, in proste naloge nimajo lastnika.
- Na dan naloge (za zamujene: danes): **ena** prisotna oseba z vlogo → naloga je njena brez »Prevzemi«; **več** → piše ime vloge in jo vsi vidijo v planu; **nihče** → naloga je odprta.
- Kdor koli drug jo lahko prevzame. Naloga hrani vlogo, privzetega lastnika (osebo ob prvem prevzemu) in kdo jo je končal.
- **Urnik** po vlogi ali osebi (dnevi in ure), vnesen enkrat. Urnik osebe ima prednost pred urnikom vloge; brez urnika velja oseba za prisotno. Ure so samo za prikaz.
- **Izjeme** (dopust, bolniška, prost dan, od–do) vpiše admin; veljajo takoj, tudi za že narejen plan.
- Če lastnika ni, je opozorilo pri potrditvi plana (Teden → Seznam surovin).
- Ne delamo: odvisnosti med recepti, ročni dnevni vpis prisotnosti, delovna uspešnost.

## Dopolnilo 3, del D (Jaka, 12. 12. 2026) – zaloga izdelkov in serije

- **Obhod skladišč** je naloga v planu dela (enkratna ali fiksna). Kdor ima pravico »obhod«, v njej vpiše količine po skladiščih (skladišče se nastavi pri receptu); prazno polje ostane po izračunu. Štetje se shrani enkrat; popravek je nov obhod. Iz obhoda admin z gumbom »Pripravi plan dela« dodaja naloge.
- **Zaloga** = zadnje štetje + narejeno po njem (zaključene izvedbe) − izdano po njem. Odpisov ne odšteva; popravi jih naslednji obhod.
- **Serije** so zaključene izvedbe; kar je na zalogi, pripada najnovejšim (najprej se porabi najstarejše). Rok = datum izdelave + rok uporabe iz recepta.
- **Opozorilo na rok** (prijavljenim na domačem zaslonu): pretečene serije, in tiste, ki potečejo v N dneh (nastavitve, privzeto 2) in novejše serije še ni.
- **Izdaja:** naročilo kupca ustvari nalogo »Pripravi izdajo« na dan roka (brez roka ali z zamujenim rokom: danes). Gumb »Izdano« s količino zapiše izdajo; delna izdaja pusti nalogo odprto. Takojšnja izdaja brez naročila ostane v zavihku Izdaja.
- **Zaloga surovin** (tudi embalaža in nalepke) = zadnje štetje + prejeto − poraba v zaključenih izvedbah (sestavine po receptu, material po dejansko napolnjenih kosih) − odpisi surovin (izbranih s seznama; stari vpisi s prostim besedilom po imenu iz šifranta in enaki enoti; vpisi pod »Drugo« nikoli). Stanje obstaja šele po prvem štetju ali prejemu in ni nikoli pod 0.
- **Inventura** (pravica »ureja zalogo«; gumb v zavihku Izdaja in na seznamu surovin): vpiše se samo prešteto, tudi izdelki. Razlika do izračuna se shrani.
- **Prejem:** na potrjenem seznamu surovin so vpisane naročene količine; po popravku jih »Prejeto« prišteje k zalogi. Vsaka potrditev se prejme enkrat.
- **Tedenski seznam:** »imamo« je izračunana zaloga; popravek velja kot štetje. Končane naloge niso več med »potrebno«. Pri prihodnjem tednu se v »manjka« upošteva še poraba odprtih nalog do tedna.

## Dopolnilo 3, del E (Jaka, 12. 12. 2026) – ciljna zaloga izdelkov

- (20. 12. 2026: vnos, cilj in minimum so zamenjani, glej »Ciljna zaloga iz porabe«.) **Admin → Ciljna zaloga:** za vsak izdelek (recept in embalaža) ciljna zaloga po obhodu in minimalna zaloga v enotah embalaže, neobvezno tedenska poraba. Nič se ne briše, velja zadnji vnos. Gumb »Odstrani s seznama« (z vprašanjem) izklopi cel recept; vklopi se v pregledu recepta.
- **Manjko:** na tej strani in pri »Pripravi plan dela« po obhodu piše, koliko manjka do cilja; pod minimumom »nujno«. Nalog ne dodaja sama.
- **Predlog:** ko se povprečje izdaj zadnjih 4 tednov od vpisane porabe razlikuje za več kot 15 %, predlaga novo porabo in sorazmeren cilj. Admin potrdi ali zavrne; zavrnjen predlog se vrne šele, ko se povprečje spet opazno spremeni. Samo za izdelke, ki se izdajajo vsaj 4 tedne.
- **Rok uporabe:** če je cilj večji od porabe v roku uporabe, je na kartici opozorilo (shraniti vseeno dovoli).

## Dopolnilo 3, del F (Jaka, 12. 12. 2026) – vrste nalog (1. del)

- **Recept** ima neobvezno: vrsto naloge (tedenska fiksna / ciklična / po potrebi), najmanjšo in največjo šaržo v kg in »najzgodneje na dan«. Shrani se z verzijo recepta. Polje »vrsta naloge« je v urejevalniku skrito (12. 12. 2026); shranjene vrednosti ostanejo.
- **Po obhodu** (»Pripravi plan dela«): za recepte z manjkom do ciljne zaloge predlog šarž (manjko po embalaži, zaokrožen med najmanjšo in največjo šaržo). Več šarž gre na zaporedne dni od jutri; dnevi pred »najzgodneje na dan« se preskočijo. V plan gre šele s klikom »Dodaj v plan«. Če je recept v planu že v naslednjih 7 dneh, predloga ni mogoče dodati.
- **Količino** naloge z receptom lahko admin spremeni, dokler se delo ne začne.
- **Admin → Ciklični plan:** dolžina cikla (privzeto 6 tednov), kateri teden je zdaj, prosti (rezervni) dnevi in naloge po tednu in dnevu. Naloge se v plan dodajajo same, kot fiksne. Sprememba cikla že dodanih nalog ne premakne.
- **Zaloga kot varovalka** (po obhodu, samo recepti z vpisano tedensko porabo v »Ciljni zalogi«): če zaloga ne zdrži do naslednjega termina, predlog dodatnega termina na zadnji prosti dan pred koncem zaloge (brez prostih dni: jutri). Če zdrži do termina za njim, predlog izpusta; če je do tja potrebnega manj kot 80 % planirane količine, predlog manjše šarže. Nič se ne spremeni brez potrditve. Ciklični recepti nimajo predloga po manjku do cilja.

## Dopolnilo 3, del G (Jaka, 12. 12. 2026) – oprema (ozka grla)

- **Admin → Oprema:** ime stroja, razpoložljive ure na dan, neobvezni nadomestni stroj (npr. za šoker zamrzovalnica), arhiv. Dva enaka stroja se vpišeta kot en z dvojnimi urami.
- **Korak recepta** ima lahko stroj in čas zasedenosti v minutah na eno šaržo (en stroj na korak).
- **Zasedenost po dnevih** je v Teden → Seznam surovin (kjer se potrdi plan). Štejejo vse naloge z receptom tisti dan; koraki z neizpolnjenim pogojem ne. Naloga, večja od največje šarže recepta, šteje večkrat; brez največje šarže ali brez količine enkrat.
- Prezaseden stroj je rdeč. Če ima nadomestni stroj za presežek še prostor, piše »uporabi …«. Aplikacija samo opozori: ničesar ne premakne in potrditve ne prepreči.

## Dopolnilo 3, del H (Jaka, 12. 12. 2026) – osnutek plana

- **Teden → Osnutek plana** (samo admin, za preostanek tekočega ali za naslednji teden; dnevi od jutri). Zaposleni novih nalog ne vidijo, dokler ni potrjen.
- **Vsebina:** naloge, ki so že v planu (fiksne, ciklične, izdaje, ročne), ostanejo, kjer so, in štejejo v ure. Novo: šarže iz manjka do ciljne zaloge (recepti, ki ta teden še niso v planu) in dodatni termini cikla. Manjša šarža in izpust ostaneta pri obhodu.
- **Izravnan teden:** nujne naloge (in tiste z vnaprej določenim dnevom) gredo na prvi primeren dan, ostale na najmanj zaseden dan, da se delo ne nabira proti koncu tedna. Stroji so trda omejitev (prezaseden dan se preskoči, če je kje prost).
- **Pregled tedna** (na vrhu osnutka): tabela dnevi × osebe (ure, rdeče nad mejo) in dnevi × stroji (% kapacitete). Če so presežki, pod njim »Predlogi za razbremenitev« z gumbom »Premakni« (samo za nove naloge osnutka; ničesar ne premakne sam).
- **Razporeditev:** nujne in tiste s prejšnjim rokom najprej; največ 6 ur dela na osebo na dan po standardnih časih (Admin → Nastavitve); vloge, urnik, odsotnosti, stroji in »najzgodneje na dan«. Ob več prisotnih z vlogo najmanj zasedena oseba. Recept brez vloge: kdorkoli prisoten z delovno vlogo. Kar ne gre noter, gre na najmanj zasedenega in je rdeče.
- **Skupine receptov** (samo samodejni plan: osnutek »Naslednji teden« in predlogi po štetju, ne ročno dodajanje): recept ima polje »Skupina« (npr. Ribež, Omake GN). Ko je na dan izdelava recepta iz skupine (nova ali že v planu), osnutek isti dan doda tudi druge aktivne recepte skupine, ki imajo zjutraj na ta dan manj dni zaloge, kot je meja (Admin → Nastavitve → Plan dela, ena meja za vse skupine, privzeto 5; šteje najslabša embalaža s porabo), in jih naredi do ciljne zaloge. Recept brez vpisane porabe, ki ga osnutek že ima pozneje v tednu, se premakne na ta dan. Ne doda se ciklični recept, recept, ki je ta teden že v planu, ali tak, ki ga isti dan že ima osnutek; vsak recept se doda največ enkrat. Vse kartice skupine dobijo osebo sprožilne naloge in so v dnevu zaporedoma. V pregledu osnutka (ure oseb in čas na karticah) se pri kosih iste skupine, istega dne in iste osebe priprava (najdaljša) šteje samo na prvi kartici in čiščenje (pavšal) samo na zadnji; strošek dela in marže ostanejo po času vsakega recepta posebej.
- **Urejanje:** nalogo potegneš na drug dan (ali dan in osebo izbereš z izbirnikom), odstraniš, dodaš recept (1 šarža).
- **Delovni dnevi** (Admin → Nastavitve, privzeto pon–pet): osnutek in predlogi po obhodu dajejo nove naloge samo na te dni; ročno jih admin lahko prestavi na kateri koli prihodnji dan.
- **Koledar zaprtij** (Admin → Vloge in urnik, samo admin): vpis obdobja (od–do) z vrsto zaprto, praznik, dogodek ali drugo in opisom; nič se ne briše, vnos se samo odstrani (prekliče). Zaprto in praznik zaprta pripravljalnico: ti dnevi niso delovni (osnutek plana, predlogi šarž po obhodu, drugi dan dvodnevnega recepta, fiksne naloge se ne ustvarijo; v planu je dan označen). Dogodek in drugo sta samo opomba v planu. **Večja zaloga:** če se zaprtje začne v naslednjih 7 dneh, se ciljna zaloga izdelkov poveča za (tedenska poraba / 7) × zaprti delovni dnevi (največ 14), a ne čez porabo v roku uporabe; osnutek to pokaže kot »+N zaradi zaprtja«. Porabo vzame iz cilja zaloge, sicer iz povprečja izdaj.
- **Potrdi plan:** naloge gredo v plan, osebe jih dobijo, hkrati se potrdi tedenski seznam surovin.

## Dopolnilo 3, del G2 (Jaka, 12. 12. 2026) – model koraka in oprema

- **Oprema** ima vrsto: **ozko grlo** (kapaciteta z enoto, ure na dan, nadomestni stroj) ali **pribor**. Planer upošteva samo ozka grla. Seznam pripomočkov pri receptu (postaja) ostane, kot je.
- **Korak recepta:** tip (aktivno / čakanje), najmanj oseb (0 pri čakanju), standardni čas za 1 šaržo, skaliranje, stroj z minutami in zasedeno kapaciteto, »pred tem končano« (samo koraki višje na seznamu), »lahko vzporedno z« (koraki ali drugi izdelki); pri čakanju najmanjši čas (polje timer).
- **Skaliranje:** fiksno = čas na vsako polnitev največje šarže; sorazmerno = čas × količina / osnovna šarža; po turah = čas × število polnitev stroja. Stari koraki so »fiksno« (obnašanje kot prej).
- **Standardni čas za količino** (ista funkcija za zaključek, Rezultate, planer in strošek dela): po fazah se seštejejo aktivni koraki glede na skaliranje (fiksno = enak, z največjo šaržo na vsako polnitev; sorazmerno = s količino; po turah = s polnitvami stroja). Čas po uri (primerjava) brez števila oseb; planer in strošek dela v osebo-minutah (× najmanj oseb). Koraki tipa čakanje ne štejejo ne v standard ne v izmerjeni čas.
- **Manjkajoči podatki:** če v fazi kakšnemu koraku manjka čas, ali pri »po turah« kapaciteta stroja, ali faza nima korakov, velja čas faze iz recepta × količina. Če količina ni 1 šarža, je označen »ocena«: ni rdeč in ne šteje v odstopanje ali povprečje standarda. Brez časa v receptu: »–«, strošek dela pa je nepopoln.
- **Že zaključene izvedbe:** standard in odstopanje v Rezultatih se računata ob ogledu (verzija recepta in količina izvedbe, današnja kapaciteta stroja). Shranjeni stroški se spremenijo samo ob »Preračunaj«.
- **Promet – strošek in marža:** iz dejanskega stroška serij, iz katerih je izdaja (FIFO po izdelku in embalaži), ne po današnjih cenah. Poraba, ki jo pokaže šele obhod ali inventura, zmanjša najstarejše serije (velja za izdaje po štetju). Storno vrne iste enote. Enote iz serije brez shranjenega stroška ali iz zaloge brez serije so »brez stroška« in niso v marži; serije z manjkajočo ceno so označene »nepopolno«. Urna postavka in režija se shranita ob seriji in ju »Preračunaj« ne zamenja z današnjima.
- **Meritve (Recept → Meritve, samo admin):** vsaka končana izvedba je meritev koraka: čas brez pavz (pri koraku čakanja se čakanje šteje), preračunan na 1 šaržo. Od 3 meritev naprej aplikacija predlaga mediano; admin jo potrdi ali vpiše svojo vrednost (nova verzija recepta). Meri se vedno naprej.
- **Sprememba koraka** (besedilo, tip, število oseb, skaliranje, stroj): meritve se od nje štejejo znova, stare ostanejo; vidi se datum, mediana prej in od takrat ter razlika v %.
- **Delovni način:** korak čakanja, ki teče vzporedno z drugimi izdelki in ima najmanjši čas, ima gumb »Postavi na čakanje«; pri koraku se izpišejo poznejši vzporedni koraki (»Lahko že začneš«), ko je njihovo »pred tem« končano.
- **Več dni** (Jaka, 23. 12. 2026; prej največ dva dni): vsak korak ima kljukico »Po tem koraku se nadaljuje naslednji dan«, zato ima recept poljubno število dni (falafel: namakanje → masa in peka → pakiranje). Naslednji dan je naslednji delovni dan (tudi čez vikend ali zaprtje). Koraki, ki lahko tečejo vzporedno z označenim, ostanejo isti dan. Naloga v planu je ena sama; planer, zasedenost opreme in osnutek jo razdelijo po dnevih, brez časov po korakih se standardni čas razdeli po številu aktivnih korakov. V planu dela se vidijo vsi dnevi (»2. dan«, »3. dan«), poznejši samo za ogled. Začet recept na svoj naslednji dan ni »Nujno«; »Nujno« je, če ni začet ali če je mimo tudi zadnji dan.
- **Med delom:** na zadnjem koraku dneva je namesto »Naprej« gumb »Za danes končano«: čas se ustavi. Naslednji dan lahko ▶ v planu pritisne kdorkoli; izvedba in naloga preideta na to osebo (sredi dneva je ni mogoče prevzeti).

## Dopolnilo 3, del U (12. 12. 2026) – uvoz receptov iz tabele MERITVE

- Admin → Uvoz receptov: naložiš XLSX izvoz tabele MERITVE PRIPRAVLJALNICE. »Preveri« pokaže povzetek in ničesar ne zapiše, »Uvozi« zapiše.
- Uvozijo se vsi izdelki (tudi »v merjenju«). Ponovni uvoz posodobi po Izdelek ID in Korak ID, doda nove, ničesar ne briše (vsaka sprememba recepta je nova verzija). Delo iz aplikacije se ohrani: povezave sestavin in embalaže na korake (če korak še obstaja), embalaža, prevodi nespremenjenih besedil in besedilo obstoječega koraka (če se tabela razlikuje, uvoz v povzetku opozori, pri katerem receptu in koraku); nov korak dobi besedilo iz tabele.
- Recept z istim imenom, ki je že v aplikaciji, se posodobi. Tabela določa sestavine in korake; embalaža, prevodi, vloga, vrsta naloge in ročno dodani koraki ostanejo.
- Sestavine: g in kg v grame; »kos« z opombo »cca N g« se vpiše v gramih; ostalo v kosih (tortilje, embalaža) gre med pripomočke. Manjkajoča količina je 0 g in je navedena v povzetku.
- Koraki: »OPUŠČENO« in »Združeno (…)« se ne uvozijo. Vrstni red po »#«, a nikoli pred korakom iz »pred tem končano«. Privzeto čakanje = fiksno, aktivno = sorazmerno.
- Ozko grlo iz stolpca Oprema se poveže s strojem (nov stroj dobi 8 ur na dan); zasedeno kapaciteto vpiše admin.
- Standardni čas koraka = mediana z lista Standardi.
- Meritve gredo v svojo tabelo (ne med izvedbe): štejejo v Recept → »Meritve«, ne v zalogo, rezultate ali stroške. Meritve z oznako »ni za standard« se ne uvozijo.

## Zaslon ob napaki in med nalaganjem (12. 12. 2026)

- Med nalaganjem se pokaže »Nalagam …«. Ob nepričakovani napaki se pokaže obvestilo z gumbom »Poskusi znova«; glava in meni ostaneta.

## Drobni popravki (Jaka, 12. 12. 2026)

- Gumbi na zaslonih med delom so visoki vsaj 56 px (glej `DESIGN.md`).
- Pravica »vidi cene« odpre Cenike in Promet (tudi izvoz CSV) samo za ogled; do njiju vodita gumba na zaslonu Rezultati. Kupce in cene ureja samo admin (preveri strežnik).

## Razveljavitev (Jaka, 13. 12. 2026)

- »Razveljavi« pomeni »kot da se ni naredilo«: nič se ne izbriše, a vnos nikjer več ne šteje (zaloga, poraba surovin, stroški, promet, rezultati, standardni časi). Gumb vpraša še enkrat.
- Naloga v delu ali na čakanju: izvedbo prekliče in nalogo odstrani iz plana tisti, ki jo dela, ali admin. Končana naloga: samo admin.
- Odpis: razveljavi ga admin.
- Obhoda in izdaje se tako ne razveljavlja: štetje popravi nov obhod ali inventura, izdajo storno.
- Če so bile surovine res porabljene, se ne razveljavlja, ampak vpiše odpis.

## Popravek izplena po koncu (Jaka, 21. 12. 2026)

- Pri končani nalogi z receptom (plan dela, odprta vrstica) je gumb »Popravi izplen«: odpre vnos izplena kot ob zaključku (škatle, vrečke, kosi ali teža), začne pri zadnjem vpisanem izplenu. Sme ga oseba, ki je nalogo naredila, in admin; brez časovne omejitve. Velja tudi za »Narejeno« brez aplikacije.
- V dnevnik izvedbe pride nov vnos »popravi_izplen« (stari »koncaj« ostane viden). Izplen, izplen v % in zaloga se preberejo iz izvedbe, zato se spremenijo; strošek serije dobi nov posnetek (stari ostane), enako kot pri odpisu po zaključku. Čas, koraki in komentar se ne spremenijo.

## Narejeno brez aplikacije (Jaka, 16. 12. 2026)

- Na nalogi z receptom je gumb **✓** »Narejeno«: odpre stran z vnosom izplena (isti vnos kot »Popravi izplen«, prazen; potrditev šele, ko je izplen vpisan, 22. 12. 2026). Za delo, ki je bilo opravljeno brez aplikacije. Svojo ali prosto nalogo potrdi vsak prijavljen, admin vse.
- Vpisani izplen (ne plan) gre v zalogo izdelkov, surovine se odštejejo po količini iz plana (brez nje 1 batch). Strošek dela in marža po standardnem času.
- Čas se ne meri: ni v meritvah in ne v Rezultatih. Zamujena naloga se šteje na dan iz plana. »Razveljavi« (admin) velja kot pri ostalih.

## Poenostavitev (Jaka, 14. 12. 2026) – izvedba recepta

Aplikacija zbira podatke v ozadju; zaposleni pritisne samo, iz česar nastane podatek. To poglavje ima prednost pred starejšimi opisi.

- **Pred začetkom:** sestavine z gramaturami, pripomočki, preverjanja in embalaža so samo za branje, brez kljukic. En gumb »Naprej«; ob njem se v izvedbo zapiše, kaj je bilo prikazano.
- **Med delom (prenova videza, 23. 12. 2026):** navodilo koraka je zgoraj, pod njim (na računalniku desno) seznam sestavin z velikimi grami. V seznamu so sestavine iz besedila koraka in sestavine, vezane na korak; v navodilu ostanejo imena brez gramov (vsa, tudi če jih je več zapored; beseda »sestavine« se od 28. 12. 2026 ne uporablja več). Na roko vpisane količine ostanejo v navodilu, shranjeno besedilo se ne spremeni. Vsak stavek je v svoji vrstici, prvi je največji. Pod tem »Potem« pokaže samo naslednji korak (naslov ali prvi stavek). »Prejšnji korak« in »Uredi« sta pod vsebino, v spodnji vrstici so Sestavine, Premor, Prekini, Odpis in glavni gumb.
- **Sestavine po korakih (17. 12. 2026):** sestavina ima lahko korak (`sestavine.korak_kljuc`, stalni ključ koraka). Med delom so njegove sestavine v seznamu koraka. Priprava pokaže samo sestavine brez koraka (»pred začetkom«); gumb »Sestavine« med delom pokaže vse. Sestavina brez veljavnega koraka je pred začetkom, zato se obstoječi recepti ne spremenijo. V urejevalniku ima vsaka sestavina izbiro koraka; v oknu »Sestavine« so vse sestavine recepta. Isto surovino lahko dodaš v več korakov. Ob »Naprej« na pripravi se zapišejo vse sestavine (sledljivost kot prej).
- **Embalaža po korakih (17. 12. 2026):** enako kot sestavine: embalaža ima lahko korak (`embalaza.korak_kljuc`). V oknu »Embalaža« je vsa embalaža z izbiro koraka. Med delom je v seznamu koraka ob sestavinah tudi embalaža koraka (kosi); priprava pokaže samo embalažo brez koraka. Vrstni red polnjenja (in ostanek v zadnji embalaži) ostane določen s skupnim vrstnim redom embalaže. Ob »Naprej« na pripravi se zapiše vsa embalaža.
- **Preverjanja (KKT):** samo napisana (»Preveri: …«), brez kljukic in brez vpisa številk (meje so izpisane). »Naprej« je vedno odklenjen in je zavestna potrditev; zapiše preverjanja koraka. »Ni OK« z opisom ostane.
- **Zaključek:** izplen, odpisi, komentar, »Končaj«. Izplen je ob zaključku prazen (plan je samo siv namig); »Končaj« je onemogočen, dokler ni vpisan, strežnik pa zaključek brez izplena zavrne. Vsaka embalaža s planom nad 0 mora imeti vpisano število (vpisan 0 velja, prazno ne); pri embalaži s planom 0 prazno velja 0. Brez embalaže se vpiše teža. V polje se lahko vpiše račun (`17*5`, `17x5`, `17×5`, `+`, `−`; rezultat je viden takoj; na telefonu je ob polju gumb ×). Čas proti standardu vidi samo admin.
- **Rezultati:** samo admin in oseba s pravico »vidi cene«.
- **Premor** (prej »pavza«): en gumb; čas se ne šteje. Na zaslonu premora sta »Nadaljuj« in »Na drugo nalogo«. Naloga na premoru ne šteje kot aktivna, zato se lahko začne druga; ob »Nadaljuj« aplikacija preveri, da druga ne teče. V okviru »V teku« na vrhu plana piše pri njej »Premor«; »Na drugo nalogo« vodi na plan.
- **Pozabljen odprt recept (22. 12. 2026):** ob odhodu iz aplikacije (zaklenjen telefon, druga aplikacija) čas teče naprej. Ko se oseba vrne ali odpre recept (tudi iz »V teku«) in je od zadnjega pritiska minilo več kot standard trenutnega koraka in vsaj 30 min (brez standarda 30 min), aplikacija vpraša »Si ves čas delal(a) na tem?«. »Da« čas pusti in šteje kot pritisk; »Ne« zapiše premor od zadnjega pritiska do zdaj (začetek vzame strežnik iz zadnjega zapisanega dogodka) in odpre zaslon premora. Med premorom in na čakanju ne vpraša. Zaključek računa s popravljenim časom.
- **Pomočnik:** na zaključku »Je kdo pomagal?« (ime in 10/20/30/60 min ali ves čas; največ toliko, kot je trajala izvedba). Strošek dela = čas izvedbe + čas pomočnikov. Pri receptu za 2 osebi opozorilo, če ni izbran nihče. Starejše izvedbe (brez tega podatka) se računajo kot prej, po »najmanj oseb«.
- **Predolg čas (pozabljen »Končaj«):** čas dela več kot 2-krat standard in vsaj 30 min čez (brez standarda več kot 4 ure); premori in čakanja ne štejejo. Med delom se enkrat oglasi zvok. Na planu je kartica v »V teku« rdeča z »Še delaš?« (tudi če je zaključek odprt že več kot 30 min). Zaključek vpraša »Res je toliko trajalo« ali »Pozabil(a) sem pritisniti«; brez odgovora »Končaj« ne gre. Pri pozabljenem se izmerjeni čas ne shrani (ni v Rezultatih in meritvah, strošek dela po standardu), admin v Rezultatih vidi, koliko je recept tekel. Aplikacija recepta nikoli ne konča sama.
- **Plan za zaposlenega** (pogled »Danes«): razdelki »Moje«, »Prosto«, »Delajo drugi« (ena vrstica z imenom, dotik odpre kartico) in zaprto »Končano danes«; prazni so skriti. Pri prosti današnji nalogi z receptom je glavni gumb »Začni recept« (nalogo sam prevzame), »Prevzemi za pozneje« je spodaj. Admin in ogled brez prijave ostaneta po stanjih.
- **Normativi po korakih:** pri koraku za eno osebo štejejo izvedbe brez pomočnika, pri koraku za 2 osebi samo izvedbe s pomočnikom.

## Naslednji teden (Jaka, 14. 12. 2026)

Cilj: plan nastane skoraj avtomatsko, človek samo prešteje zalogo in potrdi. Zaslon Teden → **Naslednji teden** (samo admin), trije koraki:

1. **Preštej zalogo:** odpre obhod tega tedna (če ga ni, ga doda v plan za danes). Opozori na izdelke brez ciljne zaloge.
2. **Preglej in potrdi plan:** ko je ta teden prešteto, se osnutek za naslednji teden sestavi sam (če ga še ni). Potrditev je na zaslonu Osnutek plana. Po ponovnem štetju obstoječega osnutka ne spremeni sam (ročni popravki bi izginili): dokler osnutek ni potrjen, je na obeh zaslonih rumeno opozorilo »Po tem osnutku je bilo novo štetje (datum, ura). Količine niso več prave« z glavnim gumbom »Sestavi znova« (»Potrdi« je takrat drugoten). Zaslon osnutka piše štetje, iz katerega je osnutek nastal. Potrditev osnutka je ena transakcija: ob izpadu ni v planu nobene nove naloge, osnutek ostane odprt; dvojni klik ne doda nalog dvakrat.
3. **Pošlji nabavniku:** po potrditvi surovine za naročilo, gumb »Pošlji nabavi« (odpre pripravljen mail v slovenščini, pošlje ga človek) in »Kopiraj«. Naslov, zadevo, pozdrav in podpis vpiše admin v Admin → Nastavitve → »Mail nabavi«; teden se zadevi doda sam. Na Windows se predolg seznam kopira, v mail ga človek prilepi.

**Uvoz plana:** Admin → Fiksne naloge → »Uvozi iz datoteke« vpiše stalna in ciklična opravila iz datoteke (`teden_cikla;dan;ime;kg`, prva vrstica `cikel_naslednji_teden;N`). Ime, enako receptu, postane naloga z receptom; obstoječih ne podvoji.

## Plan dela – en sam pogled (Jaka, 14. 12. 2026)

Zamenja ločena pogleda »Danes« in »Teden« ter razdelke »Moje / Prosto / Delajo drugi / Končano«.

- Ena stran za izbrani teden (prenova videza, 23. 12. 2026). Telefon in tablica: na vrhu vrstica dni (puščici za teden, dotik skoči na dan), pod njo dan pod dnevom, najprej današnji; pretekli dnevi tekočega tedna so skriti in se odprejo z dotikom v vrstici dni. Računalnik: dnevi v enako širokih stolpcih. Vidni so delovni dnevi; drug dan samo, če ima nalogo (ali je danes).
- Vrstica naloge: ime, količina, kdo oziroma stanje. V desnem kotu sta vedno vidna **▶** (začni recept, pri nalogi brez recepta prevzemi, pri obhodu odpri) in **✓** (narejeno oziroma končano, pri izdaji izdan preostanek); vsak pritisk se potrdi z »Da / Ne« v oknu čez zaslon (16. 12. 2026). Izjema (22. 12. 2026): ✓ »Končano« pri prosti nalogi (brez recepta, ni obhod ali izdaja) se naredi takoj, spodaj pa se za 8 s pokaže trak »… · Končano · Razveljavi«. »Razveljavi« vrne nalogo v prejšnje stanje (prosto ali prevzeto); sme ga, kdor je nalogo končal, do 60 s po potrditvi (strežnik preveri po svojem času), admin vedno. Ob pritisku na vrstico se pokažejo opomba in ostali gumbi; vrstica brez njih se ne odpre. »Končano« lahko potrdi tudi na odprti nalogi brez prevzema vsak prijavljen.
- Admin ima na planu samo gumb »Naslednji teden« (tam so tudi povezave na osnutek in seznam surovin tekočega tedna); kdor ima samo pravico za surovine, ima na planu »Seznam surovin«.
- Moje naloge so odebeljene. Na vrhu plana so moji odprti recepti z gumbom »Nadaljuj« in čakanja z odštevanjem; brez odprtih izvedb jih ni. Na telefonu in tablici so isti recepti tudi v traku nad spodnjo vrstico na vseh drugih zaslonih (22. 12. 2026, kot »Zdaj predvaja« v Spotifyju): ime, pri čakanju odštevanje, po izteku rdeče; en dotik odpre recept. Posebne strani »Moje naloge« ni (ukinjeno 15. 12. 2026). Zamujene naloge so na rdeči podlagi na vrhu.
- Admin premika naloge med dnevi z vlečenjem. Opozorila o roku so zložena v eno vrstico.
- `/teden` preusmeri na `/`.

## Gumb »Javi težavo« (Jaka, 19. 12. 2026)

- **Nastavitve** (Admin) so 4 zložljivi sklopi, odprt je največ eden (povezava `#nabava` odpre mail nabavi): Mail nabavi, Stroški (urna postavka, režija), Plan dela (opozorilo o roku, ure na dan, delovni dnevi), Aplikacija (gumb »Javi težavo«). Zaprt sklop kaže trenutno stanje. En gumb »Shrani nastavitve« shrani vse.
- Majhen jeziček na desnem robu vidijo vsi prijavljeni; neprijavljeni ne (ogled brez prijave ne piše v bazo). Izklopi ga admin v Admin → Nastavitve; zapisi ostanejo.
- Potek: jeziček → dotik dela, ki je narobe (ali »Ves zaslon«) → stavek → »Pošlji« → uporabnik ostane na istem mestu. Dotik med označevanjem ne sproži gumba pod prstom; označiti je mogoče tudi onemogočen gumb.
- Zapiše se: kdo, kdaj (ura strežnika), zaslon, označeni del, naprava, velikost zaslona, jezik, različica aplikacije in zadnjih 5 napak v brskalniku. Vpisane vrednosti polj se nikoli ne shranijo, samo ime polja.
- Če pošiljanje ne uspe, besedilo ostane v oknu (»Ni poslano, poskusi znova«).
- Težave prebere Claude z ukazom `/tezave`; po objavljenem popravku in Jakovem OK dobijo čas in opombo. Nič se ne briše.
- Samodejne zrušitve (21. 12. 2026): ko se zaslon zruši (stran »Nekaj je šlo narobe«), aplikacija sama zapiše v tabelo `napake`: kdo, kdaj (ura strežnika), zaslon, skrajšano besedilo napake z digestom, naprava, velikost zaslona in različica. Uporabnik ničesar ne pritisne. Brez prijave se ne zapiše nič (ogled brez prijave ne piše v bazo); brez povezave se zrušitev ne zapiše. `/tezave` te zapise prebere skupaj s težavami, enake združi (zaslon + besedilo, s številom in številom oseb) in po popravku označi kot obravnavane. Vpisane vrednosti polj se ne shranijo.

## Pakiranje in škatle (Jaka, 20. 12. 2026)

- **Embalaža recepta** ima neobvezni polji: »Kosov v vrečki« (npr. 16) in »Kosov v škatli« (npr. 112 = 7 vrečk po 16; škatla mora biti večkratnik vrečke). Prazno = ni te stopnje. Osnovna enota je vedno kos (npr. en ostrigar, 120 g); vrečka in škatla sta samo načina štetja (dopolnitev 21. 12. 2026).
- **Okno »Embalaža« v receptu** (22. 12. 2026): vidna so samo polja za zalogo in plan dela (ime, vsebina, kosov v vrečki, kosov v škatli); nalepka, korak in material so pod »Več možnosti«. Kupec in spremenljivka sta zaenkrat skrita: obstoječe vrednosti ostanejo, nova embalaža dobi kupca Taprav in spremenljivko iz imena. Ime ni obvezno: prazno ime je vsebina enega kosa (npr. »120 g«) in sledi spremembi vsebine; vrečka in škatla nista v imenu, ker se šteje v kosih.
- **Čiščenje kot pavšal** (23. 12. 2026): čiščenje se ne šteje pri vsaki nalogi posebej. Vsaka naloga z receptom dobi pavšal (Admin → Nastavitve → Plan dela, »Čiščenje (minut na nalogo z receptom)«, privzeto 5 min, 0–120). Pavšal nadomesti pospravljanje iz recepta (čas faze in koraki pospravljanja ne štejejo več): plan dela (ure oseb, osnutek) in planirani strošek dela štejeta pripravo + delo + pavšal; pri skupini receptov pavšal šteje enkrat (na zadnji kartici). Dejanski strošek dela = izmerjeni čas brez faze pospravljanje + pavšal (enkrat na nalogo, tudi s pomočniki). Primerjava s standardom (zaključek izvedbe, Rezultati, odstopanje) je samo za pripravo + delo; izmerjeno pospravljanje se pokaže brez standarda. Opozorilo »pozabljen Končaj« še vedno gleda ves izmerjeni čas. Shranjeni stroški obdržijo pavšal iz prvega izračuna (tudi ob »Preračunaj«). Recepti se ne spremenijo (polje in koraki pospravljanja ostanejo).
- **Pavšal za embalažo in nalepko** (22. 12. 2026): en znesek na pakiranje v Admin → Nastavitve → Stroški (privzeto 0 €). Velja za embalažo brez vpisanega materiala; pakiranje je vrečka, brez nje kos (delna vrečka šteje sorazmerno). Kjer je material vpisan, velja material. Šteje v planirani in dejanski strošek ter marže novih serij; pri shranjenih serijah ostane pavšal iz prvega izračuna (starejše so brez njega), tudi ob »Preračunaj« in »Popravi izplen«. Zaloge in nabavnega seznama ne spremeni.
- **Zaloga** se šteje in računa v kosih (omačnice, ostrigarji); vrečka in škatla sta samo vnos in prikaz.
- **Obhod in inventura:** pri izdelku s škatlo ali vrečko so polja po stopnjah (»škatle«, »vrečke«, »kosi«; samo tista, ki jih izdelek ima); shrani se seštevek v kosih. Na zaključku izvedbe se izplen vpiše enako (npr. 3 škatle + 2 vrečki + 3 kosi ali samo kosi).
- **Prikaz:** zraven števila je preračun, npr. »330 (2 škatli + 30)« ali »371 (3 škatle + 2 vrečki + 3)«, na obhodu, inventuri, v planu (kartice nalog, stalne in ciklične naloge), pri izbiri količine, pripravi in zaključku. Ciljna zaloga (tudi na receptu) in embalaža na pregledu recepta sta samo v kosih (28. 12. 2026). Manj kot ena škatla se ne preračuna. Na zaključku in pri izbiri količine se šteje kot doslej (+ in −), preračun je samo izpisan.
- **Stalna naloga** ima v bazi oznako »po potrebi« (za izdelavo, ki v ponedeljek lahko odpade); zaslon za to še ni narejen.

## Ciljna zaloga iz porabe (Jaka, 20. 12. 2026)

- **Vnos (Admin → Ciljna zaloga):** poraba na teden (v pakiranjih) in največ na zalogi (prostor, v kosih). Minimuma ni več na zaslonu (shranjene vrednosti ostanejo). Brez porabe velja največja zaloga kot cilj, kot doslej.
- **Iskanje in pregled recepta (Jaka, 28. 12. 2026):** na Ciljni zalogi je iskanje po receptih. Iste kartice vidi in shrani admin tudi v pregledu recepta (razdelek »Ciljna zaloga«, brez smetnjaka); neaktiven recept in recept brez embalaže razdelka nimata.
- **Cilj** = poraba v roku uporabe, skrajšanem za 2 dni rezerve (nastavitev opozorila na rok), največ za 4 tedne, zaokroženo navzgor na polne škatle, a ne čez največjo zalogo.
- **Kdaj delati:** aplikacija od zaloge dan za dnem odšteva porabo (tedenska / 7) in prišteva delo, ki je že v planu, do nedelje naslednjega tedna (čez zaprte dni dlje). Ko bi zmanjkalo, nastane okno izdelave: od prvega možnega delovnega dne do zadnjega dne pred koncem zaloge. Če cilj ne zdrži do konca, nastane več oken (večkrat na teden). Če zmanjka, preden se da narediti, je »nujno«. Kartica pokaže cilj, »zdrži do«, okna in stalne dneve.
- **Osnutek plana:** za izdelke s porabo dan v oknu izbere razporeditev (najmanj zaseden dan, ljudje, stroji), količina je za izbrani dan (dopolni vsa pakiranja recepta do cilja). Recept, ki je že v planu, se ne preskoči, ampak se njegovo delo upošteva. Ciklični recept s porabo nima dodatnega rezervnega termina. Okno, ki se konča pred tednom, gre na prvi dan kot nujno.
- **Po štetju (ponedeljek):** predlogi iz oken do konca tekočega tedna z gumbom »Dodaj v plan« (nič samodejno) in povezava na seznam surovin tega tedna.
- **Ciklični recepti:** če bi zaloga in batch presegla največjo zalogo, predlog manjšega batcha.
- **Stalna naloga »po potrebi«** (Admin → Fiksne naloge, kljukica): v planu ima oznako »po potrebi«. Na Ciljni zalogi se pri takem izdelku vpiše meja »Izpusti, če je ob štetju vsaj«. Po štetju, če je zaloga vsaj toliko, predlog »Izpusti« (Da/Ne); naloga se arhivira, nič se ne izbriše. Brez meje naloga ostane.
- **Omejitev:** količina nad največjo šaržo recepta ostane ena naloga.


## Popravki iz prve uporabe (23. 12. 2026)

- **Delo brez korakov (1. 1. 2027):** med delom ni več korakov, KKT, časovnikov in »Na čakanje«. Delovni zaslon je stran recepta (sestavine z grami in pakiranjem, embalaža, postopek kot eno besedilo); zgoraj štoparica in »Prekliči izvedbo«, spodaj Premor, Odpis in Končaj (brez Sestavine, Prekini in Uredi). Čas dela teče od začetka dela do Končaja; premor ga ustavi. Premor med delom pusti izvedbo odprto, naloga v planu dobi ▶ Nadaljuj in jo lahko nadaljuje kdo drug. Vse starejše omembe korakov med delom, KKT med delom, »Na čakanje«, »Prejšnji korak« in »Uredi korak« ne veljajo več; podatki in urejanje korakov na receptu ostanejo.

- **Nalepke** se v vmesniku ne kažejo več (pregled in urejanje recepta, priprava). Podatek pri embalaži ostane; zgornje omembe nalepk v receptu, pripravi in preračunu za zaslone ne veljajo.
- **Plan dela** nima več izbirnika »Dodeli …« na nalogi (osnutek plana in nova naloga ostaneta).
- **Priprava:** »Prekliči izvedbo« je na vrhu zaslona. **Med delom:** »Prejšnji korak« je majhen gumb levo od »Naprej« (na zaključku ostane z napisom).
- **Obvestila:** ob odprtju aplikacije prijavljeni dobi okno »Vklopim obvestila?«, dokler jih ne vklopi ali izbere »Ne zdaj« (zapomni se na napravi).
- **Ciljna zaloga:** recept se odstrani s smetnjakom zgoraj desno na kartici (z vprašanjem).
- **Okno »Embalaža«:** polje »Vsebina (g)« se imenuje »Teža enega kosa (g)«, kadar je vpisano »Kosov v vrečki«, sicer »Gramov v vrečki ali posodi (g)« (25. 12. 2026).
- **Izvedba** bere embalažo iz recepta, če je shranjena verzija recepta nima (embalaža, vpisana naravnost v bazo).

## Zaprtja, plan brez štetja, mere (24. 12. 2026)

- Ko admin vpiše zaprtje (zaprto, praznik), se odprte in prevzete naloge z zaprtih dni (od danes naprej) prestavijo na konec zadnjega delovnega dne pred zaprtjem; zaslon pove, koliko in kam. Če takega dne ni več, ostanejo. Preklic zaprtja jih ne vrne.
- »Naslednji teden« ima gumb »Dodaj recept brez štetja«: obrazec nove naloge za ponedeljek, po shranjevanju se odpre plan tistega tedna.
- Velike mere so samo na zaslonu izvedbe; drugje običajne (`DESIGN.md`).

## Vrečke v škatli (24. 12. 2026)

Pri embalaži z vrečko se vpiše »Vrečk v škatli«; shrani se kot prej v kosih (vrečk × kosov v vrečki). Brez vrečke ali če se stari vpis ne izide na cele vrečke, ostane »Kosov v škatli«.

## Popravki iz prve uporabe (25. 12. 2026)

- **Recept:** na zaslonu ni več izbirnika »Vloga lastnika naloge« ter polj »Najmanjši batch« in »Največji batch«; vrednosti v bazi ostanejo in se ob shranjevanju ne spremenijo.
- **Količina sestavine** je lahko prazna ali 0: recept se shrani, sestavina je označena »nepopolno« (urejevalnik, pregled recepta), strošek je »nepopoln« in našteje sestavino. Negativna količina se zavrne.
- **Pregled recepta:** ob naslovu je gumb »Aktiven« / »Neaktiven« (samo admin, strežnik preveri pravico); en pritisk preklopi stanje (nova verzija recepta).
- **Ciljna zaloga:** gumb »Shrani« je na kartici vedno v svoji vrstici čez vso širino.
- Neveljaven vnos količine (npr. »12a«) se zavrne. Sestavina brez količine: med delom in v pripravi piše »ni količine« (v besedilu koraka »? g«), na seznamu surovin, v opozorilu pri nabavi in v besedilu naročila je del »Brez količine (nepopolno): surovina (recept)«.


## Privzeta količina recepta (28. 12. 2026)

Na receptu je izbrana količina, ki jo je nastavil admin (»Nastavi kot privzeto količino«), sicer zadnja narejena, sicer 1 batch. Enako predlaga zaslon za začetek priprave (količina iz plana ima prednost).
