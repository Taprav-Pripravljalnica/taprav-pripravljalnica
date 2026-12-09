import "server-only";
import { podatki } from "@/lib/podatki";
import type { Uporabnik } from "@/lib/podatki/tipi";
import {
  casDogodkaNaStrezniku,
  stanjeIzDnevnika,
  type Dogodek,
  type DogodekVsebina,
} from "@/lib/izvedba";
import { preracunaj, type Narocilo } from "@/lib/preracun";

// Strežniški del izvedbe: preveri lastništvo, zapiše dogodke s časom
// strežnika in iz dnevnika izračuna korake, pavze in izplen.

export class NapakaIzvedbe extends Error {}

const FAZE = ["priprava", "delo", "pospravljanje"];
const PAVZE = ["malica", "pavza", "drugo"];

function stevilo(x: unknown): x is number {
  return typeof x === "number" && Number.isFinite(x);
}

/** Preveri obliko dogodka, ki ga je poslala naprava. */
export function preveriDogodek(x: unknown): Dogodek | null {
  if (!x || typeof x !== "object") return null;
  const d = x as Record<string, unknown>;
  if (typeof d.id !== "string" || !/^[0-9a-f-]{36}$/i.test(d.id)) return null;
  if (!stevilo(d.zapSt) || !stevilo(d.cas)) return null;
  const osnova = { id: d.id, zapSt: Math.floor(d.zapSt), cas: d.cas };
  let v: DogodekVsebina | null = null;
  switch (d.vrsta) {
    case "zacni_delo":
      v = {
        vrsta: "zacni_delo",
        ...(Array.isArray(d.kljukice) ? { kljukice: d.kljukice.map(String).slice(0, 200) } : {}),
      };
      break;
    case "nadaljuj":
    case "zakljucek":
    case "preklici":
      v = { vrsta: d.vrsta };
      break;
    case "zacni_korak":
      if (stevilo(d.korakSt) && FAZE.includes(d.faza as string))
        v = { vrsta: "zacni_korak", korakSt: d.korakSt, faza: d.faza as "delo" };
      break;
    case "koncaj_korak":
      if (stevilo(d.korakSt) && Array.isArray(d.kkt))
        v = { vrsta: "koncaj_korak", korakSt: d.korakSt, kkt: d.kkt.map(String).slice(0, 50) };
      break;
    case "pavza":
      if (PAVZE.includes(d.tip as string)) v = { vrsta: "pavza", tip: d.tip as "malica" };
      break;
    case "koncaj": {
      const kosi =
        d.izplenKosi && typeof d.izplenKosi === "object"
          ? Object.fromEntries(
              Object.entries(d.izplenKosi as Record<string, unknown>)
                .filter(([, n]) => stevilo(n) && n >= 0)
                .map(([k, n]) => [k, Math.floor(n as number)]),
            )
          : null;
      v = {
        vrsta: "koncaj",
        izplenKosi: kosi,
        izplenG: stevilo(d.izplenG) && d.izplenG >= 0 ? d.izplenG : null,
        komentar: typeof d.komentar === "string" ? d.komentar.slice(0, 2000) : "",
      };
      break;
    }
  }
  return v ? { ...v, ...osnova } : null;
}

function vDogodek(d: { id: string; zapSt: number; vrsta: string; podatki: Record<string, unknown>; cas: number }) {
  return { ...d.podatki, vrsta: d.vrsta, id: d.id, zapSt: d.zapSt, cas: d.cas } as Dogodek;
}

export async function zacniIzvedbo(
  u: Uporabnik,
  receptId: string,
  narocilo: Narocilo,
  planNalogaId: string | null = null,
) {
  const p = await podatki();
  const recept = await p.receptPoId(receptId);
  if (!recept || !recept.aktiven) throw new NapakaIzvedbe("Recept ne obstaja.");
  const izracun = preracunaj(recept, narocilo);
  if (izracun.skupajG <= 0) throw new NapakaIzvedbe("Količina mora biti večja od 0.");

  // Izvedba iz plana dela: naloga mora biti odprta ali prevzeta od tebe.
  if (planNalogaId) {
    const n = await p.planNalogaPoId(planNalogaId);
    if (!n || n.receptId !== receptId) throw new NapakaIzvedbe("Naloga v planu ne obstaja.");
    if (n.status === "odprto") {
      if (!(await p.prevzemiNalogo(planNalogaId, u.id))) throw new NapakaIzvedbe("Nalogo je medtem prevzel nekdo drug.");
    } else if (n.prevzelId !== u.id || n.status !== "prevzeto") {
      throw new NapakaIzvedbe(n.status === "koncano" ? "Naloga je že končana." : "To nalogo dela nekdo drug.");
    }
    await p.posodobiNalogo(planNalogaId, { status: "v_delu" });
  }

  return p.ustvariIzvedbo({
    uporabnikId: u.id,
    receptId,
    receptVerzija: recept.trenutnaVerzija,
    planNalogaId,
    faktor: izracun.faktor,
    narocilo,
    planiranoG: izracun.skupajG,
    zacetek: Date.now(),
  });
}

async function mojaIzvedba(u: Uporabnik, izvedbaId: string) {
  const p = await podatki();
  const izvedba = await p.izvedbaPoId(izvedbaId);
  if (!izvedba || izvedba.uporabnikId !== u.id) throw new NapakaIzvedbe("Izvedba ne obstaja.");
  return { p, izvedba };
}

/** Vse, kar zaslon izvedbe potrebuje ob odprtju. */
export async function naloziIzvedbo(u: Uporabnik, izvedbaId: string) {
  const { p, izvedba } = await mojaIzvedba(u, izvedbaId);
  const recept = await p.receptVerzija(izvedba.receptId, izvedba.receptVerzija);
  if (!recept) throw new NapakaIzvedbe("Verzija recepta ne obstaja.");
  const dnevnik = (await p.dogodkiIzvedbe(izvedbaId)).map(vDogodek);
  const odpisi = await p.odpisiIzvedbe(izvedbaId);
  return { izvedba, recept, dnevnik, odpisi, casStreznika: Date.now() };
}

/** Zapiše nove dogodke in ponovno izračuna izvedbo. */
export async function zapisiDogodke(u: Uporabnik, izvedbaId: string, prejeti: unknown[]) {
  const { p, izvedba } = await mojaIzvedba(u, izvedbaId);
  const dogodki = prejeti.slice(0, 500).map(preveriDogodek);
  if (dogodki.some((d) => d === null)) throw new NapakaIzvedbe("Neveljaven dogodek.");

  const obstojeci = (await p.dogodkiIzvedbe(izvedbaId)).map(vDogodek);
  const znani = new Set(obstojeci.map((d) => d.id));
  const zdaj = Date.now();
  let zadnjiCas = Math.max(izvedba.zacetek, ...obstojeci.map((d) => d.cas));

  const novi = (dogodki as Dogodek[])
    .filter((d) => !znani.has(d.id))
    .sort((a, b) => a.zapSt - b.zapSt)
    .map((d) => {
      const cas = Math.max(zadnjiCas, casDogodkaNaStrezniku(d.cas, zdaj, izvedba.zacetek));
      zadnjiCas = cas;
      const { id, zapSt, vrsta, ...ostalo } = { ...d, cas };
      delete (ostalo as { cas?: number }).cas;
      return { id, zapSt, vrsta, podatki: ostalo as Record<string, unknown>, cas };
    });

  if (izvedba.status === "koncano" || izvedba.status === "preklicano") {
    return { stanje: izvedba.status };
  }
  if (novi.length) await p.dodajDogodke(izvedbaId, novi);

  const dnevnik = (await p.dogodkiIzvedbe(izvedbaId)).map(vDogodek);
  const s = stanjeIzDnevnika(izvedba.zacetek, dnevnik);

  let izplenG: number | null = null;
  let izplenKosi: Record<string, number> | null = null;
  if (s.zakljucek) {
    const recept = await p.receptVerzija(izvedba.receptId, izvedba.receptVerzija);
    izplenKosi = s.zakljucek.izplenKosi;
    if (izplenKosi && recept?.embalaza.length) {
      izplenG = recept.embalaza.reduce((v, e) => v + (izplenKosi![e.kljuc] ?? 0) * e.vsebinaG, 0);
    } else {
      izplenG = s.zakljucek.izplenG;
    }
  }

  await p.shraniIzracunIzvedbe(izvedbaId, {
    uporabnikId: u.id,
    status: s.status,
    konec: s.konec,
    izplenKosi,
    izplenG,
    izplenPct: izplenG !== null && izvedba.planiranoG > 0 ? Math.round((izplenG / izvedba.planiranoG) * 1000) / 10 : null,
    komentar: s.zakljucek?.komentar || null,
    koraki: s.koraki,
    pavze: s.pavze,
  });
  // Naloga v planu sledi izvedbi
  if (izvedba.planNalogaId && (s.status === "koncano" || s.status === "preklicano")) {
    const n = await p.planNalogaPoId(izvedba.planNalogaId);
    if (n && n.status === "v_delu") {
      await p.posodobiNalogo(
        n.id,
        s.status === "koncano" ? { status: "koncano", koncalId: u.id } : { status: "prevzeto" },
      );
    }
  }
  return { stanje: s.status };
}

export async function dodajOdpisIzvedbe(
  u: Uporabnik,
  izvedbaId: string,
  v: { izdelekAliSurovina: string; kolicina: number; enota: "g" | "kos"; razlog: string; opomba: string },
) {
  const { p } = await mojaIzvedba(u, izvedbaId);
  return dodajOdpisPreverjeno(p, u, izvedbaId, v);
}

/** Odpis izven recepta (zavihek Odpisi). */
export async function dodajOdpisIzvenRecepta(
  u: Uporabnik,
  v: { izdelekAliSurovina: string; kolicina: number; enota: "g" | "kos"; razlog: string; opomba: string },
) {
  return dodajOdpisPreverjeno(await podatki(), u, null, v);
}

export const RAZLOGI = ["pokvarjeno", "pretecen_rok", "napaka", "test", "degustacija", "drugo"] as const;

async function dodajOdpisPreverjeno(
  p: Awaited<ReturnType<typeof podatki>>,
  u: Uporabnik,
  izvedbaId: string | null,
  v: { izdelekAliSurovina: string; kolicina: number; enota: "g" | "kos"; razlog: string; opomba: string },
) {
  const ime = String(v.izdelekAliSurovina ?? "").trim().slice(0, 200);
  if (!ime) throw new NapakaIzvedbe("Vpiši, kaj odpisuješ.");
  if (!stevilo(v.kolicina) || v.kolicina <= 0) throw new NapakaIzvedbe("Količina mora biti večja od 0.");
  if (v.enota !== "g" && v.enota !== "kos") throw new NapakaIzvedbe("Neveljavna enota.");
  if (!RAZLOGI.includes(v.razlog as (typeof RAZLOGI)[number])) throw new NapakaIzvedbe("Izberi razlog.");
  if (v.razlog === "drugo" && !String(v.opomba ?? "").trim()) throw new NapakaIzvedbe("Pri »drugo« opiši razlog.");
  return p.dodajOdpis({
    uporabnikId: u.id,
    izvedbaId,
    izdelekAliSurovina: ime,
    kolicina: Math.round(v.kolicina * 10) / 10,
    enota: v.enota,
    razlog: v.razlog as (typeof RAZLOGI)[number],
    opomba: String(v.opomba ?? "").trim().slice(0, 1000) || null,
  });
}
