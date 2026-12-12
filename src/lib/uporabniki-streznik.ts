import "server-only";
import { podatki } from "@/lib/podatki";
import { ocistiPravice } from "@/lib/pravice";
import type { Uporabnik, Vloga } from "@/lib/podatki/tipi";

// Uporabniki in PIN-i – ureja samo admin. Nič se ne briše: odhod = arhiv.
// Vedno mora ostati vsaj en aktiven admin; sebe ne moreš arhivirati.

export class NapakaUporabnikov extends Error {}

function samoAdmin(u: Uporabnik) {
  if (u.vloga !== "admin") throw new NapakaUporabnikov("To lahko naredi samo admin.");
}

const VLOGE: Vloga[] = ["admin", "uporabnik"];

async function zNapako<T>(fn: () => Promise<T>) {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof NapakaUporabnikov) throw e;
    if (e instanceof Error && /PIN|obvezno|ne obstaja/.test(e.message)) throw new NapakaUporabnikov(e.message);
    throw e;
  }
}

async function ostaneAdmin(brez: string) {
  const p = await podatki();
  const admini = (await p.seznamUporabnikov()).filter((x) => x.vloga === "admin" && x.aktiven && x.id !== brez);
  if (!admini.length) throw new NapakaUporabnikov("Vsaj en aktiven admin mora ostati.");
}

/** Obdrži samo obstoječe delovne vloge. */
async function delovneVlogeIz(x: unknown): Promise<string[]> {
  const vse = await (await podatki()).seznamVlog();
  return vse.filter((v) => Array.isArray(x) && x.includes(v.id)).map((v) => v.id);
}

export async function dodajUporabnika(u: Uporabnik, v: { ime: unknown; vloga: unknown; pin: unknown; delovneVloge?: unknown }) {
  samoAdmin(u);
  const ime = typeof v.ime === "string" ? v.ime.trim().slice(0, 60) : "";
  if (!ime) throw new NapakaUporabnikov("Vpiši ime.");
  const vloga = VLOGE.includes(v.vloga as Vloga) ? (v.vloga as Vloga) : "uporabnik";
  const pin = typeof v.pin === "string" ? v.pin.trim() : "";
  return zNapako(async () => {
    const p = await podatki();
    const novi = await p.ustvariUporabnika({ ime, vloga, pin });
    return p.posodobiUporabnika(novi.id, { delovneVloge: await delovneVlogeIz(v.delovneVloge) });
  });
}

export async function urediUporabnika(u: Uporabnik, id: string, v: { ime: unknown; vloga: unknown; delovneVloge?: unknown }) {
  samoAdmin(u);
  const ime = typeof v.ime === "string" ? v.ime.trim().slice(0, 60) : "";
  if (!ime) throw new NapakaUporabnikov("Vpiši ime.");
  const vloga = VLOGE.includes(v.vloga as Vloga) ? (v.vloga as Vloga) : null;
  if (!vloga) throw new NapakaUporabnikov("Izberi vlogo.");
  const p = await podatki();
  const o = await p.uporabnikPoId(id);
  if (!o) throw new NapakaUporabnikov("Uporabnik ne obstaja.");
  if (o.vloga === "admin" && vloga !== "admin") await ostaneAdmin(id);
  const delovneVloge = v.delovneVloge === undefined ? undefined : await delovneVlogeIz(v.delovneVloge);
  return zNapako(() => p.posodobiUporabnika(id, { ime, vloga, delovneVloge }));
}

/** Arhiv (aktiven = false) ali obnovitev. */
export async function nastaviAktivnost(u: Uporabnik, id: string, aktiven: boolean) {
  samoAdmin(u);
  const p = await podatki();
  const o = await p.uporabnikPoId(id);
  if (!o) throw new NapakaUporabnikov("Uporabnik ne obstaja.");
  if (!aktiven) {
    if (id === u.id) throw new NapakaUporabnikov("Sebe ne moreš dati v arhiv.");
    if (o.vloga === "admin") await ostaneAdmin(id);
  }
  return p.posodobiUporabnika(id, { aktiven });
}

/** Nastavi pravice osebe (samo admin). Admin ima vse pravice vedno, zato je njemu ni treba nastavljati. */
export async function nastaviPravice(u: Uporabnik, id: string, pravice: unknown) {
  samoAdmin(u);
  const p = await podatki();
  const o = await p.uporabnikPoId(id);
  if (!o) throw new NapakaUporabnikov("Uporabnik ne obstaja.");
  return p.posodobiUporabnika(id, { pravice: ocistiPravice(pravice) });
}

export async function zamenjajPin(u: Uporabnik, id: string, pin: unknown) {
  samoAdmin(u);
  const p = await podatki();
  await zNapako(() => p.nastaviPin(id, typeof pin === "string" ? pin.trim() : ""));
}
