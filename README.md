# Taprav Pripravljalnica

Aplikacija za pripravljalnico: plan dela, recepti po korakih (čas se meri v ozadju), odpisi, zaloga, ciljna zaloga, nabavni seznam, stroški in izdaje. Najprej za telefon (delo v kuhinji), deluje tudi na tablici in računalniku. Slovensko in angleško.

Next.js 16, React 19, TypeScript; podatki v Postgresu (na spletu Supabase, lokalno PGlite).

## Lokalni zagon

```bash
npm install
npm run dev        # http://localhost:3000, lokalna baza s testnimi podatki
npm test           # testi
npm run lint && npx tsc --noEmit && npm run build
npm run ponastavi  # izbriše lokalno testno bazo
```

Testni PIN-i so v `src/lib/podatki/testni-podatki.ts`. Skrivnosti so samo v `.env` (primer: `.env.example`), nikoli v repozitoriju.

## Dokumenti

| Datoteka | Kaj je v njej |
|---|---|
| `CLAUDE.md` | pravila dela in dnevnik odločitev |
| `NAPREDEK.md` / `NAPREDEK-arhiv.md` | stanje in odprto delo / končano delo |
| `PLAN.md` | načrt trenutne naloge |
| `SPEC.md` | kaj aplikacija dela |
| `DESIGN.md` | oblikovna pravila |
| `PREDAJA.md` | Supabase, Vercel, varnostna kopija (za programerja) |
