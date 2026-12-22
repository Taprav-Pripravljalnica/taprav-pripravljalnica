# Plan: čiščenje kot pavšal na nalogo

Odločitev Jake (22. 12. 2026): čiščenje se ne šteje pri vsaki nalogi posebej, ker se dela več stvari zapored in se očisti enkrat. Namesto tega velja pavšal **5 min na nalogo**, enak pri vseh.

## Kaj mora veljati
- Plan (osnutek, ure po osebah) prišteje 5 min k času vsake naloge.
- Strošek dela prišteje isti čas.
- V meritve časa ne gre (izmerjeni čas faze »pospravljanje« se ne primerja in ne vpliva na mediano standarda).
- Vrednost je nastavitev v Admin → Nastavitve (privzeto 5), ne konstanta v kodi.
- Ni blok v planu in ni pravilo »6 od 8 ur« (`maxUrNaDan` ostane, kot je).

## Kaj je odprto (odloči Jaka)
- Ali pavšal **nadomesti** čas »pospravljanje« v receptih (`stdCasPospravljanjeMin` in koraki s fazo pospravljanje) ali se mu **prišteje**? Predlog: nadomesti (sicer se čiščenje šteje dvakrat).
- Skupine receptov: pospravljanje se danes šteje enkrat na skupino. Ali pavšal velja tudi enkrat na skupino? Predlog: da.

## Kje je koda
- `src/lib/standard.ts`: `standardIzvedbe` (faza »pospravljanje«, `osebaMin`); ga kličejo `osnutek.ts`, `ceniki.ts`, `rezultati.ts`, `stroski-izvedb-streznik.ts`, `pregled-recepta.tsx`, `v-teku.tsx`, `izvedba-zaslon.tsx`, `zaslon-zakljucek.tsx`.
- `src/lib/osnutek.ts` (vrstice okoli 43, 267–290): čas skupine, pospravljanje samo na zadnjem kosu.
- `src/lib/izvedba.ts` (`casiPoFazah`), `izvedbe-streznik.ts`: izmerjene faze.
- Nastavitve: `src/lib/nastavitve-streznik.ts`, `src/app/(app)/admin/nastavitve/`, `src/lib/podatki/` (nov stolpec v `nastavitve` = nova migracija, najprej varnostna kopija `npm run kopija`).

## Past
Poskus, da standardIzvedbe fazo pospravljanje preprosto nadomesti s 5 min, je podrl 13 testov (`oprema.test.ts`, `osnutek.test.ts`, `rezultati.test.ts`, `rezultati-streznik.test.ts`, `stroski-izvedb-streznik.test.ts`). Testi opisujejo staro delovanje; po odločitvi zgoraj jih je treba posodobiti, ne zaobiti.

## Koraki
1. Odločitvi zgoraj.
2. Migracija: stolpec za pavšal v nastavitvah (privzeto 5), nastavitev v Admin → Nastavitve (sl in en besedila).
3. `standardIzvedbe` vzame pavšal kot parameter; vsi klici ga dobijo iz nastavitev.
4. Meritve: izmerjena faza pospravljanje se ne primerja s standardom.
5. Posodobi teste, `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build`, ogled na vseh širinah in v angleščini.
6. Dopolni `SPEC.md` in `PREDAJA.md`.
