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

## Gradnja (vrstni red iz SPEC.md, poglavje 12)

- [x] 1. Prijava s PIN-om, vloge, spodnja navigacija s 6 zavihki
  - Odločitev (Jaka, 9. 12. 2026): **Plan dela je viden brez PIN-a (samo ogled)**, vse ostalo zahteva prijavo.
  - Seja 30 dni (podpisan piškotek), 5 napačnih PIN-ov → 1 min zaklepa, zavihek Admin samo za admine.
  - Telefon: spodnja vrstica; tablica/računalnik: meni na levi.
- [x] 2. Recepti: seznam in pregled recepta z izbiro količine (šarže / skupaj kg / po embalaži)
  - Preračun: `src/lib/preracun.ts` (sestavine na cel gram, najprej embalaža z naročilom, ostanek v zadnjo, nalepke, izgube % pri vpisu po embalaži).
  - Spremenljivke v korakih: `{kljuc_sestavine}` → »10.000 g kisla smetana«, `{st_<kljuc_embalaze>}` (npr. `{st_vrecka_kt}`, `{st_omacnica}`), `{st_nalepk}`, `{skupaj_kg}`.
  - Pogoj koraka: npr. `st_vrecka_kt > 0`.
- [ ] 3. Izvedba recepta: zasloni 1–4

## Naslednji korak

Gradnja 3: izvedba recepta (količina → pripravi → delovni način → zaključek), štoparica po korakih.

## Uporabni ukazi

- `npm run dev` – zaženi aplikacijo za razvoj
- `npm test` – zaženi teste
- `npm run ponastavi` – izbriši lokalne testne podatke (ob naslednjem zagonu se vnesejo znova)
