// TESTNI podatki za lokalni razvoj. Niso za produkcijo.
// PIN-i spodaj so izmišljeni in služijo samo za preizkus prijave na računalniku.

import type { PodatkiSurovine, ReceptVsebina, Vloga } from "./tipi";

/** Šifrant surovin za testni recept. */
export const TESTNE_SUROVINE: PodatkiSurovine[] = [
  { ime: "Kisla smetana", enota: "g", kategorija: "Mlečni izdelki", alergeni: ["mleko"], opomba: null, prevodi: {} },
  { ime: "Majoneza", enota: "g", kategorija: "Omake", alergeni: ["jajca", "gorčica"], opomba: null, prevodi: {} },
  { ime: "Grški jogurt", enota: "g", kategorija: "Mlečni izdelki", alergeni: ["mleko"], opomba: null, prevodi: {} },
  { ime: "Drobnjak suh", enota: "g", kategorija: "Začimbe", alergeni: [], opomba: null, prevodi: {} },
  { ime: "Peteršilj suh", enota: "g", kategorija: "Začimbe", alergeni: [], opomba: null, prevodi: {} },
  { ime: "Koper suh", enota: "g", kategorija: "Začimbe", alergeni: [], opomba: null, prevodi: {} },
  { ime: "Česen v prahu", enota: "g", kategorija: "Začimbe", alergeni: [], opomba: null, prevodi: {} },
  { ime: "Sol", enota: "g", kategorija: "Začimbe", alergeni: [], opomba: null, prevodi: {} },
  { ime: "Poper", enota: "g", kategorija: "Začimbe", alergeni: [], opomba: null, prevodi: {} },
];

export const TESTNI_UPORABNIKI: { ime: string; vloga: Vloga; pin: string }[] = [
  { ime: "Jaka", vloga: "admin", pin: "1111" },
  { ime: "Vodja izmene", vloga: "admin", pin: "2222" },
  { ime: "Ana", vloga: "uporabnik", pin: "3333" },
  { ime: "Marko", vloga: "uporabnik", pin: "4444" },
  { ime: "Sara", vloga: "uporabnik", pin: "5555" },
];

export const SMETANOVA_OMAKA: ReceptVsebina = {
  stevilka: 2,
  ime: "Smetanova omaka z zelišči",
  kategorija: "Omake",
  osnovnaSarzaG: 17220,
  izgubePct: 0,
  rokUporabeDni: 14,
  shranjevanje: "Hladilnica",
  alergeni: ["mleko", "jajca", "gorčica"],
  stdCasPripravaMin: 5,
  stdCasDeloMin: 28,
  stdCasPospravljanjeMin: 7,
  aktiven: true,
  sestavine: [
    { kljuc: "kisla_smetana", ime: "Kisla smetana", kolicinaG: 10000 },
    { kljuc: "majoneza", ime: "Majoneza", kolicinaG: 5000 },
    { kljuc: "grski_jogurt", ime: "Grški jogurt", kolicinaG: 2000 },
    { kljuc: "drobnjak", ime: "Drobnjak suh", kolicinaG: 30 },
    { kljuc: "persilj", ime: "Peteršilj suh", kolicinaG: 30 },
    { kljuc: "koper", ime: "Koper suh", kolicinaG: 15 },
    { kljuc: "cesen", ime: "Česen v prahu", kolicinaG: 15 },
    { kljuc: "sol", ime: "Sol", kolicinaG: 120 },
    { kljuc: "poper", ime: "Poper", kolicinaG: 10 },
  ],
  pripomocki: ["Velika posoda", "Metlica", "Polnilka", "Tehtnica", "Vakuumirka"],
  kktPredZacetkom: ["Posoda, metlica in polnilka čiste", "Smetana in jogurt iz hladilnice"],
  embalaza: [
    {
      kljuc: "vrecka_kt",
      ime: "Vakuum vrečka 1 kg (20x30 cm)",
      vsebinaG: 1000,
      kupec: "KT",
      prioriteta: 1,
      nalepka: true,
    },
    {
      kljuc: "omacnica",
      ime: "Omačnica 50 g s pokrovom",
      vsebinaG: 50,
      kupec: "Taprav",
      prioriteta: 2,
      nalepka: true,
    },
  ],
  koraki: [
    {
      faza: "delo",
      besedilo:
        "V veliko posodo natehtaj {kisla_smetana}, {majoneza}, {grski_jogurt}, {drobnjak}, {persilj}, {koper}, {cesen}, {sol} in {poper}. Drobnjak po potrebi zdrobi v rokah.",
      pogoj: null,
      timerMin: null,
      videoUrl: null,
      stdCasMin: null,
      kkt: [],
    },
    {
      faza: "delo",
      besedilo: "Zmešaj z metlico.",
      pogoj: null,
      timerMin: null,
      videoUrl: null,
      stdCasMin: null,
      kkt: ["Homogeno, brez grudic, zelišča enakomerno razporejena", "Okus OK"],
    },
    {
      faza: "delo",
      besedilo: "Za KT napolni {st_vrecka_kt} vrečk po 1 kg in jih vakuumiraj.",
      pogoj: "st_vrecka_kt > 0",
      timerMin: null,
      videoUrl: null,
      stdCasMin: null,
      kkt: ["Vrečke dobro zavarjene"],
    },
    {
      faza: "delo",
      besedilo:
        "Ostanek s polnilko napolni po 50 g v omačnice (cca {st_omacnica}), zapri in zloži v sivo košaro.",
      pogoj: null,
      timerMin: null,
      videoUrl: null,
      stdCasMin: null,
      kkt: [],
    },
    {
      faza: "delo",
      besedilo:
        "Nalepi nalepke z deklaracijo. Omačnice takoj odnesi v hladilnico, vrečke za KT v hladilnik v pripravljalnici.",
      pogoj: null,
      timerMin: null,
      videoUrl: null,
      stdCasMin: null,
      kkt: ["Nalepke na vseh", "Takoj v hladilnico"],
    },
    {
      faza: "pospravljanje",
      besedilo: "Počisti posodo, metlico, polnilko in prostor.",
      pogoj: null,
      timerMin: null,
      videoUrl: null,
      stdCasMin: null,
      kkt: [],
    },
  ],
};
