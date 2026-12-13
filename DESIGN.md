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

| | Računalnik (od 1024 px) | Telefon in tablica (predlog, ni potrjeno) |
|---|---|---|
| Naslov strani | 18 / 600 | 22 / 600 |
| Podnaslov, naslov okna | 15 / 500 | 18 |
| Besedilo | 13 | 16 |
| Gumbi in polja | 10,5 / 500 | 16 / 500 |
| Glava tabele (siva) | 10,5 / 600 | 14 / 600 |

Uporabi Tailwind `text-lg` za besedilo, `text-xl` za podnaslov, `text-2xl` za naslov: računalnik jih zmanjša sam. Zaslon med receptom (`.delovni`) ostane velik.

## Oblike in višine

- Zaobljenost: gumbi in polja 4,5 px (`rounded-xl`), navigacija in kartice 6 px (`rounded-md`), značke okrogle (`rounded-full`).
- Brez težkih senc; ločevanje z obrobo in barvo ozadja.
- Gumbi na zaslonih med delom (plan, teden, recept, izvedba, moje naloge, odpisi, obhod, inventura, izdaje, spodnji meni) vsaj 56 px, `min-h-14`.
- Drugje `min-h-10`: 40 px na telefonu in tablici, 33 px na računalniku.
- Razmiki 4 / 8 / 12 / 16 / 24 / 32 px (`1 / 2 / 3 / 4 / 6 / 8`); izjema so odmiki za spodnji in stranski meni.

## Gradniki

- Primarni gumb: turkizen; onemogočen ista barva, zbledela.
- Drugotni gumb: bel z obrobo, temen napis, po potrebi ikona levo (`bg-gray-200` to naredi sam).
- Polje in izbirnik: ozadje strani, obroba, napis polja nad njim.
- Iskanje: polje čez širino z lupo na levi, desno filtri.
- Filtri po oddelkih: segmentni trak v enem okvirju, aktivni del turkizen. Zavihki znotraj strani: podčrtani.
- Kartica: bela, obroba, naslov in kratek siv opis, nato vsebina.
- Seznam skupin: zložljive vrstice s puščico, ime, ure, ikona dejanja desno.
- Tabela: bela, tanke črte, vrstica približno 40 px, urejanje in brisanje kot ikoni desno.
- Značke: majhna pilula, svetlo ozadje in barven napis (mesto: turkizna).
- Okno: belo na zatemnjenem ozadju, naslov in X, spodaj desno Prekliči in primarni gumb.
- Obvestilo v strani: okvir z ikono i.
- Nalaganje: vrteč krogec in »Nalaganje …«.
- Ikone: tanke obrisne (Lucide).

## Postavitev

- Računalnik: leva stranska vrstica (ikona in napis, Nastavitve na dnu), zgoraj zvonec s številko in uporabniški meni.
- Glava strani: naslov levo, dejanja desno, primarno čisto desno.
- Menjava obdobja: puščica, mesec, puščica na sredini.
- Meja za telefon: pod 768 px.

## Vedno

- Obrobe ob fokusu nikoli ne odstrani brez nadomestne.
- Vsak seznam in obrazec ima prazno stanje, nalaganje in napako.
- Brez nove knjižnice ali nabora komponent brez vprašanja.
- Deluje na telefonu, tablici in računalniku.
- Besedila so v `besedila.ts` in `besedila-en.ts`.
