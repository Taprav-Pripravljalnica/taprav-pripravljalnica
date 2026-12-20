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

## KASNEJE

- Mail brez pritiska, če se po nekaj tednih izkaže, da seznama ni treba popravljati.
- Izdaja, Rezultati, Ceniki, Promet, Uvoz cen.
- Pakiranja surovin (brez njih je naročilo v točnih gramih, ne v škatlah).
- Zvonec, iskanje s filtri, samodejni prevodi, »Razveljavi« za recept brez naloge, potisna obvestila (čakajo ključe v Vercelu).
