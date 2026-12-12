"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { danes, dodajDni, zacetekTedna } from "@/lib/datum";
import { zagotoviFiksne } from "@/lib/plan-streznik";
import { podatki } from "@/lib/podatki";
import { MAKS_NAPACNIH_PRIJAV } from "@/lib/podatki/vmesnik";
import { SEJA_PISKOTEK, SEJA_TRAJANJE_S, ustvariZeton, varnaPot } from "@/lib/seja";

export type StanjePrijave =
  | { napaka: null }
  | { napaka: "napacen"; preostalo: number }
  | { napaka: "zaklenjeno"; zaklenjenoDo: string };

// Poskusi se štejejo po napravi (IP naslov).
async function kljucNaprave() {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "neznan";
  return `ip:${ip}`;
}

export async function prijava(pin: string, nazaj: string): Promise<StanjePrijave> {
  const p = await podatki();
  const kljuc = await kljucNaprave();

  const zaklenjenoDo = await p.prijavaZaklenjenaDo(kljuc);
  if (zaklenjenoDo) return { napaka: "zaklenjeno", zaklenjenoDo };

  const u = await p.uporabnikPoPinu(String(pin));
  if (!u) {
    await p.zabeleziNapacnoPrijavo(kljuc);
    const zdajZaklenjeno = await p.prijavaZaklenjenaDo(kljuc);
    if (zdajZaklenjeno) return { napaka: "zaklenjeno", zaklenjenoDo: zdajZaklenjeno };
    return { napaka: "napacen", preostalo: await preostaliPoskusi(kljuc) };
  }

  await p.pocistiPoskusePrijave(kljuc);
  (await cookies()).set(SEJA_PISKOTEK, ustvariZeton(u.id), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: SEJA_TRAJANJE_S,
    path: "/",
  });
  // fiksne naloge za ta in naslednji teden, da jih vidi tudi plan brez prijave
  const dan = danes();
  await zagotoviFiksne(u, dan, dodajDni(zacetekTedna(dan), 13), dan);
  redirect(varnaPot(nazaj));
}

async function preostaliPoskusi(kljuc: string) {
  const p = await podatki();
  return Math.max(1, MAKS_NAPACNIH_PRIJAV - (await p.steviloNapacnihPrijav(kljuc)));
}

export async function odjava() {
  (await cookies()).delete(SEJA_PISKOTEK);
  redirect("/");
}
