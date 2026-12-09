// Začetni podatki ob prvem zagonu (samo, če je baza prazna).

import type { Podatki } from "./vmesnik";
import { SMETANOVA_OMAKA, TESTNI_UPORABNIKI } from "./testni-podatki";

/** Lokalni razvoj: testni uporabniki in recept Smetanova omaka. */
export async function vnesiTestnePodatke(p: Podatki) {
  if ((await p.seznamUporabnikov()).length > 0) return;
  let prvi: string | null = null;
  for (const u of TESTNI_UPORABNIKI) {
    const nov = await p.ustvariUporabnika(u);
    prvi ??= nov.id;
  }
  if ((await p.seznamReceptov()).length === 0) await p.shraniRecept(SMETANOVA_OMAKA, prvi);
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
    await p.shraniRecept(SMETANOVA_OMAKA, admin);
  }
}
