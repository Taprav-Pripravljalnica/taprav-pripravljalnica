import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { podatki, type Podatki, type Uporabnik } from "@/lib/podatki";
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

/** Kratek odtis hasha PIN-a (HMAC s skrivnostjo): ob menjavi PIN-a se spremeni in stari žetoni prenehajo veljati. */
export function odtisPina(pinHash: string): string {
  return createHmac("sha256", skrivnost()).update(`pin:${pinHash}`).digest("base64url").slice(0, 16);
}

export function ustvariZeton(uporabnikId: string, pinHash: string, zdaj = Date.now()): string {
  const vsebina = Buffer.from(
    JSON.stringify({ u: uporabnikId, p: odtisPina(pinHash), exp: zdaj + SEJA_TRAJANJE_S * 1000 }),
  ).toString("base64url");
  return `${vsebina}.${podpis(vsebina)}`;
}

export function preberiZeton(zeton: string | undefined, zdaj = Date.now()): { id: string; odtis: string } | null {
  if (!zeton) return null;
  const [vsebina, pod] = zeton.split(".");
  if (!vsebina || !pod) return null;
  const pricakovan = Buffer.from(podpis(vsebina));
  const dobljen = Buffer.from(pod);
  if (pricakovan.length !== dobljen.length || !timingSafeEqual(pricakovan, dobljen)) return null;
  try {
    const { u, p, exp } = JSON.parse(Buffer.from(vsebina, "base64url").toString());
    if (typeof u !== "string" || typeof p !== "string" || typeof exp !== "number" || exp < zdaj) return null;
    return { id: u, odtis: p };
  } catch {
    return null;
  }
}

/** Uporabnik iz žetona: mora biti aktiven in odtis PIN-a mora še veljati (ena poizvedba). */
export async function uporabnikIzZetona(
  p: Pick<Podatki, "uporabnikZaSejo">,
  zeton: string | undefined,
  zdaj = Date.now(),
): Promise<Uporabnik | null> {
  const t = preberiZeton(zeton, zdaj);
  if (!t) return null;
  const v = await p.uporabnikZaSejo(t.id);
  if (!v?.uporabnik.aktiven) return null;
  const pricakovan = Buffer.from(odtisPina(v.pinHash));
  const dobljen = Buffer.from(t.odtis);
  return pricakovan.length === dobljen.length && timingSafeEqual(pricakovan, dobljen) ? v.uporabnik : null;
}

/** Nastavi piškotek seje za uporabnika (ob prijavi in ko si uporabnik sam zamenja PIN). */
export async function nastaviSejo(uporabnikId: string): Promise<void> {
  const v = await (await podatki()).uporabnikZaSejo(uporabnikId);
  if (!v) return;
  (await cookies()).set(SEJA_PISKOTEK, ustvariZeton(uporabnikId, v.pinHash), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: SEJA_TRAJANJE_S,
    path: "/",
  });
}

/** Trenutno prijavljen (in aktiven) uporabnik ali null. */
export const trenutniUporabnik = cache(async (): Promise<Uporabnik | null> =>
  uporabnikIzZetona(await podatki(), (await cookies()).get(SEJA_PISKOTEK)?.value),
);

/** Varna povratna pot po prijavi (samo poti znotraj aplikacije). */
export function varnaPot(pot: unknown): string {
  return typeof pot === "string" && pot.startsWith("/") && !pot.startsWith("//") && !pot.startsWith("/\\") ? pot : "/";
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
