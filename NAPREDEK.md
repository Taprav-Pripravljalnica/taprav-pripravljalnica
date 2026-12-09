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
- [ ] 6. Test na računalniku (in telefonu v istem Wi-Fi)
- [ ] 7. Predaja programerju (`PREDAJA.md`)

## Naslednji korak

Korak 6: test na računalniku. Da bo kaj testirati, najprej zgradim prijavo s PIN-om, zavihke in recept od začetka do konca.

## Uporabni ukazi

- `npm run dev` – zaženi aplikacijo za razvoj
- `npm test` – zaženi teste
- `npm run ponastavi` – izbriši lokalne testne podatke (ob naslednjem zagonu se vnesejo znova)
