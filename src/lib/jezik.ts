import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import type { Jezik } from "@/lib/podatki/tipi";
import { trenutniUporabnik } from "@/lib/seja";
import { besedilaZa, veljavenJezik } from "@/lib/slovarji";

export const JEZIK_PISKOTEK = "jezik";

/** Jezik: prijavljena oseba → njen jezik; sicer piškotek naprave; sicer slovenščina. */
export const trenutniJezik = cache(async (): Promise<Jezik> => {
  const u = await trenutniUporabnik();
  if (u) return veljavenJezik(u.jezik) ? u.jezik : "sl";
  const j = (await cookies()).get(JEZIK_PISKOTEK)?.value;
  return veljavenJezik(j) ? j : "sl";
});

/** Besedila vmesnika v trenutnem jeziku (strežniške komponente). */
export async function besedila() {
  return besedilaZa(await trenutniJezik());
}
