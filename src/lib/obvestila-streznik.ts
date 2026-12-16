import "server-only";
import { cakanjeVOzadju, stanjeIzDnevnika, vDogodek } from "@/lib/izvedba";
import { podatki } from "@/lib/podatki";
import type { PushNarocnina, Uporabnik } from "@/lib/podatki/tipi";
import { cakajoceIzvedbe } from "@/lib/izvedbe-streznik";
import { besedilaZa } from "@/lib/slovarji";

// Potisna obvestila ob koncu čakanja (ko je aplikacija zaprta).

export interface Obvestilo {
  naslov: string;
  url: string;
  oznaka: string;
}

/** Starejših čakanj ne javljamo več (npr. ko se obvestila prvič vklopijo). */
const NAJVEC_ZAMUDE_MS = 60 * 60_000;

export async function shraniNarocnino(u: Uporabnik, x: { endpoint: unknown; p256dh: unknown; auth: unknown }) {
  const veljaven = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 1000;
  if (!veljaven(x.endpoint) || !x.endpoint.startsWith("https://") || !veljaven(x.p256dh) || !veljaven(x.auth)) return;
  await (await podatki()).shraniPushNarocnino({ uporabnikId: u.id, endpoint: x.endpoint, p256dh: x.p256dh, auth: x.auth });
}

/** Potekla čakanja osebe: na zaslonu čakanja ali v ozadju (dela naslednji korak). */
async function potekla(u: Uporabnik, zdaj: number) {
  const p = await podatki();
  const seznam = (await cakajoceIzvedbe(u)).map((c) => ({ id: c.izvedbaId, ime: c.ime, razlog: c.razlog, do: c.do }));
  for (const i of await p.odprteIzvedbeUporabnika(u.id)) {
    if (i.status === "na_cakanju") continue;
    const c = cakanjeVOzadju(stanjeIzDnevnika(i.zacetek, (await p.dogodkiIzvedbe(i.id)).map(vDogodek)), zdaj);
    if (c) seznam.push({ id: i.id, ime: (await p.receptPoId(i.receptId))?.ime ?? "", razlog: "", do: c.do });
  }
  return seznam.filter((c) => c.do <= zdaj && c.do > zdaj - NAJVEC_ZAMUDE_MS);
}

/**
 * Pošlje obvestila za potekla čakanja; vsako čakanje samo enkrat.
 * `poslji` vrne false, če naprave ni več (brskalnik je naročnino preklical).
 */
export async function posljiObvestila(
  zdaj: number,
  poslji: (n: PushNarocnina, o: Obvestilo) => Promise<boolean>,
): Promise<number> {
  const p = await podatki();
  const naprave = await p.pushNarocnine();
  let poslano = 0;
  for (const u of await p.seznamUporabnikov()) {
    const njegove = naprave.filter((n) => n.uporabnikId === u.id);
    if (!u.aktiven || !njegove.length) continue;
    const B = besedilaZa(u.jezik);
    for (const c of await potekla(u, zdaj)) {
      // shortcut: označi pred pošiljanjem (brez dvojnikov); če storitev ravno takrat ne dela, se obvestilo izgubi.
      if (!(await p.oznaciPushPoslano(`${c.id}:${c.do}`))) continue;
      const o = { naslov: B.izvedba.opozoriloKonec(c.ime, c.razlog), url: `/izvedba/${c.id}`, oznaka: c.id };
      for (const n of njegove) {
        if (await poslji(n, o)) poslano++;
        else await p.izklopiPushNarocnino(n.endpoint);
      }
    }
  }
  return poslano;
}
