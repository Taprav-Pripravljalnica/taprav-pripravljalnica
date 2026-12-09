// Začetni podatki ob prvem zagonu (samo, če je baza prazna).

import type { Podatki } from "./vmesnik";
import type { ReceptVsebina } from "./tipi";
import { SMETANOVA_OMAKA, TESTNE_SUROVINE, TESTNI_UPORABNIKI } from "./testni-podatki";

/** Sestavine brez surovine poveže s šifrantom (manjkajoče surovine doda). */
export async function poveziSSurovinami(p: Podatki, r: ReceptVsebina): Promise<ReceptVsebina> {
  const surovine = await p.seznamSurovin();
  const sestavine = [];
  for (const s of r.sestavine) {
    if (s.surovinaId) {
      sestavine.push(s);
      continue;
    }
    let su = surovine.find((x) => x.ime.toLocaleLowerCase("sl") === s.ime.toLocaleLowerCase("sl"));
    if (!su) {
      const predloga = TESTNE_SUROVINE.find((x) => x.ime === s.ime);
      su = await p.dodajSurovino(
        predloga ?? { ime: s.ime, enota: "g", kategorija: null, alergeni: [], opomba: null, prevodi: {} },
      );
      surovine.push(su);
    }
    sestavine.push({ ...s, surovinaId: su.id, ime: su.ime });
  }
  return { ...r, sestavine };
}

/** Lokalni razvoj: testni uporabniki in recept Smetanova omaka. */
export async function vnesiTestnePodatke(p: Podatki) {
  if ((await p.seznamUporabnikov()).length > 0) return;
  let prvi: string | null = null;
  for (const u of TESTNI_UPORABNIKI) {
    const nov = await p.ustvariUporabnika(u);
    prvi ??= nov.id;
  }
  if ((await p.seznamReceptov()).length === 0) {
    for (const su of TESTNE_SUROVINE) await p.dodajSurovino(su);
    await p.shraniRecept(await poveziSSurovinami(p, SMETANOVA_OMAKA), prvi);
  }
}

/**
 * Produkcija (Supabase): prvi admin iz okoljskih spremenljivk
 * ZACETNI_ADMIN_IME + ZACETNI_ADMIN_PIN, in po želji recept Smetanova omaka
 * (VNESI_TESTNI_RECEPT=da). Ko admin obstaja, se nič več ne zgodi.
 */
export async function pripraviProdukcijo(p: Podatki, env: Record<string, string | undefined>) {
  const uporabniki = await p.seznamUporabnikov();
  let admin = uporabniki.find((u) => u.vloga === "admin")?.id ?? null;
  if (uporabniki.length === 0 && env.ZACETNI_ADMIN_IME && env.ZACETNI_ADMIN_PIN) {
    admin = (await p.ustvariUporabnika({ ime: env.ZACETNI_ADMIN_IME, vloga: "admin", pin: env.ZACETNI_ADMIN_PIN }))
      .id;
  }
  if (env.VNESI_TESTNI_RECEPT === "da" && (await p.seznamReceptov()).length === 0) {
    await p.shraniRecept(await poveziSSurovinami(p, SMETANOVA_OMAKA), admin);
  }
}
