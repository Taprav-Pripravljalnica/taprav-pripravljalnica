# Taprav Pripravljalnica – pravila za Claude

@AGENTS.md

Aplikacija za pripravljalnico: plan dela, recepti po korakih, odpisi, rezultati, stroški, izdaje.

| Datoteka | Kaj je v njej |
|---|---|
| `CLAUDE.md` | pravila dela in dnevnik odločitev (ta datoteka) |
| `NAPREDEK.md` | stanje in odprto delo |
| `NAPREDEK-arhiv.md` | končano delo (zgodovina; beri samo po potrebi) |
| `SPEC.md` | kaj naj aplikacija dela |
| [`DESIGN.md`](DESIGN.md) | oblikovna pravila; preberi pred vsako spremembo zaslona, upošteva jih vsak nov zaslon |
| `PREDAJA.md` | navodila programerju (Supabase, Vercel) |

## Kako delamo

Za popravke brez baze veljajo pravila vodje (dnevnik, 25. 12. 2026), tudi če spodaj piše drugače.

1. Pred nalogo preberi `CLAUDE.md` in `NAPREDEK.md`, po potrebi ustrezni del `SPEC.md`.
2. Pred spremembo kode povej v 3–5 alinejah, kaj boš spremenil (**tudi v bazi**), in počakaj na Jakov »OK«. Izjema: `/tezave` manjše popravke brez baze naredi in objavi sam (glej skill).
3. En korak naenkrat. Nič obstoječega ne podiraj.
4. Jaka ni programer: piši slovensko, kratko, brez žargona. Kar lahko narediš sam, naredi sam. To velja tudi za Supabase in Vercel (migracije, urniki, ponovna objava): naredi v brskalniku (Claude in Chrome, tam je Jaka prijavljen), ne daj mu navodil. Nevarne spremembe baze še vedno samo z OK in kopijo. Gesel, ključev in skrivnosti Claude ne vpisuje: za to pripravi skripto, ki jih da v odložišče, da Jaka samo prilepi. Preden napišeš, da dostopa ni, preveri (ekipe v Vercelu, vabila v Gmailu). Če je potreben programer, sporočilo sam pripravi in ga po Jakovem OK pošlji iz Outlooka; ne daj mu besedila, da ga posreduje.
5. Vsako novo delo Claude sam zažene v novem pogovoru (seji) z najprimernejšim modelom (glej »Kateri model«). Vsaka naloga dobi svojo vejo in ločeno delovno kopijo (nikoli ne delaj naravnost na `main`). Po preizkusih (glej »Preverjanje pred 'narejeno'«) vejo sam pošlji na GitHub in Jaku daj povezavo do predogleda; če predogled ni dostopen, spremembo pokaži lokalno. Na `main` (Vercel objavi v živo) gre šele po Jakovem »OK«. Če kakšen preizkus ne uspe, ne objavi. Predogled uporablja isto bazo kot prava aplikacija. Če je v spremembi nova migracija, mora biti zagnana na Supabase **pred** preizkusom in objavo; dokler je spletna verzija samo testna, povej, katero je treba zagnati, ko gre v pravo uporabo, pa počakaj na potrditev.
6. Na koncu povej, kako Jaka spremembo preizkusi, in kaj ni bilo preverjeno.
7. Če navodilo v teh datotekah nasprotuje nalogi, se ustavi in vprašaj (ne izbiraj sam).
8. Brez nove knjižnice brez vprašanja (vsaka je nekaj, kar je treba vzdrževati).

## Kateri model

**Zaenkrat vse na Sonnetu, tudi baza** (dnevnik, 25. 12. 2026); spodnje o Opusu zdaj ne velja.

- **Večja naloga** (nova funkcija, več korakov, sprememba baze): glavni pogovor je Opus. Naredi `PLAN.md`, odloči o bazi in strukturi, korake izvede sam in po vsakem preveri teste.
- **Manjši popravek**: glavni pogovor je Sonnet, medium (`.claude/settings.json`). Če se zatakne (isti preizkus ali napaka dvakrat ne uspe), to pove Jaku in predlaga nov pogovor z Opusom.
- Če teče Sonnet, naloga pa je večja, to povej Jaku, preden začneš (model pogovora izbere on).
- Nova tema = nov pogovor: Claude ga zažene sam, z modelom po pravilih zgoraj (manjši popravek Sonnet medium, večja naloga Opus).
- **Brez pomočnikov**: ne zaganjaj podagentov (`izvajalec`, Agent z drugim modelom), razen če Jaka to izrecno zahteva. Samo zagon pomočnika stane približno 100.000 žetonov (meritev 21. 12. 2026).
- **Glavni pogovor je vodja** (23. 12. 2026): delo preda novi seji z najcenejšim modelom, ki ga še zanesljivo opravi; sam napiše nalogo, preveri rezultat in poroča. Drobnosti (vprašanje, vrstica v dokumentih) naredi sam, ker bi nova seja stala več.

## Kaj sproti beležiš

- **Odločitev ali novo pravilo** → vrstica v »Dnevnik odločitev« spodaj, takoj ko jo Jaka pove. Če se odločitev spremeni, dodaj novo vrstico in pri stari pripiši »(zamenjano, datum)«.
- **Odprto delo** → `NAPREDEK.md`. **Končano** (šele, ko je preverjeno) → odstrani iz `NAPREDEK.md` in dodaj na konec `NAPREDEK-arhiv.md` kot `[x]` z datumom.
- **Sprememba delovanja** → popravi tudi opis v `SPEC.md`, da se datoteke ne razhajajo.
- **Nova migracija ali nastavitev strežnika** → dopolni `PREDAJA.md`.
- Ne podvajaj: ista stvar je zapisana na enem mestu. Gesel, ključev in pravih PIN-ov ne zapisuj nikamor.

## Pravila aplikacije

- **Nič se ne briše**, samo arhivira. Recept ob shranjevanju dobi novo verzijo, dnevnik dogodkov izvedbe je trajen (za nazaj mora biti vidno, kako je bilo narejeno).
- **Brez PIN-a je viden samo plan dela** (ogled). Vse drugo preveri prijavo in pravice na strežniku (skrit gumb v brskalniku ni zaščita).
- Cene, stroške, marže in promet vidi samo admin ali oseba s pravico `vidi_cene` (poslovno občutljivi podatki).
- Manjkajoča cena ni 0 €: prikaži opozorilo »nepopolno« (sicer so stroški videti prenizki).
- Čas beleži strežnik (ura na napravi je lahko napačna). Izvedba mora delovati tudi brez povezave (delo se ne sme ustaviti, ko pade signal).

## Pravila kode

- Do baze samo prek `src/lib/podatki/` in samo na strežniku (pravice se preverijo na enem mestu). Izvedba je ena: `postgres/`. Lokalno in v testih teče na PGlite (Postgres v pomnilniku), na spletu na Supabase; skupen test je v `pogodba.ts`. Več vpisov, ki sodijo skupaj, gre v `vTransakciji`.
- Sprememba baze = samo **nova** datoteka v `supabase/migrations/` (lokalna baza jo zažene sama). Obstoječih migracij ne spreminjaj (na Supabase so že zagnane).
- Nevarne spremembe baze (brisanje, preimenovanje ali spreminjanje obstoječih podatkov) samo po Jakovem izrecnem OK in po varnostni kopiji.
- Besedila vmesnika v `src/lib/besedila.ts` (sl) in `src/lib/besedila-en.ts` (en), ne neposredno v zaslone.
- Vsako iskanje po seznamu uporablja `IskalnoPolje` in `isci` iz `src/lib/iskanje.ts`; svojega filtriranja z `includes` ne piši.
- Gumbi obrazca (Shrani, Prekliči) gredo v `SpodnjaVrstica`, da so vedno vidni; obrazec, ki zahteva drsenje do gumba, ni dokončan.
- Imena v kodi in komentarji so slovenski.
- Zasloni morajo delovati na telefonu, tablici in računalniku.

## Preverjanje pred »narejeno«

- `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build`
- Pri spremembi zaslona vedno ogled v brskalniku na **vseh** širinah (telefon 375 px, tablica 768 px, računalnik od 1024 px) **in v angleščini** (izbira jezika v meniju pod ikono osebe); preveri tudi, da nova besedila obstajajo v `besedila.ts` in `besedila-en.ts`. Če česa ni bilo mogoče preveriti, to povej. Testni PIN-i: `src/lib/podatki/testni-podatki.ts`.

## Znane napake agenta

Napaka pride sem, ko se ponovi drugič; ob tretji ponovitvi jo prepreči s testom, lint pravilom ali hookom (tega agent ne more spregledati). Ena vrstica: napaka in kako prav.

- (še ni nobene)

## Zavrnjene ideje

Ne predlagaj znova, razen če se razlog spremeni. Vrstica, ki ne drži več, se izbriše.

- Skill OpenDesigner za `DESIGN.md`: pravila so napisana ročno, dodatno orodje ni potrebno.
- `CLAUDE.md` po podmapah: projekt je dovolj majhen za eno datoteko.
- Samodejno preračunavanje še neprevzetih nalog ob novih nalogah (15. 12. 2026): zaenkrat ne; zaposleni si delo razporejajo po planu, tiho premikanje bi jih zmedlo.

## Dnevnik odločitev

Starejše odločitve so pri posameznih korakih v `NAPREDEK-arhiv.md` in v dopolnilih v `SPEC.md`.

| Datum | Odločitev (Jaka) |
|---|---|
| 12. 12. 2026 | Pavza je en gumb brez razloga; zabeležita se samo začetek in konec. |
| 12. 12. 2026 | »Na čakanje« je ločeno od pavze: to je čakanje izdelka, ne pavza osebe. |
| 12. 12. 2026 | Ena aktivna naloga na osebo, ostale na čakanju s timerjem. Ko poteče: zvok, vibracija, naloga na vrh »Moje naloge«. |
| 12. 12. 2026 | Jezika sta samo slovenščina in angleščina; drugih ne pripravljamo. |
| 12. 12. 2026 | Projekt ima `CLAUDE.md` s pravili; odločitve se sproti beležijo sem. |
| 12. 12. 2026 | Navodila za Dopolnilo 3 (deli A–H) so na Google Drive; seznam dokumentov je v `NAPREDEK.md`. |
| 12. 12. 2026 | KKT se nikoli ne potrdi samodejno. Po »Ni OK« (obvezen opis) se delo lahko nadaljuje brez potrditve admina. Številčne KKT so samo v korakih. (zamenjano, 14. 12. 2026) |
| 12. 12. 2026 | Delovne vloge: kdor nima urnika, velja za prisotnega; ure urnika so samo za prikaz; naloge, ki so že v planu, ne dobijo lastnika za nazaj. Več prisotnih z isto vlogo → naloga ostane na vlogi. |
| 12. 12. 2026 | Objava se vedno naredi po Claudovih preizkusih, brez dodatnega vprašanja. (zamenjano, 16. 12. 2026) |
| 12. 12. 2026 | Spletna verzija je zaenkrat samo testna: objavi se lahko tudi pred zagonom migracije na Supabase. |
| 12. 12. 2026 | Del D: obhod je naloga v planu dela (brez svoje tabele), iz nje se pripravi plan. Zaloga izdelkov = zadnje štetje + narejeno (samodejno iz izvedb) − izdaje; obhod preveri in popravi, kar je vmes odšlo. Izdelki izven obhoda se štejejo ob mesečni inventuri. |
| 12. 12. 2026 | Modeli: Sonnet medium za vse; za bazo in kadar se zatakne, pomočnik Opus medium. (zamenjano, 12. 12. 2026) |
| 12. 12. 2026 | Popravek »koliko imamo« na seznamu surovin velja kot štetje in popravi zalogo. Pri seznamu vnaprej se upošteva še poraba odprtih nalog do tistega tedna. |
| 12. 12. 2026 | Modeli (varčevanje s tokeni): Sonnet medium za vse, tudi za bazo; pomočnik Opus medium samo, kadar se zatakne. (za večje naloge zamenjano, 19. 12. 2026) |
| 12. 12. 2026 | Osnutek plana: naloge, ki so že v planu, ostanejo, kjer so, in štejejo v ure; osnutek razporeja samo nove. |
| 12. 12. 2026 | Osnutek plana: ob več prisotnih z isto vlogo predlaga najmanj zasedeno osebo in ji ob potrditvi nalogo dodeli (v osnutku jo admin lahko pusti na vlogi). |
| 12. 12. 2026 | Delovni dnevi so nastavitev v aplikaciji (trenutno pon–pet, lahko se spremeni). |
| 12. 12. 2026 | Standardni čas koraka: aplikacija predlaga mediano, admin jo potrdi ali sam vpiše svojo vrednost. |
| 12. 12. 2026 | Meritve tečejo vedno (tudi po 3 meritvah). Ob spremembi koraka se zgodovina ne izbriše: vidi se, kdaj je bil korak spremenjen in kako se je od takrat spremenil čas. |
| 12. 12. 2026 | Razdelitev recepta na dva dni (čakanje čez noč) se mora narediti – zapisana je med odprtimi nalogami v `NAPREDEK.md`. |
| 12. 12. 2026 | Končano delo se vedno prestavi v `NAPREDEK-arhiv.md` (zgodovina ostane); v `NAPREDEK.md` je samo stanje in odprto. |
| 12. 12. 2026 | Ogled brez prijave ne sme nikoli ničesar zapisati v bazo. Fiksne naloge se ustvarijo ob prijavi in ob ogledu prijavljenega, največ 8 tednov naprej. |
| 12. 12. 2026 | Standardni čas se računa na količino po skaliranju korakov. Strošek dela v osebo-minutah. Čakanje ne šteje ne v standardnem ne v izmerjenem času. Pri manjkajočih podatkih velja čas recepta × količina z oznako »ocena«. |
| 12. 12. 2026 | Promet: strošek in marža iz dejanskega (ne planiranega) stroška serij po FIFO. Poraba, ki se pokaže ob obhodu, najprej zmanjša najstarejše serije. |
| 12. 12. 2026 | Izdaj, vpisanih pred obhodom, obhod ne popravlja za nazaj (strošek in marža ostaneta). |
| 12. 12. 2026 | Oblikovna pravila so v ločeni datoteki `DESIGN.md`; `CLAUDE.md` kaže nanjo. |
| 12. 12. 2026 | Gumbi na zaslonih med delom (tudi v planu) so visoki vsaj 56 px. |
| 12. 12. 2026 | Pravica »vidi cene« odpre Cenike in Promet samo za ogled; urejanje ostane adminu. |
| 12. 12. 2026 | Polje »vrsta naloge« na receptu je skrito; podatki se ne brišejo. |
| 13. 12. 2026 | Odpis se izbere s seznama; česar ni na njem, se vpiše pod »Drugo« z opozorilom, da se ne odšteje od zaloge, in admin te vpise vidi. Stari odpisi ostanejo, kot so. |
| 13. 12. 2026 | Spremembe z odpisi (migracija 024) se ne objavijo na `main`, dokler migracije niso zagnane na Supabase. Pred zagonom: preveriti stanje in podatke, narediti varnostno kopijo, počakati na OK. |
| 13. 12. 2026 | Dizajn celotne aplikacije sledi Oddu (app.oddo-app.si), ne Taprav grafični podobi; Oddovega logotipa ne kopiramo. Spodnja vrstica po referenci (Instagram) je nadgradnja. Pravila za telefon in tablico so predlog, še niso potrjena. (zamenjano, 23. 12. 2026) |
| 13. 12. 2026 | Potrjeno: pravila dizajna so v obstoječem `DESIGN.md`; male računalniške mere šele od 1024 px (tablica ostane pri večjih); gumbi zunaj dela so na računalniku visoki 33 px. (mere zamenjane, 23. 12. 2026) |
| 13. 12. 2026 | Spodnja vrstica: Plan, Moje naloge, Recepti, Odpisi in »Več« (Izdaja, Rezultati, Admin); na tablici velja spodnja vrstica, stranski meni šele od 1024 px. Zvonec in iskanje s filtri za zdaj izpustimo. |
| 13. 12. 2026 | Na karticah nalog v planu piše samo, kaj nastane (kosi in embalaža), brez skupne teže. Količina se pri receptu izbere vedno (privzeto 1 šarža). (privzeta izbira zamenjana, 13. 12. 2026) |
| 13. 12. 2026 | Pri izbiri količine je »Po embalaži« prvi in privzet (kosi iz 1 batcha). V vmesniku se »šarža« imenuje »batch«. |
| 13. 12. 2026 | Ikona aplikacije je `ikona.svg` z Google Drive (odložišče s kljukico na opečnati `#B85C3A`); vrstica na vrhu telefona je iste barve. Gumbi ostanejo turkizni. |
| 13. 12. 2026 | Surovine z isto vsebino so združene (odvečne arhivirane): česen granulat/suh = česen v prahu, vsa smetana = smetana za stepanje, temna čokolada = čokolada 52 %, moka = moka T500, rjava čebula = čebula. Sveže, suhe in zamrznjene oblike ostanejo ločene. |
| 13. 12. 2026 | »Razveljavi«: v delu ga lahko naredi lastnik ali admin (naloga gre iz plana), končano nalogo in odpis samo admin; nič se ne izbriše, a nikjer ne šteje. |
| 13. 12. 2026 | Izbira jezika ni v zgornji vrstici, ampak v meniju pod ikono osebe (in na prijavi), brez znaka 文A. |
| 14. 12. 2026 | Zaposleni ne vidijo Rezultatov (tudi svojih ne). Aplikacijo poenostavimo, da zaposlenim vzame manj časa. |
| 14. 12. 2026 | Aplikacija naj podatke (kaj in koliko, stroški, odpis, normativi, pravi recept) zbira v ozadju; zaposleni pritisne samo, iz česar nastane podatek. |
| 14. 12. 2026 | KKT so pri koraku samo napisane (»Preveri okus«), brez kljukic; »Naprej« je zavestna potrditev. »Ni OK« ostane. Tudi številčna preverjanja so samo napisana, brez vpisa. |
| 14. 12. 2026 | Besedilo trenutnega koraka med delom je na telefonu 24 px (prej 32); na tablici in večjih ostane 40. Pred začetkom ni kljukic pri sestavinah in postaji. Komentar zaposlenega po končani nalogi ostane. |
| 14. 12. 2026 | Zaposleni v planu vidi ves plan dela (ne samo svojih nalog), ker si nekatere naloge lahko sami izberejo. |
| 14. 12. 2026 | Pavza se imenuje »Premor« in je en gumb; med premorom gre lahko na drugo nalogo, čas prve se ne šteje. Malica ni ob stalni uri, zato se ne odšteva samodejno. Vse med delom naj bo čim lažje in samodejno, ker ljudje pozabljajo pritiskati. |
| 14. 12. 2026 | Zaslon z gumbom za začetek dela (količina, priprava) naj na telefonu gre na eno stran; pravilo je v `DESIGN.md`. |
| 14. 12. 2026 | Dve osebi na receptu: za izvedbo je odgovoren eden; pomočnik se ne pridružuje med delom, ampak se ob zaključku vpiše (kdo, koliko časa). Pozabljen premor aplikacija preveri ob zaključku, če je trajalo precej dlje kot običajno. |
| 14. 12. 2026 | Plan za zaposlenega: »Moje«, »Prosto«, »Delajo drugi«, »Končano«; pri prosti nalogi z receptom je glavni gumb »Začni recept«. Recept za 2 lahko dela ena oseba – pomočnik ni obvezen. |
| 14. 12. 2026 | Sestava plana: v četrtek se napiše plan za cel naslednji teden, iz njega mora nastati nabavni seznam, ki se samo posreduje nabavniku. Količine so večinoma vsak teden enake, pri nekaterih stvareh se prej preveri zaloga. |
| 14. 12. 2026 | Cilj: plan dela naj nastane skoraj avtomatsko; človek samo preveri zalogo in potrdi. |
| 14. 12. 2026 | Sestava plana: en zaslon »Naslednji teden« (pot A). |
| 14. 12. 2026 | Stalna opravila in oba cikla se vpišejo, kot so predlagani v `plan-vnos.csv`; popravki pozneje. |
| 14. 12. 2026 | Plan dela je ena sama stran (brez zavihkov Danes in Teden): teden, dan pod dnevom, ena naloga = ena vrstica, gumbi se pokažejo ob pritisku. Zaposlenemu so njegove naloge odebeljene; razdelki Moje, Prosto, Delajo drugi odpadejo. |
| 15. 12. 2026 | V pečici je naenkrat samo en recept (ni skupne polnitve; zmanjkalo bi pladnjev), zato se časi v istem stroju seštevajo – tako je prav. Pečici sta dve (konvektomat za majhne GN in pečica 60×40); vsak recept se peče v svoji. |
| 15. 12. 2026 | Zavihka »Moje naloge« ni več: njene podatke (odprti recepti, čakanja z odštevanjem) kaže okvir »V teku« na vrhu plana. Zamenja odločitvi o spodnji vrstici (13. 12.) in o nalogi na vrh »Moje naloge« (12. 12.). Spodaj: Plan, Recepti, Odpisi in »Več«. |
| 16. 12. 2026 | Med receptom: »Na čakanje« je samo gumb v koraku s čakanjem (ne v spodnji vrstici); »Premor« samo med delom. Prejšnji koraki se ne kažejo, je pa gumb za korak nazaj. |
| 16. 12. 2026 | Količina iz plana dela se ob začetku recepta ne izbira. Plan: brez ponavljanja v kartici, pri prostem receptu samo »Začni recept«, admin ima samo gumb »Naslednji teden«. Čas priprave se še meri (dva zaslona ostaneta). |
| 16. 12. 2026 | Delo, narejeno brez aplikacije, se na nalogi samo potrdi (»Narejeno«): gre v zalogo, čas se ne meri, za marže velja standardni čas, v meritve ne gre. |
| 16. 12. 2026 | Pozabljen »Končaj«: meja je 2-krat standard in vsaj 30 min čez (brez standarda 4 ure). Zaposleni ob zaključku izbere »res je trajalo« ali »pozabil sem« (čas ne šteje). Recept se nikoli ne konča sam. Zamenja vprašanje o pozabljenem premoru (14. 12.). |
| 16. 12. 2026 | Plan: pri vsaki nalogi sta v desnem kotu vedno vidna samo znaka ▶ in ✓ (ne v spustnem delu), vsak pritisk se potrdi; enako pri vseh vrstah nalog. |
| 16. 12. 2026 | Med čakanjem lahko dela naslednji korak istega recepta, odštevanje teče naprej. Potisna obvestila (opozorilo tudi izven aplikacije) naj se omogočijo. |
| 16. 12. 2026 | Nevarne spremembe baze samo z izrecnim OK in po varnostni kopiji; pred objavo se preveri tudi `npm run build`. |
| 16. 12. 2026 | Nastavitve v Supabase in Vercel (migracije, urniki, objava) naredi Claude sam v brskalniku; Jaka samo tisto, česar Claude ne sme (gesla, ključi). |
| 16. 12. 2026 | Potrditev za ▶ in ✓ v planu je okno čez zaslon (pop up), ne vrstica pod nalogo. |
| 16. 12. 2026 | Sporočila programerju pripravi Claude sam (po OK ga pošlje iz Outlooka); Jaka jih ne posreduje ročno. |
| 16. 12. 2026 | Vsaka sprememba se naredi v svoji veji; na `main` gre šele po Jakovem preizkusu in »OK«. (za popravke brez baze zamenjano, 25. 12. 2026) |
| 17. 12. 2026 | Vsaka nova naloga se zažene kot ločena seja z lastno vejo (vidna v stranski vrstici Clauda z ikono veje), ne v istem pogovoru. |
| 17. 12. 2026 | Gumb za shranjevanje v obrazcu je vedno viden (prilepljen na dnu zaslona), ne na koncu drsenja; velja povsod. |
| 17. 12. 2026 | Fiksne naloge: pri vsakem dnevu svoj gumb »Dodaj«, urejanje in prestavljanje na drug dan; »✕« samo skrije nalogo (v ozadju arhiv), obnove ni. |
| 17. 12. 2026 | Koledar zaprtij (Admin → Koledar): zaprto in praznik zaprta pripravljalnico (dnevi niso delovni v planu, osnutku, predlogih in fiksnih nalogah); dogodek in drugo sta samo opomba. Pred zaprtjem (začne se v naslednjih 7 dneh) se ciljna zaloga poveča za dnevno porabo × zaprti delovni dnevi, omejeno z rokom uporabe. |
| 17. 12. 2026 | Pravilo: pri vsaki spremembi zaslona se vedno preveri tudi ostale širine (telefon, tablica, računalnik) in angleški jezik, ne samo tiste, na kateri je delo nastalo. |
| 17. 12. 2026 | Vsa iskanja so enako dobra kot pri receptih (skupno polje in `isci`): brez razlike v šumnikih, več besed, odpusti tipkarsko napako, najboljši zadetki prvi. Pravilo velja za vsako novo iskanje. |
| 17. 12. 2026 | Koledar zaprtij je del strani »Vloge in urnik« (Admin), brez svoje ploščice. Računalnik je za urejanje, telefon za delo: od 1024 px so zasloni nadzorne plošče (več stolpcev, ves prostor), na telefonu in tablici ostane kot prej. Plan: dnevi v stolpcih (7 od 1280 px). (število stolpcev zamenjano, 23. 12. 2026) |
| 17. 12. 2026 | Urejanje med delom: gumb »Uredi« ob Premor popravi besedilo trenutnega koraka (nova verzija recepta). Sme ga, kdor ima pravico »ureja recepte« (nova pravica; admin jo ima vedno). Med urejanjem teče premor, zato se čas ne šteje. Samo v slovenščini. |
| 18. 12. 2026 | Uvoz prodaje iz Mikrograma in RVC je razveljavljen (koda in tabele na Supabase); razlog: Jaka je zahteval. Migracije 028–030 ostanejo v repozitoriju, tabele izbriše migracija 032. |
| 18. 12. 2026 | Vse do zdaj v živi aplikaciji je bilo testiranje: reset na svežo. Izbrisani plan, osnutki, zaloge, izvedbe (z meritvami iz aplikacije), cilji, zaprtja; ostanejo recepti, surovine, kupci, oprema, vloge, uporabniki, nastavitve, fiksne naloge in uvožene meritve (`uvoz_meritve`). Kopija v shemah `kopija_20261218` in `kopija_20261218b` na Supabase (Free nima varnostnih kopij). |
| 19. 12. 2026 | Gumb »Javi težavo« vidijo vsi prijavljeni, neprijavljeni ne. Svoj gumb v aplikaciji; komentarji na Vercelu in zunanja storitev so zavrnjeni. Claude težave bere z `/tezave`. |
| 19. 12. 2026 | »Javi težavo«: jeziček na sredini desnega roba, izklop v Admin → Nastavitve (zapisi ostanejo). Migracije se na Supabase zaganjajo z `supabase db query --file`, nikoli z `db push`. |
| 19. 12. 2026 | Modeli: večje naloge vodi Opus (načrt, baza, pregled), korake izvaja Sonnet kot pomočnik. Manjše popravke še naprej dela Sonnet sam. (zamenjano, 21. 12. 2026) |
| 20. 12. 2026 | Ob startu so v aplikaciji samo funkcije, ki jih res rabimo (MVP); ostalo se skrije, koda in podatki ostanejo. Obseg je v `PLAN.md`. |
| 20. 12. 2026 | Nabavni seznam in vse, kar potrebuje samodejni plan dela, je v MVP. Seznam gre po mailu takoj, ko je plan za naslednji teden narejen. |
| 20. 12. 2026 | Oprema ostane vidna v Adminu: plan iz nje računa ozka grla. Naslov, zadeva, pozdrav in podpis maila nabavi se urejajo v Admin → Nastavitve. |
| 20. 12. 2026 | Prevod receptov v angleščino naredi vgrajeni prevajalnik Chroma na računalniku admina in se shrani; brez AI storitve in brez ključa. |
| 20. 12. 2026 | Recepti so v zložljivih skupinah po kategoriji; iskanje gre čez vse skupine. |
| 20. 12. 2026 | Modeli: pomočniki dobijo samo velike korake; majhne naloge dela Sonnet sam v novem pogovoru; nova tema = nov pogovor. Dopolni odločitev z 19. 12. (pomočniki zamenjani, 21. 12. 2026) |
| 20. 12. 2026 | Claude ne zaganja ločenih sej (Jaka, 17. 12.); nov pogovor za novo temo odpre Jaka sam. (zamenjano, 22. 12. 2026) |
| 20. 12. 2026 | `/tezave`: najprej se pregledajo vse odprte težave in Claude sam presodi vrstni red (nekatere se rešijo že z drugo); popravlja se po eno, po vsakem popravku se preostale ponovno presodijo. Zamenja »ena težava naenkrat« spodaj. |
| 20. 12. 2026 | `/tezave`: vedno ena težava naenkrat (zamenjano, 20. 12. 2026); težava se označi kot rešena takoj, ko je popravek objavljen na `main`, brez čakanja na Jakovo potrditev (če ne deluje, jo Jaka javi znova). |
| 20. 12. 2026 | Manjše spremembe zaslona brez baze (npr. popravki iz `/tezave`) gredo po preizkusih takoj na `main`, brez Jakove potrditve. Sprememba baze, večja nova funkcija in nevarne spremembe še vedno samo po OK. Dopolni odločitev z 16. 12. |
| 20. 12. 2026 | Nastavitve so 4 zložljivi sklopi (Mail nabavi, Stroški, Plan dela, Aplikacija), odprt največ eden, en Shrani; svinčnik po sklopih kot pri receptih tu ni smiseln. Iz Admina se ne premakne nič (Cikel ostane skupaj s cikličnimi nalogami). |
| 20. 12. 2026 | Pregled recepta je edina stran za recept: ureja se po sklopih (svinčnik), brez ločenega dolgega obrazca. Nov recept nastane s podvajanjem obstoječega. |
| 20. 12. 2026 | Seznam receptov: neaktivni recepti so v lastnem sklopu »Neaktivno« (zadnji), vidi ga samo admin; iskanje išče čez vse. |
| 20. 12. 2026 | Ciljna zaloga: gumb »Odstrani s seznama« (z vprašanjem) izklopi cel recept (»Recept je aktiven«), ne samo embalaže; nič se ne izbriše, vklopi se v pregledu recepta. |
| 20. 12. 2026 | Zaloga se šteje v četrtek (iz nje nastane plan) in v ponedeljek (plan lahko dopolni z dodajanjem). |
| 20. 12. 2026 | Izdelkov se naredi toliko, kolikor dopuščajo poraba, rok uporabe in prostor; pri dolgem roku za približno mesec vnaprej. Večina ima največjo zalogo. |
| 20. 12. 2026 | Ameriška solata: stalen batch, tretja izdelava v tednu je po potrebi in odpade, če se je porabilo malo. |
| 20. 12. 2026 | Štejejo se polne škatle in kosi; škatla ima lahko vrečke, vrečka kose. Načrt je v `PLAN.md`. |
| 20. 12. 2026 | Načrt »Ciljna zaloga in pakiranje« (P1–P7 v `PLAN.md`) je potrjen, z rezervo 2 dni pri roku in zaokroževanjem na polne škatle. Ostanek izven polne škatle se šteje v pakiranjih (pri browniju vrečke). |
| 20. 12. 2026 | Izdelava po zalogi: aplikacija določi okno (do dne pred koncem zaloge), dan v njem izbere najbolj ugoden plan dela, ne zadnji delovni dan. |
| 21. 12. 2026 | Repozitorij ostane javen (Jaka). Za ta projekt ne velja globalno pravilo »repozitoriji morajo biti zasebni«: o javnem repozitoriju ne opozarjaj. Vsebina receptov in normativov (poslovna skrivnost) v repozitorij še vedno ne spada; v njem je samo koda. |
| 21. 12. 2026 | Pakiranje v treh stopnjah (težava E, ostrigar): osnovna enota je kos, vrečka (»Kosov v vrečki«) in škatla (»Kosov v škatli«, večkratnik vrečke) sta načina štetja; vnos »škatle + vrečke + kosi« ali samo kosi, tudi pri zaključku izvedbe. Zaloga in izdaje ostrigarja so v kosih. |
| 21. 12. 2026 | Skupine receptov: recept ima polje »Skupina«; samodejni plan na dan recepta iz skupine doda še recepte skupine pod mejo dni zaloge (ena nastavitev, privzeto 5) ali brez porabe pod ciljem, do ciljne zaloge, ista oseba. Priprava in pospravljanje skupine štejeta enkrat (samo ure v osnutku). Ročno dodajanje tega ne sproži. |
| 21. 12. 2026 | `/tezave` dela samostojno: vrstni red, manjše popravke brez baze, objavo na `main` in označitev rešenih naredi brez vprašanja; spremembe baze, podatkov, večje funkcije in nejasne težave zbere v končni povzetek. Težave, ki po presoji ni napaka, ne zapre sam (zapre jo Jaka). Dopolni odločitve z 20. 12. |
| 21. 12. 2026 | Zaslon »Začetek priprave«: kjer se količina izbira, so pod izbiro vidne sestavine za izbrano količino (kot na strani recepta); pri količini iz plana jih ni. Zamenja stavek v `SPEC.md`, da seznama sestavin na tem zaslonu ni. Tanja ima pravico »ureja recepte« (za popravke besedila med delom). |
| 21. 12. 2026 | Izplen končane naloge se lahko popravi za nazaj (gumb »Popravi izplen« v planu dela): sme oseba, ki je nalogo naredila, in admin, brez časovne omejitve. Popravek je nov vnos v dnevniku izvedbe (stari ostane); izplen, zaloga in strošek serije (nov posnetek) se preračunajo; čas in koraki ostanejo. Zamenja »končana naloga: samo admin« samo pri izplenu; »Razveljavi« ostane samo admin. |
| 21. 12. 2026 | Povratna zanka: aplikacija sama zapiše zrušitve zaslona v tabelo `napake` (brez prijave nič), `/tezave` jih bere skupaj z javljenimi težavami; bere ga Jaka ročno (ukaz), ne samodejno po urniku (zamenjano, 22. 12. 2026). Poslovni pregled podatkov (časi, odpisi, zaloga) šele po nekaj tednih podatkov (`PLAN.md`, KASNEJE). |
| 21. 12. 2026 | Brez pomočnikov (podagentov): zagon enega stane približno 100.000 žetonov, razlika med stopnjami učinka pa je pri majhni nalogi pod 1 % (meritev 21. 12.). Večje naloge vodi in izvede Opus sam, manjše Sonnet medium; ko se Sonnet zatakne, predlaga nov pogovor z Opusom. Zamenja pomočnike iz odločitev z 12., 19. in 20. 12. |
| 22. 12. 2026 | `/tezave` se zažene samodejno: opravilo po urniku v Claude aplikaciji, pon–pet ob 15:00 (po izmeni), Sonnet. Najprej samo prešteje težave in zrušitve, nove od zadnjega pregleda; če jih ni, se konča. Zamujen zagon teče samo še isti dan, sicer se preskoči (popravki ne gredo v živo med izmeno). Obvestilo ob vsaki težavi in GitHub so zavrnjeni. Zamenja »ročno« iz 21. 12. |
| 22. 12. 2026 | Ena podatkovna plast: SQLite je odstranjen, lokalno teče isti Postgres (PGlite) kot na spletu. |
| 22. 12. 2026 | Prijava: po 5 napačnih poskusih zaklep 1 minuto, nato dvakrat dlje do 15 minut; nov PIN odjavi druge naprave. Testna PIN-a ostaneta za testiranje. |
| 22. 12. 2026 | Plan se osveži samo, ko se kaj spremeni (kratek podpis stanja vsakih 10 s), in vsakih 5 minut. |
| 22. 12. 2026 | Po novem štetju se osnutek plana ne sestavi sam; zaslon opozori in ponudi »Sestavi znova«. |
| 22. 12. 2026 | Ponovni uvoz receptov: besedilo in povezave iz aplikacije imajo prednost pred tabelo. |
| 22. 12. 2026 | Varnostna kopija žive baze je skripta na Jakovem računalniku (`npm run kopija`), dnevno ob 14.30; plačljivega paketa Supabase zaenkrat ne kupimo. |
| 22. 12. 2026 | Testi tečejo na GitHubu ob vsakem push; `/tezave` pred objavo počaka nanje. |
| 22. 12. 2026 | Popravke po pregledu celega projekta je po Jakovem naročilu delal vsak nov Sonnet v svojem pogovoru, vodil jih je en pogovor; to velja za to nalogo, splošno pravilo o ločenih sejah ostane. (splošno pravilo zamenjano, 22. 12. 2026) |
| 22. 12. 2026 | Vsako novo delo Claude sam zažene v novem pogovoru (seji) z najprimernejšim modelom: manjši popravek Sonnet medium, večja naloga Opus. Zamenja odločitev z 20. 12. (»Claude ne zaganja ločenih sej«). |
| 22. 12. 2026 | UI/UX po uporabi: vrstni red izplen → začetek dela z enim pritiskom → pozabljen odprt recept (`PLAN.md`). |
| 22. 12. 2026 | Začetek dela z enim pritiskom (točka 2): »Začni izvedbo« na receptu in ▶ v planu naravnost ustvarita izvedbo in odpreta pripravo; zaslon »Začetek priprave« ostane samo brez količine. Priprava ima »Naprej« namesto »Začni delo«. Zamenja »dva zaslona ostaneta« iz 16. 12. (čas priprave se še meri). |
| 22. 12. 2026 | UI/UX po uporabi, Jaka je odločitve prepustil Claudu: izplen s številčno tipkovnico in gumbom ×, ✓ v planu odpre stran za izplen; začetek dela brez vmesnega zaslona, priprava je prvi korak z »Naprej« (čas priprave se še meri); ob odhodu iz aplikacije se čas ne ustavi, ob vrnitvi po dolgem času brez pritiska aplikacija vpraša in »Ne« ustavi čas ob zadnjem pritisku (čas strežnika). Podrobno v `PLAN.md`. |
| 22. 12. 2026 | Popravke po pregledu celega projekta je po Jakovem naročilu delal vsak nov Sonnet v svojem pogovoru, vodil jih je en pogovor; to velja za to nalogo, splošno pravilo o ločenih sejah ostane. |
| 22. 12. 2026 | Čiščenje: pavšal 5 min na nalogo, enak pri vseh (nastavitev v Admin → Nastavitve); plan ga prišteje k času naloge in v strošek dela, v meritve časa ne gre. Ni blok in ne pravilo »6 od 8 ur«. Sestavina ima izbiro g ali kos (izjema od »samo gramov«, obstoječi podatki ostanejo v gramih); pri izbiri količine je predlagani batch označen. Izvedba v ločenih pogovorih. |
| 22. 12. 2026 | Vzorci iz znanih aplikacij (Jaka: »naredi vse«): trak »V teku« nad spodnjo vrstico na vsakem zaslonu (Spotify), kratek tresljaj ob glavnem gumbu in potrditvi v planu. Brez potega s prstom, dolgega pritiska, točk in lestvic (pravilo v `DESIGN.md`). »Razveljavi« namesto okna pri ✓ čaka na Jakovo odločitev, ker spremeni odločitvi s 13. in 16. 12. |
| 22. 12. 2026 | »Razveljavi« namesto okna pri ✓: počakamo teden uporabe v kuhinji. Če ljudje okno »Da/Ne« potrjujejo brez branja, se zamenja. (zamenjano, 22. 12. 2026) |
| 22. 12. 2026 | »Razveljavi« zdaj (Jaka): ✓ pri prosti nalogi se naredi takoj, trak »Končano · Razveljavi« 8 s; kdor je končal, sme razveljaviti 60 s, admin vedno. ▶ in izdaja ostaneta z oknom »Da/Ne«. Zamenja okno pri ✓ (16. 12.) in dopolni »končano razveljavi samo admin« (13. 12.) za teh 60 s; »Razveljavi« v kartici (iz plana) ostane samo admin. |
| 23. 12. 2026 | Čiščenje: pavšal nadomesti čas pospravljanja v receptih (ne prišteje se mu); pri skupini receptov velja enkrat na skupino. Dopolni odločitev z 22. 12. |
| 23. 12. 2026 | Delo vedno opravijo nove seje z najprimernejšim modelom, pazi se na stroške; glavni pogovor je njihov vodja. Dopolni odločitev z 22. 12. |
| 23. 12. 2026 | Prenova videza: po vsakem koraku vodilni pogovor po uspešnih preizkusih sam objavi na `main`, brez dodatnega OK; V5 gre v živo z V6. Nevarne spremembe baze še vedno samo z OK. |
| 23. 12. 2026 | Recept čez več dni (falafel: namakanje, masa in peka, pakiranje): pri koraku samo kljukica »Po tem koraku se nadaljuje naslednji dan«, brez drugih pogojev; vikend je lahko vmes. Naslednji dan lahko nadaljuje kdorkoli. Naj ostane enostavno. |
| 23. 12. 2026 | Pregled dizajna (Jaka: »stvari niso v linijah«, »delaj vse avtomatsko, za vse imaš OK«): poravnava in enotnost po `DESIGN.md`, pravila dopolnjena tam; videz (barve, pisava) ostane po Oddu. (zamenjano, 23. 12. 2026) |
| 23. 12. 2026 | Prenova videza po načinu Receptuarja, smer »tehtalni list« (A) z vrstico dni iz smeri B; izbiro je Jaka prepustil Claudu. Zamenja videz po Oddu (13. 12.). Belo, Atkinson Hyperlegible, najmanj 16 px povsod (tudi računalnik), turkizna ostane, opečnata samo v ikoni. Brez spremembe baze in brez nove knjižnice. Pravila v `DESIGN.md`, koraki v `PLAN.md`. |
| 23. 12. 2026 | Plan (Jaka): na telefonu so vse naloge enake, vsaka z ▶ in ✓; na računalniku samo delovni dnevi, vikend le, če je na njem naloga. Med receptom so največji grami sestavin. |
| 23. 12. 2026 | Iz prve uporabe (težave): v planu ni izbirnika »Dodeli …«, nalepk v vmesniku ni več, ob odprtju aplikacije se ponudi vklop obvestil. Podatki ostanejo. |
| 24. 12. 2026 | Ob vpisu zaprtja (zaprto, praznik) gredo odprte naloge z zaprtih dni na zadnji delovni dan pred njim, da zaloga vseeno je. |
| 24. 12. 2026 | Na »Naslednji teden« se lahko recept doda v plan brez štetja. |
| 24. 12. 2026 | Velike mere (naslovi, gumbi 56 px) samo po »Začni«; povsod drugje običajne (gumbi 44 px), ker se tam telefon bere v miru. Zamenja »vsaj 56 px tudi v planu« (12. 12.) in mere zunaj dela (23. 12.). |
| 24. 12. 2026 | Embalaža ostane, nalepke ne. |
| 24. 12. 2026 | Embalaža: ko je vpisana vrečka, se pri receptu vpiše število vrečk v škatli (kose izračuna aplikacija). Škatla je za štetje zaloge, vrečka za pakiranje. |
| 25. 12. 2026 | Glavni pogovor je vodja, ne izvajalec: kode ne piše sam, vsako nalogo odda v svojo sejo in vejo (Haiku drobni popravki, Sonnet zasloni in logika, Opus baza, varnost, zahtevne odločitve), rezultat sam preveri. Popravke zaslonov in logike brez baze po preizkusih sam objavi na `main` in začne naslednjo nalogo. Baza in podatki v njej, večje funkcije zunaj `PLAN.md`, knjižnice, nakupi in pošta sodelavcem samo z OK. Jaku ne naroča preizkusov. (modeli zamenjani, 25. 12. 2026) |
| 25. 12. 2026 | Ko vodilni pogovor postane predrag, to sam pove po dokončani nalogi, posodobi predajo in predlaga `/clear` v istem pogovoru. |
| 25. 12. 2026 | Zaenkrat se vse dela na Sonnetu (isti model kot vodilni pogovor), tudi baza. Vodja sme popravljene težave po objavi v živi bazi sam označiti kot rešene, tudi v prihodnje; vse drugo z bazo samo z OK in kopijo. |
| 25. 12. 2026 | Na receptu se vloga lastnika ter najmanjši in največji batch ne uporabljajo (polja skrita, podatki ostanejo). Recept se sme shraniti brez količine sestavine; manjkajoče mora biti vidno kot nepopolno. |
| 25. 12. 2026 | Brownie: v vrečki je 9 kosov. |
| 25. 12. 2026 | Embalaža: pri izdelkih po kosih se vpiše teža enega kosa, pri ostalih, koliko gramov je v vrečki ali posodi. |
| 28. 12. 2026 | Izjema z 25. 12. ostane: vodja po objavi sam označi popravljene težave v živi bazi kot rešene. |
| 28. 12. 2026 | Poleg Clauda lahko dela tudi Codex (na drugem računalniku), da varčujemo porabo. Nikoli dva na istih datotekah hkrati; Codex objavi na `main` samo po Jakovem OK (`AGENTS.md`). |
| 28. 12. 2026 | Zaslon Priprava na začetku dela ostane (kljub javljeni težavi, da ni potreben). |
| 28. 12. 2026 | Privzeta količina recepta je tista, ki jo nastavi admin na receptu, sicer zadnja narejena. |
| 28. 12. 2026 | Razdelek »Pripomočki« se na zaslonih izvedbe ne prikazuje več (Priprava, seznam sestavin med delom, zapis začetka dela); podatki na receptu ostanejo. |
| 28. 12. 2026 | Nov recept: poleg kopiranja obstoječega naj bo tudi možnost praznega recepta. Odločitev iz 20. 12. se s tem spremeni; implementacija še ni narejena. |
| 31. 12. 2026 | Poenostavitev obstoječe aplikacije po načrtu Pripravljalnica: obstoječa aplikacija ostane (prijava, videz, baza in podatki), skrije pa se vse razen receptov, tedenskega plana, naročanja surovin in Admin → Uporabniki. Skrito = ni gumba, stran in podatki ostanejo. Na `main` šele po Jakovem OK. |
| 1. 1. 2027 | Tedenski plan je samo seznam nalog po dnevih, brez prevzema (brez gumbov Prevzemi/Sprosti in brez imen); navadna naloga se konča neposredno s ✓. Koda in podatki prevzema ostanejo. |
| 1. 1. 2027 | Recept: sestavine v gramih (kosi ostanejo v kosih), pri sestavini pakiranje surovine in količina na 1 kos izdelka; postopek kot eno golo besedilo. Urejanje recepta ostane. |
| 1. 1. 2027 | Naročanje surovin: kljukica »Imamo« ob surovini (samo za prikaz seznama, nič se ne shrani), vnos količine »Imamo« ostane za delno zalogo. Kar ostane neodkljukano, je seznam za naročilo s celotno količino »Potrebno«. |
| 1. 1. 2027 | Ukaz `/pripravljalnica` (skill v `.claude/skills/pripravljalnica/`): ob zagonu prebere načrt in stanje, pregleda odprte težave v Supabase, naredi naslednji korak in ga po uspešnih preizkusih objavi na `main` brez dodatnega OK, da Jaka sproti preizkusi v živo. Spremembe baze in podatkov še vedno samo z OK. |
| 1. 1. 2027 | Odzive uporabnikov (težave in zrušitve) `/pripravljalnica` bere iz projekta `pripravljalnica-kopija` (testna kopija), ne iz žive baze. |
| 1. 1. 2027 | `/pripravljalnica` odprte težave rešuje po eno in vsako popravljeno v bazi kopije označi kot rešeno. |
| 1. 1. 2027 | Prekinitev sredi dela: gumb »Prekliči izvedbo« je tudi na vrhu delovnega zaslona recepta (z vprašanjem »Res prekličeš to izvedbo?«). Naloga gre nazaj v plan kot odprta, čas se ne šteje. |
| 1. 1. 2027 | Delo po receptu brez korakov: med delom je ista stran kot recept (sestavine, postopek kot eno besedilo), gumbi Premor, Odpis, Končaj in zgoraj Prekliči izvedbo. KKT preverjanja, časovniki in čakanje se med delom ne uporabljajo več. Večdnevni recept: premor in naslednji dan nadaljevanje iste izvedbe; čas se šteje le, ko delaš. Načrt v `PLAN.md`. |
| 2. 1. 2027 | Na receptu se skrijeta »Ciljna zaloga« in »Meritve«, na Pripravi preverjanja (KKT) pred začetkom, pri novi nalogi »Obhod skladišč«; napis za neprijavljene ne omenja prevzema. Strani in podatki ostanejo. |
