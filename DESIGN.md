# Oblikovna pravila

Veljajo za vsak nov zaslon in vsako spremembo zaslona. Videz sledi Oddu (app.oddo-app.si), ne Taprav grafični podobi; Oddovega logotipa ne kopiramo.

## Barve

Določajo se samo v `src/app/globals.css`; v zaslonih brez `#…`.

| Namen | Barva | V kodi |
|---|---|---|
| Ozadje strani | `#FAF8F6` | `bg-background` |
| Kartice, stranska in zgornja vrstica, okna | `#FFFFFF` | `bg-white` |
| Obrobe (1 px) | `#E8E2D9` | `border-gray-300` |
| Besedilo / drugotno / pomožno | `#1A1A1A` / `#6B6B6B` / `#8A8A8A` | `gray-900` / `gray-600` / `gray-500` |
| Primarni gumb in potrjena izbira (bel napis) | `#1B6F7A` | `bg-green-800` |
| Aktivna navigacija (ozadje / ikona in napis) | `#F4EBE4` / `#B85C3A` | `bg-poudarek-podlaga` / `text-poudarek` |
| Napaka in rdeča pika | `#B42318` | `red-*` |
| Opozorilo ali nepokrito | svetlo rumeno | `amber-*` |
| Vikend / glava vikenda / nedelja | `#EDE5DA` / `#E0D4C3` / `#F4F2FA` | `bg-vikend`, `bg-nedelja` |

Pomenske barve samo za stanje.

## Pisava

Sofia Sans, rezerva system-ui. Brez krepkejše od 600.

| | Računalnik (od 1024 px) | Tablica | Telefon (pod 768 px) |
|---|---|---|---|
| Naslov strani | 18 / 600 | 22 / 600 | 22 / 600 |
| Podnaslov, naslov okna | 15 / 500 | 18 | 18 |
| Besedilo | 13 | 16 | 15 |
| Gumbi in polja | 10,5 / 500 | 16 / 500 | 15 / 500 |
| Napisi v spodnji vrstici | – | 12 | 12 |

Uporabi Tailwind `text-lg` za besedilo, `text-xl` za podnaslov, `text-2xl` za naslov: računalnik jih zmanjša sam. Naslov strani (`h1`) je vedno `text-2xl`, naslov razdelka ali okna (`h2`) `text-xl`; `text-3xl` in večje samo na zaslonu med receptom. Zaslon med receptom (`.delovni`) ostane velik (besedilo 16).

## Oblike in višine

- Zaobljenost: gumbi in polja 4,5 px (`rounded-xl`), navigacija in kartice 6 px (`rounded-md`), značke okrogle (`rounded-full`).
- Na telefonu: zaobljenost gumbov in polj 6 px, kartic 8 px; gumbi in polja visoki približno 40 px.
- Brez težkih senc; ločevanje z obrobo in barvo ozadja.
- Gumbi na zaslonih med delom (plan, teden, recept, izvedba, odpisi, obhod, inventura, izdaje, spodnji meni) vsaj 56 px, `min-h-14`.
- Drugje `min-h-10`: 40 px na telefonu in tablici, 33 px na računalniku.
- Razmiki 4 / 8 / 12 / 16 / 24 / 32 px (`1 / 2 / 3 / 4 / 6 / 8`); izjema so odmiki za spodnji in stranski meni.

## Gradniki

- Primarni gumb: turkizen; onemogočen ista barva, zbledela.
- Drugotni gumb: bel z obrobo, temen napis, po potrebi ikona levo (`bg-gray-200` to naredi sam).
- Polje in izbirnik: ozadje strani, obroba, napis polja nad njim.
- Iskanje: polje čez širino z lupo na levi, desno filtri. Vsako iskanje uporablja `IskalnoPolje` (`src/components/`) in `isci` (`src/lib/iskanje.ts`: brez razlike v šumnikih in črkah, več besed, odpusti tipkarsko napako, najboljši zadetki prvi); nobenih lastnih različic.
- Filtri po oddelkih: segmentni trak v enem okvirju, aktivni del turkizen. Zavihki znotraj strani: podčrtani.
- Obrazec z gumbi Shrani/Prekliči: gumbi so v `SpodnjaVrstica` (`src/components/`), vedno vidni na dnu zaslona nad spodnjo vrstico; ni treba drseti do konca. Velja za vsak obrazec, ki je lahko daljši od zaslona.
- Kartica: bela, obroba, naslov in kratek siv opis, nato vsebina. Tudi ploščice v Adminu (ikona v majhnem turkiznem kvadratu, naslov takoj pod njo, da so naslovi v isti liniji).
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

- Računalnik: leva stranska vrstica (ikona in napis, Nastavitve na dnu), zgoraj zvonec s številko in uporabniški meni.
- Glava strani: naslov levo, dejanja desno, primarno čisto desno, v isti vrstici (na telefonu gre glavni gumb pod naslov čez celo širino).
- Menjava obdobja: puščica, mesec, puščica na sredini.
- Meja za telefon: pod 768 px.
- Računalnik (od 1024 px) je za urejanje: zaslon je nadzorna plošča, ki izkoristi širino (več stolpcev, kartice ob kartici, brez ozkega stolpca `max-w-3xl`); telefon je za delo. Plan: dnevi v stolpcih (7 od 1280 px). Izjema je obrazec z enim stolpcem polj (nova naloga, izplen, nov recept, nastavitve): na računalniku največ `lg:max-w-3xl`, da polja niso raztegnjena čez ves zaslon. Seznami kartic (inventura, obhod, meritve, odpisi) gredo v 2 stolpca.
- Telefon: zaslon z gumbom za začetek dela (količina, priprava) naj gre brez drsenja na en zaslon: tesni razmiki in vrstice, naslov samo enkrat. Zelo dolgi seznami smejo drseti; takrat se pokaže znak »Še spodaj« (`SeSpodaj`). Gumb za začetek dela ni nikoli zaklenjen do konca drsenja.
- Telefon: rob strani 16 px, elementi drug pod drugim, glavni gumb čez celo širino.
- Telefon: seznam so kartice; široke primerjalne tabele drsijo vodoravno s pritrjenim prvim stolpcem.

## Spodnja vrstica (telefon in tablica, pod 1024 px)

- Lebdeča bela pilula z obrobo in mehko senco, odmik od robov; spodaj safe area, vsebina ima prostor.
- Obrisna ikona in kratek napis, `aria-label`; aktivni zavihek podlaga `#F4EBE4`, ikona in napis `#B85C3A`.
- Največ 5 mest; če je zavihkov več: Plan, Recepti, Odpisi in »Več«.
- Rdeča pika samo, kjer obvestilo že obstaja. Dotik vsaj 56 px.
- Trak »V teku« (`trak-v-teku.tsx`): nad spodnjo vrstico, ko ima oseba odprt recept; pilule z obrobo, ▶ za delo, peščena ura in odštevanje za čakanje, rdeče po izteku. Na računalniku ga ni (tam je okvir na planu).

## Vedno

- Vzorci iz znanih aplikacij da, če so vidni: trak »V teku« (Spotify), okno od spodaj, iskanje, ki odpusti napako. Ne: poteg s prstom ali dolg pritisk za dejanje (z mokro roko se sproži po nesreči, skritega nihče ne najde), dotik kamorkoli za »naprej«, točke, lestvice in všečki (pokvarijo meritve časov).
- Dejanje, ki se ga da preprosto vrniti, se naredi takoj in ponudi »Razveljavi« v temnem traku nad spodnjo vrstico (`TrakRazveljavi`, 8 s); okno »Da/Ne« samo, kjer razveljavitev ni preprosta (začetek recepta, izdaja).
- Glavni gumb med delom (`GlavniGumb`) in potrditev v planu ob pritisku kratko zavibrirata (`odziv` v `src/lib/alarm.ts`); iPhone vibracije ne podpira.

- Obrobe ob fokusu nikoli ne odstrani brez nadomestne.
- Vsak seznam in obrazec ima prazno stanje, nalaganje in napako.
- Brez nove knjižnice ali nabora komponent brez vprašanja.
- Deluje na telefonu, tablici in računalniku.
- Besedila so v `besedila.ts` in `besedila-en.ts`.
