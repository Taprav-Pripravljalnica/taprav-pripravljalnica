# Oblikovna pravila

Veljajo za vsako spremembo zaslona. Razlog je zapisan ob pravilu.

## Splošna

- Obrobe ob fokusu nikoli ne odstrani brez nadomestne (sicer s tipkovnico ne veš, kje si).
- Ena lestvica razmikov: 4 / 8 / 12 / 16 / 24 / 32 px, v Tailwindu `1 / 2 / 3 / 4 / 6 / 8`; brez naključnih px (enaki razmiki dajo miren zaslon). Izjema so odmiki za spodnji in stranski meni.
- Ena poudarjena barva; pomenske barve samo za stanje (barva mora nekaj povedati).
- Vsak seznam in obrazec ima izpisano prazno stanje, nalaganje in napako (uporabnik mora vedeti, kaj se dogaja).
- Brez nove knjižnice ali nabora komponent brez vprašanja (vsaka je nekaj, kar je treba vzdrževati).

## Najina

- Barve se določajo samo v `src/app/globals.css` (ena sprememba velja povsod); v zaslonih brez `#…`.
- Poudarjena barva je modrozelena (`green-*`). Terakota (`--poudarek`) je samo za aktivni zavihek.
- Stanja: rdeča = nujno ali napaka, jantarna = opozorilo.
- Topla kremna podlaga, bele kartice, bež robovi, zaobljeni vogali (videz po taprav.si).
- Pisava Space Grotesk, brez krepkejše od 600.
- Gumbi in povezave so visoki vsaj 40 px, `min-h-10`; gumbi na zaslonih med delom (plan, teden, recept, izvedba, moje naloge, odpisi, obhod, inventura, izdaje, spodnji meni) vsaj 56 px, `min-h-14` (tipka se s prstom v kuhinji).
- Deluje na telefonu, tablici in računalniku.
- Besedila so v `besedila.ts` in `besedila-en.ts` (aplikacija je dvojezična).
