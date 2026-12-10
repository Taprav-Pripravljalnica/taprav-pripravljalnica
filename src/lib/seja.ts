import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { podatki, type Uporabnik } from "@/lib/podatki";
import type { Pravica } from "@/lib/podatki/tipi";
import { imaPravico } from "@/lib/pravice";

// Seja = podpisan piškotek z id-jem uporabnika in rokom veljavnosti.
// Podpis (HMAC) prepreči, da bi kdo piškotek ponaredil.

export const SEJA_PISKOTEK = "seja";
export const SEJA_TRAJANJE_S = 30 * 24 * 60 * 60; // 30 dni

function skrivnost(): string {
  const s = process.env.SEJA_SKRIVNOST;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === "production") {
    throw new Error("Manjka SEJA_SKRIVNOST (vsaj 32 znakov). Glej PREDAJA.md.");
  }
  return "samo-za-lokalni-razvoj-ne-uporabljaj-v-produkciji";
}

function podpis(vsebina: string) {
  return createHmac("sha256", skrivnost()).update(vsebina).digest("base64url");
}

export function ustvariZeton(uporabnikId: string, zdaj = Date.now()): string {
  const vsebina = Buffer.from(
    JSON.stringify({ u: uporabnikId, exp: zdaj + SEJA_TRAJANJE_S * 1000 }),
  ).toString("base64url");
  return `${vsebina}.${podpis(vsebina)}`;
}

export function preberiZeton(zeton: string | undefined, zdaj = Date.now()): string | null {
  if (!zeton) return null;
  const [vsebina, pod] = zeton.split(".");
  if (!vsebina || !pod) return null;
  const pricakovan = Buffer.from(podpis(vsebina));
  const dobljen = Buffer.from(pod);
  if (pricakovan.length !== dobljen.length || !timingSafeEqual(pricakovan, dobljen)) return null;
  try {
    const { u, exp } = JSON.parse(Buffer.from(vsebina, "base64url").toString());
    if (typeof u !== "string" || typeof exp !== "number" || exp < zdaj) return null;
    return u;
  } catch {
    return null;
  }
}

/** Trenutno prijavljen (in aktiven) uporabnik ali null. */
export const trenutniUporabnik = cache(async (): Promise<Uporabnik | null> => {
  const id = preberiZeton((await cookies()).get(SEJA_PISKOTEK)?.value);
  if (!id) return null;
  const u = await (await podatki()).uporabnikPoId(id);
  return u?.aktiven ? u : null;
});

/** Varna povratna pot po prijavi (samo poti znotraj aplikacije). */
export function varnaPot(pot: unknown): string {
  return typeof pot === "string" && pot.startsWith("/") && !pot.startsWith("//") ? pot : "/";
}

export async function zahtevajPrijavo(nazaj = "/"): Promise<Uporabnik> {
  const u = await trenutniUporabnik();
  if (!u) redirect(`/prijava?nazaj=${encodeURIComponent(varnaPot(nazaj))}`);
  return u;
}

/** Prijavljen uporabnik s to pravico (admin jo ima vedno); sicer nazaj na domači zaslon. */
export async function zahtevajPravico(pravica: Pravica, nazaj = "/"): Promise<Uporabnik> {
  const u = await zahtevajPrijavo(nazaj);
  if (!imaPravico(u, pravica)) redirect("/");
  return u;
}

export async function zahtevajAdmina(): Promise<Uporabnik> {
  const u = await zahtevajPrijavo("/admin");
  if (u.vloga !== "admin") redirect("/");
  return u;
}
