import "server-only";
import { podatki } from "@/lib/podatki";
import type { Jezik, PodatkiSurovine, Uporabnik } from "@/lib/podatki/tipi";
import { NapakaRecepta, preveriRecept } from "@/lib/recept-urejanje";
import { preveriPrevod } from "@/lib/prevod-recepta";

// Urejanje receptov in surovin – samo admin. Vse se preveri na strežniku.

function samoAdmin(u: Uporabnik) {
  if (u.vloga !== "admin") throw new NapakaRecepta(["To lahko naredi samo admin."]);
}

/** Shrani recept kot novo verzijo (brez id-ja: nov recept). Vrne id recepta. */
export async function shraniRecept(u: Uporabnik, id: string | null, vhod: unknown) {
  samoAdmin(u);
  const p = await podatki();
  const obstojec = id ? await p.receptPoId(id) : null;
  if (id && !obstojec) throw new NapakaRecepta(["Recept ne obstaja."]);
  const v = preveriRecept(vhod, await p.seznamSurovin());
  // Urejevalnik ureja slovensko vsebino; prevodi ostanejo, kot so bili.
  return (await p.shraniRecept({ ...v, prevodi: obstojec?.prevodi ?? {} }, u.id, id ?? undefined)).id;
}

/** Shrani prevod recepta v en jezik (nova verzija). */
export async function shraniPrevode(u: Uporabnik, id: string, jezik: Jezik, vhod: unknown) {
  samoAdmin(u);
  if (jezik === "sl") throw new NapakaRecepta(["Slovenščina je izvirnik – uredi jo v urejevalniku."]);
  const p = await podatki();
  const r = await p.receptPoId(id);
  if (!r) throw new NapakaRecepta(["Recept ne obstaja."]);
  const { prevod, napake } = preveriPrevod(r, vhod);
  if (napake.length) throw new NapakaRecepta(napake);
  const { id: _id, trenutnaVerzija: _v, ...vsebina } = r;
  void _id;
  void _v;
  await p.shraniRecept({ ...vsebina, prevodi: { ...(r.prevodi ?? {}), [jezik]: prevod } }, u.id, id);
}

const ENOTE = ["g", "kos"] as const;

function preveriSurovino(vhod: unknown): PodatkiSurovine {
  const v = (vhod ?? {}) as Record<string, unknown>;
  const ime = typeof v.ime === "string" ? v.ime.trim().slice(0, 120) : "";
  if (!ime) throw new NapakaRecepta(["Vpiši ime surovine."]);
  const enota = ENOTE.includes(v.enota as "g") ? (v.enota as "g" | "kos") : "g";
  const kategorija = typeof v.kategorija === "string" && v.kategorija.trim() ? v.kategorija.trim().slice(0, 60) : null;
  const alergeni = (Array.isArray(v.alergeni) ? v.alergeni : [])
    .map((x) => String(x).trim().toLocaleLowerCase("sl").slice(0, 40))
    .filter(Boolean);
  const opomba = typeof v.opomba === "string" && v.opomba.trim() ? v.opomba.trim().slice(0, 500) : null;
  const pv = (v.prevodi ?? {}) as Record<string, unknown>;
  const prevodi: PodatkiSurovine["prevodi"] = {};
  for (const j of ["en", "hi"] as const) {
    const t = typeof pv[j] === "string" ? (pv[j] as string).trim().slice(0, 120) : "";
    if (t) prevodi[j] = t;
  }
  return { ime, enota, kategorija, alergeni: [...new Set(alergeni)], opomba, prevodi };
}

async function zNapako<T>(fn: () => Promise<T>) {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof NapakaRecepta) throw e;
    if (e instanceof Error && /že obstaja|ne obstaja|obvezno/.test(e.message)) throw new NapakaRecepta([e.message]);
    throw e;
  }
}

export async function dodajSurovino(u: Uporabnik, vhod: unknown) {
  samoAdmin(u);
  const p = await podatki();
  return zNapako(() => p.dodajSurovino(preveriSurovino(vhod)));
}

export async function posodobiSurovino(u: Uporabnik, id: string, vhod: unknown) {
  samoAdmin(u);
  const p = await podatki();
  return zNapako(() => p.posodobiSurovino(id, preveriSurovino(vhod)));
}

/** Arhiv namesto brisanja: neaktivne surovine ni več za nove recepte. */
export async function nastaviAktivnostSurovine(u: Uporabnik, id: string, aktivna: boolean) {
  samoAdmin(u);
  const p = await podatki();
  return zNapako(() => p.posodobiSurovino(id, { aktivna }));
}
