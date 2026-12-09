import "server-only";
import { podatki } from "@/lib/podatki";
import type { NarociloKolicine, Uporabnik } from "@/lib/podatki/tipi";
import { veljavenDatum } from "@/lib/datum";

// Pravila za plan dela (kdo sme kaj). Vsako dejanje se preveri na strežniku.

export class NapakaPlana extends Error {}

async function naloga(id: string) {
  const p = await podatki();
  const n = await p.planNalogaPoId(id);
  if (!n || n.arhivirano) throw new NapakaPlana("Naloga ne obstaja več.");
  return { p, n };
}

function samoAdmin(u: Uporabnik) {
  if (u.vloga !== "admin") throw new NapakaPlana("To lahko naredi samo admin.");
}

export async function prevzemi(u: Uporabnik, id: string) {
  const { p, n } = await naloga(id);
  if (n.status !== "odprto" || !(await p.prevzemiNalogo(id, u.id))) {
    const zdaj = await p.planNalogaPoId(id);
    throw new NapakaPlana(
      zdaj?.prevzelIme ? `Nalogo je že prevzel(a) ${zdaj.prevzelIme}.` : "Naloga ni več odprta.",
    );
  }
}

/** Sprosti prevzem (lastnik ali admin): naloga je spet odprta. */
export async function sprosti(u: Uporabnik, id: string) {
  const { p, n } = await naloga(id);
  if (n.prevzelId !== u.id && u.vloga !== "admin") throw new NapakaPlana("To ni tvoja naloga.");
  if (n.status !== "prevzeto") throw new NapakaPlana("Naloga je že v delu ali končana.");
  await p.posodobiNalogo(id, { status: "odprto", prevzelId: null });
}

/** Ročno »Končano« – za proste naloge (npr. čiščenje); admin za vse. */
export async function koncaj(u: Uporabnik, id: string) {
  const { p, n } = await naloga(id);
  if (u.vloga !== "admin") {
    if (n.prevzelId !== u.id) throw new NapakaPlana("To ni tvoja naloga.");
    if (n.receptId) throw new NapakaPlana("Naloga z receptom se konča ob koncu izvedbe recepta.");
  }
  if (n.status === "koncano") return;
  await p.posodobiNalogo(id, {
    status: "koncano",
    koncalId: u.id,
    ...(n.prevzelId ? {} : { prevzelId: u.id }),
  });
}

export async function dodeli(u: Uporabnik, id: string, komu: string) {
  samoAdmin(u);
  const { p, n } = await naloga(id);
  if (n.status !== "odprto" && n.status !== "prevzeto") throw new NapakaPlana("Naloga je že v delu ali končana.");
  const oseba = await p.uporabnikPoId(komu);
  if (!oseba?.aktiven) throw new NapakaPlana("Ta oseba ne obstaja.");
  await p.posodobiNalogo(id, { status: "prevzeto", prevzelId: komu });
}

/** Odstrani iz plana = arhiviraj (nič se ne briše). Naloge v delu ni mogoče odstraniti. */
export async function odstrani(u: Uporabnik, id: string) {
  samoAdmin(u);
  const { p, n } = await naloga(id);
  if (n.status === "v_delu") throw new NapakaPlana("Naloga je v delu – najprej naj se izvedba konča ali prekliče.");
  await p.arhivirajPlanNalogo(id, u.id);
}

function preveriNarocilo(x: unknown): NarociloKolicine | null {
  if (!x || typeof x !== "object") return null;
  const n = x as Record<string, unknown>;
  if (n.nacin !== "sarze" && n.nacin !== "kg" && n.nacin !== "embalaza") return null;
  const stevilo = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : undefined);
  const kosi: Record<string, number> = {};
  if (n.kosi && typeof n.kosi === "object") {
    for (const [k, v] of Object.entries(n.kosi as Record<string, unknown>)) {
      const s = stevilo(v);
      if (s !== undefined && /^[a-z0-9_]{1,40}$/.test(k)) kosi[k] = Math.floor(s);
    }
  }
  return { nacin: n.nacin, sarze: stevilo(n.sarze), kg: stevilo(n.kg), kosi };
}

export async function dodaj(
  u: Uporabnik,
  v: { datum: unknown; receptId: unknown; besedilo: unknown; narocilo: unknown; opomba: unknown },
) {
  samoAdmin(u);
  if (!veljavenDatum(v.datum)) throw new NapakaPlana("Izberi datum.");
  const p = await podatki();
  const receptId = typeof v.receptId === "string" && v.receptId ? v.receptId : null;
  const besedilo = typeof v.besedilo === "string" ? v.besedilo.trim().slice(0, 300) : "";
  if (!receptId && !besedilo) throw new NapakaPlana("Izberi recept ali vpiši nalogo.");
  if (receptId) {
    const r = await p.receptPoId(receptId);
    if (!r?.aktiven) throw new NapakaPlana("Recept ne obstaja.");
  }
  const opomba = typeof v.opomba === "string" ? v.opomba.trim().slice(0, 500) : "";
  return p.dodajPlanNalogo({
    datum: v.datum,
    receptId,
    besedilo: receptId ? null : besedilo,
    narocilo: receptId ? preveriNarocilo(v.narocilo) : null,
    opomba: opomba || null,
  });
}
