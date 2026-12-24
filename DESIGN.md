# Oblikovna pravila

Veljajo za vsak nov zaslon in vsako spremembo zaslona. Smer »tehtalni list« (Jaka, 23. 12. 2026): belo, čisto, zelo berljivo, za starejše in mlajše; ne sme se videti, da je narejeno z AI. Način je prevzet po Receptuarju, znamka ne. Zamenja videz po Oddu. Makete: https://claude.ai/artifact/92J9jiTaQ7JrUR2KAsXaUV (smer A, vrstica dni iz smeri B).

Prenova poteka po zaslonih (`PLAN.md`, »Prenova videza«); zaslon, ki še ni na vrsti, ima lahko stare mere.

## Načela

- En glavni (poln turkizen) gumb na zaslon. V planu sta ▶ in ✓ obrobljena gumba, poln je samo »Nadaljuj« ali (admin) »Naslednji teden«.
- Najpomembnejša številka je največja na zaslonu; med receptom so to grami.
- Naloge in sestavine ločuje tanka črta, ne okvir okoli vsake. Brez senc in gradientov, veliko praznega prostora.
- Besedila so kratka. Napaka pove, kaj je narobe in kaj narediti.
- Pomen ni nikoli samo v barvi: zraven je beseda ali znak.

## Barve

Določajo se samo v `src/app/globals.css`; v zaslonih brez `#…`.

| Namen | Barva | V kodi |
|---|---|---|
| Ozadje strani, kartice, vrstice | `#FFFFFF` | `bg-background`, `bg-white` |
| Mirna ploskev | `#EFF3F3` | `bg-gray-100` |
| Črte in obrobe | `#DCE3E4` | `border-gray-300` |
| Besedilo / drugotno | `#182022` / `#525C5F` | `gray-900` / `gray-600` |
| Glavni gumb, izbrano, znaki (bel napis) | `#1B6F7A` | `bg-green-800` |
| Svetla turkizna (aktivni zavihek na računalniku, obvestilo o delu) | `#E6F1F2` | `green-100` |
| Napaka | `#B42318` | `red-*` |
| Opozorilo | `#8F4A12` na `#FFF4E8` | `amber-*` |

Opečnata ostane samo v ikoni aplikacije. Pomenske barve samo za stanje. Bledejšega besedila od drugotnega ni.

## Med delom in zunaj dela

Velike mere spodaj veljajo samo na zaslonih **po »Začni«** (izvedba recepta; ovoj z `data-delo`). Povsod drugje so običajne (Jaka, 24. 12. 2026): naslov strani 22, razdelek 18, besedilo in gumbi 16; gumbi 44 px (`min-h-14` se tam sam pomanjša, v `globals.css`). Spodnji meni in trak »V teku« ostaneta 56 px. Nič pod 16 px.

## Pisava

Atkinson Hyperlegible (prek `next/font`), rezerva system-ui. Samo debelini 400 in 700. Številke enako široke. **Nič ni manjše od 16 px, tudi na računalniku.**

| | Telefon in tablica | Računalnik (od 1024 px) |
|---|---|---|
| Naslov strani (`text-2xl`) | 28 | 28 |
| Naslov razdelka, dan, napis na glavnem gumbu (`text-xl`) | 22 | 20 |
| Besedilo, gumbi, polja (`text-lg`) | 18 | 17 |
| Drugotno besedilo, napisi pod ikonami (`text-base`) | 16 | 16 |
| Med receptom: grami (`text-grami`; pri več kot 6 vrsticah manjši) | 46 / 32 | 56 / 40 |
| Med receptom: navodilo (`text-navodilo`) | 28 | 40 |

## Oblike in višine

- Vogali: gumbi in polja 14 px, ploskve 20 px, značke okrogle.
- Gumbi med delom (izvedba recepta) vsaj 56 px, `min-h-14`; glavni gumb 60–64 px. Spodnji meni 56 px.
- Drugje vsaj 44 px, tudi ▶ in ✓ v planu na računalniku.
- Drugotni gumb: bel, obroba 2 px.
- Razmiki 4 / 8 / 12 / 16 / 24 / 32 px; rob strani na telefonu 20 px.

## Gradniki

- Primarni gumb: turkizen; onemogočen ista barva, zbledela.
- Drugotni gumb: temen napis, po potrebi ikona levo (`bg-gray-200` to naredi sam).
- Polje in izbirnik: belo, obroba 2 px, napis polja nad njim.
- Iskanje: polje čez širino z lupo na levi, desno filtri. Vsako iskanje uporablja `IskalnoPolje` (`src/components/`) in `isci` (`src/lib/iskanje.ts`: brez razlike v šumnikih in črkah, več besed, odpusti tipkarsko napako, najboljši zadetki prvi); nobenih lastnih različic.
- Filtri po oddelkih: segmentni trak v enem okvirju, aktivni del turkizen. Zavihki znotraj strani: podčrtani.
- Obrazec z gumbi Shrani/Prekliči: gumbi so v `SpodnjaVrstica` (`src/components/`), vedno vidni na dnu zaslona nad spodnjo vrstico; ni treba drseti do konca. Velja za vsak obrazec, ki je lahko daljši od zaslona.
- Kartica: samo kjer vsebina res stoji zase (npr. ploščica v Adminu); bela, obroba, naslov in kratek siv opis, nato vsebina. Ploščice v Adminu (ikona v majhnem turkiznem kvadratu, naslov takoj pod njo, da so naslovi v isti liniji).
- Skupina gumbov (npr. Uredi, Nov PIN, Pravice, V arhiv): na telefonu enakomerna mreža v 2 stolpcih, ne lomljenje v neenake vrstice.
- Vrstica z napisom in vnosom (števec, polje): če je ozko, gre napis čez celo vrstico, vnos pod njim desno, da so vsi vnosi v isti liniji.
- Seznam skupin: zložljive vrstice s puščico, ime, ure, ikona dejanja desno.
- Tabela: bela, tanke črte, vrstica približno 40 px, urejanje in brisanje kot ikoni desno.
- Značke: majhna pilula, svetlo ozadje in barven napis (mesto: turkizna).
- Okno: belo na zatemnjenem ozadju, naslov in X, spodaj desno Prekliči in primarni gumb.
- Obvestilo v strani: okvir z ikono i.
- Nalaganje: vrteč krogec in »Nalaganje …«.
- Ikone: tanke obrisne (Lucide).

## Postavitev

- Računalnik: leva stranska vrstica (ikona in napis), zgoraj uporabniški meni.
- Glava strani: naslov levo, dejanja desno, primarno čisto desno, v isti vrstici (na telefonu gre glavni gumb pod naslov čez celo širino).
- Menjava obdobja: puščica, mesec, puščica na sredini.
- Meja za telefon: pod 768 px.
- Računalnik (od 1024 px) je za urejanje: zaslon je nadzorna plošča, ki izkoristi širino (več stolpcev, kartice ob kartici, brez ozkega stolpca `max-w-3xl`); telefon je za delo. Plan: delovni dnevi v enakih stolpcih, današnji podčrtan s turkizno črto; dan, ki ni delovni, se pokaže samo, če ima nalogo. Izjema je obrazec z enim stolpcem polj (nova naloga, izplen, nov recept, nastavitve): na računalniku največ `lg:max-w-3xl`, da polja niso raztegnjena čez ves zaslon. Seznami kartic (inventura, obhod, meritve, odpisi) gredo v 2 stolpca.
- Telefon: zaslon z gumbom za začetek dela (količina, priprava) naj gre brez drsenja na en zaslon: tesni razmiki in vrstice, naslov samo enkrat. Zelo dolgi seznami smejo drseti; takrat se pokaže znak »Še spodaj« (`SeSpodaj`). Gumb za začetek dela ni nikoli zaklenjen do konca drsenja.
- Telefon, plan: na vrhu je današnji dan in vrstica dni (Pon 21, Tor 22 …), ki skoči na izbrani dan; vsi dnevi ostanejo na isti strani drug pod drugim.
- Telefon: elementi drug pod drugim, glavni gumb čez celo širino.
- Telefon: seznam so vrstice s tanko črto; široke primerjalne tabele drsijo vodoravno s pritrjenim prvim stolpcem.

## Spodnja vrstica (telefon in tablica, pod 1024 px)

- Bela vrstica čez celo širino s črto zgoraj, brez sence; spodaj safe area, vsebina ima prostor.
- Obrisna ikona in napis 16 px, `aria-label`; aktivni zavihek turkizen in krepek.
- Največ 5 mest; če je zavihkov več: Plan, Recepti, Odpisi in »Več«.
- Rdeča pika samo, kjer obvestilo že obstaja. Dotik vsaj 56 px.
- Trak »V teku« (`trak-v-teku.tsx`): nad spodnjo vrstico, ko ima oseba odprt recept (na planu ga nadomesti »Nadaljuj« na vrhu); ▶ za delo, peščena ura in odštevanje za čakanje, rdeče po izteku. Na računalniku ga ni (tam je okvir na planu).

## Med receptom

- Vrstni red: ime recepta in čas (majhna), napredek po korakih, navodilo, seznam sestavin z grami, gumbi spodaj.
- Sestavine koraka so vedno seznam: ime levo, grami desno v ravni liniji. V navodilu se grami ne ponavljajo.
- Količina ne sme nikoli izginiti: kar je v besedilu koraka, mora biti v seznamu ali v navodilu.
- Na računalniku in tablici ležeče: navodilo levo, seznam desno. Berljivo z enega metra.

## Vedno

- Vzorci iz znanih aplikacij da, če so vidni: trak »V teku« (Spotify), okno od spodaj, iskanje, ki odpusti napako. Ne: poteg s prstom ali dolg pritisk za dejanje (z mokro roko se sproži po nesreči, skritega nihče ne najde), dotik kamorkoli za »naprej«, točke, lestvice in všečki (pokvarijo meritve časov).
- Dejanje, ki se ga da preprosto vrniti, se naredi takoj in ponudi »Razveljavi« v temnem traku nad spodnjo vrstico (`TrakRazveljavi`, 8 s); okno »Da/Ne« samo, kjer razveljavitev ni preprosta (začetek recepta, izdaja).
- Glavni gumb med delom (`GlavniGumb`) in potrditev v planu ob pritisku kratko zavibrirata (`odziv` v `src/lib/alarm.ts`); iPhone vibracije ne podpira.

- Obrobe ob fokusu nikoli ne odstrani brez nadomestne.
- Vsak seznam in obrazec ima prazno stanje, nalaganje in napako.
- Brez nove knjižnice ali nabora komponent brez vprašanja.
- Deluje na telefonu, tablici in računalniku.
- Besedila so v `besedila.ts` in `besedila-en.ts`.
