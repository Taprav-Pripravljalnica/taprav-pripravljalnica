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

  kmalu: "Ta zavihek bo kmalu na voljo.",
};

export type Besedila = typeof sl;

/** Trenutni jezik vmesnika. */
export const B: Besedila = sl;
