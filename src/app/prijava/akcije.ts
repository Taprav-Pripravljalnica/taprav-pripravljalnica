"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { danes, dodajDni, zacetekTedna } from "@/lib/datum";
import { zagotoviFiksne } from "@/lib/plan-streznik";
import { podatki } from "@/lib/podatki";
import { preveriPrijavo } from "@/lib/prijava-streznik";
import { SEJA_PISKOTEK, nastaviSejo, varnaPot } from "@/lib/seja";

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
  const r = await preveriPrijavo(p, await kljucNaprave(), String(pin));
  if ("napaka" in r) return r;

  const u = r.uporabnik;
  await nastaviSejo(u.id);
  // fiksne naloge za ta in naslednji teden, da jih vidi tudi plan brez prijave
  const dan = danes();
  await zagotoviFiksne(u, dan, dodajDni(zacetekTedna(dan), 13), dan);
  redirect(varnaPot(nazaj));
}

export async function odjava() {
  (await cookies()).delete(SEJA_PISKOTEK);
  redirect("/");
}
