// Ciljna zaloga recepta iz porabe, roka uporabe in prostora ter okna izdelav. Čista logika brez baze.

import { dodajDni } from "./datum";

const NAJVEC_DNI = 28; // zaloga za največ 4 tedne
const NAJVEC_IZDELAV = 7;
const EPS = 1e-9;

export interface EmbalazaVhod {
  kljuc: string;
  stanje: number;
  porabaTeden: number | null; // null = ni vpisana: embalaža se ne računa
  najvec: number; // 0 = brez omejitve
  vSkatli: number | null;
}

export interface VhodCilja {
  dan: string; // danes
  konec: string; // zadnji dan, ki ga mora zaloga pokriti
  dnevi: readonly string[]; // urejeni datumi od jutri do `konec`, ko se sme delati
  rokDni: number | null;
  rezervaDni: number;
  embalaze: readonly EmbalazaVhod[];
  planirano: readonly { datum: string; kosi: Readonly<Record<string, number>> }[];
}

export interface OknoIzdelave {
  od: string;
  do_: string;
  nujno: boolean; // zmanjka, preden se da narediti
}

export interface IzracunCilja {
  cilji: Record<string, number>; // samo embalaže s porabo
  zdrziDo: Record<string, string | null>; // null = zdrži do `konec`
  izdelave: OknoIzdelave[];
}

const sPorabo = (e: EmbalazaVhod): e is EmbalazaVhod & { porabaTeden: number } => e.porabaTeden !== null;

/** Navzgor na polne škatle (če so), a nikoli čez največjo zalogo. */
function vSkatle(n: number, e: EmbalazaVhod): number {
  const poSkatlah = e.vSkatli && e.vSkatli > 0 ? Math.ceil(n / e.vSkatli) * e.vSkatli : n;
  return e.najvec > 0 ? Math.min(poSkatlah, e.najvec) : poSkatlah;
}

/** Cilj embalaže: poraba za rok uporabe (brez 2 dni rezerve, največ 4 tedne), na cele kose in škatle. */
export function ciljEmbalaze(e: EmbalazaVhod & { porabaTeden: number }, rokDni: number | null, rezervaDni: number): number {
  const dni = rokDni === null ? NAJVEC_DNI : Math.min(rokDni - rezervaDni < 1 ? rokDni : rokDni - rezervaDni, NAJVEC_DNI);
  return vSkatle(Math.ceil((e.porabaTeden / 7) * dni - EPS), e);
}

function dnevi(od: string, do_: string): string[] {
  const r: string[] = [];
  for (let d = od; d <= do_; d = dodajDni(d, 1)) r.push(d);
  return r;
}

/** Zaloga zjutraj `datum` (po planiranem tega dne, pred porabo), brez nove izdelave. */
function zalogaZjutraj(v: VhodCilja, e: EmbalazaVhod & { porabaTeden: number }, datum: string): number {
  const dodano = v.planirano.filter((p) => p.datum <= datum).reduce((s, p) => s + (p.kosi[e.kljuc] ?? 0), 0);
  // poraba od jutri do dneva pred `datum`; za danes ali prej je ni
  const dniPorabe = Math.max(0, dnevi(dodajDni(v.dan, 1), dodajDni(datum, -1)).length);
  return e.stanje + dodano - (e.porabaTeden / 7) * dniPorabe;
}

/** Dni zaloge zjutraj `datum` (najslabša embalaža s porabo > 0); Infinity, če nobena embalaža nima porabe. */
export function dniZaloge(v: VhodCilja, datum: string): number {
  return Math.min(Infinity, ...v.embalaze.filter(sPorabo).filter((e) => e.porabaTeden > 0).map((e) => zalogaZjutraj(v, e, datum) / (e.porabaTeden / 7)));
}

/** Kosi po embalaži za izbrani dan: cilj − zaloga zjutraj (z vsem planiranim do takrat), na škatle, zaloga ne čez največ. */
export function kolicinaZaDan(v: VhodCilja, datum: string): Record<string, number> {
  return Object.fromEntries(
    v.embalaze.filter(sPorabo).map((e) => {
      const z = zalogaZjutraj(v, e, datum);
      let k = Math.max(0, Math.ceil(ciljEmbalaze(e, v.rokDni, v.rezervaDni) - z - EPS));
      if (e.vSkatli && e.vSkatli > 0) k = Math.ceil(k / e.vSkatli) * e.vSkatli;
      if (e.najvec > 0) k = Math.min(k, Math.max(0, Math.floor(e.najvec - z + EPS)));
      return [e.kljuc, k];
    }),
  );
}

/** Zadnji dan, ko je zaloga še vsaj 0, brez nove izdelave; null, če zdrži do `konec`. */
function zdrziDo(v: VhodCilja, e: EmbalazaVhod & { porabaTeden: number }): string | null {
  for (const d of dnevi(dodajDni(v.dan, 1), v.konec)) if (zalogaZjutraj(v, e, d) - e.porabaTeden / 7 < -EPS) return dodajDni(d, -1);
  return null;
}

export function izracunajCilj(v: VhodCilja): IzracunCilja {
  const emb = v.embalaze.filter(sPorabo);
  const cilji = Object.fromEntries(emb.map((e) => [e.kljuc, ciljEmbalaze(e, v.rokDni, v.rezervaDni)]));
  const izdelave: OknoIzdelave[] = [];
  const rezultat = { cilji, zdrziDo: Object.fromEntries(emb.map((e) => [e.kljuc, zdrziDo(v, e)])), izdelave };
  if (!emb.length) return rezultat;

  const sim = dnevi(dodajDni(v.dan, 1), v.konec);
  const zaloga = new Map(emb.map((e) => [e.kljuc, e.stanje]));
  const dodajPlan = (pogoj: (datum: string) => boolean) =>
    v.planirano.filter((p) => pogoj(p.datum)).forEach((p) => emb.forEach((e) => zaloga.set(e.kljuc, zaloga.get(e.kljuc)! + (p.kosi[e.kljuc] ?? 0))));
  dodajPlan((d) => d <= v.dan); // delo za danes je do jutri narejeno

  let prejsnjiDo = v.dan; // nova izdelava je lahko najprej dan po prejšnji
  let preskociPlan = false;
  for (let i = 0; i < sim.length; ) {
    const d = sim[i];
    if (!preskociPlan) dodajPlan((x) => x === d);
    preskociPlan = false;
    let zmanjkalo = false;
    for (const e of emb) {
      const n = zaloga.get(e.kljuc)! - e.porabaTeden / 7;
      zaloga.set(e.kljuc, n);
      if (n < -EPS) zmanjkalo = true;
    }
    if (!zmanjkalo) {
      i++;
      continue;
    }
    const mozni = v.dnevi.filter((x) => x > prejsnjiDo);
    if (izdelave.length >= NAJVEC_IZDELAV || !mozni.length) break;
    const pred = mozni.filter((x) => x < d);
    const okno = pred.length ? { od: mozni[0], do_: pred[pred.length - 1], nujno: false } : { od: mozni[0], do_: mozni[0], nujno: true };
    const nazaj = sim.indexOf(okno.do_);
    if (nazaj < 0) break;
    izdelave.push(okno);
    prejsnjiDo = okno.do_;
    // ob `do_` so vse embalaže dopolnjene do cilja; simulacija se nadaljuje od tega dne (njegovo planirano je v cilju)
    emb.forEach((e) => zaloga.set(e.kljuc, cilji[e.kljuc]));
    i = nazaj;
    preskociPlan = true;
  }
  return rezultat;
}
