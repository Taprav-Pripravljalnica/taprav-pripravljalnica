// Vsa besedila vmesnika na enem mestu. Za angleščino se kasneje doda `en`
// z istimi ključi in izbira jezika.

const sl = {
  aplikacija: "Pripravljalnica",

  zavihki: {
    plan: "Plan dela",
    mojeNaloge: "Moje naloge",
    recepti: "Recepti",
    odpisi: "Odpisi",
    rezultati: "Rezultati",
    admin: "Admin",
  },

  prijava: {
    naslov: "Vpiši PIN",
    gumb: "Prijava",
    odjava: "Odjava",
    brisi: "Briši",
    nazaj: "Nazaj na plan",
    napacenPin: (preostalo: number) =>
      `Napačen PIN. Še ${preostalo} ${preostalo === 1 ? "poskus" : preostalo === 2 ? "poskusa" : "poskusi"}.`,
    zaklenjeno: (sekund: number) => `Preveč napačnih poskusov. Poskusi znova čez ${sekund} s.`,
    preverjam: "Preverjam …",
    prijavljen: (ime: string) => `Prijavljen: ${ime}`,
  },

  ogled: {
    pasica: "Način ogleda. Za prevzem nalog in ostale zavihke se prijavi s PIN-om.",
  },

  plan: {
    danesOdprto: "Danes – odprto",
    danesVDelu: "Danes – v delu",
    koncanoDanes: "Končano danes",
    taTeden: "Ta teden",
    prazno: "Ni nalog.",
  },

  recepti: {
    prazno: "Ni receptov.",
    neaktiven: "neaktiven",
    nazaj: "Vsi recepti",
    kolicina: "Količina",
    nacini: { sarze: "Šarže", kg: "Skupaj kg", embalaza: "Po embalaži" },
    steviloSarz: "Število šarž",
    skupajKg: "Skupaj kg",
    ostanek: "ostanek",
    skupaj: "Skupaj",
    sestavine: "Sestavine",
    pripomocki: "Pripomočki",
    kktPred: "KKT pred začetkom",
    embalaza: "Embalaža",
    nalepke: "Nalepke",
    koraki: "Koraki",
    kkt: "KKT",
    preskocen: "Ta korak se pri tej količini preskoči.",
    premalo: "Naročilo po embalaži je večje od količine – kosi so zmanjšani.",
    neporabljeno: (g: string) => `Ostane ${g} g, ki ne napolni cele embalaže.`,
    alergeni: "Alergeni",
    rok: (dni: number) => `Rok uporabe: ${dni} dni`,
    shranjevanje: "Shranjevanje",
    stdCas: "Standardni čas",
    faze: { priprava: "Priprava", delo: "Delo", pospravljanje: "Pospravljanje" },
    min: (m: number) => `${m} min`,
    timer: (m: number) => `Timer ${m} min`,
    video: "Video / slika postopka",
    kupec: "Kupec",
  },

  kmalu: "Ta zavihek bo kmalu na voljo.",
};

export type Besedila = typeof sl;

/** Trenutni jezik vmesnika. */
export const B: Besedila = sl;
